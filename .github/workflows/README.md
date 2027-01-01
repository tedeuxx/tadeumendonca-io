# CI/CD — the design

**Status: built.** The YAML in this directory implements this document, and the YAML is now the source
of truth — this file describes it. Four points where the design did not survive contact with the build
are recorded in *[Where the drawing was wrong](#where-the-drawing-was-wrong)* at the bottom; the
original claims are left standing there rather than edited out.

~~**One thing is not done and cannot be done from here: branch protection still requires the job name
`plan`, which no longer exists.**~~ **Struck (#783): it was done.** The owner's read of the classic
protection on 2026-10-31 listed `terraform-plan`, not `plan`, and `main` is now governed by a
repository ruleset instead. See *[Rules the design has to obey](#rules-the-design-has-to-obey)*.

`app`, `iac` and `github` gate the merge with required checks, and `brief` checks `AGENTS.md` without
being required. `deploy` publishes. `claude` answers mentions and `video` is dispatched by hand.
**Jobs are named after the command they run**,
in kebab-case; a job that runs a pipeline of several commands is named after the script instead.

```mermaid
flowchart TD
    A["push to a feature branch"] -->|"nothing runs"| A2(["no workflow"])
    A --> B["open a PR to main"]

    B --> CH["changes<br/><i>paths-filter · no credentials</i>"]

    subgraph appwf["app"]
        NC["npm-ci"]
        NC --> NA["npm-audit"]
        NC --> ES["eslint"]
        NC --> TS["tsc"]
        NC --> VI["vitest"]
        BS["build-static<br/><i>tsc · vite · sitemap · prerender</i>"]
        BS --> PW["playwright × 3 shards<br/><i>vs a preview, on the runner</i>"]
        VI --> SQ["sonarqube-scan"]
        HD["harness-drift<br/><i>2nd checkout: the plugin repo · tokenless</i>"]
        NA --> GATE["<b>build-test</b><br/><i>aggregator</i>"]
        ES --> GATE
        TS --> GATE
        VI --> GATE
        PW --> GATE
        HD --> GATE
        SQ --> GATE
    end

    subgraph iacwf["iac"]
        CK["checkov<br/><i>no credentials</i>"]
        TF["terraform-fmt<br/><i>no credentials</i>"]
        CK --> TP["<b>terraform-plan</b><br/><i>init · validate · plan · OIDC</i>"]
        TF --> TP
    end

    subgraph ghwf["github"]
        AL["<b>actionlint</b> + shellcheck"]
    end

    CH -->|"test · version · citations filters"| NC
    CH -->|"code · version filters — does not wait for npm-ci"| BS
    CH -->|"harness filter — but its real trigger is a merge in the plugin repo"| HD
    CH -->|"iac filter"| CK
    CH -->|"iac filter"| TF
    CH -->|".github/**"| AL

    GATE --> GO["the owner's go<br/><i>an instruction · no ruleset holds it</i>"]
    TP --> GO
    AL --> GO
    GO --> M["merge to main"]

    subgraph deploywf["deploy — push to main, skips its own bump: commit"]
        RE["release<br/><i>bump-my-version · tag · GitHub Release</i>"]
        RE --> DG["gate<br/><i>no credentials</i>"]
        DG -->|"iac/** · deploy.yml"| TA["terraform-apply<br/><i>+ verify every live function</i>"]
        DG -->|"app surface"| DA["deploy-app<br/><i>build-static · s3 sync · invalidation</i>"]
        TA -.->|"blocks only if it RAN and failed"| DA
        TA --> E2["e2e × 3 shards vs the live apex<br/><i>site smoke</i>"]
        DA --> E2
        TA --> SP["spike<br/><i>#669 go/no-go · never turns the run red</i>"]
        DA --> SP
        E2 --> RP["report<br/><i>the three-case notice</i>"]
        SP --> RP
    end

    M --> RE
    RP --> LIVE(["verified live"])

    style A2 stroke-dasharray: 5 5
    style GATE stroke-width:3px
    style TP stroke-width:3px
    style AL stroke-width:3px
    style GO stroke-width:3px
    style M stroke-width:3px
    style LIVE stroke-width:3px
    style E2 stroke-width:3px
```

**Every merge into `main` waits for the owner's go, whatever it changes** ([`AGENTS.md`](../../AGENTS.md), *Merge
classes*). It is an instruction: the ruleset asks for the three checks and no approval.

**Diagram corrected (#941).** It drew `build-static` → `sonarqube-scan`, but the scan needs `vitest` only. It
labelled `npm-ci` and `harness-drift` with `apps/**`, but each has its own filters (the table under *Per-job path
filters*). And it went from the checks to the merge without the owner's go. The filter names on the edges are the
ones in `app.yml` and `iac.yml`.

---

## The workflows

**`app`, `iac` and `github` are named after the top-level directory each one gates**, so the name says
what it guards rather than what it does to it.

| workflow | gates | required check |
|---|---|---|
| `app` | `apps/**` | `build-test` |
| `iac` | `iac/**` | `terraform-plan` |
| `github` | `.github/**` | `actionlint` |
| `deploy` | — publishes | none — it *is* the change |
| `brief` | `AGENTS.md`, the other root brief names and `scripts/**` | none — not a required check |
| `claude` | — answers a `@claude` mention in an issue or pull request | none |
| `video` | — dispatched by hand | none |

`app`, `iac`, `github` and `brief` start on every pull request and apply their path filters inside the job,
because a workflow-level path filter cannot be a required check.

`github` also covers `dependabot.yml`, which nothing validated before — but only as far as it honestly
can. Its filter is `.github/**` rather than `.github/workflows/**`, so a dependabot.yml edit now
triggers the gate, and the gate parses the file as YAML. actionlint knows nothing about dependabot's
schema, so a wrong `package-ecosystem` still gets through. The job's `::notice::` says "syntax only,
not schema-validated" for that reason — a check that overstates its reach is the defect this whole
notice convention exists to remove.

### Beside the gates: `video`, dispatched by hand (#821)

**`video` gates nothing and runs on no event but `workflow_dispatch`.** It renders one piece's six short
videos with narration in a clone of the owner's voice and uploads them as a run artifact (7 days); it
commits, publishes and posts nothing. Every run spends against a paid plan, which is why the only
trigger is a person: the owner dispatches it from the Actions tab with the article key, and the
workstation deny floor refuses `gh workflow run` to agents.

- **One job, `gen-video`**, named after the script, in the `narration` environment. **That environment
  does not exist yet.** The intended configuration, which the owner sets up before he adds the secret,
  is deployment branches `main` only, plus a required reviewer if he wants one (the tech-lead intake's
  proposal on #821, not an owner ruling). Until the secret exists, every run stops at the first step.
  `permissions: contents: read`, nothing else; a `narration`
  concurrency group that queues a second dispatch instead of cancelling the first.
- **The credential reaches one step**, the render. A first step refuses the run, before anything is
  installed, when the `ELEVENLABS_API_TOKEN` secret or the `ELEVENLABS_VOICE_ID` variable is missing.
- **The USD 10/month ceiling is enforced inside the render step**, before any paid call
  (`apps/fed/scripts/narration.mjs`, ADR-0005, *Narration in a clone of the owner's voice*), and the
  spend figures go to the run summary.
- **It installs ffmpeg itself** from the distribution's package, rather than trusting the image.
- **A `dry-run` input** (boolean, default `false`) renders with a silent stand-in track instead of the
  cloned voice. On a dry run, the credential guard and the paid render step are skipped. The dry-run
  step maps no secret and no voice variable, so the token is never read and nothing is spent;
  `narration.test.mjs` asserts this. The owner dispatches a dry run on `main` after merge, before any
  paid run ([his decision on #821](https://github.com/tedeuxx/tadeumendonca-io/issues/821#issuecomment-7440814905)).
  A dispatch creates the `narration` environment if it does not exist, unprotected, so the environment
  is set up first.
- **It is not a merge-request workflow**, so the rule that every PR workflow runs and reports does not
  apply, and it is in no required check. What guards the file on a PR is `app`'s `vitest`, which reads it
  (`narration.test.mjs`; `.github/workflows/video.yml` is in `app`'s `test` filter for that reason), and
  `github`'s actionlint.

---

## Job naming

**A job that runs one tool is named after the tool. A job that runs a pipeline is named after the
script.** Two jobs are named after their outcome instead, and both are aggregators rather than
commands:

- **`build-static`** runs `tsc --noEmit && vite build && gen-sitemap && prerender` — four commands.
  `vite-build` would name a quarter of it and hide the part that matters most: the prerender launches
  Chromium and snapshots every route, which is what puts the OG tags in the served HTML.
- **`build-test`** is the aggregator, and its name is **fixed by the ruleset on `main`** (below).
- **`release`** bumps with `bump-my-version`, tags, and publishes the GitHub Release — three things,
  and the Release is the one the site's footer links to. The tool is in the node description so the
  graph shows both. It does all three as a GitHub App, the one actor the ruleset lets push to `main`
  (below).

---

## Why the `iac` jobs split where they do

**The cut is credentials, not commands.**

| step | needs `init`? | needs AWS credentials? |
|---|---|---|
| `checkov` | no | **no** |
| `terraform fmt -check` | no | **no** |
| `terraform validate` | yes | yes — `init` talks to Terraform Cloud |
| `terraform plan` | yes | yes — OIDC; the plan refreshes data sources |

**`checkov` and `terraform-fmt` become their own jobs and that is pure gain.** Neither touches AWS,
neither needs `init`, both fail in seconds. Today they sit behind a job carrying `id-token: write`;
split out, **fewer jobs hold a credential**, which is the direction the repo's least-privilege floor
points.

**`validate` stays inside `terraform-plan`.** Splitting it would run `init` twice — two provider
downloads, two Terraform Cloud round-trips — and put a credential in a second job, undoing the gain
above. `plan` already validates; a separate job buys a clearer error message and pays for it twice.
`terraform-plan` is therefore the only job in `iac` that holds an AWS token.

---

## Per-job path filters

Every job filters on changed files. **The criterion is what the job consumes, not where the files
live** — a filter is an assertion that the skipped job's outcome *cannot* change, and directories do
not prove that.

| job | runs when these change |
|---|---|
| `npm-ci`, `npm-audit` | any of the `test`, `version` and `citations` filters, that is, every path in the `eslint`, `vitest` and `build-static` rows |
| `eslint`, `tsc` | `apps/**` (**including `e2e/**`**), `packages/shared/**`, `iac/cloudfront-functions/**`, `tsconfig.base.json`, `package.json`, `app.yml` |
| `vitest`, `sonarqube-scan` | the above + `vitest.config.ts`, `sonar-project.properties`, **`docs/adr/**`**, and the files a script test reads: `deploy.yml`, `iac.yml`, `video.yml`, `iac/env/**`, `docs/iac-plan-*.json`, `docs/iac-deploy-trust.json` |
| `vitest` only (the `citations` filter, for the ADR citation gate) | `docs/**`, `iac/**`, `.github/**`, **`.claude/**`**, root `*.md` |
| `build-static` | the `eslint` row + **`VERSION`** |
| `playwright` | the same as `build-static` — **never only when `e2e/**` changes**, because it drives the build |
| `harness-drift` | the `harness` filter — but see below: its real trigger is **in another repository** |
| `checkov`, `terraform-fmt`, `terraform-plan` | `iac/**` — **all of it, `cloudfront-functions/` included** — plus `iac.yml` and `deploy.yml` |
| `terraform-apply` | `iac/**` and `deploy.yml`, on a push to `main` |
| `actionlint` | `.github/**` |

*Corrected (#941): the table had no row for `npm-ci` and `npm-audit`, and the `eslint` row left out
`iac/cloudfront-functions/**` and `app.yml`, both in the `code` filter.*

**Four entries carry the whole rule, and they are the same rule four times: a gate belongs to what a
file IS, not to the directory it sits in** (ADR-0003, *CI gates on the pull request*). *It said three until 2026-08-05;
`CLAUDE.md` is the fourth, and the count is kept as a count rather than softened to "several" because a
number is the thing a reader can check against the filter.*

`iac/cloudfront-functions/**` belongs to the **app** gate: it is IaC by path but JavaScript with
behaviour, and `terraform-plan` validates Terraform, not behaviour. Filter it as infra *only* and the
only gate that exercises it never runs. It is in `app`'s `code` filter for exactly that reason —
`apps/fed/scripts/spa-rewrite.test.mjs` reads `../../../iac/cloudfront-functions/spa-rewrite.js`
directly.

**But it stays in the `iac` filter too, and the original draft of this document was wrong to remove it
there.** `iac/frontend.tf` line 27 is `code = file("${path.module}/cloudfront-functions/spa-rewrite.js")`,
so an edit to that file *is* a Terraform diff. Excluding it from `terraform-plan` and `terraform-apply`
would mean an edge-function change is planned by nothing and applied by nothing: it merges green and
never reaches the edge, with no signal anywhere. The two gates make two **different** claims about the
same file — `app` proves the rewrite logic is correct, `iac` proves the edge is actually running it —
and both are required. Belonging to one gate was never the same as being excluded from the other.

`VERSION` belongs to **`build-static`**: `apps/fed/src/lib/version.ts` imports it as a build input and
the footer renders it. Filter it out and an edit to it changes what a reader sees with no gate run.
It is in `app`'s filter as its own `version` key, so a VERSION-only change rebuilds and re-runs
Playwright while `eslint`/`tsc`/`vitest`/`sonarqube-scan` — which have nothing to look at — stay
skipped. **It is deliberately absent from `deploy`'s gate**, for a measured reason: see below.

`docs/adr/**` belongs to the **app** gate because it is the **authored source of a published artifact**:
`apps/fed/scripts/gen-adrs.mjs` compiles the decision library into a committed
`src/content/generated/adrs.json`, `/architecture` renders it, and `adr-source.test.mjs` fails when the
two separate. Every other generated artifact here reads from `apps/fed/src/content/`, so its guard is
self-triggering and nobody had to think about this before; this is the first whose source lives outside
`apps/**`. Without the entry the guard is correct and **never runs on its own trigger** — an ADR-only PR
skips `vitest`, `build-test` reports *"nothing was verified"* and passes, and the page's own claim that
a decision added or re-statused turns the build red is false. The red would instead surface on the next
unrelated PR touching `apps/**`, landing on an author who did not cause it.

**And it is deliberately NOT in `deploy`'s gate — for a different reason from `VERSION`'s, which is
credentials rather than noise.** `app.yml` declares `contents: read` and holds `id-token: write` nowhere,
so widening *its* filter costs runner minutes. `deploy.yml`'s gate outputs are the predicate deciding
whether a **credentialed** job runs: `app` gates `deploy-app` (the deploy role), `iac` gates
`terraform-apply` (the infra role, strictly more powerful). Two edits that look identical; only one
widens the credential surface — ADR-0013's OIDC decision applied to a filter. Nothing is lost: an ADR-only PR reddens
here, the author regenerates, and the PR then touches `apps/fed/`, which the deploy pathspec already
matches.

`CLAUDE.md` is the **fourth instance, and it arrived with #353** — the same rule again, and the reason
it is spelled out rather than folded into the paragraph above is that its guarded claim is of a
different kind. The file carries a `roster:dispatch` fence naming the subagents an agent may invoke, and
`check-harness-drift.mjs` compares that fence to the plugin's `agents/` in both directions. What makes
it worth a filter entry is what the sentence does when it goes stale: it **routes a decision to a
subagent**, so a retired name does not merely mislead — it errors. It did, for a day.

Without the entry, the same failure as `docs/adr/**`: a `CLAUDE.md`-only PR skips `vitest`, the guard
never runs on its own trigger, and the red lands later on an unrelated author. **Not** in `deploy`'s
gate, for the credential reason above and one more — `CLAUDE.md` ships no served byte, so a deploy
triggered by it would republish nothing.

**Amended 2026-10-11 (#721): the root `CLAUDE.md` is deleted, and the fence, the filter entry and every
claim above now belong to `AGENTS.md`, the single root brief.** Read `CLAUDE.md` in this section and in
the #353 amendment below as the file that carried the fence until then; the rule and the cost are
unchanged, only the filename moved.

**Amended 2026-10-13 (#715): the fence is gone, and so is this filter entry.** The working method —
agents, skills and commands — comes from the workstation (mhw) since #723, so the plugin is no longer
the source of the roster this repository dispatches. The `roster:dispatch` fence left `AGENTS.md`, the
checker's roster leg left `check-harness-drift.mjs`, and `AGENTS.md` left the `harness` filter. It is
still gated, by `citations` (root `*.md`), which runs the ADR citation gate. The fourth instance above is
therefore history: the rule it illustrated stands, and this file no longer has a path that exercises it.

Its blind spot belongs here rather than only in the code: the check reads **only between the markers**.
A routing sentence in prose elsewhere in the file is invisible to it, which means it would not have
caught #353 in the form #353 took. The fence is what buys exactness over the file's deliberate history
of retired names; the price is that it guards a *shape*.

**The app jobs' filter sets overlap almost entirely.** Splitting the app gate into jobs therefore
buys little in *filtering* — the value is parallelism and a readable graph, and it should be argued
on that alone.

### `harness-drift` — ~~the one job that reads another repository~~ the one that reads it **without a credential**

`/architecture` publishes an inventory of the dev-loop harness (personas, hooks, skills, commands), and
its source of truth is **`tedeuxx/phw`**, not this repo (#884; it was `tadeumendonca-skills` until 2026-12-27). The pattern is the ADR index's, one
repository further out: a committed manifest under `apps/fed/src/content/generated/` is what the build
reads, and this job is the only place that manifest is compared against the live plugin tree — three
ways, `missing` · `orphaned` · `changed` (ADR-0043).

**It takes a second `actions/checkout`, and that is a security statement rather than a convenience.** The
plugin is a **public** repository, so the checkout carries **no token, no secret and no `id-token`**. This
job widens no credential surface — and nothing about it goes near `deploy`'s gate filter, whose outputs
decide whether an OIDC-credentialed job runs. The manifest lives under `apps/fed/`, which the `code`
filter already matches, so a regeneration is gated by the ordinary path ~~and needs no new entry anywhere~~
**(struck, #941: the manifest is also an entry of the job's own `harness` filter)**.

~~**and that is the property that makes a cross-repo read acceptable here at all.**~~ **Struck 2026-08-04
(#345).** There are now **two** jobs that read the plugin repo, and the second one — `deploy`'s
`deploy-app`, resolving the plugin's version for the `/portfolio` card — **does** hold `id-token: write`.
So "no credential" stopped being the property that licenses a cross-repo read here; it is still true of
*this* job and is why this one needed no further argument. What licenses the other one is **placement**:
the checkout runs before `Configure AWS credentials (OIDC)` and deletes the tree on every exit, so the
foreign tree and the AWS role never coexist in the job (ADR-0043's 2026-08-04 amendment, Decision 5).

Stated here rather than only there because this heading is where a reader comes to ask *"does anything
read another repo?"*, and the answer stopped being "one job, uncredentialed" the moment the second one
shipped. The honest form of the mitigation is also narrower than it first reads: foreign content and the
**AWS role** never coexist — not foreign content and *any* credential, since `deploy-app`'s own main
checkout persists `GITHUB_TOKEN` into `.git/config` for the job's life. Found by `security` on #348.

**It is not self-triggering, and unlike `docs/adr/**` it cannot be made so.** That entry above fixed
exactly this problem by naming the authored source as a path in this repo. **There is no such path here:**
the event that falsifies the manifest is a merge in another repository, and no filter in this one can
match it. So the red arrives at the next `app` run here — usually an unrelated PR, landing on an author
who did not cause it. The mitigation is aimed at **attribution**, not timing: the failure names the plugin
repo, says it is not the reader's change, and gives the one command that fixes it. A scheduled tokenless
run is the recorded upgrade if the lateness ever bites in practice.

**Amended 2026-08-05 (#353): the paragraph above is still true of the MANIFEST, and the job now compares
a second artifact for which it is only half true.** `CLAUDE.md` carries a `roster:dispatch` fence naming
the subagents an agent may invoke, and `check-harness-drift.mjs` compares it to the plugin's `agents/`.
`CLAUDE.md` is therefore in the `code` filter — the third instance of *the authored source of a guarded
claim belongs in the filter*, after `iac/cloudfront-functions/**` and `docs/adr/**`.

The asymmetry is the whole content of this amendment, and it is why *"cannot be made self-triggering"* is
not simply struck. **Editing the fence here triggers the check; retiring a persona over there still does
not.** One of the two events that can falsify the claim now has a path in this repo, and the other never
will — so the attribution mitigation above still carries the cross-repo half, unchanged.

**Amended 2026-10-13 (#715): the roster half of this amendment is withdrawn.** The job compares the
manifest and the cross-repo links on `/architecture` against the plugin, and nothing else; the roster
leg was removed with the fence. Both remaining legs check claims `/architecture` publishes about the
public plugin repository, which is why the job stays while the plugin is no longer used as this
project's harness: it is the same kind of read as `deploy`'s version checkout for `/portfolio`.

What is now false in the original paragraph, said plainly rather than left for a reader to reconcile:
*"there is no such path here"* was true of the manifest and is not true of the job. The manifest has no
authored source in this repo; the roster does, and it is this file's guide.

**Cost of the filter entry:** every `CLAUDE.md`-only PR runs the full `app` gate. Over the month before
it: `CLAUDE.md` 11 commits against `docs/adr/` 17 — the precedent already pays more.

**Known blind spot, stated because the check's own message cannot:** the guard reads only *between* the
markers. A routing sentence in prose elsewhere in `CLAUDE.md` is invisible to it — which means it would
**not** have caught #353 in the form #353 actually took, where the dead persona sat in a prose sentence.
The fence is what makes the check exact rather than reddening on the file's deliberate history; the price
is that it guards a shape, and the shape has to be adopted for the guard to see the claim.

~~The filter is `code`~~ **Struck (#941): the job's filter is `harness`, a list of named files under `apps/fed/`:
the manifest, the checker and the module it imports, both editions of the architecture page and
`plugin-release.json`.** It is that list rather than "always", deliberately: an unrelated PR going red is a cost already
accepted once, and running this on *every* PR in the repo would spread that cost over authors with no
`apps/**` change at all, for a red they can do even less about.

---

## Rules the design has to obey

**`release` runs first, and the deploy always rebuilds.** The version is a build input baked into
the bundle, so the bump must precede the build that ships. The artifact `app` built and
Playwright-tested therefore **cannot** be promoted — it carries the previous version. The PR's e2e
tests an artifact that differs from production by one string.

**A minor or a major is cut from `deploy`, never from a second workflow.** The automatic
`patch` on every merge stays the default — **every tag in the repository is a `0.1.N` patch**
(`git tag --list | grep -cv '^v0\.1\.'` → 0), a universal that holds until the first deliberate
non-patch and is therefore falsified by this very input being used. No count is written down here on
purpose: it rises on every merge, so a literal is stale within hours. **Reader-facing merges are rarer
than the tag count suggests** — north of 200 merged PRs (`gh pr list --state merged`) against four
publications to date, so fewer than one merge in thirty is a publication and the honest reading is
nearer one in sixty. A human choosing a part on every merge would therefore answer "nothing" at least
twenty-nine times in thirty. The rare event gets the deliberate path instead: `workflow_dispatch` carries a `part` input
(`none` | `patch` | `minor` | `major`), defaulting to **`none`** so that a manual deploy keeps being
purely the republish/rollback path.

**Why it is `deploy` and not a `release.yml` beside it**, which is the shape `tadeumendonca-skills`
uses and the shape that would silently fail here: **the bump commit is the tree that gets deployed.** A
second workflow's `bump:` commit lands on `main` and is skipped by *both* guards in `deploy` —
`release`'s `if:` and `gate`'s — so the tag would be cut and never shipped, the footer would keep
naming the previous version, and two runs would be green about it. Cutting from inside `deploy` keeps
the one property the file is built on: **the run that creates a version is the run that publishes it.**
Two consequences follow and are enforced rather than documented: a bumping dispatch forces `app=true`
whatever `deploy_app` said, and the gate's tag/tree assert now keys off `needs.release.result` rather
than `github.event_name` — the old spelling meant "did this run bump?" only while a push was the sole
bumping path, and would have skipped the assert on the one deliberate release of the year.
`apps/fed/scripts/deploy-workflow.test.mjs` holds these as unit tests, which is why
`.github/workflows/deploy.yml` is in `app`'s `test` filter. The same test reads
`.github/workflows/iac.yml` and `iac/env/stg.tfvars`, to hold which GitHub Environment and which role each job runs in
and that `IAC_ENV_NAME` matches the Terraform value, so `iac.yml` and `iac/env/**` are in the `test`
filter too. So are `docs/iac-plan-policy.json`, `docs/iac-plan-trust.json` and `docs/iac-deploy-trust.json`,
which `apps/fed/scripts/iac-plan-role.test.mjs` reads to hold that the plan role stays read-only and that each
role trusts one subject.

**`terraform-apply` runs before `deploy-app`, and that is a data dependency, not caution.**
`deploy-app` resolves `/{env}/frontend/s3-bucket-name` and `/{env}/frontend/cloudfront-distribution-id`
from SSM — parameters Terraform creates. On a cold environment it cannot even start.

**But ordering is not blocking.** `deploy-app` runs when `terraform-apply` was *skipped* (the merge
touched no infra — the common case) and blocks only when it **ran and failed**, because that means
this merge did touch infra and the app change may depend on it. Note the Actions trap: a skipped
`needs:` dependency skips the dependent too, so this requires
`if: always() && needs.terraform-apply.result != 'failure'` rather than a bare `needs:`.

**`main` is governed by a repository ruleset, not by classic branch protection (#783).** The ruleset
requires a pull request (zero approvals), blocks force-pushes and deletion, and requires three status
checks with *require branches to be up to date* **off**: `build-test`, `actionlint` and
`terraform-plan`. Those are **job names, not workflow names**, so the three job names are fixed by the
ruleset and renaming one silently un-gates it.

**The ruleset's bypass list holds exactly one actor: the release GitHub App** (from section C of #783
on; until then the Repository admin role is also on the bypass list, and an admin still skips the rules
— see ADR-0003, section [*The release job writes to `main` as a GitHub App, under a ruleset that only
that App bypasses*](../../docs/adr/0003-trunk-based-single-environment.md#the-release-job-writes-to-main-as-a-github-app-under-a-ruleset-that-only-that-app-bypasses-2026-11-01)).
That is how `release` pushes its `bump:` commit and tag straight to `main` without a pull request.
`GITHUB_TOKEN` cannot. Once the admin entry is removed, neither can an administrator's own credential:
an admin no longer skips the rules, so every merge, the gate's included, needs the three checks green. The App holds Contents read and write
and Metadata read only, is installed on this repository only, and its token is minted per run and lives
one hour at most. The App's private key is a standing credential with no expiry; the two secrets are in
the root README's secrets table.

~~**Job names are fixed by branch protection.** It requires `build-test`, `plan`, `actionlint` — job
names, not workflow names. `build-test` and `actionlint` survive verbatim. `plan` is now
`terraform-plan`, so **the protection is out of step with the YAML until the owner resequences it**:
remove `plan` from required → merge → add `terraform-plan`. There is a window in between where iac PRs
are ungated. Nothing in the agent loop touches branch protection, so this is a human step and it did
not happen as part of the build.~~ **Struck (#783), and false twice over.** The resequencing had
already happened: the owner's read of the classic protection on 2026-10-31 listed `terraform-plan`.
And the classic protection is gone, replaced by the ruleset above. Changing the ruleset is still the
owner's act; nothing in the agent loop edits repository settings.

**Every required check must RUN, not merely be needed.** A required job with a bare `needs:` is
*skipped* when a dependency fails — and GitHub counts a skipped required check as satisfied. The
monolith could not have this bug: one job, one status. Splitting it introduces it. So `build-test` and
`terraform-plan` both carry `if: always()` and decide explicitly from `needs.*.result`, which is also
what lets them report on a PR that matched nothing. This is the single largest piece of machinery the
split added, and it exists entirely to stop the gate going green by omission.

**`github` stays its own file, for a circular reason.** If it lived inside `app`, a syntax error in
`app`'s YAML would stop the very linter that exists to catch it. The verifier of workflows cannot
depend on the file it verifies.

---

## What this design does not do

**The post-deploy e2e is not a gate.** It runs after the publish, in the same workflow, and cannot
revert anything. Putting the apply and the publish in one workflow makes it *reachable for
infrastructure changes* — which it is not today — but it does not make it blocking. A red e2e means
the site is broken and someone has to act.

**One check is not that signal, and it is ~~a step of its own~~ a job of its own for exactly that
reason** (a step inside `e2e` until #822 sharded the smoke three ways, since a matrix job's outputs are
whichever leg wrote last). The `spike` job's step *Spike go/no-go (#669): locale hint reaches the edge —
red is NO-GO, not a broken site* runs `e2e/edge-locale-hint.spec.ts` (tag `@spike-669`) with
`continue-on-error`, beside the site smoke, which runs everything else with `--grep-invert @spike-669`.
On a NO-GO the site is intact — nothing reads the cookie yet — so its red stays out of the smoke's
result, and the job's own `continue-on-error` keeps a setup failure there out of the run's. The job
exposes the step's outcome as `spike`, and `report` prints it on its own line: a notice on GO, and on a red spike a warning that says NO-GO,
not a broken site, only when the site smoke is green. With the smoke red too, it says the spike verdict
is unreadable, because the spike also needs a working page. The `e2e` result in `report` is the site smoke alone.

**Pushing to a feature branch runs nothing.** The local loop is the only gate until the PR exists:
`npm test`, `npm run lint`, `npm run typecheck`, `npm run e2e:local`. The last runs the same
Playwright suite CI runs, against a preview of the real build.

**A skipped job reports green** and is indistinguishable from one that passed. Every workflow ends
with a `::notice::` naming which of three cases happened — *nothing matched, so nothing was
verified* · *a step failed, so the rest never ran* · *the gate ran, here is the list*.

---

## Open decisions — resolved

1. **Split the app gate into jobs — yes or no?** ~~Built as drawn, **still unmeasured**.~~ **Struck
   (#822): measured, and the split stays.** Runner-minutes go up: one job per command, one `npm ci`
   each, and a Chromium download in `build-static` (to prerender) plus one per `playwright` shard (a
   runner cannot hand a browser to another runner). ~~`npm-ci` also sits on the critical path of every
   job that follows it.~~ Since #822 it no longer sits on the critical path: `build-static` needs only
   `changes`. The wall-clock is set by one chain, `build-static` then `playwright`, and everything else
   runs beside it. #822 shortened that chain in two places, with no check removed and no required name
   changed:

   - **`playwright` runs as three shards** (`--shard=i/3`, `fail-fast: false`) under the same job id.
     The three legs run every test once: `fullyParallel: true` splits by test, and locally the legs
     listed 137 + 137 + 137 tests against 411 unsharded, and ran 131 + 133 + 126 passed and
     6 + 4 + 11 skipped against 390 passed and 21 skipped unsharded
     (`npm --prefix apps/fed run e2e:local:built -- --list --shard=<i>/3`, then without `--list`;
     2026-11-21, Playwright 1.64.1). `app-workflow.test.mjs` asserts the shard list covers
     `1/N … N/N`.
   - **`build-static` starts without waiting for `npm-ci`.** `npm-ci` still runs, fails fast and feeds
     `build-test`; its condition is a superset of `build-static`'s, which the same test derives.

   **Before**, the last 16 successful `app` pull-request runs that ran Playwright: run median
   **7.7 min**, `playwright` job median **4.8 min** (2026-11-21, with the script below). ~~**After**: not
   measured at the time of writing; it needs runs of this file on pull requests, and the expected figure
   (about 2.5 min for the `playwright` span) is a premise until the same command is re-run over them.~~
   **After**, measured 2026-12-05 with the same script over a pinned set: the 12 successful `app`
   pull-request runs from run 44903047820 to run 45882227466 (created 2026-11-21T12:16:08Z to
   2026-11-26T19:15:07Z, the first after #826 merged to the last before 2026-11-27), every one
   running three `playwright` legs. Run median **4.0 min** (3.5 to 5.9), `playwright` span median
   **2.6 min** (2.3 to 4.4). The exact medians are 237 s and 153.5 s; every figure here is rounded
   half up to one decimal minute.

   **`deploy`, the same split on the post-deploy smoke (#822).** Before, the six `deploy` runs that
   published the app from run 44902995656 to run 45217376823 (every `Merge pull request` run
   from the merge of #826, 2026-11-21T12:15:33Z, to 2026-11-23): run median **6.6 min** (6.0 to 10.8), the `e2e` job
   4.3 to 8.6 min, its smoke step 3.8 to 4.7 min. The exact run median is 395.5 s; figures are rounded
   half up to one decimal minute. The `e2e` job now runs as three shards and the #669
   spike as its own job beside them. **After: not measured** — `deploy` runs only on `main`, so the first
   figure is the merge of this change. Measure with
   `gh run list -R tedeuxx/tadeumendonca-io --workflow deploy.yml --limit 20 --json databaseId,createdAt,updatedAt,conclusion,displayTitle`
   (the `Merge pull request` runs; `bump:` runs skip and read 0 min) and `gh run view <databaseId>
   -R tedeuxx/tadeumendonca-io --json jobs`, with the `e2e` span taken over every job whose name starts
   with `e2e`. **What it shortens is time to *verified live*, not the gate's serial path**: the
   loop-mode contract sends the next merge request to the gate once the previous one merged, not once
   its deploy is green. It also narrows the window in which one deploy's smoke drives a site the next
   merge's `deploy-app` is already republishing.

   ```
   # per run: wall-clock = updatedAt - createdAt; playwright span = earliest startedAt to latest
   # completedAt over every job whose name starts with "playwright" (a matrix counts once)
   gh run list -R tedeuxx/tadeumendonca-io --workflow app.yml --event pull_request --limit 20 \
     --json databaseId,createdAt,updatedAt,conclusion
   gh run view <databaseId> -R tedeuxx/tadeumendonca-io --json jobs
   ```

   If a later measurement does not justify the split, the revert is mechanical: merge the jobs back,
   keep the names.
2. **`tsc --noEmit` runs twice** — once as `tsc`, once inside `build-static`. **Accepted**, as drawn.
3. **Does `sonarqube-scan` need `build-static`?** **No — resolved by reading
   `apps/fed/sonar-project.properties`**, which sets `sonar.sources=src,scripts` and
   `sonar.javascript.lcov.reportPaths=coverage/lcov.info`. `dist/` appears in neither, so the scan
   consumes nothing the build produces. `sonarqube-scan` needs `vitest` only, for the lcov artifact.
   Waiting for the build would have serialised the slowest gate behind the second-slowest for no input.
   The doc drew this edge conservatively; the properties file answers it.
4. **Where does "verify the LIVE function matches the repo" run?** **Inside `terraform-apply`**, as
   drawn — it reads `terraform output` for the function name, so it cannot move to a job without the
   Terraform working directory and state.
5. **`VERSION` is missing from the app filter.** **Folded in** — as its own filter key in `app`, so a
   VERSION-only change rebuilds and re-runs E2E without waking the checks that have nothing to read.

---

## Where the drawing was wrong

Four things this document asserted did not survive being built. They are recorded rather than edited
away.

**1. "`iac/**` minus `iac/cloudfront-functions/**`" would have silently stopped deploying the edge
function.** The reasoning behind the exclusion was sound and the conclusion did not follow from it.
`iac/frontend.tf` embeds the file with `file()`, so it is a real Terraform diff; excluded, an
edge-function change would have been planned by nothing and applied by nothing. Corrected above.

**2. `VERSION` must NOT go in `deploy`'s surface filter, only in `app`'s.** `deploy`'s gate diffs
`<last tag>..HEAD` where HEAD is the **bump commit** — and the bump commit's entire content is an edit
to `VERSION`. Measured on the real range for v0.1.155, an `iac`-only release:

```
$ git diff --name-only v0.1.154..v0.1.155 -- apps/fed packages/shared VERSION
VERSION
```

So including it makes `app=true` on every release and the surface filter stops filtering. The two
filters answer different questions: `app` asks *"does this PR need a rebuild and an E2E?"* (yes, the
footer changed), `deploy` asks *"did this release change anything we serve besides its own version
stamp?"*. Verified in both directions after the fix: v0.1.154..v0.1.155 → `app=false iac=true`
(`iac/storage.tf`); v0.1.152..v0.1.153 → `app=true` (`apps/fed/src/i18n/messages.ts`) `iac=false`.

**3. `npm-ci` is not the node the graph implies.** node_modules cannot cross runners, so every job
below it still runs its own `npm ci --ignore-scripts`. What the job really does is fail fast on a
broken lockfile and populate the `actions/setup-node` npm cache the others restore from. Persisting
`node_modules` as an artifact was considered and rejected — this tree is larger than the install it
would save. Since #822 `build-static` no longer waits for it: it restores the cache `main`'s runs saved
for the same lockfile, and is cold only on a PR that changes the lockfile, as `npm-ci` is there too.

**4. Splitting the post-deploy smoke into its own job breaks #195's letter.** That rule put Playwright
setup *before* the deploy, because `--with-deps` shells out to apt and a transient mirror failure once
turned a successful deploy red. A separate runner cannot install before the deploy it runs after. The
rule's **purpose** — a red must not be ambiguous — is preserved explicitly instead: the `e2e` job
diagnoses a setup failure as a setup failure and says outright that the site was published and is now
unverified. That is a weaker guarantee than #195 had, and it is the price of the job split.

**Two smaller notes.** `deploy`'s `workflow_dispatch` carries two inputs — `part` (see *Rules the design
has to obey* above, defaulting to `none`) and `deploy_app`.

~~It grew a third, `apply_infra`, defaulting **false**, because absorbing `infra-apply` would otherwise
have silently widened the documented rollback path into something that runs `terraform apply` against
real AWS.~~ **Struck 2026-08-08: the input is removed and `terraform-apply` now refuses to run on
anything but a push to `main`.** The default of `false` was never a control. A dispatch runs against a ref
the **caller** names, `gate` checks out that ref's sha, and `terraform-apply` applied `iac/` from that
tree under `AWS_INFRA_OIDC_ROLE_ARN` — so "can push a branch" was equivalent to "can apply
infrastructure", and the checkbox was a suggestion to the party doing the asking. The main-only refusal
inside `release` did not cover it either: that job is skipped when `part` is `none`, so its guard was
never evaluated on precisely the dispatch that mattered. Struck rather than deleted because the original
reasoning was sound about the *risk* and wrong about the *mechanism*, and that distinction is the useful
part of the record.

**The cost is real and is not hidden here: there is no longer a manual infrastructure rollback.** Rolling
infra back is *revert the commit and merge*, which is what ADR-0003's forward-fix discipline already
prescribes — so the loss is aligned with the stated principle rather than against it, but it is a loss.
A break-glass path, if one is ever wanted, is a **separate** `workflow_dispatch`-only workflow that stays
human-denied; deliberately not this one.

And `app` keeps its
**push-to-`main`** trigger even though the diagram draws only the PR edge:
SonarCloud needs a main-branch analysis to have a "new code" baseline, and without it the quality gate
slowly stops meaning what it says.

~~The trigger keeps that baseline current.~~ **Struck 2026-10-17 (#754): it did not.** SonarCloud's last
analysis of `main` was dated 2026-07-31. The trigger fired on every merge, but `app` shared one
concurrency group per ref with `cancel-in-progress: true`, so `deploy`'s `bump:` push 15–20 s later
cancelled the merge-commit run, and the bump run changes only `VERSION`, so `test` was false and
`sonarqube-scan` skipped. Measured with
`gh run list -R tedeuxx/tadeumendonca-io --workflow app.yml --event push --limit 12`: six of six merge
runs `cancelled`; every finished bump run `success`. **Since #754 a push run gets its own group per commit and is
never cancelled; a pull-request run still cancels the run its next push supersedes.** The trigger is
necessary; the per-commit group is what makes it sufficient.
