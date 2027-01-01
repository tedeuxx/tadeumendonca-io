// Guards the version→footer contract that `.github/workflows/deploy.yml` implements.
//
// WHY A TEST AND NOT A COMMENT. The properties below are not style; each one is the difference between
// a Release the footer links and a Release describing a different tree. None of them is visible to
// eslint, tsc, actionlint or the Terraform gates — actionlint validates SYNTAX and expression contexts,
// and every regression this file catches is perfectly valid YAML.
//
// It reads the workflow from disk, like `spa-rewrite.test.mjs` reads the CloudFront function it tests
// (#205): the artifact under test is the committed file, not a copy of it restated here.
//
// `.github/workflows/deploy.yml` is in `app.yml`'s `test` filter so that this guard runs on its own
// trigger — see the note beside that entry.
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';

import yaml from 'js-yaml';
import { describe, expect, it } from 'vitest';

// `import.meta.dirname`, not `new URL(..., import.meta.url)` — the same spelling spa-rewrite.test.mjs
// uses. Vite rewrites `import.meta.url` to a non-`file:` URL under vitest, and `readFileSync` rejects it.
const WORKFLOW_PATH = resolve(import.meta.dirname, '../../../.github/workflows/deploy.yml');
const source = readFileSync(WORKFLOW_PATH, 'utf8');
const workflow = yaml.load(source);

// `on:` is YAML 1.1's boolean `true`, which js-yaml honours. Reading both spellings means this test does
// not silently pass on `undefined` if the parser's behaviour ever changes.
const triggers = workflow.on ?? workflow[true];
const release = workflow.jobs.release;
const gate = workflow.jobs.gate;
const terraformApply = workflow.jobs['terraform-apply'];

const step = (job, namePart) => {
  const found = job.steps.filter((s) => s.name?.includes(namePart));
  expect(found, `no step named like "${namePart}"`).toHaveLength(1);
  return found[0];
};

describe('the GitHub Environment and the Terraform environment name', () => {
  const read = (path) => readFileSync(resolve(import.meta.dirname, '../../..', path), 'utf8');
  const iac = yaml.load(read('.github/workflows/iac.yml'));
  const plan = iac.jobs['terraform-plan'];

  it('applies and publishes in production, and plans pull requests in no environment', () => {
    // actionlint accepts any environment name, and a wrong one shows up only as blank secrets when the
    // job runs. The plan role trusts the `pull_request` subject, which a job has only with no environment.
    expect(terraformApply.environment).toBe('production');
    expect(workflow.jobs['deploy-app'].environment).toBe('production');
    expect(plan).not.toHaveProperty('environment');
    expect(Object.keys(iac.on)).toEqual(['pull_request']);
  });

  it('gives the plan a role of its own, never the one that applies (#875)', () => {
    const role = (job) => step(job, 'Configure AWS credentials (OIDC)').with['role-to-assume'];
    expect(role(plan)).toBe('${{ secrets.AWS_INFRA_PLAN_OIDC_ROLE_ARN }}');
    expect(role(terraformApply)).toBe('${{ secrets.AWS_INFRA_OIDC_ROLE_ARN }}');
    // Not only that step: any other mention in this workflow would hand a pull request the apply role.
    // Secret names ignore case. `toJSON(secrets)` would still pass.
    expect(JSON.stringify(iac)).not.toMatch(/AWS_INFRA_OIDC_ROLE_ARN/i);
  });

  it('gives the plan a Terraform Cloud token of its own, never the one that writes state (#875)', () => {
    expect(plan.env.TF_TOKEN_app_terraform_io).toBe('${{ secrets.TFC_PLAN_API_TOKEN }}');
    expect(terraformApply.env.TF_TOKEN_app_terraform_io).toBe('${{ secrets.TFC_APPLY_API_TOKEN }}');
    expect(JSON.stringify(iac)).not.toMatch(/TFC_(APPLY_)?API_TOKEN/i);
    // The plan's token cannot lock, so a plan that asks for the lock fails.
    expect(step(plan, 'Plan').run).toContain('terraform plan -input=false -lock=false ');
  });

  it('reads the SSM paths Terraform writes, which keep their own name (ADR-0003)', () => {
    const [, name] = read('iac/env/stg.tfvars').match(/^environment\s*=\s*"([^"]+)"/m);
    expect(workflow.env.IAC_ENV_NAME).toBe(name);
    const run = step(workflow.jobs['deploy-app'], 'Resolve config from SSM').run;
    expect(run).toContain('"/$IAC_ENV_NAME/frontend/s3-bucket-name"');
    expect(run).toContain('"/$IAC_ENV_NAME/frontend/cloudfront-distribution-id"');
  });
});

describe('deploy.yml — the deliberate version path', () => {
  it('offers every SemVer part on the dispatch, so 1.0.0 can be produced at all', () => {
    // The defect this repo shipped for every tag cut before this input existed: there was no input, and
    // `1.0.0` was unreachable — which is why every one of those tags is a `v0.1.N` (`git tag --list`). No
    // count is written here; it moves on every merge, and a literal in a comment is stale before the next
    // PR opens.
    const part = triggers.workflow_dispatch.inputs.part;
    expect(part.type).toBe('choice');
    expect(part.options).toEqual(['none', 'patch', 'minor', 'major']);
  });

  it('defaults the dispatch to cutting nothing, so a rollback republish never moves the version', () => {
    expect(triggers.workflow_dispatch.inputs.part.default).toBe('none');
  });

  it('bumps the part it was given rather than a hardcoded one', () => {
    const bump = step(release, 'Bump the version');
    // The literal `bump-my-version bump patch` is the exact string that made a minor impossible. Assert
    // the parameterised form is present AND that no hardcoded part survives anywhere in the step.
    expect(bump.run).toContain('bump-my-version bump "$PART"');
    expect(bump.run).not.toMatch(/bump-my-version (bump|show new_version --increment) (patch|minor|major)\b/);
  });

  it('resolves PART to patch on a push and to the chosen input on a dispatch', () => {
    // A push carries a null `inputs` context, so the `||` fallback is what keeps every merge on patch.
    expect(release.env.PART).toBe(
      "${{ github.event_name == 'workflow_dispatch' && inputs.part || 'patch' }}",
    );
  });

  it('runs the release job on a bumping dispatch as well as on a merge', () => {
    const condition = release.if.replace(/\s+/g, ' ');
    expect(condition).toContain("github.event_name == 'push'");
    expect(condition).toContain("!startsWith(github.event.head_commit.message, 'bump:')");
    expect(condition).toContain("github.event_name == 'workflow_dispatch' && inputs.part != 'none'");
  });

  it('refuses to cut a version from any ref but main', () => {
    // The checkout below it is hardcoded to `main`; without this the run would tag main's tree while
    // reporting the dispatched branch.
    const guard = step(release, 'Refuse to cut a version');
    expect(guard.if).toContain("github.ref != 'refs/heads/main'");
    expect(release.steps.indexOf(guard)).toBeLessThan(release.steps.indexOf(step(release, 'Checkout')));
  });
});

describe('deploy.yml — a version that never reaches the footer is not a release', () => {
  it('asserts the tree carries its own tag whenever the run bumped, dispatch included', () => {
    // `github.event_name != 'workflow_dispatch'` was the same question only while a push was the sole
    // bumping path. It is not any more, and that spelling would skip the assert on the one deliberate
    // release of the year. `needs.release.result` is what the old expression meant.
    const assertTag = step(gate, 'Assert this tree carries its own tag');
    expect(assertTag.if).toBe("needs.release.result == 'success'");
    expect(assertTag.if).not.toContain('event_name');
    // And it must still be a strict equality — not "the tag is an ancestor of HEAD", which would pass
    // for a build whose footer links a Release describing an earlier tree.
    expect(assertTag.run).toContain('!= "$(git rev-parse HEAD)"');
  });

  it('publishes the site on a dispatch that cut a version, whatever deploy_app said', () => {
    const changes = step(gate, 'What did this release touch?');
    expect(changes.env.BUMPED).toBe('${{ needs.release.result }}');
    expect(changes.run).toContain('if [ "$BUMPED" = "success" ] && [ "$app" != "true" ]; then');
  });

  it('identifies the tree to build by sha and never by a moving ref name', () => {
    // github.ref is resolved by actions/checkout when the step runs, so main can move underneath a
    // republish. Every downstream job already takes a sha; this is the fallback that did not.
    const checkout = step(gate, 'Checkout the commit that carries the version');
    expect(checkout.with.ref).toBe('${{ needs.release.outputs.sha || github.sha }}');
    expect(source).not.toContain('|| github.ref }}');
  });
});

// A `workflow_dispatch` runs against a ref the CALLER names, `gate` checks out that ref's sha, and
// `terraform-apply` applies `iac/` from the tree it is handed under AWS_INFRA_OIDC_ROLE_ARN — the role
// this workflow calls "strictly more powerful than the deploy role". So anything able to push a branch
// was able to apply its own infrastructure. The `apply_infra` input defaulted to `false`, which reads
// like a control and is not one: the caller fills in the form.
//
// The main-only refusal in `release` did not cover it. That job's `if:` requires `inputs.part != 'none'`,
// so a `part: none` dispatch skips the job and never evaluates its guard — the guard was correct and
// unreachable on exactly the dispatch that mattered.
//
// These assertions are the regression test for that removal. They are structural on purpose: each one names a
// condition whose REMOVAL re-opens the hole, so deleting the condition reddens the suite rather than
// quietly restoring the capability.
describe('deploy.yml — infrastructure applies on a merge, never on a dispatch', () => {
  it('offers no input that could ask a dispatch to apply infrastructure', () => {
    // The input is gone, not defaulted-off. Asserted on the parsed inputs AND on the raw source, because
    // re-adding it under any default at all is the regression, and a plumbed-but-unused input would still
    // parse away cleanly here while sitting in the file ready to be wired back up.
    expect(Object.keys(triggers.workflow_dispatch.inputs)).toEqual(['part', 'deploy_app']);
    expect(triggers.workflow_dispatch.inputs.apply_infra).toBeUndefined();
    // A bare `not.toContain('apply_infra')` is what this started as, and it was wrong: the file's comments
    // NAME the removed input to explain why it is gone, and a rule that forbids describing its own history
    // would be paid for by deleting the explanation. So the two spellings that would restore the
    // capability are forbidden, and prose is left alone — the declaration, and any read of it.
    expect(source).not.toMatch(/^\s*apply_infra:/m);
    expect(source).not.toContain('inputs.apply_infra');
  });

  it('refuses to apply on anything but a push, as a property of the job itself', () => {
    // The second of two independent refusals, and the one that survives a wrong gate output.
    const condition = terraformApply.if.replace(/\s+/g, ' ');
    expect(condition).toContain("github.event_name == 'push'");
    expect(condition).toContain("needs.gate.outputs.iac == 'true'");
  });

  it('hardcodes iac=false on the dispatch branch of the surface filter', () => {
    // The first refusal. The dispatch branch must emit a literal false — not an input, not a variable —
    // and must not carry a DISPATCH_IAC env to read one from.
    const changes = step(gate, 'What did this release touch?');
    expect(changes.env.DISPATCH_IAC).toBeUndefined();
    expect(changes.run).toContain('echo "iac=false" >> "$GITHUB_OUTPUT"');
    // And `iac` may not be written from a dispatch-supplied value in either shape the input could take:
    // an expression interpolated straight into the script, or a job env var carrying one. `iac=$iac` on
    // the push branch is lowercase and stays legal — that one is computed from the surface diff, which is
    // the whole point of the filter. (The first draft of this line forbade `echo "iac=$` outright and
    // reddened on the push branch, which would have been a test demanding the filter stop filtering.)
    expect(changes.run).not.toMatch(/iac=\$\{\{/);
    expect(changes.run).not.toMatch(/iac=\$[A-Z_]+/);
  });

  it('still lets a dispatch publish the site, which is the rollback path that remains', () => {
    // The cost is bounded deliberately: the SITE rollback survives, only the INFRA one goes. If
    // this ever fails, the change removed more than it was scoped to remove.
    expect(triggers.workflow_dispatch.inputs.deploy_app.default).toBe(true);
    const changes = step(gate, 'What did this release touch?');
    expect(changes.env.DISPATCH_APP).toBe('${{ inputs.deploy_app }}');
  });
});

// The release credential (#783). A personal access token expired on a calendar and stopped `release`,
// and with it every deploy, for six days. The job now authenticates as a GitHub App whose token is
// minted per run. Each assertion below names one way to slide back: a step still reading the old
// secret, a write made with a credential the ruleset on `main` refuses, or the action on a moving tag.
describe('deploy.yml — the release job writes as the GitHub App, and only as it', () => {
  const mint = () => step(release, 'Mint the release App token');
  const APP_TOKEN = '${{ steps.app-token.outputs.token }}';

  it('mints the token from the two App secrets, narrowed to contents write, on a full-SHA pin', () => {
    const m = mint();
    expect(m.id).toBe('app-token');
    expect(m.uses).toMatch(/^actions\/create-github-app-token@[0-9a-f]{40}$/);
    expect(m.with['app-id']).toBe('${{ secrets.RELEASE_APP_ID }}');
    expect(m.with['private-key']).toBe('${{ secrets.RELEASE_APP_PRIVATE_KEY }}');
    expect(m.with['permission-contents']).toBe('write');
  });

  it('mints after the main-only refusal and before the checkout that uses the token', () => {
    const at = (name) => release.steps.indexOf(step(release, name));
    expect(at('Refuse to cut a version')).toBeLessThan(at('Mint the release App token'));
    expect(at('Mint the release App token')).toBeLessThan(at('Checkout'));
  });

  it('pushes, lists and creates releases with the App token in all three places', () => {
    expect(step(release, 'Checkout').with.token).toBe(APP_TOKEN);
    expect(step(release, 'Build categorized release notes').env.GH_TOKEN).toBe(APP_TOKEN);
    expect(step(release, 'Create GitHub Release').env.GH_TOKEN).toBe(APP_TOKEN);
  });

  it('carries no trace of the expired token and asks GITHUB_TOKEN for read only', () => {
    expect(source).not.toContain('VERSION_BUMP_TOKEN');
    expect(release.permissions).toEqual({ contents: 'read' });
  });
});

// The post-deploy smoke is sharded (#822), and the #669 spike moved to its own job to allow it. Each
// assertion names a way to lose a check while staying green:
//  - a shard list that drops a leg runs a third fewer smoke tests and reports success;
//  - a smoke step that passes a constant shard runs one third three times and two thirds never;
//  - a smoke that stops excluding the spike lets a NO-GO turn the site's red on an intact site;
//  - a spike job that can fail the run, or a report that reads the spike from `e2e`, where a matrix
//    job's outputs are whichever leg wrote last, makes the go/no-go line unreliable.
describe('deploy.yml — the post-deploy smoke is sharded and still runs every smoke test (#822)', () => {
  const e2e = workflow.jobs.e2e;
  const spike = workflow.jobs.spike;
  const report = workflow.jobs.report;
  const SHARD = /^([1-9]\d*)\/([1-9]\d*)$/;
  const shards = e2e.strategy?.matrix?.shard ?? [];

  it('lists exactly 1/N … N/N, with N equal to the number of legs and at least two legs', () => {
    expect(shards.length).toBeGreaterThanOrEqual(2);
    const parsed = shards.map((s) => SHARD.exec(String(s)));
    expect(parsed.every(Boolean), `malformed shard in ${JSON.stringify(shards)}`).toBe(true);
    expect([...new Set(parsed.map((m) => Number(m[2])))]).toEqual([shards.length]);
    const indices = parsed.map((m) => Number(m[1])).sort((a, b) => a - b);
    expect(indices).toEqual(Array.from({ length: shards.length }, (_, i) => i + 1));
  });

  it('does not cancel the other legs when one fails', () => {
    expect(e2e.strategy['fail-fast']).toBe(false);
  });

  it('passes each leg its own shard, and the smoke still excludes the spike', () => {
    const smoke = step(e2e, 'Smoke');
    expect(smoke.env?.SHARD).toBe('${{ matrix.shard }}');
    expect(smoke.run).toContain('--shard="$SHARD"');
    expect(smoke.run).toContain('--grep-invert @spike-669');
    expect(smoke.env?.E2E_ENV).toBe('production');
  });

  it('runs no spike inside the sharded job and exposes no output from it', () => {
    expect(e2e.steps.some((s) => s.run?.includes('--grep @spike-669'))).toBe(false);
    expect(e2e.outputs).toBeUndefined();
  });

  it('runs the spike in its own job that can never turn the run red', () => {
    expect(spike.strategy).toBeUndefined();
    expect(spike['continue-on-error']).toBe(true);
    const s = step(spike, 'Spike go/no-go');
    expect(s.id).toBe('spike');
    expect(s['continue-on-error']).toBe(true);
    expect(s.run).toContain('--grep @spike-669');
    expect(spike.outputs?.spike).toBe('${{ steps.spike.outcome }}');
  });

  it('starts the spike under the same condition and after the same jobs as the smoke', () => {
    expect(spike.needs).toEqual(e2e.needs);
    expect(spike.if).toBe(e2e.if);
  });

  it('reports the spike from its own job and the site from the smoke alone', () => {
    expect(report.needs).toEqual(expect.arrayContaining(['e2e', 'spike']));
    const run = report.steps.find((s) => s.env?.R_SPIKE);
    expect(run.env.R_SPIKE).toBe('${{ needs.spike.outputs.spike }}');
    expect(run.env.R_E2E).toBe('${{ needs.e2e.result }}');
  });
});

// The publish step's cache headers (#943). Two passes over dist/ that share a file fail in silence: the
// later sync skips a file just uploaded, and its header stays wrong. So the filter flags are read from
// the committed step and evaluated as the AWS CLI does: everything is included to start with, the LAST
// matching filter wins, `*` crosses `/`, patterns are rooted at the sync's own source, and `--delete`
// applies the same filters to the bucket's keys.
describe('deploy.yml — the S3 publish gives each file exactly one cache header (#943)', () => {
  const IMMUTABLE = 'public,max-age=31536000,immutable';
  const REVALIDATE = 'no-cache';
  const NO_STORE = 'no-cache,no-store,must-revalidate';
  const IMAGE = /\.(jpe?g|png|svg|webp)$/i;

  const globToRegExp = (glob) => {
    expect(glob, 'this model does not implement fnmatch bracket expressions').not.toMatch(/[[\]]/);
    const body = glob.replace(/[.+^${}()|\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.');
    return new RegExp(`^${body}$`, 's');
  };

  const parseSync = (command) => {
    const words = [...command.matchAll(/"([^"]*)"|(\S+)/g)].map((m) => m[1] ?? m[2]);
    expect(words.slice(0, 3), `not an s3 sync: ${command}`).toEqual(['aws', 's3', 'sync']);
    const [src, dst, ...flags] = words.slice(3);
    const sync = { src, dst, prefix: src.replace(/^dist\//, ''), filters: [], delete: false };
    for (let i = 0; i < flags.length; i += 1) {
      if (flags[i] === '--delete') sync.delete = true;
      else if (flags[i] === '--cache-control') sync.cacheControl = flags[(i += 1)];
      else if (flags[i] === '--include' || flags[i] === '--exclude') {
        const include = flags[i] === '--include';
        sync.filters.push({ include, pattern: globToRegExp(flags[(i += 1)]) });
      } else throw new Error(`a flag this model does not know, so it cannot vouch for the step: ${flags[i]}`);
    }
    return sync;
  };

  const syncs = step(workflow.jobs['deploy-app'], 'Publish to S3')
    .run.replace(/\\\n\s*/g, ' ')
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('#'))
    .map(parseSync);

  const covers = (sync, key) => {
    if (!key.startsWith(sync.prefix)) return false;
    const rel = key.slice(sync.prefix.length);
    return sync.filters.reduce((kept, f) => (f.pattern.test(rel) ? f.include : kept), true);
  };
  const headersFor = (key) => syncs.filter((s) => covers(s, key)).map((s) => s.cacheControl);

  const publicDir = resolve(import.meta.dirname, '../public');
  const publicFiles = readdirSync(publicDir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => relative(publicDir, join(entry.parentPath, entry.name)));
  // What the build adds to dist/, one extension the image pass names but public/ lacks today, and keys
  // that exist only in the bucket, which `--delete` has to prune.
  const builtAndStale = [
    'assets/x.png',
    'assets/index-abc123.js',
    'index.html',
    'pt/me/index.html',
    'cv.pdf',
    'robots.txt',
    'sitemap.xml',
    'photos/x.jpeg',
    'photos/x.webp',
    'favicon.svg',
    'removed/old.png',
    'assets/old-abc123.svg',
    'removed/index.html',
  ];

  const expected = (key) => {
    if (key.startsWith('assets/')) return IMMUTABLE;
    return IMAGE.test(key) ? REVALIDATE : NO_STORE;
  };

  it('has real images to check, so the table below is not empty', () => {
    const images = publicFiles.filter((f) => IMAGE.test(f));
    expect(images.filter((f) => f.endsWith('.jpg')).length).toBeGreaterThan(0);
    expect(images.filter((f) => f.endsWith('.png')).length).toBeGreaterThan(0);
  });

  it('puts every file in exactly one pass, with the header of its group', () => {
    const wrong = [...new Set([...publicFiles, ...builtAndStale])]
      .filter((key) => JSON.stringify(headersFor(key)) !== JSON.stringify([expected(key)]))
      .map((key) => `${key}: ${JSON.stringify(headersFor(key))}, expected ["${expected(key)}"]`);
    expect(wrong).toEqual([]);
  });

  it('prunes in every pass, each into the same tree it reads, so its filters bound the delete too', () => {
    expect(syncs).toHaveLength(3);
    for (const sync of syncs) {
      expect(sync.delete, `${sync.src} does not prune`).toBe(true);
      expect(sync.dst).toBe(`s3://$BUCKET/${sync.prefix}`);
      expect(sync.src).toBe(`dist/${sync.prefix}`);
    }
  });
});
