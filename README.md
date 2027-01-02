# tadeumendonca-io

[tadeumendonca.io](https://tadeumendonca.io) is a **personal, independent commitment to learn in public
with the people and machines of this era**: turning lived experience into language, and giving back what
is found along the way. The site is written as an ongoing book. Each article is a situated chapter, dated
as a thought reached at one point of the journey rather than a final word; the Library acknowledges the
books it learnt from. It continues for as long as its author can sustain the tools and infrastructure
behind it.

The harness that builds it — agents, gates, decision records — is the workshop, not the subject. It stays
public as evidence of the work, and the rest of this README documents how to understand and reproduce it.
Technically, the site is a **fully static SPA**: an interactive CV, a portfolio that links to a curated
catalog of public repositories, a reading shelf, and long-form writing.

**Every public URL carries a locale prefix** — `/pt/…` and `/en/…` — and the path is authoritative, so a
shared link keeps its language regardless of the reader's browser (ADR-0036). The bare root `/` is the one
deliberate exception: it is prerendered in English as the `x-default` entry for a JS-less crawler.

Six surfaces:

1. **Landing** (`/`) — the storefront; it also hosts the articles list (`#artigos`).
2. **Interactive CV** (`/me`) — canonical reference of the owner's experience, and the only CV surface.
   `/cv.pdf` is the three-page recruiter edition printed from it at build time, in the site's own dark palette.
3. **Portfolio** (`/portfolio`) — a curated catalog of public repos (automations, agents, MCP servers, AI-native tools) that stay public as evidence of the work.
4. **Ramp-up** (`/ramp-up`) — the depth still being built, planned in the open with its sources.
5. **Architecture** (`/architecture`) — how the site is built, linking the ADRs and both public repos.
6. **Library** (`/library`) — a short reading shelf: the books the writing learnt from, each rated and only once finished.

Long-form writing lives at `/blog/:slug`, with a **per-locale slug** (ADR-0036, *Localized article slugs*). There is no `/blog` list
page — it was retired, and `/blog` redirects to the landing's `#artigos`.

## Where the method comes from

**The strategy: harness behaviour comes from [`tedeuxx/phw`](https://github.com/tedeuxx/phw), called `mhw`
until 2026-12-26, and the old plugin is not used (#715).** The working method — agents, skills and commands —
reaches Claude Code, the agent harness that works here, at user level, so that one copy serves every project:
a cloud session loads the `phw` plugin from the owner's claude.ai account, and a workstation has it installed.
This repository declares no release range. **This repository keeps only what is its own**, in
[`.claude/`](./.claude/). The skills `backend`, `frontend` and `cloud-infrastructure` live here because the
method stays generic (mhw#64). They are reference patterns that go beyond this site: nothing in `backend` is
live here, since there is no backend, and the other two also cover authentication, databases and other parts
this site does not have. The content lane lives here too. The method stopped shipping it (tedeuxx/mhw#577) and
it arrived with #855: the skills `content-publishing`, `funnel-review`, `positioning-sync` and
`published-voice`, and the agents `content-writer` and `content-reviewer`. `.claude/` is their source, and
their only copy. The older plugin, [`tadeumendonca-skills`](https://github.com/tedeuxx/tadeumendonca-skills),
is archived, and stays disabled in this project's settings. The ruleset
on `main` requires a pull request and three checks (`build-test`, `actionlint`, `terraform-plan`); who may
merge, and the review verdict, rest on instruction. Two workflows read phw's public repository, and
neither is harness consumption: `deploy` checks it out for the version on the `/portfolio` card, and the `app`
workflow's `harness-drift` job compares what `/architecture` publishes about it.

## Stack

- **Frontend** (`apps/fed`): React 18 + Vite + TypeScript, Tailwind v3 (no shadcn), **no PWA**. Content ships
  in the repo in two shapes — **markdown** for long-form (articles, ramp-up, architecture) and **typed
  TypeScript** for structured data (`src/data/profile.ts` is the CV). The build **prerenders each route in
  both locales** (Playwright) so OG/SEO tags land in the served HTML, and prints `/cv.pdf` in the same pass.
  **Everything a reader reads is authored in pt-BR and en** — chrome, CV and prose alike — and a missing
  translation is a compile error, not a runtime surprise (ADR-0036 and its section *The locale layer*).
- **Infra** (`iac`): Terraform for the frontend infra **plus one account-wide guardrail** — S3 + CloudFront
  (with a viewer-request URL-rewrite function and a viewer-response function that sets a locale-hint
  cookie), custom email via iCloud, the GitHub OIDC deploy roles, and
  an **account-level cost budget** (`budget.tf`) deliberately *not* scoped to this project's tags, so it
  catches spend this repo did not create. State in Terraform Cloud, **local** execution; `apply`/`destroy`
  are **pipeline-only**.

There is **no backend** — no API, database, auth, or Lambda. Cost is near-zero / scale-to-zero (static objects
on CloudFront); the CI OIDC roles are least-privilege and pinned to the repo's immutable OIDC subject.

## Architecture

The site is static files in a private bucket, served by a CDN. No server code of the project's own runs
beyond two small functions at the edge.

```mermaid
block-beta
  columns 1
  L5["Reader's browser: prerendered pages and the React application"]
  L4["Edge: CloudFront and two CloudFront Functions"]
  L3["Storage: private S3 bucket with the built site"]
  L2["DNS zone, TLS certificate and pipeline trust root"]
  L1["AWS managed services: Route 53, ACM, CloudFront, S3, IAM"]
  classDef project fill:#CDEDE2,stroke:#009E73,stroke-width:2px,color:#1d2228
  classDef owner fill:#CFE3F2,stroke:#0072B2,stroke-width:2px,color:#1d2228
  classDef vendor fill:#E3E5E8,stroke:#6b7178,stroke-width:2px,color:#1d2228,stroke-dasharray:5 4
  class L5,L4,L3 project
  class L2 owner
  class L1 vendor
```

*Read from the reader, at the top, down to the vendor. Green: changed by a pull request to this repository. Blue: created by hand by the account owner. Grey, dashed: the vendor.*

- **Edge.** On every path except `/assets/*`, a viewer-request function turns a route into its
  `index.html`, and a viewer-response function sets the `locale_hint` cookie on the HTML of a page the bucket
  holds. `/assets/*` runs neither. A path the bucket does not have gets `/index.html` with status 200, without
  the cookie.
- **Storage.** The bucket answers only to CloudFront, through origin access control. The files under
  `/assets/` carry the build's hash in their names and are cached for a year. Images outside it are
  published with `no-cache`, so the browser keeps them and asks again before use. Everything else, the HTML
  included, is `no-store`.
- **By hand.** Terraform reads the hosted zone and the certificate and does not create them. The trust root
  is in [fork step 4](#fork-to-live).
- **Browser.** React renders over the prerendered HTML and replaces it. Google Analytics loads only after
  the reader accepts it.

A reader's request for a page:

```mermaid
sequenceDiagram
  participant B as Reader's browser
  participant E as CloudFront edge
  participant S as S3 bucket
  B->>E: GET /en/me
  Note over E: viewer-request function<br/>adds /index.html to the path
  opt no fresh copy at the edge
    E->>S: signed request (origin access control)
    S-->>E: prerendered HTML
  end
  Note over E: viewer-response function<br/>sets the locale_hint cookie
  E-->>B: prerendered HTML
  B->>E: GET /assets/ files (scripts, styles, fonts)
  E-->>B: files from the edge or the bucket, no function run
  Note over B: React replaces<br/>the prerendered HTML
```

The path from a pull request to the live site is drawn in the
[pipeline map](./.github/workflows/README.md).

## What you need before you fork

**Three of the six cost money** — and a reader four steps into a setup should not be the one to discover
it. What they buy: a site live at your own apex, prerendered in two locales, gated before every merge,
and deployed by merging.

### Accounts

| | free at this size? | why you need it |
|---|---|---|
| **AWS account** | **no** — see the cost below | S3, CloudFront, Route 53, ACM |
| **A registered domain** | **no** — the largest single line in this site's bill | the site serves at an apex you own |
| **GitHub account** | yes — **because this repo is public**; Actions minutes are metered on a private one | the repo, and CI is GitHub Actions |
| **Terraform Cloud org** | yes — this workspace is small enough for the free tier, but check that your plan lets you create teams (fork step 3) | Terraform state. Execution mode is **Local**, so TFC holds state and CI runs the plan |
| **SonarCloud account** | yes — **because this repo is public** | the quality gate on `app` |
| **Claude Code** | **no** — a paid Anthropic plan | only if you want the *loop*. See [`phw`](https://github.com/tedeuxx/phw), which installs the method |

**Each cell states its own condition, and none of these vendors is something this file can keep true.**
They set their own tiers and change them without telling a README, so check the pricing yourself —
[GitHub](https://github.com/pricing), [AWS](https://aws.amazon.com/pricing/),
[HashiCorp](https://www.hashicorp.com/pricing), [SonarCloud](https://www.sonarsource.com/plans-and-pricing/),
[Anthropic](https://www.anthropic.com/pricing) — rather than trusting the table above.

**The site runs without Claude Code**, and the workstation repository that installs the method is the
half you can adopt with **no cloud account and no AWS bill at all** — it has neither.

### Local toolchain

- **Node ≥ 22** (`engines` in [`package.json`](./package.json)) and npm.
- **Terraform CLI** — for `fmt`/`validate` and an inspection `plan`. You never run `apply` locally: it is
  pipeline-only.
- **Playwright's Chromium** — installed as its own step (`npx playwright install --with-deps chromium`),
  not pulled in by `npm ci`. It is a **build** dependency rather than a test one: the build prerenders
  every route in a real browser and prints `/cv.pdf` from `/en/me` in the same pass.


### Remote control, and why it is not committed

**Optional, and it is the one Claude Code setting this repo documents rather than ships.** Remote Control
opens a bridge from a *running local* session, so you can watch it and approve its tool calls from the
Claude mobile app or from `claude.ai/code`. `remoteControlAtStartup` starts that bridge automatically
instead of making you run `/remote-control` each session. It is **not** the same thing as sending a
session to the cloud: inside a cloud session Remote Control reports itself unavailable, because the local
session it exists to reach is not there.

**There are two places to set it, and they are not equivalent.** Read out of the shipped CLI (`claude
--version` → `2.1.243`) rather than inferred from the key's name, because a setting's name is not a
specification:

| | where | what it actually does |
|---|---|---|
| **User preference** — *the only one that can enable* | `~/.claude/settings.json`, or `/config` → **Enable Remote Control for all sessions** | Turns it on for every session you run, in every project. It follows the person, not the repo, so each person opts in for themselves and nothing replicates on a fork. This is what I run. |
| **Project setting** | the committed `.claude/settings.json` in either repo | **Can only turn it OFF.** `"remoteControlAtStartup": true` here is *ignored*, and the CLI says so: `remoteControlAtStartup: true in project settings ignored — repo-scoped settings cannot enable Remote Control; set it at user scope (/config)`. `false` **is** honoured, and it wins over the user preference — so a repo can refuse the capability for everyone working in it, and cannot grant it to anyone. |

To enable it, at user scope:

```json
{
  "remoteControlAtStartup": true
}
```

— or run `/config` inside Claude Code and set **Enable Remote Control for all sessions** to `true`. That
menu's third option, `default`, removes the key rather than writing `false`, which is not the same thing:
`false` is an answer and an absent key is not.

**Why the asymmetry is the right way round, and why this repo commits neither value.** Enabling is a
property of how a *person* works; disabling is a property of what a *project* allows. Committing the
`true` would hand a session capability to everyone who forks this and to CI without any of them choosing
it — and, per the table, it would not even take effect. Committing `false` *would* take effect, and would
remove the choice in the other direction from a forker who wants the capability. So neither is here:
`.claude/settings.json` carries the permission floor and the plugin settings, and this setting stays yours.
An organisation that needs the opposite has the managed `disableRemoteControl` setting, which sits at
policy scope above both.

`grep -n remoteControlAtStartup .claude/settings.json` returning nothing is that decision, not an
oversight — and `apps/fed/src/content/remote-control-scope.test.ts` is what keeps it from silently
becoming one.

### What it costs to run

**Single-digit dollars a month, and almost all of it is the name.** Registration amortized plus the
Route 53 hosted zone dwarf everything else: publishing is cents, and serving a visitor rounds to zero.
**Your TLD sets that line, not this architecture** — a `.com` and a `.io` are different bills for the
same site. The figure, its measurement date, and
why it is sourced partly from the bill and partly from the registrar's price list are on
[`/architecture`](https://tadeumendonca.io/en/architecture) — or, if you have the clone,
[`architecture.en.md`](./apps/fed/src/content/architecture.en.md) — **stated there and not repeated here**, so
one number does not go stale on two surfaces. That page also treats it as a measurement with a date
rather than a standing fact, which is the framing the number needs and this table cannot carry.

### GitHub secrets and variables

Read out of the workflows rather than from memory — `grep -o 'secrets\.[A-Z_]*' .github/workflows/*.yml`
prints seventeen lines: sixteen name **eleven distinct secrets**, and one is a bare `secrets.` inside a
comment in `iac.yml`. Two jobs declare `environment: production`
(`deploy` → `terraform-apply`, `deploy` → `deploy-app`), and one declares
`environment: narration` (`video` → `gen-video`). One **variable** is read, by that same job:
`ELEVENLABS_VOICE_ID`, the id of the owner's cloned voice, an identifier rather than a credential
(`grep -o 'vars\.[A-Z_]*' .github/workflows/*.yml`).

| secret | scope | consumed by | what it gates |
|---|---|---|---|
| `AWS_FED_OIDC_ROLE_ARN` | **environment** (`production`) | `deploy` → `deploy-app` | the role that publishes the site; without it nothing reaches S3 or CloudFront |
| `AWS_INFRA_OIDC_ROLE_ARN` | **environment** (`production`) | `deploy` → `terraform-apply` | the infra role, which can write — no apply on merge without it |
| `AWS_INFRA_PLAN_OIDC_ROLE_ARN` | repository | `iac` → `terraform-plan` | the plan role, which only reads — no plan on PRs without it |
| `BUDGET_ALERT_EMAIL` | repository, and **environment** (`production`) | `iac` → `terraform-plan`, `deploy` → `terraform-apply` | the recipient of the account cost alert, passed to Terraform as a variable |
| `TFC_PLAN_API_TOKEN` | repository | `iac` → `terraform-plan` | a Terraform Cloud team token that reads state and cannot write or lock it |
| `TFC_APPLY_API_TOKEN` | **environment** (`production`) | `deploy` → `terraform-apply` | the team token that writes state — no apply on merge without it |
| `SONAR_TOKEN` | repository | `app` → `sonarqube-scan` | the quality gate's authentication |
| `RELEASE_APP_ID` | repository | `deploy` → `release` | the ID of the GitHub App the release job authenticates as (#783). With the key below, the job mints a one-hour token per run that pushes the bump commit and tag and **creates the GitHub Release** — which the site's own footer links to, so without it that link 404s. It replaced a personal access token that expired on a calendar and stopped the job for six days |
| `RELEASE_APP_PRIVATE_KEY` | repository | `deploy` → `release` | that App's private key. The App holds **Contents: read and write** and Metadata read, nothing else, is installed on this repository only, and is the **only** actor on the `main` ruleset's bypass list — which is why it can push the bump and `GITHUB_TOKEN` cannot. The key does not expire, so it is a standing credential: rotate it by generating a new key in the App settings, storing it here, and deleting the old one |
| `CLAUDE_CODE_OAUTH_TOKEN` | repository | `claude` | `@claude` on issues and PRs — it silently does not answer without one |
| `ELEVENLABS_API_TOKEN` | **environment** (`narration`) | `video` → `gen-video` | the voice service's API key (#821); the dispatch-only narration job refuses to start without it. Environment-scoped, unlike the other tooling tokens, by the owner's ruling. **The `narration` environment does not exist yet**: the intended configuration, which the owner sets up before adding the secret, is deployment branches `main` only, so no branch can read the key, plus a required reviewer if he wants each paid run approved (the tech-lead intake's proposal on #821). Until the secret is added, the job refuses every run |

**The scope column is what the job can read, not a preference.** An **environment**-scoped secret is
invisible to a job that does not declare that environment, so putting one of the AWS ARNs at repository
scope is not the failure — omitting `environment:` from the job that needs it is. Repository
secrets *are* readable from environment jobs, and from a job on any pushed branch.

**The split has a reason worth keeping:** a credential that can change AWS or the Terraform state is
environment-scoped; the plan's role and token only read, and its job declares no environment (ADR-0013). Tooling
tokens are repository-scoped, except the one that spends money per run (`ELEVENLABS_API_TOKEN`), which is meant
to sit behind an environment the owner configures (see its row). That is what stops a token that lints code from reaching anything in the cloud account.

**Two of these are easy to miss.** `CLAUDE_CODE_OAUTH_TOKEN` produces no error anywhere — `@claude`
simply never replies. And each **environment must exist in repository settings before an
environment-scoped secret can be created at all**, which is invisible until it is missing.

### What is deliberately not here

Named so you can see what is absent rather than assume it was forgotten:

- **No `docs/architecture.md`, `docs/sequences.md` or project requirements document**: the architecture and one sequence are drawn in [Architecture](#architecture), as supplementary material, and the practice from here on is that each evolution adds its own requirements document, such as [the one for the communication channel strategy](./docs/tadeumendonca-io-product-requirements-document-communication-channel-strategy.md).

Three entries left this list rather than being dropped from it. The **architecture diagram** is in
[Architecture](#architecture), without the test this entry promised against the page's copy: it is not the
diagram on [`/architecture`](https://tadeumendonca.io/en/architecture). The **fork-to-live walkthrough** is
directly below, moved off `/architecture` because a page that links canonical detail should not also be a
setup guide — and the copy that lived there had gone stale describing renamed workflows, which is the
argument rather than a coincidence. The **ADR for the hand-bootstrapped trust root** is
[ADR-0013 — *The trust root outside Terraform*](./docs/adr/0013-s3-cloudfront-hosting.md#the-trust-root-outside-terraform), which also narrows the
[pipeline-only apply](./docs/adr/0013-s3-cloudfront-hosting.md#pipeline-only-apply)'s "no irreversible cloud mutation in the
inner loop" claim to what is actually true.

## Fork to live

**Roughly an evening, and most of it is waiting on DNS and a certificate** — the two steps below that no
amount of preparation makes faster. Everything in
[What you need before you fork](#what-you-need-before-you-fork) is assumed in place.

1. **Fork both repos.** Read the ADRs first, starting at
   [0053](./docs/adr/0053-this-library-records-presence-and-site-architecture-one-document-per-capability.md), which says what the library records and holds its keystone, *lean by
   design* — the decisions are the part worth
   taking, and several of them will not fit your context. If you only want the loop, stop after
   [`phw`](https://github.com/tedeuxx/phw): it installs the method with no cloud account, no domain and
   nothing to deploy, and its README is self-contained.
2. **Register the domain and create its Route 53 hosted zone.** Then request an ACM certificate **in
   `us-east-1`** — CloudFront reads certificates from that region only, wherever the rest of your stack
   lives — and **add its validation CNAMEs to the zone**, which is the part that actually makes you wait.
   Both are read as **pre-existing data sources** by [`iac/data.tf`](./iac/data.tf); Terraform never
   creates them, so a missing certificate fails the first `plan` rather than being provisioned for you.
   What this costs you is in [What it costs to run](#what-it-costs-to-run) — check the **renewal** price
   of your TLD, not just the first year.
3. **Create a Terraform Cloud organization and one workspace**, execution mode **Local**, then point
   [`iac/versions.tf`](./iac/versions.tf) at your names — **and the two `TF_WORKSPACE` values in
   `.github/workflows/`**, which is where the workspace is actually selected. There are exactly two, and
   they are not both in the same workflow: `iac.yml`'s `terraform-plan` job and `deploy.yml`'s
   `terraform-apply` job. `grep -rn 'TF_WORKSPACE:' .github/workflows/` is the check — change only
   `versions.tf` and CI still talks to *my* workspace. **Local execution is what the repo uses, not a
   recommendation:** state lives in TFC, but `plan` and `apply` run in CI, where the credentials are
   short-lived OIDC roles. Remote mode would keep credentials in the workspace, and then there are two
   places infrastructure can change from.
   Then create **two teams** with access to that workspace, one with `Read` and one with `Write`, and a token for
   each: `TFC_PLAN_API_TOKEN` and `TFC_APPLY_API_TOKEN` in [the table above](#github-secrets-and-variables).
4. **Create the trust root by hand, before the first CI run.** Terraform creates the **fed deploy** role
   that publishes the site. It does **not** create the GitHub OIDC provider, the **infra** role that CI
   assumes to apply, the read-only **plan** role that pull requests assume, or the policy of either — those
   five are created out of band with the AWS CLI and stay outside Terraform permanently. So before your first CI run the
   account must already hold **seven** things: the hosted zone and the `us-east-1` certificate from step 2,
   plus the provider, the two roles and their policies. Miss the provider or a role and the failure is opaque
   — `Not authorized to perform sts:AssumeRoleWithWebIdentity`, which reads exactly like the
   immutable-subject trap in the next paragraph.

   **Two decisions are doing the work here, and neither is setup trivia.** *Why the trust root is
   permanently out of band* — bootstrap circularity, and the permanent one, that a role able to rewrite
   its own trust policy has no ceiling — is
   [ADR-0013 — *The trust root outside Terraform*](./docs/adr/0013-s3-cloudfront-hosting.md#the-trust-root-outside-terraform), which also states its accepted
   costs: no `plan` detects drift on any of it, and the hand path **reopens every time that policy or
   a trust changes** rather than being a one-time act.
   [`docs/iac-deploy-policy.md`](./docs/iac-deploy-policy.md) is the standing runbook for exactly that,
   and [`docs/iac-deploy-policy.json`](./docs/iac-deploy-policy.json) is the desired document to apply, with
   [`docs/iac-deploy-trust.json`](./docs/iac-deploy-trust.json) as the role's trust.
   [`docs/iac-plan-role.md`](./docs/iac-plan-role.md) is the same for the plan role.
   *Why the role's trust names an **immutable** subject* — `repo:<org>@<org_id>/<repo>@<repo_id>:<context>`, where the
   context is `environment:production` for the infra role and `pull_request` for the plan role, by numeric ID rather than by name, since a name can be transferred and the IDs cannot — is
   [ADR-0013 — *Pipeline credentials by OIDC*](./docs/adr/0013-s3-cloudfront-hosting.md#pipeline-credentials-by-oidc). Its cost is that the safer form
   is not copy-pasteable: you have to look your own IDs up.
5. **Wire the GitHub secrets.** All eleven are in
   [GitHub secrets and variables](#github-secrets-and-variables) above, with the scope each one takes and
   the job that reads it — **that table, not a second copy of it here.** The one thing to carry forward
   while you work through it: a credential that can change AWS or the Terraform state is
   **environment**-scoped; the plan's role and token are **repository**-scoped, and so are the tooling tokens except
   `ELEVENLABS_API_TOKEN`. If a credential that can write is left in the
   repository scope, the apply still passes, so nothing shows the mistake. The `production` environment has to exist in repository settings
   before an environment secret can be created at all. Restrict it to `main`, so that no other branch can read its secrets. The two `RELEASE_APP_*` secrets need a GitHub App to exist
   first, and `main` needs a ruleset naming that App as its only bypass actor, or the release job cannot
   push its bump: [the pipeline map](./.github/workflows/README.md#rules-the-design-has-to-obey) has the
   ruleset.
6. **Replace the content and the positioning.** [`apps/fed/src/content/`](./apps/fed/src/content) for the
   long-form, `src/data/profile.ts` for the CV, `src/data/catalog.ts` for the portfolio,
   `src/i18n/messages.ts` for the chrome. Every reader-facing module is typed so that a missing
   translation is a **compile error** rather than a page that quietly serves the wrong language.
7. **Merge to `main`.** The merge *is* the deploy — there is no promote step and no second environment to
   catch what the pull request missed. That is the trade the whole architecture makes, and it is only
   safe because the gates run on the PR.

## Structure

```
apps/
  fed/    # the static SPA (React + Vite + Tailwind, no PWA)
docs/
  adr/    # the decision library; start at 0053
iac/      # Terraform for the frontend infra (S3, CloudFront, email, OIDC roles)
          # plus one account-wide cost budget, deliberately not scoped to this project
LICENSE   # the MIT grant, exact text so GitHub can classify it
NOTICE    # the boundary of that grant — the editorial content is reserved
VERSION   # single version (numeric SemVer)
```

## Licence

**MIT on the software, editorial content reserved.** The machinery — the SPA, `iac/`, the build scripts,
the workflows — is yours to fork and ship, and so are **the decision records** (`docs/adr/**`,
`catalog-ready.md`, the IaC policy): a fork that takes the structure without the reasoning takes the
weaker half. The writing and the CV are not: they are published to be read, not relicensed. Reserved is
the default — the MIT side wins only where `NOTICE` names something.

[`LICENSE`](./LICENSE) is the MIT grant, kept as the exact MIT text so GitHub can classify it.
[`NOTICE`](./NOTICE) is the boundary of that grant — what is reserved, and which paths illustrate it.
**Read them together; neither is complete alone.**

## Workflow (trunk-based)

- **`main`** is the only branch. Feature/fix branches cut from `main` → PR → checks and review → **the owner's go**
  → merge → **automatic deploy** to the single environment; the site serves at the apex `tadeumendonca.io`.
- Single version (root `VERSION`, tags `vX.Y.Z`); the deploy's `release` job auto-bumps the patch on every
  merge into `main`.

## CI (`.github/workflows/`)

A change reaches the live site in three steps. A pull request runs the checks, and three of them must be green.
Then the owner gives his go: **every merge into `main` waits for it** ([`AGENTS.md`](./AGENTS.md), *Merge
classes*). That is a rule the agents follow; GitHub does not enforce it, since the ruleset asks for no approval.
The merge then deploys by itself.

```mermaid
flowchart LR
  PR["Pull request"] --> C["Required checks:<br/>build-test, actionlint,<br/>terraform-plan"]
  C --> GO["The owner's go"]
  GO --> M["Merge into main"]
  M --> D["deploy"]
  D --> L["Test of the live site,<br/>if something was published"]
```

**A merge always cuts a new version.** The site is published only when the application (or `deploy.yml`) changed,
and Terraform applies only when `iac/` (or `deploy.yml`) changed. The live-site test runs after the fact: a
failure there undoes nothing.

| workflow | starts on | what it does | stops a merge |
|---|---|---|---|
| [`app.yml`](./.github/workflows/app.yml) | every pull request; push to `main`, by path | dependency audit, lint, types, unit tests with coverage, build, end-to-end tests, SonarCloud, and a check of the published harness inventory | yes: `build-test` |
| [`iac.yml`](./.github/workflows/iac.yml) | every pull request | Checkov, Terraform format and plan | yes: `terraform-plan` |
| [`github.yml`](./.github/workflows/github.yml) | every pull request; push to `main`, by path | actionlint and shellcheck on the workflows | yes: `actionlint` |
| [`brief.yml`](./.github/workflows/brief.yml) | every pull request; push to `main`, by path | mechanical checks on `AGENTS.md` | no: not required |
| [`deploy.yml`](./.github/workflows/deploy.yml) | push to `main`; by hand | version, Terraform apply, publish, test of the live site | no: it runs after the merge |
| [`claude.yml`](./.github/workflows/claude.yml) | an `@claude` mention | Claude Code answers the request | no |
| [`video.yml`](./.github/workflows/video.yml) | by hand | renders an article's narrated videos | no |

**A green check can mean that nothing was checked.** The checks that run on every pull request filter by path inside
the job, and the run's notice says what ran. A Dependabot pull request gets no Terraform plan and no SonarCloud
scan.

**The owner acts** in two places: the go before each merge, and the two runs started by hand. A manual `deploy`
republishes the site or cuts a chosen version, and never applies Terraform; `video` spends on a paid voice service.

The details (jobs, path filters and the reasons for them) are in the
[pipeline map](./.github/workflows/README.md).

## Related repos

- [`phw`](https://github.com/tedeuxx/phw) — the personal harness workstation, called `mhw` until 2026-12-26; this repo consumes its method at user level (mhw#130).
- [`tadeumendonca-skills`](https://github.com/tedeuxx/tadeumendonca-skills) — the former Claude Code plugin, archived. phw is its successor.
