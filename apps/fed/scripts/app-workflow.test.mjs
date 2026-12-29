// Guards properties of `.github/workflows/app.yml`: that `npm-audit` is a gate rather than a
// decoration, that the aggregator's "what was verified" report does not lie about it, and (since #754,
// at the bottom of this file) that a push run on `main` is not cancelled by the `bump:` push after it.
//
// WHY A TEST AND NOT A COMMENT. `npm-audit` reported `skipped` on six consecutive `main` runs, including
// the merge base of the PR that finally surfaced a real advisory — every one a VERSION-only bump, which
// starts `npm-ci` but not `code`. Nothing was red, nothing was wrong, and the axis had not been measured
// in six runs. A path-filtered gate that was skipping is not a gate that was passing, and no other tool
// here can see the difference: actionlint validates SYNTAX and every regression below is valid YAML.
//
// The class is specific to THIS job. eslint, tsc, build-static and playwright all read files the PR
// changed, so gating them on changed paths is exactly right. `npm-audit`'s subject is the lockfile
// CROSSED WITH A LIVE ADVISORY DATABASE, and the second half moves with no commit at all.
//
// ─── WHY THE SECOND HALF IS DERIVED AND NOT ASSERTED ──────────────────────────────────────────────────
// The first version of this file hand-asserted which notices name `npm-audit`, and got one wrong: it
// claimed the root-brief-only branch was a shape where `npm-audit` does not run, and pinned that. It does
// run — the root brief (`CLAUDE.md` then, `AGENTS.md` since #721) is matched by the `citations` pattern `*.md` and was then the ONLY `harness` path not also
// covered by `test`, so that branch's whole domain was a shape where `citations` is true and `npm-ci`
// starts. (Since #715 the root brief is in no `harness` entry and that branch is gone; see below.) The green then DEFENDED the false sentence: mutating the workflow into the correct state went
// red, so the next person to fix the sentence would have hit a failing test and reverted.
//
// The lesson, which is why the shape of this file changed rather than one line of it: A MUTATION CHECK
// INHERITS THE BELIEFS OF WHOEVER WRITES THE MUTATIONS. Six mutations were run and all six went red as
// predicted; one was labelled "over-claim" on a premise nobody checked. So the notice assertions below
// no longer encode a belief about which jobs run — they COMPUTE it from the filter patterns and the job
// conditions in the file, and compare. A filter edit that changes what runs now reddens the notice that
// describes it.
//
// It reads the workflow from disk, like `deploy-workflow.test.mjs` reads deploy.yml (#205's pattern).
//
// ⚠️ IT ONLY RUNS BECAUSE `.github/workflows/app.yml` IS IN ITS OWN `test` FILTER — verified in the
// filter body below, not taken from a comment. A guard whose trigger is missing from the gate's filter is
// correct and never runs.
//
// WHAT IT STILL CANNOT ASSERT, so the green is not over-read: nothing here proves the job was ever
// DISPATCHED, and nothing proves an advisory against an untouched lockfile is seen at all — no run is
// scheduled. It pins the condition and the report, never the coverage.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import yaml from 'js-yaml';
import { describe, expect, it } from 'vitest';

const WORKFLOW_PATH = resolve(import.meta.dirname, '../../../.github/workflows/app.yml');
const workflow = yaml.load(readFileSync(WORKFLOW_PATH, 'utf8'));

const jobs = workflow.jobs;
const npmAudit = jobs['npm-audit'];
const npmCi = jobs['npm-ci'];

// `needs:` accepts a scalar or a sequence; normalise so an assertion cannot pass on the shape alone.
const needsOf = (job) =>
  Array.isArray(job.needs) ? job.needs : job.needs === undefined ? [] : [job.needs];

// The filters are a YAML document embedded as a string in the paths-filter step's `with.filters`. Found
// by inspecting the step rather than by index, so inserting a step above it does not silently misread.
const filterStep = jobs.changes.steps.find((s) => s.uses?.startsWith('dorny/paths-filter'));
const FILTERS = yaml.load(filterStep.with.filters);

// ─── the matcher ──────────────────────────────────────────────────────────────────────────────────────
// dorny/paths-filter matches with picomatch. picomatch is only a TRANSITIVE package here, and a gate that
// breaks when an unrelated dependency reshuffles its tree is a bad gate, so this implements the three
// pattern FORMS the filters actually use and REFUSES anything else (see the form assertion below) rather
// than guessing. Verified to agree with picomatch 4.0.4 on all 600 pattern x path pairs of this
// workflow's real patterns against a corpus including `appsx/y.ts` vs `apps/**`, bare `apps`, and nested
// `.md` vs `*.md`. If a filter ever gains a new form, the assertion below reddens instead of this
// matcher answering wrongly in silence.
const formOf = (pattern) => {
  if (pattern.endsWith('/**')) return 'prefix';
  if (pattern === '*.md') return 'rootmd';
  if (!pattern.includes('*')) return 'exact';
  return null;
};

const matches = (pattern, path) => {
  switch (formOf(pattern)) {
    case 'prefix': {
      const base = pattern.slice(0, -3);
      return path === base || path.startsWith(`${base}/`);
    }
    case 'rootmd':
      return !path.includes('/') && path.endsWith('.md');
    case 'exact':
      return path === pattern;
    default:
      throw new Error(`unrecognised pattern form: ${pattern}`);
  }
};

/** Which filter categories go true for a given set of changed files. */
const categoriesFor = (changedFiles) =>
  Object.fromEntries(
    Object.entries(FILTERS).map(([name, patterns]) => [
      name,
      patterns.some((pattern) => changedFiles.some((file) => matches(pattern, file))),
    ]),
  );

/**
 * Evaluate a job `if:` that is a pure OR-chain of `needs.changes.outputs.X == 'true'`.
 * THROWS on any other shape — a silent wrong answer here is the defect this file exists for, so an
 * unsupported condition must fail loudly rather than default to true or false.
 */
const TERM = /^needs\.changes\.outputs\.([A-Za-z_]\w*)\s*==\s*'true'$/;
const evalCondition = (expr, categories) => {
  if (expr === undefined) return true; // no `if:` — gated only by `needs:`
  const terms = expr.replace(/\s+/g, ' ').trim().split('||');
  return terms
    .map((raw) => {
      const m = TERM.exec(raw.trim());
      if (!m) throw new Error(`unsupported condition shape: ${expr}`);
      const name = m[1];
      // `any` is a composed output of the `changes` job, not a filter category — resolve it recursively
      // from that job's own `outputs` map so this parser never invents a value for it.
      if (!(name in categories)) {
        const composed = jobs.changes.outputs?.[name];
        if (composed === undefined) throw new Error(`unknown output: ${name}`);
        const inner = composed.replace(/^\s*\$\{\{\s*/, '').replace(/\s*\}\}\s*$/, '');
        return evalCondition(inner.replace(/steps\.filter\.outputs\./g, 'needs.changes.outputs.'), categories);
      }
      return categories[name];
    })
    .some(Boolean);
};

/** Does `job` run for these changed files? Walks `needs:` — a skipped dependency skips the dependent. */
const runs = (jobName, categories) => {
  const job = jobs[jobName];
  if (!evalCondition(job.if, categories)) return false;
  return needsOf(job).every((dep) => runs(dep, categories));
};

// ─── the report ladder ────────────────────────────────────────────────────────────────────────────────
const reportScript = jobs['build-test'].steps
  .map((s) => s.run)
  .filter(Boolean)
  .join('\n');

const noticeLines = reportScript.split('\n').filter((l) => l.includes('::notice::'));

const noticeFor = (marker) => {
  const found = noticeLines.filter((l) => l.includes(marker));
  expect(found, `no ::notice:: line containing "${marker}"`).toHaveLength(1);
  return found[0];
};

// One representative changed-file set per ladder branch. The category vector each produces is asserted
// below, so the mapping from shape to branch is checkable against the shell `if` ladder rather than
// taken on trust — and the branch-completeness assertion catches a sixth branch appearing.
const SHAPES = [
  { marker: 'citation-surface-only change', files: ['iac/main.tf'] },
  // `docs/adr/README.md`, NOT a `NNNN-….md` name: the ADR citation gate in this same suite reads any
  // `docs/adr/\d{4}-….md` string as a CITATION and fails when the record does not exist. A made-up
  // `0001-example.md` fixture here turned that gate red — correctly. This path matches `docs/adr/**`
  // for the filter, is a real file, and is invisible to that regex. Do not "simplify" it back.
  { marker: 'test-guard-source-only change', files: ['docs/adr/README.md'] },
  { marker: 'VERSION-only change', files: ['VERSION'] },
  { marker: 'no gated changes', files: ['LICENSE'] },
];

describe('app.yml — npm-audit is not gated on the diff', () => {
  it('carries no `if:` at all, so no path filter can make it inert', () => {
    // The exact regression this pins: `if: needs.changes.outputs.code == 'true'`, which produced six
    // unmeasured greens. Any `if:` here is either a narrowing of npm-ci's condition or a copy that drifts.
    expect(npmAudit.if).toBeUndefined();
  });

  it('depends on npm-ci and on nothing else, so "whenever the tree is installed" is stated once', () => {
    expect(needsOf(npmAudit)).toEqual(['npm-ci']);
  });

  it('is not reachable on strictly fewer triggers than the install it depends on', () => {
    expect(npmCi.if).toContain('needs.changes.outputs.test');
    expect(npmCi.if).toContain('needs.changes.outputs.version');
    expect(npmCi.if).toContain('needs.changes.outputs.citations');
    expect(npmAudit.if ?? null).toBeNull();
  });

  it('still runs the blocking audit command and still feeds the required check', () => {
    const runSteps = npmAudit.steps.map((s) => s.run).filter(Boolean);
    expect(runSteps).toContain('npm run audit');
    expect(needsOf(jobs['build-test'])).toContain('npm-audit');
  });

  it('has its own guard reachable — app.yml is in the `test` filter that gates vitest', () => {
    // Asserted against the filter body, not the header comment. Without this entry the whole file is
    // correct and never runs on its own trigger.
    expect(FILTERS.test).toContain('.github/workflows/app.yml');
    expect(runs('vitest', categoriesFor(['.github/workflows/app.yml']))).toBe(true);
  });
});

describe('app.yml — every filter pattern is a form the matcher below actually implements', () => {
  it('uses only prefix / rootmd / exact forms', () => {
    // If this reddens, DO NOT relax it: teach `matches()` the new form and re-verify it against
    // picomatch first. A matcher that silently mishandles a form makes every derivation below wrong.
    const unknown = Object.entries(FILTERS).flatMap(([cat, patterns]) =>
      patterns.filter((p) => formOf(p) === null).map((p) => `${cat}: ${p}`),
    );
    expect(unknown).toEqual([]);
  });

  it('places AGENTS.md in `citations` and in no other category', () => {
    // This is the fact the first version of this file got wrong. Derived, so it cannot go stale silently.
    // Until #715 AGENTS.md was also a `harness` path: the drift checker read its `roster:dispatch` fence.
    // The fence and that leg left together, so the root brief is a citation surface and nothing else.
    const cats = categoriesFor(['AGENTS.md']);
    expect(cats).toEqual({
      code: false,
      test: false,
      harness: false,
      version: false,
      citations: true,
    });
  });

  it('keeps every `harness` path inside `test`, so no harness-only notice branch is needed', () => {
    // Computed rather than reasoned about. If a future `harness` entry lands outside `test`, a
    // harness-only change gains a domain of its own and the report ladder needs a branch for it again
    // (one existed for AGENTS.md until #715) — this is what will say so.
    const outsideTest = FILTERS.harness.filter(
      (p) => !FILTERS.test.some((t) => matches(t, p)),
    );
    expect(outsideTest).toEqual([]);
  });
});

describe('app.yml — the report never claims npm-audit ran where it did not, or the reverse', () => {
  it('knows every branch of the ladder, in both directions, with no count to keep in sync', () => {
    // Guards the guard, and deliberately NOT by counting: the first version of this assertion asserted
    // `SHAPES.length + 2` and was wrong, because "the app gate ran" has two variants. A literal total is
    // one more belief to hold, which is the defect this whole file was rewritten to stop encoding.
    //
    // The property instead is a PARTITION: every ::notice:: is either one of the mapped shapes, the
    // job-failed line, or a gate-ran summary — and every mapped shape is present. A branch added without
    // a SHAPES entry fails the first half; a branch deleted fails the second.
    const unmapped = noticeLines.filter(
      (l) =>
        !SHAPES.some((s) => l.includes(s.marker)) &&
        !l.includes('did NOT complete') &&
        !l.includes('the app gate ran'),
    );
    expect(unmapped).toEqual([]);
    for (const { marker } of SHAPES) expect(noticeFor(marker)).toContain('::notice::');
  });

  it.each(SHAPES)('agrees with what actually runs on $marker', ({ marker, files }) => {
    const categories = categoriesFor(files);
    const auditRuns = runs('npm-audit', categories);
    const notice = noticeFor(marker);
    // The whole property, in one line, with no belief about which side it lands on.
    expect(notice.includes('npm-audit')).toBe(auditRuns);
  });

  it('reports an AGENTS.md-only change as the citation-surface change it is', () => {
    // The shape the removed AGENTS.md-only branch used to name (#715). Derived: `citations` starts
    // npm-ci, npm-audit and vitest (the ADR citation gate); harness-drift no longer runs on it.
    const categories = categoriesFor(['AGENTS.md']);
    expect(runs('vitest', categories)).toBe(true);
    expect(runs('npm-audit', categories)).toBe(true);
    expect(runs('harness-drift', categories)).toBe(false);
    const notice = noticeFor('citation-surface-only change');
    expect(notice).toContain('npm-audit');
    expect(notice).toContain('vitest');
    expect(notice).toContain('root *.md');
  });

  it('starts npm-ci and vitest on a change to `.claude/settings.json` alone (#909)', () => {
    // Nothing else starts them for `.claude/`: remote-control-scope.test.ts reads that file, and the ADR
    // citation gate scans the directory, resolving all but its METHOD_OWNED_FILES.
    const categories = categoriesFor(['.claude/settings.json']);
    expect(runs('npm-ci', categories)).toBe(true);
    expect(runs('vitest', categories)).toBe(true);
  });

  it('starts neither npm-ci nor vitest on a change outside every category (#909)', () => {
    const categories = categoriesFor(['LICENSE']);
    expect(Object.values(categories).every((hit) => !hit)).toBe(true);
    expect(runs('npm-ci', categories)).toBe(false);
    expect(runs('vitest', categories)).toBe(false);
  });

  it('does NOT name npm-audit where npm-ci is genuinely skipped', () => {
    // The `no gated changes` branch requires every category false, so npm-ci really is skipped. This half
    // of the original pair was correct and is unchanged.
    expect(runs('npm-audit', categoriesFor(['LICENSE']))).toBe(false);
    expect(noticeFor('no gated changes')).not.toContain('npm-audit');
  });
});

// ─── the critical path (#822): playwright is sharded, build-static no longer waits for npm-ci ─────────
// Two edits shortened the one chain that sets the PR's wall-clock. Each removes a wait, and each has a
// way to remove a CHECK instead while staying green, which is what these cases pin:
//
//  - a shard list that drops a leg (`[1/3, 2/3]`) runs a third fewer tests and reports success;
//  - an E2E step that stops passing the shard runs the whole suite on every leg (slower, not wrong), and
//    one that passes a constant runs one shard three times and two not at all (wrong, and green);
//  - build-static outrunning npm-ci is only safe while npm-ci still runs wherever build-static does and
//    still feeds the required check.
const playwright = jobs.playwright;
const SHARD = /^([1-9]\d*)\/([1-9]\d*)$/;

describe('app.yml — playwright shards cover the whole suite (#822)', () => {
  const shards = playwright.strategy?.matrix?.shard ?? [];

  it('declares a shard matrix of at least two legs', () => {
    expect(Array.isArray(shards)).toBe(true);
    expect(shards.length).toBeGreaterThanOrEqual(2);
  });

  it('lists exactly 1/N … N/N, with N equal to the number of legs', () => {
    const parsed = shards.map((s) => SHARD.exec(String(s)));
    expect(parsed.every(Boolean), `malformed shard in ${JSON.stringify(shards)}`).toBe(true);
    const totals = new Set(parsed.map((m) => Number(m[2])));
    expect([...totals]).toEqual([shards.length]);
    const indices = parsed.map((m) => Number(m[1])).sort((a, b) => a - b);
    expect(indices).toEqual(Array.from({ length: shards.length }, (_, i) => i + 1));
  });

  it('does not cancel the other legs when one fails', () => {
    expect(playwright.strategy['fail-fast']).toBe(false);
  });

  it('passes each leg its own matrix value to the E2E command', () => {
    const e2e = playwright.steps.filter((s) => s.run?.includes('e2e:local:built'));
    expect(e2e).toHaveLength(1);
    expect(e2e[0].env?.SHARD).toBe('${{ matrix.shard }}');
    expect(e2e[0].run).toContain('--shard="$SHARD"');
  });

  it('is still a dependency of the required check under the same job id', () => {
    expect(needsOf(jobs['build-test'])).toContain('playwright');
    expect(jobs['build-test'].if).toBe('always()');
  });
});

describe('app.yml — build-static starts without npm-ci, and loses no check by it (#822)', () => {
  it('needs only `changes`', () => {
    expect(needsOf(jobs['build-static'])).toEqual(['changes']);
  });

  it('npm-ci still runs on every shape where build-static runs', () => {
    // The count of shapes where build-static runs is asserted too: an implication checked over shapes
    // on which its premise is never true passes while checking nothing.
    let exercised = 0;
    for (const { marker, files } of [
      ...SHAPES,
      { marker: 'full app change', files: ['apps/fed/src/main.tsx'] },
    ]) {
      const categories = categoriesFor(files);
      if (!runs('build-static', categories)) continue;
      exercised += 1;
      expect(runs('npm-ci', categories), marker).toBe(true);
    }
    expect(exercised).toBeGreaterThanOrEqual(2);
  });

  it('npm-ci still feeds the required check', () => {
    expect(needsOf(jobs['build-test'])).toContain('npm-ci');
  });
});

// ─── the published claim about this workflow's TRIGGERS ───────────────────────────────────────────────
// /architecture publishes, in both editions, that the manifest-to-plugin leg of `harness-drift` has NO
// TRIGGER OF ITS OWN. That sentence is not a description of intent — it is true only while this file
// declares no `schedule:`, and it becomes false the moment one is added, in the direction that is hardest
// to notice: the page would be UNDERSTATING the guarantee, which reads as modesty rather than as an error.
//
// The claim replaced "the check arrives late" (#611), which overstated in the other direction. Six days
// passed between the eighth persona landing in the plugin and this job first running, on an unrelated PR
// that happened to touch CLAUDE.md. "Late" implies arrival; nothing here arrives on its own.
//
// WHY BOTH ARMS. An absence assertion whose subject has been deleted goes on passing while guarding
// nothing — the exact shape this repo's own standards name. So the first arm pins that the page still
// MAKES the claim, and only then does the second arm pin the fact the claim rests on. Delete the sentence
// and the first arm reddens; add a schedule and the second does.
//
// The phrase pinned is short and distinctive rather than a whole paragraph, so ordinary copy editing
// around it does not redden this by accident — the same reason the components guard matches by name
// instead of widening what counts as drawn.
//
// WHAT THIS STILL CANNOT ASSERT: nothing here proves the page's claim is TRUE of any other leg, and
// nothing proves the job was ever dispatched. It pins one coupling between one sentence and one trigger.
const ARCHITECTURE = {
  en: {
    path: resolve(import.meta.dirname, '../src/content/architecture.en.md'),
    claim: 'no trigger of its own',
  },
  pt: {
    path: resolve(import.meta.dirname, '../src/content/architecture.pt.md'),
    claim: 'não tem gatilho próprio',
  },
};

// BOTH SIDES ARE NORMALIZED, and the needle as well as the haystack. The PT claim carries two
// combining accents, and an NFD-normalized save of that edition — which macOS tooling produces
// without being asked — makes a raw comparison fail while the sentence sits plainly in the diff.
// The red that produces says "the page stopped making the claim", which is the one message this
// arm must never send falsely: it would send a reader to restore a sentence that was never
// removed. The needle is normalized too because THIS file can be saved NFD as easily as the
// content can, and a fix that only normalized one side would swap which save breaks it.
//
// It does NOT weaken the deletion check: normalization maps both encodings onto one form, so a
// genuinely removed sentence is still absent from the normalized haystack. Calibrated in both
// directions (#611) — the arm still reddens when the claim is deleted, and stays green against an
// NFD copy of the same sentence.
const readNfc = (path) => readFileSync(path, 'utf8').normalize('NFC');

describe('app.yml — the triggers still match what /architecture publishes about them', () => {
  it('is reading real editions, not two empty strings', () => {
    for (const { path } of Object.values(ARCHITECTURE)) {
      expect(readNfc(path).length).toBeGreaterThan(5000);
    }
  });

  it('has both editions still making the no-trigger-of-its-own claim', () => {
    for (const [locale, { path, claim }] of Object.entries(ARCHITECTURE)) {
      expect(readNfc(path), locale).toContain(claim.normalize('NFC'));
    }
  });

  it('declares no `schedule:` trigger, which is the fact that claim rests on', () => {
    expect(Object.keys(workflow.on)).not.toContain('schedule');
  });
});

// ─── concurrency: a merge run on `main` survives the `bump:` push that follows it (#754) ──────────────
// From 2026-07-31 SonarCloud recorded no analysis of `main`: every merge's push run shared one group with
// deploy's `bump:` push 15-20 s later and was cancelled by it, and the bump run (VERSION only) skips
// `sonarqube-scan`. These cases EVALUATE the two expressions for concrete events rather than pinning their
// spelling, so an equivalent rewrite stays green and a regression to a shared, cancelling group goes red.
//
// The evaluator covers exactly the subset GitHub expressions use here: string literals, dotted context
// paths, `==` / `!=`, `&&` / `||` (which return an operand, as in Actions), and parentheses. Anything else
// throws, so a future expression outside that subset fails loudly instead of being misread.
const evaluateBody = (source, body, context) => {
  const tokens = body.match(/'[^']*'|[A-Za-z_][\w.-]*|==|!=|&&|\|\||[()]|\S/g) ?? [];
  let position = 0;
  const peek = () => tokens[position];
  const next = () => tokens[position++];
  const primary = () => {
    const token = next();
    if (token === '(') {
      const value = or();
      if (next() !== ')') throw new Error(`unbalanced parenthesis in ${source}`);
      return value;
    }
    if (token?.startsWith("'")) return token.slice(1, -1);
    if (token === 'true' || token === 'false') return token === 'true';
    if (/^[A-Za-z_]/.test(token ?? '')) {
      return token.split('.').reduce((object, key) => object?.[key], context) ?? '';
    }
    throw new Error(`unsupported token ${token} in ${source}`);
  };
  const equality = () => {
    let left = primary();
    while (peek() === '==' || peek() === '!=') {
      const operator = next();
      const right = primary();
      left = operator === '==' ? left === right : left !== right;
    }
    return left;
  };
  const and = () => {
    let left = equality();
    while (peek() === '&&') {
      next();
      const right = equality();
      left = left ? right : left;
    }
    return left;
  };
  const or = () => {
    let left = and();
    while (peek() === '||') {
      next();
      const right = and();
      left = left || right;
    }
    return left;
  };
  const value = or();
  if (position !== tokens.length) throw new Error(`trailing tokens in ${source}`);
  return value;
};

// A value that is ONE expression keeps its type (`cancel-in-progress` becomes a boolean); a value with
// literal text around expressions is interpolated into a string, as Actions does for `group: app-${{ … }}`.
const evaluateExpression = (source, context) => {
  if (typeof source !== 'string') return source; // a YAML literal such as `true` is already a value
  const text = source.trim();
  const whole = /^\$\{\{([^}]*)\}\}$/.exec(text);
  if (whole) return evaluateBody(source, whole[1], context);
  return text.replace(/\$\{\{([^}]*)\}\}/g, (_, body) => String(evaluateBody(source, body, context)));
};

const concurrencyFor = (github) => ({
  group: evaluateExpression(workflow.concurrency.group, { github }),
  cancel: evaluateExpression(workflow.concurrency['cancel-in-progress'], { github }),
});

const MAIN = 'refs/heads/main';
const mergePush = { event_name: 'push', ref: MAIN, sha: 'a'.repeat(40) };
const bumpPush = { event_name: 'push', ref: MAIN, sha: 'b'.repeat(40) };
const prRun = (sha) => ({ event_name: 'pull_request', ref: 'refs/pull/754/merge', sha });

describe('app.yml concurrency (#754)', () => {
  it('puts the merge push and the bump push that follows it in DIFFERENT groups', () => {
    expect(concurrencyFor(mergePush).group).not.toBe(concurrencyFor(bumpPush).group);
  });

  it('never cancels a push run on main', () => {
    expect(concurrencyFor(mergePush).cancel).toBe(false);
    expect(concurrencyFor(bumpPush).cancel).toBe(false);
  });

  it('still cancels a superseded pull-request run: same group, cancel-in-progress true', () => {
    const first = concurrencyFor(prRun('c'.repeat(40)));
    const second = concurrencyFor(prRun('d'.repeat(40)));
    expect(second.group).toBe(first.group);
    expect(second.cancel).toBe(true);
  });

  it('keeps pull-request groups per ref, so two pull requests do not cancel each other', () => {
    const other = { ...prRun('c'.repeat(40)), ref: 'refs/pull/755/merge' };
    expect(concurrencyFor(other).group).not.toBe(concurrencyFor(prRun('c'.repeat(40))).group);
  });
});
