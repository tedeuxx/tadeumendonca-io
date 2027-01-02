# tadeumendonca-io — the brief

**This file is the single brief for every agent harness that works in this repository** (#721, owner
decision 2026-10-11: no brief that only one harness reads). It is authored, not generated. The body
states rules as obligations true on any harness; instructions for one harness sit only in the labelled
section at the end.

sphere: personal

This is a declaration only, recorded as decision record 0035 in the [workstation configuration repository's decision library](https://github.com/tedeuxx/mhw/tree/main/docs/adr); there is no stop-on-undeclared rule.

## The budget

**Keep this file under 30,000 bytes; the gate fails at 30,000.** The limit was set under the smallest
reader cap measured when several harnesses read this file: 32,768 bytes, with the rest silently
dropped. That reader is retired here (#855) and the limit stays: every session pays for each byte, and
the cap of the reader that works here has not been measured. Carry rules and the minimum reason for
each; measurements and struck wording live in git history and the decision records.

## What this repository is

**The mission (#688): the owner's personal, independent commitment to learn in public with the people
and machines of this era**, turn lived experience into language, and give back what he finds. The site
reads as an ongoing book: each article a situated chapter, the reading shelf the lineage it received,
for as long as he can sustain the tools and infrastructure behind it. Its surfaces: an interactive CV, a
portfolio of public repositories, a reading shelf, long-form writing.

**A fully static single-page application served from object storage behind a CDN. No backend** — no
API, database, authentication or Lambda; that half was retired. **Content ships in the repository** —
markdown for long-form, typed source for structured data — prerendered at build time in both locales so
social and search metadata land in the served HTML.

**The harness is the workshop, not the mission.** The code, the decisions and their documented
trade-offs stay public as evidence of the work. No over-engineering; not a playground either — it has to
work.

## The floor — obligations, true on a harness with no hooks

1. **No solo architectural decisions.** Plan and align before coding. Architecture, contracts,
   positioning and anything irreversible or public-facing go to the owner. In-pattern implementation is
   yours to decide and report; asking on it is the loop failing to flow.
2. **Never merge your own work, and never push to the trunk.** `main` is the only branch; work on a
   short-lived branch off it and open a merge request.
3. **Never rewrite published history**: no force-push to a shared branch, no destructive reset over
   work you did not create, no recursive force delete.
4. **Never write a secret into this repository or into a forge secret store.**
5. **Infrastructure mutation is pipeline-only.** Never run `terraform apply` or `terraform destroy`
   from a workstation, nor mutate the cloud account directly. Local is read-only: format, validate,
   inspection plan. Destroying infrastructure means removing it from configuration and merging.
   Changing DNS, the CDN distribution or the bucket needs explicit confirmation first.
6. **Never use a runtime flag that disables your harness's permission checks.**
7. **Never publish anything private** (*The private layer*). This repository is public and the mistake
   is not reversible.
8. **Never name a client in public writing.** A client or other third-party organisation is described
   by its sector or industry; the owner's own employer may be named,
   never in a social post (`published-voice` rule 36). Public means everything published
   — prose, commit and merge-request text, issues, decision records, examples. Abstract every war story
   to a generic principle.
9. **Scratch files go in your harness's session scratchpad, never in a repository path.** Merge-request,
   issue and multi-line commit text is written to a file and passed by file — the shell silently
   deletes backtick and dollar spans from an inline argument.
10. **One issue, one `git worktree`, and finish each slice through merge.** Development runs in
    parallel per issue with no numeric ceiling; review never does (see *Loop mode and the serial
    gate*). Remove a slice's worktree after its merge.
11. **A review finding is named, never filed**; only the owner opens work, except an Issue the agents
    agree by consensus in the closing rites (owner, 2026-12-29): the main session files it, with no
    `ready` or milestone.
12. **Everything published on the forge is in English** — this file, READMEs, commit and merge-request
    text, issues, decision records. **The site's copy is bilingual** (pt-BR and en, ADR-0036).
13. **Publish a measured number with the command that produced it, or do not publish it.**
14. **Never hardcode a string the interface displays.** Add it to the locale catalog **in both
    locales**; structured data carries a leaf-bilingual type, so a missing translation fails the build
    instead of rendering. Long-form is one file per locale.

## Quality — what "done" requires

- Lint and type-check clean, unit coverage at or above 85%, a green build, the SonarCloud gate.
- **The end-to-end suite (Playwright) proves nothing working broke** and covers every implemented
  feature; behaviour added without its regression is not done.
- **Observability in the shape this repository has**: analytics, the client error surface, and a build
  and prerender smoke (routes render, metadata in the served HTML). No server, so no server telemetry.
- **Security by design**: least-privilege pipeline roles per job, no secrets in the repository, a
  minimal static surface. Rigor scales with blast radius.
- **A merge request that changes a role, a trust or a secret says "changed" or "still true" for each of:** *Fixed decisions* below, `README.md` fork steps 4 and 5, ADR-0013, the `docs/iac-*.md` runbooks.
- **A change of any type to who merges, where the method lives or what a control refuses** searches the site for the old fact, published articles in both languages included. The pull request lists each contradiction with one outcome and its link: fixed (articles: via the content lane), on an open Issue, or put to the owner. An instruction; nothing enforces it.
- **A green pipeline is not the review**; the gate judges whether the change is right.

## The routes

Public URLs carry a locale prefix (ADR-0036), and **the path decides the language** regardless of the
browser, so a shared link keeps its language. Unprefixed sub-paths are client-side redirects only: not
prerendered, **never** in the sitemap or alternate-language metadata. **Two exceptions** (ADR-0036): the
bare root, prerendered in English, in the sitemap, the default for a crawler without scripting; and the
bare article path with the English slug, the neutral share address LinkedIn and X posts carry —
prerendered in English, self-canonical, in the sitemap, its article's default.

**`apps/fed/scripts/routes.mjs` is the source of truth for the route set; read it before assuming a
route exists, and keep no route list anywhere else.** The surfaces:

- **Landing** — the storefront; it hosts the articles list, and the old blog index redirects there.
  Article slugs are **per locale** (ADR-0036).
- **Interactive CV** — the only CV surface; a three-page edition is printed from it at build time
  (ADR-0024). Both derive from `apps/fed/src/data/profile.ts`; nothing is re-typed.
- **Portfolio** — typed data in `apps/fed/src/data/catalog.ts`; the bar to be listed is
  `docs/catalog-ready.md`.
- **Ramp-up plan and architecture page** — markdown, both locales.
- **Library** — typed data in `apps/fed/src/data/library.ts`; its empty state is live copy kept under
  test; its slug is not localized. Where it and the ramp-up plan name the same book they agree on facts
  (title, URL, finished status), never on prose.

**The prerender is not a visitor.** It snapshots one en-US browser and serves that HTML to everyone, so
anything rendering off the *visitor* (language preference, stored state, viewport) rather than the
*route* must opt out through `window.__PRERENDER__`. A post-mount check does not: the snapshot is of a
hydrated page. The exemption is *identical for every visitor*, not *does not render*.

## Architecture and structure

- **`apps/fed/`** — the application (React, Vite, TypeScript, its own Tailwind, no PWA shell): typed
  data in `apps/fed/src/data/`, the route generator in `apps/fed/scripts/`, the end-to-end suite in
  `apps/fed/e2e/`. The build prerenders every route in both locales from the local preview server.
  **Never add a nested brief under this file's name**; a duplicated pair here drifted 118 lines in
  three weeks.
- **`iac/`** — storage, the CDN and its URL-rewrite function, email records, pipeline identity roles,
  and an account-wide cost budget scoped wider than this project on purpose. State in Terraform Cloud,
  local execution, one environment at the apex; the web firewall was retired. **`iac/cloudfront-functions/`
  is application logic**, gated by both `app` (behaviour) and `iac` (the edge running it): a gate
  follows what a file is, not its directory (ADR-0003).
- **`docs/adr/`** — the decision library; the architecture is drawn in `README.md`. Its README is the
  index and the count; write no count elsewhere. **Read the relevant record before changing anything
  it decides.** Also `docs/catalog-ready.md`, `docs/iac-deploy-policy.md` and
  `docs/iac-plan-role.md`.
- **`.github/workflows/README.md`** — the pipeline map. **Read it before changing a workflow.**
- **`VERSION`** — numeric SemVer, no suffix. The deploy's first job bumps the patch on every merge,
  tags and releases, because the footer renders it. A deliberate minor or major is the same job run by
  hand with its part input (ADR-0003). The `bump:` commit is loop-guarded.

## The private layer

This repository is **the one place the owner's professional presence is maintained from**; the site is
one surface of several. The positioning and the list of public surfaces have their source in
**Notion**. A session works on a copy in a **private, version-control-ignored directory at the root**,
named in the ignore file, made as `docs/private-layer.md` says. Absolute rules:

- **Read its positioning file before writing any public copy** — site, READMEs, profile, CV — and read
  a surface's current copy live, never from a stored copy. Never write positioning from memory.
- **When the source is empty, unreadable or fails the check, say so**, and write no positioning from
  memory.
- **Never commit, quote, paraphrase or move anything from it into a public surface** — repository,
  issue, merge request or comment.
- **A positioning change reaches every surface in one batch**; the project's `positioning-sync` skill
  is the procedure. No record of what shipped is kept: the live surfaces are the source of truth.
- **Writes to external public surfaces are ask-first.**
- **This repository registers no tool server** (#790, reversing #726): each session brings its own,
  so a repository copy cannot shadow them. Any server file added here is public: never put a
  credential, a private path or anything from this directory in it.

## Market lens for `product-lead`

Moved here from the method by mhw#578 (recorded in the workstation method's decision library). In this repository `product-lead` holds the
market side beside the method's core; the orchestrator names this section in its dispatch. **Returning
"no market rule in this project's brief" here is a defect**: re-read this section before returning.

- **Boundary.** This repository is its full mandate (the owner, 2026-08-20/21: "the product lead's
  boundary is the -io"). On the method's repositories it only blocks a false published claim and
  recommends on communication.
- **The private ruler.** Before ruling on copy, read .brand/positioning.md and .brand/surfaces.md (*The
  private layer*; the main session copies them first). Cite a rule by pointer (file, heading, bullet),
  never by quote or paraphrase. If either is absent, say so and rule only from what the repository states.
- **Sweep routes** (the `sprint-review` rite), from the repository root:
  `node --input-type=module -e "const m = await import('./apps/fed/scripts/routes.mjs'); console.log(JSON.stringify(m.localizedRoutes()))"`
  (the sitemap and prerender use the same function; needs the application's dependencies installed).
  Report the count you got; never carry one.
- **Stale surfaces.** At intake of a reader-facing item, and on every reader-facing review, name the
  surfaces the change leaves stale if it ships alone, or say the list is empty.
- **Surfaces** for the contradiction check: the site, LinkedIn, the designed CV, the public repository
  catalog, the newsletter.
- **Career audit** (advisory, on demand; say when run partially): the hiring-manager read (ten seconds
  on the landing, thirty on the CV: what do they conclude he is?); machine screens (ATS and keyword fit
  for the target roles, and which slot a coined term is judged in); evidence proximity (the strongest
  claim one click from its proof); cross-surface sync (`positioning-sync`).
- **Escalate** every positioning decision: it is the owner's.
- **Rites.** It drives `funnel-review` and `positioning-sync` here, the project's content-lane skills.

Its findings are advisory unless they assert something published is false, which is a blocking truth
finding. This section cannot widen the veto or grant a merge.

## Fixed decisions — do not reverse without discussion

- **Static site, no backend**; content in the repository, prerendered.
- **The application owns its styling** (ADR-0008, *Own components, no component kit*): no component library, one theme, no PWA shell.
- **The visual identity is deliberate — confirm before changing any of it** (ADR-0008): **no
  light/dark toggle**; near-black `#0A0A0A`, off-white `#F5F4EF` and **one** accent, safety orange
  `#FF5A00`; a self-hosted display face and monospace face; **zero radius, no shadow, no gradient**,
  enforced in the styling scale. The one exception, a round portrait, has its own named utility.
- **Pipeline identity is pinned to the repository's immutable subject**, never its name. The
  identifiers of roles that can change AWS, and the token that writes Terraform state, are environment secrets;
  the plan's role identifier and token, which only read, and the tooling tokens except
  `ELEVENLABS_API_TOKEN` are repository secrets (ADR-0013).
- **The practice's vocabulary lives in the private positioning file**; read it before naming the
  practice. *agent-driven* is retired from reader-facing copy.

## Merge classes

**Loop model: `trunk-single-env`** — one branch, one environment, merge request to `main` to deploy.
The integration-branch and staging half of the platform's loop skills does not apply; where a platform
skill and this file disagree, this file wins, **except on the merge rules**.

**Production:** a merge into `main` publishes.

So **every merge into `main` waits for the owner's go, whatever its class.** The quality-assurance gate
runs on every merge request and verifies the Definition of Done with evidence; after his recorded go it
merges, or he merges it himself (phw's `github` skill, *Merge authority* and *A merge that publishes to
production*). The class says what was changed (ADR-0003 and its amendments; read them to classify).

- **Safe:** docs, dependency bumps, tests, in-pattern work on an approved spec, the whole `product`
  backlog **including what a reader sees**, an amendment that decides something, and a record
  correction that only points at a ratified decision.
- **Boundary:** a merge touching `iac/` (confirm the plan first); anything threatening the site's
  continuity; any change to how work is decided; **publishing an article** (the owner's voice).
- **Unclear means boundary.** The gate never clears an expansion of its own authority without the owner's go. The owner
  ratifies by commenting on the merge request and the gate verifies that comment; a relay is never the
  authority.
- **`reader-facing` is an ordering and lens signal, not a gate**; the gate still dispatches the product
  lead's copy lens on such a diff.

**Known residue:** social scrapers pin the first card they fetch, so a wrong unfurl stays wrong on an
already-shared post. Bounded and accepted.

## Review routing, the loop mode and how to ask

**These three rules live in two of phw's skills** (owner ruling on #715, 2026-10-13: *"Mover pro mhw"*).
*Review is routed by type* and *The loop-mode contract* are in the `workflow` skill
(https://github.com/tedeuxx/phw/blob/main/method/skills/workflow/SKILL.md). *How to ask the owner* is in the
`escalation` skill, since 12.0.0
(https://github.com/tedeuxx/phw/blob/main/method/skills/escalation/SKILL.md). **Load `workflow` before you
route a review and before the first pool query of a drain or rite, and `escalation` before you put anything
to the owner.** This file
does not restate them: one rule in two wordings is how the operative copy ends up where nobody reads
it. What stays here is this repository's own: the mode and its pool predicates are recorded in
`docs/loop-mode.md`, and the user-level brief's escalation rules remain the floor for any ask. **No
development ceiling applies** (owner ruling 2026-10-19, #771): a method release that still reads a
`wip:` count from the record finds `unbounded` there, until tedeuxx/mhw#216 stops reading it.

## Adjustments to phw skills

No closing rite commits a report here (owner, 2026-12-29).

- **`sprint-review`, `sprint-retrospective`:** write no report, scope record or persona file in the
  repository; texts stay in the scratchpad until the closing report, which their milestone lines link.
  What all three leads accept is filed as rule 11 says.
- **`sprint-planning`:** writes no `docs/planning/` file; the milestone's description is its record and
  link. It reads the closing report and the open `Candidate rule:` Issues, which the owner rules in comments.

## How work is dispatched

The main session hands each piece of work to the profile that owns it. **The profiles are those of
phw** (https://github.com/tedeuxx/phw, called mhw until 2026-12-26), at the release the session has: a cloud
session loads the owner's account copy, and a workstation has its own install. No release range is declared
here. The agent definitions that phw ships are the live roster, and no list here restates them (#715). Retired names
(security reviewer, harness reviewer or lead, agents lead, plain writer, plan reviewer, principles guide)
fail when invoked.

**Every dispatch is a fresh instance.** Never carry an instance across issues, nor the builder's
instance into review; proposing and building are separate dispatches too. `software-engineer` builds a
`loop` item; `harness-engineer` reviews it and never builds it (`workflow`, *Who does what*).

## Standing rules

Each is true on a harness with no hooks. Mode values are in `docs/loop-mode.md`.

### Git, forge and reporting

1. **Merge with a real merge commit; never squash, no rebase-merge unless he asks.** Commits are the
   changelog. If only squash is permitted, report it.
2. **Reference an issue as `Refs #N`; never put a closing verb (close, fix, resolve, any tense) in the
   same clause as an issue number, even negated** — the forge closes on merge. The closing set read
   from the body cannot see commits, so check the range:
   `git log <merge-base>..<head> --format='%B' | grep -inE '\b(close[sd]?|fix(e[sd])?|resolve[sd]?)\b[^.]{0,20}#[0-9]+'`
3. **Undo a change by reversing it, never by restoring the whole file**, which discards every unstaged
   edit. Commit the good state before breaking something to test it.
4. **Address a repository explicitly** (`git -C <path>`, a repository flag after the subcommand); never
   change directory inside a compound command. Several checkouts can be live at once.
5. **Scratch never goes to a shared system temp directory or inside `.git`**; with no scratchpad, ask.
   Verdicts go to the merge-request comment; interview transcripts and source material to the private
   directory, saved back to its source; a probe worth running twice is a spec under `apps/fed/e2e/`,
   else nothing; an isolated checkout is a `git worktree` with its own install. The application's old
   scratch directory is retired and deliberately not ignored, so writing there fails lint.
6. **Never sleep-and-poll a pipeline or an agent.** Push, say checks are running, check once for the
   exact commit by full identifier; wait for a dispatched agent once, blocking, with the longest
   timeout. Every check re-sends your whole context.
7. **A merge-request link reaches the owner only when it is ready to merge** — every check passed and
   the gate's verdict at head leaves only his act. Before that, report in prose by number. A link is
   the browser address, never a command for him to run.
8. **A failed check is yours to fix**: send it back to the builder with the job and cause until green,
   unless only he can decide it (then the `escalation` skill's ask rules).
9. **What you need from him goes first, labelled as a request.**
10. **His decision lands on the item it decides when he makes it** — a comment carrying his words.
    Relaying it into a dispatch is not recording it.

### The queue

11. **An item he opened is never closed on an agent's advice**; a lead withholds `ready` instead.
12. **Several asks at once become one tracked item each before anything is built.**
13. **Every eligible `loop` item is worked before any eligible `product` item**, in every mode.
    Eligible means in the pool `docs/loop-mode.md` defines for the mode in force — read the predicate,
    not a paraphrase. Every pool requires `ready`; none filters `blocked`.
14. **`content` is selected by him one piece at a time, never drained.** Its intake interviews him, in
    his words, one question at a time, without options.
15. **The pool spans both repositories.** Read each one's mode record before any pool query, as
    the `workflow` skill requires. At drain entry, stop if records read disagree. If the
    sibling's cannot be read, go on with this repository's record and pool only, and name the
    repository not read.
16. **Review is routed by type, as the `workflow` skill states.**
17. **A read-only dispatch gets its own worktree whenever a build may be running.**

### Building, investigating, acting

18. **Before changing the loop, re-derive its state model**: types, states, the role at each
    transition, and the artifact that records it.
19. **Before relying on a check, break its subject, see red, restore, see green.** Mutate the thing
    checked, never the checker (engineering-standards skill). **A true answer that closes the inquiry
    is the failure**: on a repeating symptom, *be more careful* means keep digging for what made the
    rule unreachable.
20. **Do not assert an unmeasured premise in a dispatch brief.** Carry the command, or mark it a premise
    to verify; mark any justification briefing-only. **Do not ask a dispatched profile to re-read a
    file it already carries, nor re-read one yourself**; if stale, read only the section and say why.
    **Evaluate a machinery change against every harness that runs sessions here.** Secret scope and
    name follow the `github-actions` skill's single standard.
21. **The orchestrator — the main session the owner talks to — only dispatches and never edits a
    repository file.** On the `loop` lane **he decides `ready` and the orchestrator applies it once
    aligned**, his words recorded on the item; no dispatched profile applies it. Elsewhere `ready`
    follows the intake that closes the description.

### Loop mode and the serial gate

22. **The loop-mode contract is the `workflow` skill's**, parallel development and the turn to merge included;
    read it there. This repository's mode value, enum and pool predicates are in `docs/loop-mode.md`.
23. **A gate dispatch names the merge request by number, positionally** (`gh pr merge <number> --merge`);
    with no reference it resolves to the current checkout's branch, possibly another slice's.
24. **A harness diff needs a `harness-engineer` verdict marker (`harness-lead-verdict`) whose commit
    line names the merged head in full forty characters**; an older head's marker attests a diff it never read. The gate checks it.

## The pipelines

The map of the workflows is `.github/workflows/README.md`.

- **`app`** — dependency audit (blocks high and critical production advisories, ADR-0003), lint,
  types, unit tests with coverage, build, end-to-end, SonarCloud, harness drift, behind one aggregator
  whose name the ruleset on `main` fixes.
- **`iac`** — credential-free policy scan and format check, then the plan, the only job with a cloud
  token.
- **`github`** — workflow and shell linting, separate so another workflow's syntax error cannot stop it.
- **`brief`** — this file's mechanical properties.
- **`deploy`** — on push to `main`, skipping `bump:` commits: release, gate, apply and publish, then
  end-to-end against the live apex, which is not a gate — red means the site is broken.

**Every merge-request workflow runs on every merge request and filters inside the job**, since a
workflow-level path filter can never be a required check, and ends with a notice saying whether
nothing matched, a step failed, or what ran. A check that matched nothing must not read as passed. The
merge request carries every check that can be true before merge; only post-deploy-only assertions live
in the post-deploy smoke. **`main` is the working branch**: no tooling may block edits by branch.

## What is checked

A gate asserts this file is **tracked**, **under the byte budget**, **free of declared single-harness
tokens outside the labelled section**, that **its repository-relative paths exist**, that **no
competing root brief is tracked**, and that it **points the three method rules at the `workflow`
and `escalation` skills without restating the removed wording**. **No check
can assert the brief is TRUE, or that a sentence is neutral rather than token-free** — nor that text
inside a harness subsection belongs to that harness; review holds those. Test: *would this sentence be
true on a harness with no hooks?* Counts age; derive them.

<!-- harness-specific -->
## Harness-specific instructions

Each subsection applies only to the harness it names and relaxes nothing above.

### Claude Code

- **This file loads only as a fallback.** Measured on `2.1.296` (2026-10-11, headless, no tools): alone
  it loads; a root CLAUDE.md, a .claude/CLAUDE.md, a CLAUDE.local.md or a CLAUDE.md in any ancestor
  directory each **replace** it entirely. The gate refuses the three tracked forms; an untracked local
  file or an ancestor file is invisible to it, so never create one here or above this checkout. On
  `2.1.263` (#409) a skill body did not reach the main session (only name and description) and an
  added working directory did not bring its root brief; the second is unmeasured for this filename.
- **The old plugin, `tadeumendonca-skills`, is disabled here.** `.claude/settings.json` and `apps/fed/.claude/settings.json` set
  it to `false`; the method (agents, skills, commands) comes from phw, at user level: the
  account's `phw` plugin in a cloud session, `phw install` on a workstation. The old plugin's guard no longer
  runs here, so **who may merge and the review verdict rest on instruction**; what is still mechanical is the
  ruleset on `main` (a pull request and three checks) and phw's deny list (the plugin's hooks in a cloud
  session, native deny rules on a workstation). Never use `--dangerously-skip-permissions`. Nothing bounds work in progress or the serial
  gate: opening a merge request is allowlisted. Project skills: `.claude/skills/`.
- **The `workflow` and `escalation` skills are not preloaded into the main session**: per the measurement
  above, only their names and descriptions are; invoke `workflow` before routing or a pool query, and
  `escalation` before an ask.
- **Pickers.** The `escalation` skill's ask rule 3 means `AskUserQuestion`, never prose numbering; headless (`claude
  -p`) lacks it and degrades to prose silently, so escalate only from interactive sessions. The
  retired plugin's one-question guard and link detectors no longer run: one question per call, and
  *whether* a merge-request link may go, are instructions; its rule 4 decides the form.
- **Verdict markers** are merge-request comments carrying `harness-lead-verdict` and a `commit:` line;
  the retired plugin's zombie-loop detector no longer runs; the method's end-of-turn checks read them.
- **Sweep origin and browser.** `.claude/settings.json` declares `.env.HARNESS_SWEEP_ORIGIN`, the
  tracked record of the site the sprint-review sweep visits; it bounds nothing.
  Read it only with
  `git -C <consumer> show HEAD:.claude/settings.json | jq -r '.env.HARNESS_SWEEP_ORIGIN // empty'`.
  **The sweep's browser, per kind of session: phw's `sprint-review` skill, step 1.**
  **No additional directories are declared** (#683); reach the sibling only through `git -C`.
- **Tool servers**: none registered here (#790). A cloud session has the account's connectors; a
  workstation, its user-level configuration.
- **The `claude` workflow** answers explicit mentions; the review gate is the quality-assurance
  profile, and the automatic app review is retired.
- **`apps/fed/CLAUDE.md`** is a per-directory guide only this harness reads; outside #721.
<!-- /harness-specific -->
