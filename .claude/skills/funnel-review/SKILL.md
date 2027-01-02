---
name: "funnel-review"
description: "Read the content funnel end to end for one period — the site's own analytics and the post metrics for what was published — and return at most two findings about where the funnel breaks. Use when the retrospective runs at the close of an iteration, or when the owner types it against a period worked by hand. It returns observations for the owner in the closing report, never a ruling, writes no versioned report file, and gates nothing. It takes an optional period as its argument, typed after its name; without one it uses the active iteration."
metadata:
  purpose: "give published content a feedback loop the loop itself can run, because every gate in this harness reads a diff and not one of them can see whether anything published was reached, read or acted on"
---

> **Read this first: hooks named below are the plugin mirror's, not controls you have (#61).** The
> source of this text is this repository's `.claude/`; it was copied from `tedeuxx/mhw` at
> `01982aadb947af7abe24061745cce90777773546` (mhw#577); the method and its plugin mirror no longer ship it, a harness plugin that carries as much of what mhw maintains as it can
> (the workstation repository's ADR-0061). This rite came from the mirror's `main` at `4882b911` (#130). Where
> it names a plugin hook, guard rule or test (`hooks/…`, `permission-guard.sh` and its numbered rules,
> `mcp-guard.sh`, `inventory-counts.test.sh` and the like), it describes that plugin; **none of those runs
> in this method**. Read any rule they held as an **instruction you follow**. What is still mechanical,
> where the workstation installed it: the **deny floor** (native deny rules by command prefix), and
> **each agent's own tool list**, which is native in Claude Code. The
> session checks that replaced the plugin's reporting hooks are in `workflow`, *Session-start
> and end-of-turn checks*.
>
> ~~**The scripts this rite runs ship with the method (#170).** the method's scripts directory in this text is the
> directory the method installs them to, the same for every agent harness, so the rite runs them from
> any repository.~~ *(Struck 2026-11-21, #489: the method installs no script; the rite runs `mhw`
> commands.)* ~~Where the method's scripts directory appears in this text, it is the directory the method installs
> the documents a rite reads to, the same for every agent harness.~~ *(Struck 2026-11-24, mhw#599: this
> rite names no installed document; the collection file's contract is in step 1.)*

> **A skill, not a command, since 2026-10-26** (the owner: *"para mim sao skills"*). Invoke it by name:
> in Claude Code, `/funnel-review`. Claude Code may also load it
> on its own when the task matches its description; the rite's steps and its owner acts are
> unchanged by that.

Run the funnel review for the period the owner named after this skill's name (default: the active
iteration, derived from the pool per `/github-milestones`, *The active sprint* — **enumerate, never type a milestone name**).

**This rite exists because it already ran once, by hand, and found something nothing else would
have.** On 2026-09-04 one session read the site's acquisition and landing-page reports, read the post
metrics, compared both against the published corpus, and located a defect neither the owner nor the
loop had named — that a teaser asserting nothing earns no comment, and that the failure sits in the
first line. **That sitting is the rite.** What it was not, until now, is repeatable: it had no
questions written down, no store, no baseline, no cap and no way to tell a run that found nothing
from a run that could not read anything.

## What this is, and the four things it is not

**It is a READ of one period's funnel, end to end** — reach, click, read, share, contact — against
the pieces published in that period, returning where it breaks.

**It is NOT a dashboard.** The value of the prototype sitting was a *located defect*, not a set of
numbers. A rite that renders metrics and stops has replaced a finding with a chart, and a chart is
the thing that gets looked at instead of acted on.

**It is NOT a gate, and it returns no ruling.** Marketing judgement has no ruler, and this
repository's own rule is that a gate with no ruler grades taste. Every observation here is advisory
and droppable. This is the same constraint `/sprint-review` carries, for the same reason, and it is
not a posture that could be tightened later — it is what makes the rite admissible at all.

**It is NOT a generator of work.** The prototype produced three tracked items from one sitting; a
rite producing three items per period is a machine for generating work, which is the failure this
loop names first. **The cap is two findings**, declared as a number in this skill's section templates (step 2; in
`mhw funnel-review` until mhw#599) and printed into every section.

**It is NOT a publisher of unbounded numbers.** Every figure ships with its sample size and the
ceiling that bounds it, or it is printed as unusable and not as a figure.

## The cadence is the RETROSPECTIVE's — it has no clock of its own

**Owner ruling, 2026-09-11, verbatim:**

> *«a avaliacao de metricas considerando que deveriamos estar trabalhando em sprints de 1 semana
> deveria ser feita no momento da sprint retrospective acho.»*

So this rite runs **at the moment `/sprint-retrospective` runs**, and the iteration length he named is
**one week**. It declares no interval of its own ~~, and `docs/loop-cadence.md` carries no per-rite
interval field~~ — a second interval axis with one member would be a configuration surface with no
reader. *(Struck 2026-10-16, #128: that record was the plugin's; this method ships none, and nothing
here declares an interval for any rite.)*

**It is a fourth rite, not a fourth step of the retrospective.** The retrospective consults each
persona that ran, in isolation, about the **method**; this reads the **audience**. Neither finds the
other's class, which is the same reason `/sprint-review` is a separate rite rather than a section of
one. The order is `/sprint-review` → `/funnel-review` → `/sprint-retrospective` → `/sprint-planning`:
this rite's section is evidence the retrospective can feed back, as the sweep's findings are, so
running it after the consultation would produce evidence the consultation could not read.

**This rite writes no report file** (owner, 2026-12-29: *«não acho que precisamos de arquivos
versionados com esses inputs gerados. somente issues após consenso dentro do time de agentes»*, #910).
Its section goes into the closing rites' one report (phw's `sprint-retrospective`, step 7). The reports
already under `docs/funnel-review/` stay as history; none is added.

**The conditional in his own sentence is carried rather than resolved.** *«considerando que
deveríamos estar trabalhando em sprints de 1 semana»* presupposes a ceremony that fires at a
container boundary. Read the mode from `docs/loop-mode.md` **before** assuming one does — and note
that under the lighter mode no rite runs at a boundary at all, so the anchor would be an anchor to
something that does not currently happen. That is a decision about the mode, not about this rite, and
nothing here resolves it.

~~**The clock carrier NOTICES this rite and cannot fire it.**~~ **The clock NOTICES this rite and
cannot fire it.** ~~`docs/loop-cadence.md` carries~~
~~`cadence-rite: docs/funnel-review /funnel-review here`, so `hooks/scripts/cadence-notice.sh` — a~~
~~`SessionStart` hook — reports how long since a report last landed in the store.~~
~~`cadence-rite: docs/funnel-review /funnel-review here FUNNEL-REVIEW-RAN`, so~~
~~`hooks/scripts/cadence-notice.sh` — a `SessionStart` hook — reports how long since a report carrying~~
~~`FUNNEL-REVIEW-RAN` last landed in the store.~~ ~~**Struck and narrowed at #473, because the struck
form was false in the direction that hides absence:** the carrier dated the newest commit under the
root, so a README and two reports that each say `FUNNEL-REVIEW-NOT-COLLECTED` were reported as this
rite's freshness while it had never read the funnel once. It now dates **only a tracked file carrying
the marker as a whole line** — *ran and found nothing* counts, *never read anything* does not — and
until one lands the notice says *"has NEVER landed a file carrying FUNNEL-REVIEW-RAN"*. The mechanism
is `docs/loop-cadence.md`'s *optional FOURTH token*. **Noticing is not firing: a hook cannot
dispatch.** And no interval is decided anywhere — the record ships with `cadence-interval-days`
undeclared and the carrier refuses to conclude rather than defaulting, which stays true until the
owner declares one.~~ *(Struck 2026-10-16, #128. The carrier record `docs/loop-cadence.md`, its
fourth token and its `cadence-interval-days` field, and the `cadence-notice.sh` hook are all the
plugin's; this method ships none of them and registers no hook at all. The #473 narrowing described
above stays true of the plugin, and its rule, that only a file carrying the marker counts, is carried
by session check 3 below. The original wording is in the plugin's `commands/funnel-review.md` at
`4882b911`.)*

**In this method the clock is session check 3** in `workflow`, *Session-start and
end-of-turn checks*. It is an instruction the session follows, not a hook. The check runs
~~`mhw rite-cadence --repo <repo> docs/funnel-review FUNNEL-REVIEW-RAN` (a Python script until mhw#477), which
considers only the files under the store whose committed content at `HEAD` carries
`FUNNEL-REVIEW-RAN` as a whole line, and dates them by the author date of the latest commit that added
more of those lines to one of them than it removed. It prints
`docs/funnel-review: last ran <date> (<commit>), dated by files carrying FUNNEL-REVIEW-RAN`, or
`docs/funnel-review: never landed a file carrying FUNNEL-REVIEW-RAN` while there is none, and it exits
1 on a git failure, so a failure does not read as *never*. So *ran and found nothing* counts, and a
README or a `FUNNEL-REVIEW-NOT-COLLECTED` report does not.~~ *(Struck 2026-12-05, mhw#598: `mhw rite-cadence`
left the CLI.)* **The check now reads the `## Rites ran` section of the iteration's milestone, and this
rite writes its line there in step 3a only for a closing report carrying `FUNNEL-REVIEW-RAN`.** So *ran and found
nothing* still counts, and a `FUNNEL-REVIEW-NOT-COLLECTED` report still does not. **Noticing is not firing:** the check
reports and dispatches nothing, and it runs only when a session runs it. It decides no interval
either: it prints a date, and nothing in this method says how old is too old.

## The route: one script for the site's analytics, the owner for the social figures (#873)

*(Struck 2026-12-28, #873: ~~a read credential in the login Keychain, a launcher and a `run_report` MCP
server for `ga4` and `site`~~, and ~~the owner's authenticated browser for the post metrics~~. The owner
saved the service account as a network secret of the cloud environment, so no server, launcher or key
reaches the session. The rulings and procedures of the two retired routes are removed from this file
rather than struck line by line; they read at commit `4942b43`.)*

**The site's own analytics (`ga4`, `site`) are read by one script of this repository:**

```sh
node apps/fed/scripts/funnel-ga4.mjs <start-date> <end-date>   # the collection file, on standard output
node apps/fed/scripts/funnel-ga4.mjs --check                   # the status and the row count, nothing else
```

- **It runs in the cloud environment.** It calls the analytics Data API with no `Authorization` header;
  the environment's proxy adds the token of its network secret for `analyticsdata.googleapis.com`. The
  session never sees the key. Outside that environment there is no token and the script fails.
- **`GA_PROPERTY_ID`** is the numeric property id, a plain variable of that environment. It is an
  identifier, not a credential, and the script never prints it.
- **It runs on Node 26**, the environment's default. Node 22 also needs `NODE_USE_ENV_PROXY=1`, or the
  request skips the proxy and is refused; the script says so instead of blaming the secret.
- **Any session or dispatched agent with a shell in that environment can run it.**
- **No run was ever compared with the GA interface.** Say so in every closing report.

**The social figures (`linkedin`, `x`, `instagram`) come from the owner.** No agent reads those
platforms. He fills them in (*I fill*) or skips them (*Skip*), step 0.

**Two consequences, and the second is this rite's sharpest property.**

1. **The rite is CONDITIONALLY COLLECTABLE.** The script reads only where the network secret exists, and
   the social figures exist only when the owner writes them.
2. **So the two states print DIFFERENT LITERALS**, each on a line of its own, in the closing report:

   | literal | what it means |
   |---|---|
   | `FUNNEL-REVIEW-NOT-COLLECTED` | **nothing was read.** There is no findings section at all — not an empty one, none |
   | `FUNNEL-REVIEW-RAN` | **the surfaces were read.** The findings section exists and may say it is empty, which is a result |

   **A rite that quietly does nothing is indistinguishable from one that ran and found nothing.** That
   is this repository's own named worst shape and it is the whole reason the two literals exist.
   Step 2's two section templates carry one literal each, and no test in this repository checks that
   each template carries its own literal and **not** the other's.

## The containment is STATED, not implied — ~~measured, at head~~ at this method's real level

**Superseded 2026-12-28 (#873): this section is about the browser route, which this rite no longer uses.**
What stands: nothing verifies that the rite ran or what it read, and nothing would notice a fabricated
collection file. The script only calls `runReport`, which reads; nothing here checks the role of the
network secret's service account.

~~**No hook in this plugin observes the browser route.** Every registered hook sits on one of three
explicit matchers or on an unfiltered event, and a browser-extension act is none of them:~~

~~**Both figures are true and they answer different questions** — 16 registrations across 15 distinct
scripts, because `preflight.sh` is registered twice. Publish whichever you mean, with its selector.~~

~~**And no registered hook reaches an external surface of its own:**~~

*(Struck 2026-10-16, #128. These three passages were measured over the plugin's hook registry, which
this method does not ship. Two fenced blocks are removed rather than struck, because a fenced command
cannot carry a strike and would read as one to run here: the block after the first passage, three
`jq` reads of `hooks/hooks.json` (its matchers, 16 registrations, 15 distinct scripts), and the block
after the third, a `curl`/`wget`/`nc` search over the registered scripts (no output) with its `gh`
calibration (11). Both are in the plugin's `commands/funnel-review.md` at `4882b911`, this text's
source. The plugin's `mcp-guard.sh` measurement that followed them is struck below.)*

**No hook observes the browser route, because this method registers no hook.** The workstation's
rule is hooks only for existential risk, and the method's tree carries no hook registry:
`git ls-files | grep -c hooks.json` prints `0` in the method's source repository. What the
workstation does install is the deny floor, and it is not a browser control: its rules are shell
command patterns and credential file paths (the `cmd`, `glob` and `file` lines of
`global/deny-floor.conf` there). A browser act is neither a shell command nor a file access, so no
floor rule names it.

**So reads and writes travel the same ungated road**, and that is a fact this rite carries rather
than a boundary it implies. Nothing verifies that the rite ran, nothing verifies what it read, and
nothing would notice a fabricated collection file.

~~**What IS mechanical, and it is a different surface entirely.** The only browser a *dispatched
persona* can reach in this plugin is `product-lead`'s read-only `chrome-devtools` subset, and
`hooks/scripts/mcp-guard.sh` denies it to every other persona by default — measured, same payload
shape, only the `agent_type` varying: `product-lead` + `navigate_page` draws no decision, and
`quality-assurance` + the same tool comes back denied with *"holds no MCP grant"*. That guard is
**not** what contains this rite's route; it contains a different one, and saying so is the point.~~
*(Struck 2026-10-16, #128: that guard is the plugin's and does not run here.)*

**What limits a different surface, and it is each agent's own tool list.** `product-lead` is the
only agent whose `tools:` line names the shipped `chrome-devtools` server (`grep -n '^tools:'
agents/*.md` in the method), and its brief records that the input-carrying tools are excluded
natively in Claude Code. That list limits the shipped server;
~~it is **not** what contains this rite's route, which is the host's authenticated browser, and the
root session that usually holds that browser is bound by no agent's tool list.~~ *(Struck 2026-12-08,
mhw#626: since mhw ADR-0058 the shipped server is this rite's route.)* For `product-lead` it is now the
route's limit too. The root session, which usually runs the collection, is bound by no agent's tool
list, so there the route is as open as it was.

## The steps

### 0 · Before anything is dispatched — does the route answer? (#473, #873)

The plugin's store held two `FUNNEL-REVIEW-NOT-COLLECTED` records before 2026-10-10, and both times the
rite learned its route was missing only after its driver had been dispatched. So check **first**:

```sh
node apps/fed/scripts/funnel-ga4.mjs --check
```

It passes on `status 200, …`, also with `no rows returned`. **Every failure is raised to the owner by
name, never skipped silently** (#131), except a rejected request. Quote the line the script printed.

| what it printed | what failed | what to do |
|---|---|---|
| `BLOCKER analytics property not declared` | `GA_PROPERTY_ID` is missing or not numeric | he sets it on the cloud environment |
| `BLOCKER analytics credential refused: HTTP 401` or `403`, saying to check the network secret | the environment's network secret, the service account's Viewer role, or the property id; or this is not that environment | he corrects it, or the run moves to that environment |
| the same line saying the run did NOT go through the proxy | the runtime, not the secret | run it on Node 26. Ask him nothing |
| `BLOCKER analytics service failing`, `BLOCKER analytics unreachable` | the service or the network, not the credential | retry later. Never ask him to change the secret for this |
| `the report request was rejected` | the query or the property id | correct it. It is not a reason to write `collected: no` |
| `the internal-traffic filter is Active; …`, from the full run only: `--check` still passes | the script excludes marked traffic by query, only while the filter is in Testing | tell him: the script needs a change. Meanwhile ask the question below |

**When the script cannot read, or when the period has social figures to fill, ask the owner ONE question,
as a picker with these two options.** Each option states its consequence, and that is the whole preamble:

| option | its consequence, stated in the option |
|---|---|
| **I fill** the missing figures in `collected/<period>.tsv` | he types them himself, and step 2 reads the file unchanged |
| **Skip** them for `<period>` | without the site's figures, one `collected: no skipped by the owner on <date>: <reason>` line is written and the run is not-collected; without the social figures only, a `#` line records the skip and the analysis runs on the site's figures |

- **The picker is asked before anything is written.** A headless session has no picker; do not replace
  it with numbered prose.
- **`FUNNEL-REVIEW-NOT-COLLECTED` is legitimate only after his answer.** Owner requirement, 2026-10-10,
  verbatim: *«lembre-se que a retrospectiva deve contemplar sempre analise dos dados de google analytics
  que temos sobre audiencia e tendencias de consumo dos conteudos para alinhamento de rota.»*
- **A file he fills** declares `collected: yes <date> owner`, or adds `+owner` to the script's
  provenance. Nothing here can tell his figures from any other assertion in the file.
- **Evidence level: an instruction.** Nothing fires this rite and nothing checks that he was asked.

### 1 · Collect — the script for the site's analytics, the owner for the social figures

**The output of this step is a committed file, not a paragraph:**
`docs/funnel-review/collected/<period>.tsv` in the consuming repository, in the shape *The collection
file* below declares. ~~in the contract the method installed beside its scripts~~ *(struck
2026-11-24, mhw#599: the contract left with the command; its declarations are below.)* Until #181 this sentence pointed
at a README inside the store, and that README lived only in the plugin's own store, in the mirror repository, which
a rite installed from the method cannot read. The main session collects it, commits it on a branch, pushes it and opens its pull request **before it
dispatches the driver**, so that the section can link it at that commit. The commit refers to an open
`ready` Issue (`Refs #N`): phw's push hook refuses a push that names none. The store is the consuming
repository's; a store kept in another repository before #181 stays there, as history, and the
baseline restarts in the consumer's. **The one exception is *A run with no audience figure*, below.**

**Read the consumer's declarations first.** Beside its store, the consuming repository declares what
this rite must not name: the analytics dimensions that carry the **piece** and the **language** of a
read, how an edition's key is derived from them, the name of its internal-traffic marking and filter,
and the saved reports the driver may read. If a declaration is missing, collect what does not need it
and say in the collection file what could not be split.

Read, for the period:

- **the site's own analytics** — save the script's output as the collection file:
  `node apps/fed/scripts/funnel-ga4.mjs <start-date> <end-date>`. It carries the `collected:` line
  (provenance `ga4-data-api`), the `internal-traffic:` line, the `figure:` lines and the `session-row:`
  lines. It holds: sessions, engaged sessions, users and events; sessions by channel, by source and
  medium, by landing page and by `locale`; every event, with the declared ones that returned no row named
  in a `#` line; and, per piece × per language, `<event>_events:<piece>:<language>` and
  `<event>_users:<piece>:<language>` (no users line where two slugs add up to one piece and language).
  A slug that is no published article's is dropped from those. It does **not** read page views by path
  or `key_events`. Keep its `#` lines: they are its warnings;
- **the reading marks** (#903), per piece × per language:
  `article_progress_<25|50|75>_users:<piece>:<language>`, the users who reached that mark; the sample size
  is the whole site's `article_progress` users. The `article_progress_events` and `article_progress_users`
  figures add every mark together, so they are not a reading depth. Where a piece and language has one mark,
  each other mark with no row is a `#` line and never a zero, and so is a mark that two slugs of the piece
  share. Read the marks within these limits:
  - **a mark is not proof of reading.** It means that a block at that share of the article's block count
    entered the screen. The 25 percent block can be on the first screen, and a jump to the end can fire all
    three. Never average the marks (ADR-0005);
  - **the three figures are not a strict funnel.** A deeper mark can show more users than a shallower one:
    each mark is sent once per tab visit and article, across both languages, so a reader who switches
    language midway leaves 25 in one and 50 in the other. A short article can also lack a mark;
  - **never add the three figures:** the same reader is in each;
- **then the post matching:** `node apps/fed/scripts/funnel-posts.mjs <period>` reads the session rows
  and prints one `figure:` line per post and reader language; add those lines to the file. ~~A Story and a
  Short are one post per language~~ *(struck 2027-01-01, #954: a piece has one Story, in the language the
  owner picks)*. A Short is one post per language. Their figures are named by language
  (`sessions_post_instagram-pt`, `sessions_post_instagram-en`), and each
  counts only the sessions that landed on its own edition; `declarations.md` says where the rest counts.
  With a linked post
  recorded and no usable session row (none, or rows that add up to 0), it prints one `#` line saying no post
  was measured, and no post figure; add that line instead. With no linked post recorded, it prints no `#`
  line, only the `baseline:` line;
- **never add values across `locale`.** `locale` is an event parameter, so one session can count under
  two values: the `sessions_locale_*` lines and the session rows can add up to more than `sessions`.
  Take a total from the line that has no `locale`. Two limits of the post figures follow: their sample
  size is the sum of the session rows, and a session with no custom event has no `locale`, so it is in
  neither language's figure;
- **a neutral share address**, one that carries no language of its own, **stays a page-path figure**
  (`sessions_landing_neutral_blog_<slug>`, which counts only the sessions that landed there): it is never
  assigned a language;
- **the post metrics** ~~for each piece published in the period~~ for **each post** published in the
  period, whatever its format — impressions, reactions, comments. **The owner fills them** (step 0). *(Widened 2026-11-23, mhw#564: a
  rotation post has no piece behind it, so "each piece" missed it.)* **Each
  post figure carries the post's format code** from `published-voice` rule 26, read from the post
  record the consuming repository keeps, in the post spelling
  `<metric>.<format>.<post>` (for example `reactions.F2.<post>`). A post whose record carries no code is
  written with the format `unlabelled`, **never with a guessed code**;
- **nothing else.** ~~X analytics are out of scope by name; they were not read even in the prototype.~~
  *(Struck 2026-12-28, #873: X and Instagram figures, where he has them, are also his to fill.)*

**Declare the internal-traffic state; never leave it to be assumed.** The collection file carries one
column-0 line, `internal-traffic: <none|testing-excluded-by-query|active> <effective-date> <how>`, and
the section header prints it. A file without it prints an UNDECLARED line saying the figures may
include the owner's own sessions. By the state of the property's internal-traffic filter:

- **in Testing** — exclude marked traffic in every query, declare `testing-excluded-by-query`, **and**
  collect the count of marked sessions in the window as a `figure:` line of its own. That count is the
  calibration figure: it says how much the exclusion removed;
- **Active** — declare `active` with the date it took effect. From then on the property drops marked
  sessions before any query sees them, so **the calibration count can no longer be observed**. A
  window that starts before the effective date is **only partly filtered**: say so in the section, and
  do not compare it with a fully filtered period as if the two were alike;
- **no marking exists** — declare `none`, and read every figure as including the owner's own sessions.

#### The collection file — its shape, read literally

**This section is the collection file's contract.** ~~The store contract the method installed
beside its scripts~~ *(struck 2026-11-24, mhw#599: that contract, its fixtures and `mhw funnel-review`
left the CLI together; what they declared is here.)*
Each declaration is positional, at column 0, read literally. A token that can also occur inside
wrapped prose is not a declaration; a **position** is.

```
collected: yes <date> <provenance>                                   the surfaces were read
collected: no  <reason>                                              they were not, and this is NOT "no findings"
internal-traffic: <none|testing-excluded-by-query|active> <effective-date> <how>
figure: <surface> <metric> <value> <sample-size>
```

- Lines starting with `#` and blank lines are ignored. Only the first `collected:` and the first
  `internal-traffic:` line count.
- **A skipped period** is `collected: no skipped by the owner on <date>: <reason>`; **a file the owner
  filled in himself** declares `collected: yes <date> owner`.
- **`<surface>` is a closed set:** `ga4` and `site` (the site's own analytics), `linkedin`, `x` and
  `instagram` (platform-reported). Any other surface is UNDECLARED (step 2).
- **`<metric>`** is a whole-site name, or `<metric>:<piece>:<language>` for a per-piece, per-language
  figure, or `<metric>.<format>.<post>` for a post figure. No part carries a space or a `:` beyond
  these separators. A post figure carries no language, so it gets no language caveat.
- **`<sample-size>` is mandatory and is digits only.** A line without one is not a figure.
- **The period name is any string that sorts.** ~~The prior period is the greatest collected name
  lexically below this one~~ *(Struck 2026-12-30, #921: a file with no audience figure is no
  baseline.)* **The prior period, which is the baseline, is the newest earlier collection file with a
  figure other than `marked_internal_*`:** the greatest such name lexically below this one; lexical on
  purpose, so mix no two naming conventions in one store.
- **The collection file is the only file of a period.** ~~It is the only record that a surface was read,
  and what the next period compares against.~~ *(Struck 2026-12-30, #921: a run with no audience figure
  commits no file, and the closing report records it.)* The analysis is derived from it and is not
  committed.

#### A run with no audience figure commits no file (#921)

**The case is: `collected: yes`, and no figure other than `marked_internal_*`, social figures
included.** Decide it on the finished collection: the script's output, the post lines and the owner's
figures. Then:

- **no collection file is committed:** remove the uncommitted `collected/<period>.tsv`, and open no
  pull request for it;
- **the closing report carries the script's output word for word**, with every line added to it since;
- **there is no file to analyse:** the main session fills the section, and `product-lead` is not
  dispatched.

An unusable `figure:` line is not a figure, so it does not take a run out of this case; the section
still quotes it under `### Unusable collection lines`. A `collected: no` file is not this case and is
committed: it records a period nobody read, which nothing else in the store shows.

~~**Write `collected: no <reason>` and stop when the browser is not authenticated.**~~ *(Struck
2026-11-01, #131: it let the not-collected file be written without asking him.)* **When the script
cannot read, go back to step 0's picker; write `collected: no <reason>` and stop only after his
Skip.** That is the honest output of a step that could not run, and it is what makes the not-collected
literal reachable. Do not guess a number, do not carry one forward from the prior period, and do not
omit the file. *(The note on whether a dispatched agent can drive the owner's browser was removed
2026-12-28, #873: no step drives a browser.)*

### 2 · Analyse — you compute it, against the committed file, and every figure cites its line

~~`mhw funnel-review <period>`~~ *(struck 2026-11-24, mhw#599: the command left the CLI. The owner
accepted the trade on 2026-11-23, «Aceito, com fonte»: the driver computes the figures, each citing its
source, and the report is no longer byte-for-byte repeatable.)* **No network call, no credential, no
browser:** read `docs/funnel-review/collected/<period>.tsv` and the prior period's file, both committed,
and nothing else. A run with no file has nothing to read there: its section is filled from the output
the report carries.

**1. Decide the state from the `collected:` line, and nothing else.**

- *A run with no audience figure* (step 1) → **RAN**, although no file is committed: "None" under
  figures and under findings, and the section says that zero rows do not prove zero audience. Its
  `marked_internal_*` lines stay in the carried output, not under figures.
- Otherwise: no collection file at that path, a file with no column-0 `collected:` line, or one that
  says neither `yes` nor `no` → **NOT-COLLECTED**, with that reason.
- `collected: no …` → **NOT-COLLECTED**, quoting the line as the reason. No figure below it is used.
- `collected: yes …` → **RAN**.

**2. On RAN, turn each `figure:` line into one figure, and cite it.** For every figure, write:

```
- <surface> · <metric> = <value> · n=<sample-size> · <baseline> · <ceiling>[ · <locale caveat>] · source: collected/<period>.tsv line <L>
```

- **`source:` is the line number in the committed collection file**, so the owner can check the figure
  against the line it came from. A figure with no source line is not written. A number you derived
  yourself (a ratio, a sum, a group by network and format) is written as derived and names every source line it
  used: `derived from collected/<period>.tsv lines <L1>, <L2>`.
- **`<baseline>`**: the prior period's line with **the same surface and the same metric, compared as
  plain strings** (a `.` matches only itself): `prior <prior> = <value> (n=<n>), collected/<prior>.tsv
  line <L>`; `not measured in <prior>` when it has no such line; `no prior period on record` when there
  is no prior file.
- **`<ceiling>`**, by surface, and it rides with every figure:
  - `ga4`, `site`: `consent-ceiling: consenting sessions only — the consent banner gates analytics on
    this site, so a reader who declined is invisible by design`;
  - `linkedin`, `x`, `instagram`: `consent-ceiling: does not apply to <surface> — this figure is platform-reported,
    the consent banner gates nothing there, and the platform's own sampling is unstated and
    unverifiable from here`;
  - anything else: `consent-ceiling: UNDECLARED for surface <surface> — read the figure as unbounded,
    and declare the surface before quoting it`.
- **The locale caveat**, only on a `<metric>:<piece>:<language>` figure: `locale-caveat: a link pinned
  to one language sets this value by the link, not by the reader`.
- **A `figure:` line with fewer than four fields, or a sample size that is not digits, is UNUSABLE**:
  quote it verbatim under `### Unusable collection lines`, with its line number, and never as a figure.
  Dropping it would hide that a collection came back wrong.

**3. The internal-traffic line.** Copy the file's `internal-traffic:` line verbatim into the header when
its state is one of the three and it carries a date and a `<how>`. Otherwise write
`internal-traffic: UNDECLARED — figures may include the owner's own sessions`, quoting what the file
declared, if anything.

**Check before you return it**, because nothing else will: every figure's value and n are the ones on its
source line, every baseline is the prior file's line it names, and no figure lacks a `source:`. The
figures are your reading of the file, not a computation anyone can re-run byte for byte; the source
citation is what makes each one checkable.

### The section of the closing report — two templates, one per state

It is a section of the closing report, never a file in the repository. `<link>` is
`https://github.com/<owner>/<repo>/blob/<commit>/docs/funnel-review/collected/<period>.tsv`, with the
commit that holds the file read. A run with no file has no `<link>`.

**NOT-COLLECTED** (no findings section at all):

```
## Funnel review — <period>

collection: <link>
cap: 2 findings, the ceiling and not a quota
<the internal-traffic line, or UNDECLARED>

FUNNEL-REVIEW-NOT-COLLECTED

Nothing was read this period. Reason: <the reason>

This is NOT "the funnel is healthy" and it is NOT "no findings". No surface was reached, so this
section makes no claim about the funnel at all.
```

**RAN**:

```
## Funnel review — <period>

<"collection: <link>", or for a run with no file: "collection: none committed, no audience figure. The script's output, word for word:" and that output in a fenced block>
cap: 2 findings, the ceiling and not a quota
<the internal-traffic line, or UNDECLARED>

FUNNEL-REVIEW-RAN

### Figures

<one line per figure, as above; or "None. The surfaces were read and returned no usable figure.", followed on a run with no file by "Zero rows do not prove zero audience.">

### Unusable collection lines

<only when there is one>

### Findings

<at most 2, or "None this period">

### What I would leave alone
```

The literal is on a line of its own, **exactly once**, and the two never appear together. The cap line
is in every section. The closing report may be written in the owner's language; the literals, the figure
lines and a candidate's two lines stay as written here.

### 3 · Return — at most two findings, into the closing report

`product-lead` returns the section as its answer and writes no report file. The main session puts it
into the closing report word for word, and keeps it in its scratchpad until then. `product-lead` is the
driver where the project's root
brief gives it the market side: since mhw#578 its method brief carries none, and a consuming project
that runs this rite carries that half as a rule in its own brief (this rite leaves the method with the
content lane, mhw#577). **In a project with no such rule, do not dispatch it for this rite: say so.**
The owner named that view for exactly this work. It is dispatched for step 2, with the commit that holds
the collection file. A run with no file dispatches no one (step 1).
Where no closing rites run, the section is delivered alone, as the closing report would be.

**When the analysis compares posts, it groups them BY NETWORK AND FORMAT CODE (mhw#564, #910).** The
network is the figure's surface (`linkedin`, `x`) and the code is its format segment. Compare only
posts that share both: `linkedin` `F1` against `linkedin` `F1`, `x` `F1` against `x` `F1`, `F2` and each
`F3` variant likewise, on **reactions and comments**, which are what a post is measured on; impressions
are context, not the score. **A figure of LinkedIn and a figure of X are never one format:** `F1` is a
digest on LinkedIn and an opinion thread on X (`published-voice`, rule 26), so never pool or rank the
two networks together. Never pool formats into one average, and never compare a rotation post with an
`F1` post as if alike: one carries a link and an article, the other carries neither. **`unlabelled`
posts are reported as such and left out of every comparison.** Say the n of each group beside it; one
post in a group is a story about one post. A group figure is a derived figure (step 2): it names every
source line it used.

**A finding is:** what the numbers show · the figure that shows it · what it costs · the change
proposed, or the price of leaving it. **At most two, the driver choosing which** — and *"None this
period"* under the heading is a result, where a deleted heading is a step that silently did not run.

**A finding MAY carry a candidate rule for `published-voice` (#473)** — the one path from what the
audience did to the ruler that governs the next draft. Before this, the ruler was recalibrated from
one source only: the owner's own rejections, relayed by hand (#471, #472). **The shape, and each part
is what #471 and #472 already did by hand:**

```
Candidate rule: <the rule, one sentence, in the ruler's own register>
Evidence: <each `figure:` line it rests on, quoted verbatim from collected/<period>.tsv, n included>
```

- **Evidence is quoted, never paraphrased, and only from a committed collection file.** A candidate
  whose evidence is not a `figure:` line in this period's collection — or the prior period's, for a
  movement — **is not proposed.** An observation with no citable figure is still a finding; it is not
  a candidate.
- **It is a candidate inside a finding, not a third finding.** The cap is unchanged.
- **The not-collected branch carries none**, because it carries no findings section at all.
- Write the two lines only for a real candidate, never as an example. Step 4 says where it goes.

**The honest bound on a candidate, stated with it rather than discovered later:** the samples are
small — #473's own body reports one read event reaching a single-digit number of users over four
weeks, a figure it publishes without a command, so nothing in this tree can re-derive it — so **a
candidate is a story
about that n**, and its evidence line shows the n precisely so the owner can weigh it.

### 3a · Record the run in the iteration's milestone (mhw#598)

**When the rite has finished, once the closing report is delivered, record the run in the description of
the milestone of the iteration whose retrospective this rite runs beside.**
This line is what proves the rite ran (owner, 2026-11-23: «Seção no milestone»), and session check 3 of
`workflow` reads it. The section is `## Rites ran`, one line per rite,
`- funnel-review <YYYY-MM-DD> <closing report link>`; a second run for the same iteration replaces this rite's line.
**Only a closing report carrying `FUNNEL-REVIEW-RAN` is a run.** A `FUNNEL-REVIEW-NOT-COLLECTED` one
writes no line.
Use today's UTC date and the URL of the closing report. That page is private, so the link may not open
for other readers; the owner accepted that price (#910). Compose the new description from the current
one:

```
# rite-record: funnel-review
gh api repos/<owner>/<repo>/milestones/<number> | jq -rs --arg rite funnel-review --arg date <date> --arg link <report-link> '
def lines: (.description // "") | gsub("\r"; "") | sub("\n+$"; "") | split("\n");
def section_end: (map(test("^## ")) | index(true)) // length;
if length != 1 or (.[0] | type != "object" or (has("number") | not))
then error("rite record: the milestone read failed") else .[0] end
| if ($rite | test("^(sprint-review|funnel-review|sprint-retrospective|sprint-planning)$") | not)
  or ($date | test("^[0-9]{4}-[0-9]{2}-[0-9]{2}$") | not)
  or ($link | test("^https://[^[:space:]]+$") | not)
then error("rite record: a bad rite name, date or report link") else . end
| lines as $ls
| ("- " + $rite + " " + $date + " " + $link) as $row
| ($ls | index("## Rites ran")) as $h
| if $h == null then
    (if ($ls | length) == 0 then [] else $ls + [""] end) + ["## Rites ran", $row]
  else
    ($ls[$h + 1:] | section_end) as $n
    | $ls[:$h + 1]
      + [$ls[$h + 1:$h + 1 + $n][] | select(. != "" and (startswith("- " + $rite + " ") | not))]
      + [$row]
      + (if $n < ($ls | length) - $h - 1 then [""] + $ls[$h + 1 + $n:] else [] end)
  end
| join("\n")'
```

It keeps the rest of the description and prints the new text; a failed read, a bad date or a bad link
exits non-zero and prints nothing. `Write` that text to a scratchpad file, then update under the expect-before-update
guard of `/sprint-planning` step 4a: keep the description the compose read, read it again
(`gh api repos/<owner>/<repo>/milestones/<number> --jq .description`), and only if it is unchanged run
`gh api repos/<owner>/<repo>/milestones/<number> -X PATCH -F description=@<path>`. If it changed,
compose again. **If the update fails, say so in the rite's report to the owner**: until the line is
written, session check 3 reads this rite as not having run. Nothing writes the line but this step.

### 4 · A candidate rule becomes an Issue, after the agents' consensus

**A candidate rule reaches `published-voice` only by the owner's ruling.** He holds the voice; a
metric does not get to change how he writes. Nothing in this rite edits the ruler.

1. **Consensus first.** `tech-lead`, `product-lead` and `harness-engineer` review the closing report
   (phw's `sprint-retrospective`, step 7; where no closing rites run, dispatch the three the same way).
   The dispatch asks each to **accept or reject each candidate**. It is agreed only when all three
   accept: silence is not consensus. Where they disagree, the report gives the owner the disagreement as
   a decision, and no Issue is filed before he answers.
2. **The main session files one Issue for each agreed candidate** (`AGENTS.md`, rule 11; owner,
   2026-12-29). A dispatched agent files none. The Issue is labelled `loop`, is titled
   `Candidate rule: <the rule>`, and has **no `ready` and no milestone**. Its body quotes each `figure:`
   line verbatim, n included, and links `docs/funnel-review/collected/<period>.tsv` at its commit
   (`https://github.com/<owner>/<repo>/blob/<commit>/<path>`). Where an open Issue already carries the
   rule, add the new figures there as a comment instead.
3. **The owner rules in a comment on the Issue, at planning.** Adopted: it gets `ready` once its
   description is closed (`workflow`, *How work enters*), and the `published-voice` edit goes through the
   normal lane. Held: it stays open. Not adopted: he closes it.

**The queue is the open Issues**, read with:

```
gh api repos/<owner>/<repo>/issues -X GET -f state=open -f labels=loop -f per_page=100 -f page=<page> --jq '"\(length) on this page", (.[] | select(.title | startswith("Candidate rule: ")) | [.number, .title] | @tsv)'
```

Read page 1, 2 and so on until a page says fewer than 100. No report held an open candidate when the
queue moved here (#910).

**A finding with no candidate rule follows the same consensus:** what all three accept as work is filed by
the main session, with no `ready` and no milestone, **under its own title and with the type label of what
it changes**, never `Candidate rule:`; otherwise it stays an observation in the closing report. Beyond
that exception,
only the owner opens work, as `workflow`, *Review does not open work*, states. No layer holds it.

## The questions this rite answers — the corpus, and what it costs

**Read the published corpus out of the consuming repository, never from a list here.** The pieces are
in that repo's own content tree, and a list in this file would rot the way a route list rots. Per
period, against that corpus:

1. **Reach** — did anything published in this period get in front of anyone, and from where?
2. **Click** — did reach become a visit?
3. **Read** — did a visit become a read? *(The prototype found this unmeasured; whether the site's
   declared read events actually fire is a question about the consuming repository, not this rite.)*
   **And did the read reach the DEPTH?** The owner's ruling recorded on #473 is that a piece is layered — accessible
   on the surface, with the detail and references underneath for whoever descends. The depth sits
   later in a piece than the opening, ~~so whether readers reach it is a question the read-depth
   percentages already answer per piece, with no new measurement.~~ ~~*(Struck 2026-12-28, #873: the script
   does not split `article_progress` by `percent`, so the percentages are not collected.)* Per piece, only
   `article_end_reached` says anything about depth: whether the end was reached.~~ *(Struck 2026-12-30,
   #903: the script now collects each mark.)* Per piece, the reading marks and `article_end_reached` say
   something about depth, within the limits step 1 states. *(A question to read, not a threshold: no number
   here says what depth is enough.)*
4. **Share and contact** — did a read become anything at all?
5. **Against the prior period** — which step moved, and is the movement bigger than the sample?

**The honest bound on all five: the per-piece numbers are small.** The prototype's per-article
figures rested on single-digit session counts, and a finding drawn from six sessions is a story about
six sessions. Say the n beside the number or do not say the number — which is why the analysis half
refuses to print a figure that arrived without one.

## What nothing enforces, said before any green is read

- **Nothing fires this.** `/sprint-retrospective` names the moment; that is an instruction in a
  command file. ~~The clock carrier reports that the artifact is stale, one session late~~ Session
  check 3 reports when the rite last ran, when a session runs the check, and **cannot dispatch** — noticing is not firing, and the two words must not be collapsed.
- **Nothing observes that it ran, or that it read anything.** A collection file asserting
  `collected: yes` with invented numbers produces a byte-identical run to one the script printed.
  Nothing in this harness can tell them apart.
- **Nothing pairs a closing report with its collection.** A section with no committed collection file
  behind it passes every check in this repository. That is legitimate only for *A run with no audience
  figure* (step 1), and nothing checks that a run was one, or that the output it carries is what the
  script printed.
- **Nothing recomputes a figure (mhw#599).** The driver reads each figure off the collection file and
  cites its line; no command re-derives it, so a misread value or a wrong baseline line passes every
  check here. The `source:` citation is what lets the owner check one against its line. The owner
  accepted this on 2026-11-23 (*«Aceito, com fonte»*) in place of `mhw funnel-review`'s byte-for-byte
  output.
- **Nothing counts the findings in a closing report.** The cap is an instruction: no shell can count
  findings inside a model's prose.
- **Nothing makes the step-0 check run before a dispatch.** It is an instruction to the context about
  to dispatch; no layer observes a dispatch, so a driver sent without the check is caught only by the
  not-collected section it then returns.
- **Nothing checks a candidate's evidence against the collection file.** An Issue quoting a `figure:`
  line that is not in `collected/<period>.tsv` passes every check here; the owner reading the two side
  by side is the only comparison.
- **Nothing checks that the leads agreed, that an agreed candidate was filed, or that
  `/sprint-planning` put it to the owner.** All three are instructions. A filed Issue stays open until
  he rules.
- **Nothing observes whether a piece improved after a candidate became a rule.** No layer reads a
  draft against a prior one, and at these sample sizes a movement in the next period is not evidence
  of a cause. A later period's funnel is what there is, and this rite already says it cannot attribute.
- **Nothing checks that a figure was actually split (#181).** The analysis prints the language caveat
  on every figure spelled `<metric>:<piece>:<language>` and on nothing else, so a per-piece figure
  collected unsplit, under a whole-site name, prints as a whole-site figure with no caveat and no
  warning.
- **Nothing checks that the declared internal-traffic state is true (#181).** The section header prints what
  the collection file declares. A file that says `testing-excluded-by-query` over queries that
  excluded nothing reads exactly like one whose queries did.
- **The calibration count disappears once the filter is Active (#181).** While the filter is in
  Testing, the count of marked sessions says how much the exclusion removed. Once it is Active the
  property no longer keeps those sessions, so nothing can be counted, and from then on there is no
  figure that shows the exclusion is working.
- ~~**`hooks/scripts/inventory-counts.test.sh` asserts this file's rules are WRITTEN.** It cannot~~
  ~~assert that a session obeyed any of them, and no arm anywhere claims otherwise.~~ *(Struck
  2026-10-16, #128: that suite is the plugin's.)* **When this text was copied from the method, what read it
  there was narrow, and it read strings.** ~~`global/method/method_commands_test.py`~~ `test/render/method-commands.test.js` (#489) asserted that
  it carried the headings `## The steps` and `## What this rite cannot see`. mhw's `test/method/funnel-review.test.js`
  asserted that it carried no verdict literal and no decision field, that it published the
  candidate-queue selector verbatim, and that it carried the collection file's shape, both report
  templates and the source citation. Those suites are the method's, which no longer ships this file,
  and no test in this repository makes those checks. None asserted that a session obeyed any rule
  here.

**By this loop's own test — *would something stop me, or only my memory?* — this rite is an
instruction.** What it changes is that ~~the analysis is repeatable~~ every figure cites the line it
came from (struck 2026-11-24, mhw#599: the model computes it now), the baseline has a home, and the
two states that used to look identical now print different strings — and, since #473 in the plugin
and #128 here, that the clock counts only the second of them, and that a finding has a written shape by which it can reach the
owner as a candidate rule Issue.

## What this rite cannot see

- **Anyone who declined consent.** The site's banner gates its analytics entirely, so every
  site-side figure is a count of consenting sessions and a reader who declined is invisible by
  design. That ceiling rides with every site-side figure the analysis prints.
- **Anything a platform does not report.** A post's own metrics are the platform's numbers, with the
  platform's own unstated sampling, unverifiable from here — which is why the ceiling clause is
  surface-aware and says something different on those lines rather than pasting the site's.
- **Whether a number caused anything.** It reads a funnel; attribution is not in the data and
  inventing it is the failure mode this rite's *not a dashboard* clause is aimed at.
- **Every defect in the method, and every defect a reader would meet on the page.** Those are
  `/sprint-retrospective`'s and `/sprint-review`'s classes respectively. Four rites, four blind
  spots, none covering another's.
