_This site is the argument. This page is the blueprint — how it's built, and how you'd build your own._

## I started the year lost

A project that was not going well, a pile of catch-up obligations on AI tooling, and things degraded until the end of the year. **Kiro** had been within reach for a while by then, and I started the year willing to learn how to use it. And there is a detail I suspect a lot of senior engineers are living through and not saying out loud: **I had the agentic development tool in hand — and still felt outside the hype.**

Because the problem was not the tool; it was where I was going to use it. At that point in the year, all the AI work I was close to split into two halves: the modelling, which is strong, and the rest — systems integration, legacy that cannot be replaced, the ordinary complications of corporate IT. That second half is where I have spent eighteen years, and it is the one with no ready-made use case to learn on — the case has to turn up on its own, in real work.

The case that turned it around was not this site. **At the beginning of the year, in January**, I started building an authentication and authorization mechanism on the side — dense business rules, custom-built on Spring Boot and Spring Security, integrating legacy systems. **I would never have delivered that without an agentic development tool** — and it was not only the deadline: I was carrying tech-lead responsibilities on that project **at the same time**. That is what the tool bought. Not typing speed: both of those fitting into the same week. And nothing is more fun to me than seeing an application running beautifully — at a scale I could not reach on my own. That was where I saw something I had not seen in a long time: if the requirement is where I stay and the code is worked by AI-DLC, a software engineering project can be more audacious. Not as a forecast — as what I saw at that moment, with the thing running in front of me.

> "Computer programming is an art, because it applies accumulated knowledge to the world,
> because it requires skill and ingenuity, and especially because it produces objects of beauty."
>
> — Donald Knuth, 1974

![White serif lettering standing off a pale museum wall, angled away from the camera, with Donald Knuth's name and the year 1974 below it to the right.](/photos/knuth-cv-museum.jpg "Fifty years before me, someone had already named the part I like most — and the wall is in the museum that exists to record it.")

**The holiday was in May, in San Francisco and the Valley, and the rest of this page comes out of it.** There was not a place I passed through without some AI offering in it — on the train, on the street, in a shop window, on the lanyard of the person next to me. I came back with the idea of what to do, and since then I have run it on two fronts: an internal one, at work, with **Kiro**, and this one, in public, with **Claude Code**. Two harnesses running the same kind of work is what lets me separate what comes from the model from what comes from the setup around it.

One morning I took the Caltrain south — 8:57, next stop Palo Alto. The carriage was open laptops end to end, loops running, people trading ideas out loud on the way to work. It was not an event, not a community, nothing arranged. What I concluded from that, rather than saw: a lot of people doing the same kind of work, in the same place, at the same time — close enough to overhear without asking and to answer without scheduling. I was inside that for one week, in May. The rest of the year, I am not.

![A montage of three frames from the same week: on the left, me and my partner on a paved walkway beside a row of red, yellow and turquoise bicycles, with trees and a clear sky behind; top right, the onboard display in a Caltrain carriage, reading "Southbound · 510 EXPRESS · 8:57a" and, below it, "NEXT STOP Palo Alto"; bottom right, a museum case holding a 2007 iPhone taken apart behind acrylic, its components labelled — camera, light sensor, mic, speaker, SIM, vibrator — under the legend "iPhone · INTRODUCED IN JUN 2007".](/photos/may-week-montage.jpg "One week, in May: Google's visitor centre in Mountain View, the 8:57 Caltrain south, a case at the Computer History Museum. One train, one morning, no measurement. This is not data; it is what I saw.")

Outside that week the carriage does not exist, and it is what the public front stands in for — there is a reason the front exists rather than a notebook. There are far too many configuration options — which harness, which hooks, which persona, which gate, which model — and nobody has enough sessions to test them all alone. **Trading each other's experience of using AI is what will speed that learning up**, and that is why what is here is the whole setup, not only the conclusion it reached.

## What the requirement demanded, and the architecture it justified

The requirement for this public front is short: **publish content, in two languages, with the whole build in the open.** That is what decides the architecture, the bill, and the rest of this page.

And it **was not built lean**. It was built full and then cut: there was a backend platform — BFF on Lambda, DynamoDB, Cognito, SES —, a Lambda@Edge rendering OG images per request, a link-unfurl service, GitFlow with staging and production, and an offline-first PWA. A database with nothing to store. Auth with nobody to authenticate. A staging environment for a site whose revert is a merge. Each one was defensible when it was decided, and none survived the question *"what is this for, here"* — and every reversal is on the record, inside the decision that replaced it: the backend platform and the PWA in [ADR-0002](https://github.com/tedeuxx/tadeumendonca-io/blob/main/docs/adr/0002-fully-static-spa-no-backend.md#what-this-replaced), the edge OG renderer and the link unfurl in [its build-time section](https://github.com/tedeuxx/tadeumendonca-io/blob/main/docs/adr/0002-fully-static-spa-no-backend.md#what-this-replaced-the-edge-og-renderer-and-the-link-unfurl), GitFlow in [ADR-0003](https://github.com/tedeuxx/tadeumendonca-io/blob/main/docs/adr/0003-trunk-based-single-environment.md#what-this-replaced).

**The cut is not this page's subject; it is the consequence.** What is left is three things — a static site, a dev-loop plugin and an agent runtime — and they are not tiers of one system: **each one exists without the other two.** The site runs without the plugin. The plugin installs in any repository. The runtime is not mine. The `tadeumendonca-skills` plugin is disabled in this repository, and the method that runs here comes from the workstation at user level. What sits in the middle is the one thing none of the three delivers on its own — and it is where the way I build this lives, which is the way I want to be hired to build: AI-native development with the SDLC rigor most AI work skips, a loop built on **Context & Harness Engineering**, with AI-DLC running inside it.

```venn
accTitle: The three pillars, and what sits in the intersection
accDescr: Three circles of the same size, overlapping, with one shared intersection at the centre. The first circle is the solution, the tadeumendonca-io repository, and inside it sit the React SPA built with Vite and TypeScript, the Terraform that provisions CloudFront and S3, the pipeline with its gates and its deploy, and the markdown content held in the repository itself. The second is the harness customization, the tadeumendonca-skills repository, and inside it sit the personas in the agents directory, the hooks registered in hooks.json, the skill library in the skills directory, the eight commands a person types in the commands directory — autonomy, blueprint, handoff, need-me, new-issue, new-prd, prd-to-issues and what-else — and the methodology ADRs. The third is the harness runtime, Claude Code, and inside it sit the orchestrator and the subagents, the six hook events it fires — PreToolUse, UserPromptSubmit, SessionStart, Stop, SubagentStart and SubagentStop — the permission policy, and the tools with MCP. At the centre, where all three overlap, it reads Context & Harness Engineering. That is the claim the drawing makes: none of the three circles is the discipline on its own, it is what exists where the three meet.
centre: Context & Harness | Engineering
pillar: The solution | tadeumendonca-io
- React SPA · Vite · TS
- Terraform: CloudFront, S3
- Pipeline: gates, deploy
- Markdown in the repo
pillar: The customization | tadeumendonca-skills
- Personas in agents/
- Hooks in hooks.json
- The skill library
- Commands you type
- Methodology ADRs
pillar: The runtime | Claude Code
- Orchestrator, subagents
- Six hook events
- The permission policy
- Tools and MCP
```

What sits in the intersection is the actual work: deciding what the harness **refuses**, what it **advises** and what it only **documents** — and then proving the inventory of that is still true.

**The launch showed the output. The case shows the machine.**

## Pillar 1 · the solution

A fully static SPA — React + Vite + TypeScript — served from **S3 behind CloudFront**, with two small CloudFront Functions, one rewriting clean URLs and one setting a language hint. No server, no database, no auth. The content is markdown in the repository itself, and every published route is **prerendered** at build, in both languages — an article can be held back before publication, and a held one is compiled into the bundle without ever being prerendered.

*(→ [ADR-0002](https://github.com/tedeuxx/tadeumendonca-io/blob/main/docs/adr/0002-fully-static-spa-no-backend.md) fully static / no backend · [ADR-0013](https://github.com/tedeuxx/tadeumendonca-io/blob/main/docs/adr/0013-s3-cloudfront-hosting.md) S3 + CloudFront)*

End to end, backstage included — and **the interesting thing about this picture is what is not in it**:

```mermaid
flowchart LR
  accTitle: The lanes and the tiers — what the reader meets, and what keeps it standing
  accDescr: A grid read from left to right, four columns wide — public, devices, frontend and cloud infra — with three lanes stacked inside them. The top lane is the audience, what the reader meets on the site: the public arrives from a link, the device asks for a URL, and what comes back is prerendered HTML in both locales, with the React SPA taking over afterwards and no third party loaded before the reader allows it — GA4 only on consent, YouTube only on a click. That page comes whole from the cloud infra column: Route 53, ACM, CloudFront with its two functions, the URL rewrite and the language hint, and a private S3 bucket that answers only that distribution. Between frontend and infra there is no backend column, and that absence is the claim this drawing makes: there is no application tier, because the requirement never asked for one, and what of mine runs per request is those two small functions at the edge, neither of which renders anything. The two lower lanes are the backstage, what nobody sees and what keeps the operation running. The production lane: I open the Issue and ratify the irreversible; GitHub is the console, from any device, and a claude mention runs the agent inside CI with no machine of mine switched on; the repository and the build carry the CI gates every merge request runs, and produce both locales and the CV PDF, while the personas come from the method installed at user level and no hook refuses anything here; Terraform applies the infrastructure pipeline-only, with state in Terraform Cloud. The operation lane is the thinnest, and it is thin as a finding rather than by design: what I measure is GA4 after consent, so whoever declines is never counted; nothing watches the reader's device, no RUM, no access log and no uptime monitor; after every deploy a smoke run hits the live apex and checks that each published function is this repository's; and over the whole account there is a budget that emails, which is the only continuous watcher there is.
  subgraph T1["PUBLIC"]
    A1["AUDIENCE<br/>readers, recruiters<br/>whoever arrived from a link"]
    B1["BACKSTAGE · production<br/>me — I open the Issue<br/>and ratify the irreversible"]
    C1["BACKSTAGE · operation<br/>what I measure:<br/>GA4 only after consent<br/>whoever declines is never counted"]
  end
  subgraph T2["DEVICES"]
    A2["browser, phone<br/>and the LinkedIn and X scrapers<br/>asking for the same URL"]
    B2["GitHub, from any device<br/>Issue, comment, PR<br/>a claude mention runs the agent in CI"]
    C2["nothing watches the device<br/>no RUM, no access log<br/>no uptime monitor"]
  end
  subgraph T3["FRONTEND"]
    A3["prerendered HTML in both locales<br/>the React SPA takes over after<br/>no third party<br/>before the reader allows it"]
    B3["the repository and the build<br/>the CI gates on every merge request<br/>no hook refuses anything here<br/>both locales and the CV PDF"]
    C3["after every deploy<br/>a smoke run against the live apex<br/>and the live functions checked against this repo"]
  end
  subgraph T4["CLOUD INFRA"]
    A4["Route 53 · ACM<br/>CloudFront with the rewrite<br/>and the locale-hint functions<br/>private S3, reachable only by OAC"]
    B4["Terraform, pipeline-only<br/>plan on the PR, apply on merge, over OIDC<br/>state in Terraform Cloud"]
    C4["over the whole account<br/>a budget that emails<br/>the only continuous watcher"]
  end
  A1 -- "opens a link" --> A2
  A2 -- "asks for a URL" --> A3
  A3 -- "comes whole from here —<br/>and there is no backend<br/>between the two" --> A4
  B1 -- "opens the work" --> B2
  B2 -- "starts the agent loop" --> B3
  B3 -- "publishes to the origin" --> B4
  C1 ~~~ C2
  C2 ~~~ C3
  C3 ~~~ C4
  linkStyle 2 stroke-dasharray:6 4
```

**The absence is the design, not a gap.** A picture like this, for a system like this, usually carries an application column, a database and internal integrations between the frontend and the infrastructure; here there is no column there at all, and what the reader asks for comes whole out of a bucket. The only third party at runtime is analytics, and it is consent-gated. What it sends, event by event, and what each event can and cannot prove, is on a page of its own: [Analytics: the event schema](/analytics). And "no backend" raises one question before all others — how does a crawler see this — whose answer is that nothing has to be **rendered** for it to: what it asks for comes back as complete HTML, with the OG tags already in it, straight from a static file. No SSR, no edge rendering — two small functions run at the edge on every request for a page: one rewrites the URL on the way in, and the other adds a cookie on the way out carrying a language hint: whether the country the connection appears to come from speaks Portuguese. That is all the edge does: it never routes, never redirects and never renders, and the language is still chosen in the browser; the hint counts only at an address that names no language.

The limit travels with the claim, because it is the part a reader can falsify: **a URL that does not exist answers 200, not 404 — and what comes back is the landing page**, complete with the landing page's own OG tags, under an address that was never real. CloudFront maps `403` and `404` onto `/index.html`, which is what lets a SPA work on deep routes and is a real trade rather than a detail. It has bitten here once: a path misroute sent the per-article OG images into that same fallback, and each one answered `200 text/html` to every scraper that asked.

The only logic that runs between a reader and a file lives in those two functions: the rewrite, [ten executable lines](https://github.com/tedeuxx/tadeumendonca-io/blob/main/iac/cloudfront-functions/spa-rewrite.js), and [the hint](https://github.com/tedeuxx/tadeumendonca-io/blob/main/iac/cloudfront-functions/locale-hint.js), each with its own unit tests ([rewrite](https://github.com/tedeuxx/tadeumendonca-io/blob/main/apps/fed/scripts/spa-rewrite.test.mjs), [hint](https://github.com/tedeuxx/tadeumendonca-io/blob/main/apps/fed/scripts/locale-hint.test.mjs)) and a [post-deploy check](https://github.com/tedeuxx/tadeumendonca-io/blob/main/.github/workflows/deploy.yml) that each live function still matches this repo. And the bucket **is not public in any sense**: it answers `s3:GetObject` only from this distribution.

*(→ [ADR-0002](https://github.com/tedeuxx/tadeumendonca-io/blob/main/docs/adr/0002-fully-static-spa-no-backend.md), section *Content and OG resolved at build time*: build-time render, no SSR · [ADR-0005](https://github.com/tedeuxx/tadeumendonca-io/blob/main/docs/adr/0005-og-coverage-every-public-url.md) every URL OG-complete, and its section *Consent-gated GA4 analytics*: consent-gated analytics · [ADR-0036](https://github.com/tedeuxx/tadeumendonca-io/blob/main/docs/adr/0036-per-locale-urls-prerender-hreflang.md) the edge exposes a locale hint, never a locale decision · [`iac/frontend.tf`](https://github.com/tedeuxx/tadeumendonca-io/blob/main/iac/frontend.tf) the distribution and the policies)*

### USD 6.57 a month

This figure measures what the site **added**, not what it **depends on**, and it measures what the site **runs on**, not what I **build** it with. "Near-zero" is the easiest claim on this page to make and the easiest to leave unchecked — so here is the bill, with the serving lines read from the account's daily cost in **late July 2026** and the registration read from the registrar's price list. Neither estimated:

- **The domain** — USD 71.00/yr for the `.io`, an annual charge that lands in one month. **USD 5.92/month** amortized. I picked the `.io` for branding, not for cost: that is the honest reason, and the single line here you can decline.
- **Route 53** — USD 0.50/month, fixed. The hosted zone, whether or not anyone visits.
- **S3** — about USD 0.15/month, and it is deploy *writes*, not reads.
- **CloudFront** — effectively USD 0.00 at this traffic.

Outside AWS the criterion is the same. GitHub Team and Claude Max are paid and stay **outside** the total — the GitHub Team subscription predates the site, though the CI load on it is entirely the site's own; GitHub Actions and SonarCloud are zero **because the repositories are public** — a property of the repos, not of the plan — and Terraform Cloud is zero **because the infrastructure is small**. And **iCloud+** is the line that shows the criterion being applied rather than announced: it predates the site, but it carries the custom-domain email at the apex and [`iac/email.tf`](https://github.com/tedeuxx/tadeumendonca-io/blob/main/iac/email.tf) provisions its MX, DKIM and SPF records — so it is not adjacent to this infrastructure, it is inside it. *(→ [ADR-0013](https://github.com/tedeuxx/tadeumendonca-io/blob/main/docs/adr/0013-s3-cloudfront-hosting.md), section _Custom-domain email_)*

Outside the total sits every hour of mine as well: **USD 6.57 a month is what it costs to keep this running, not what it cost to build.** In people, it cost one — weekends, alongside consulting work. And the same reading turned up roughly **USD 12.80 a month** the site was not using: WAF web ACLs and idle public IPv4 addresses, left behind when the backend was retired. I found them by reading the bill, which is late — **infrastructure you stop using does not stop billing** — and what watches now is a budget in [`iac/budget.tf`](https://github.com/tedeuxx/tadeumendonca-io/blob/main/iac/budget.tf) deliberately **not** scoped to this project's tags: otherwise it would only ever see spend this repo created, and this was exactly the kind it did not.

## Pillar 2 · the customization

The interesting part isn't the stack — it's how it's built: **agent-led verification, human-residual**. The agent proves "done" with mechanical gates and real evidence (lint, types, tests ≥85%, a green build, SonarCloud, functional E2E, a fresh-context reviewer); the human keeps the irreversible and architectural calls. It is a methodology you can adopt, not something bespoke to this site, and it does not live in this repository. The `tadeumendonca-skills` plugin is disabled in this repository, and the method that runs here comes from the workstation at user level. Its agents, skills and commands are installed by **[tedeuxx/mhw](https://github.com/tedeuxx/mhw)** (`mhw install --method`), as [the README says](https://github.com/tedeuxx/tadeumendonca-io#where-the-method-comes-from); the plugin lives in **[tadeumendonca-skills](https://github.com/tedeuxx/tadeumendonca-skills)**. The plugin is still published, but it is deprecated as a source, and its README points to `tedeuxx/mhw`. In this repository no hook refuses anything. The merge is held by a written rule. The irreversible commands are held by native deny rules matched on the command's spelling, in two layers: the workstation's deny floor, installed at user level, and this project's own deny rules, committed in `.claude/settings.json`. Delivery is gated by CI and the fresh-context gate. Where this pillar draws hooks, it draws the plugin as published: what it does where someone installs it.

```mermaid
flowchart TB
  accTitle: How work crosses the agent tiers — and where I come in
  accDescr: A top-to-bottom flow in three tiers, with the owner at both ends and one large box in the middle that runs without him. At the top is me: I am the only origin of demand, and I open the Issue. Tier 1 is intake, and it is not one box: it is three lanes, and the issue's type decides which one it enters. A product issue closes through the two leads that disagree by design, product-lead and tech-lead. A content issue closes through product-lead alone, judging whether the piece is worth writing at all — not how it will be written. A loop issue, which is the machinery itself, closes through agents-lead alone — never paired, and with no exception — because the machinery is that profile's object and nobody else's. The three lanes all reach the same ready label, which is the artifact saying the description was closed — and on a loop issue applying that label is my decision, which the main session carries out once we are aligned. From ready downwards the AFK stretch begins, the part that runs without asking once I tell it to drain the queue: everything inside passes through the orchestrator, which is the main session and the hub every lane goes through, and which never merges and never decides the irreversible. Neither is held by a hook any more: the plugin whose hook refused the main session the merge is switched off here, so the merge is held by a rule; what still refuses a push straight to the trunk is a deny rule, and it matches the command by its spelling. On the repository edit there is no lock at all: the hook that used to refuse it was deleted, so what keeps an edit flowing through the persona that owns it is now a rule and not a mechanism. What stands beside that rule is scrum-master, drawn off the path here: a profile holding no tools whatsoever — it cannot dispatch, edit, run a command or apply a label — which ranks the eligible pool and names in a record who should act next. Three parts, and the third is the one to keep: nothing prevents the edit, the record names who should have acted, and the record is written by the party it constrains and read by nothing. That is detection, self-attested, rather than prevention. It dispatches tier 2, the build, split by type as well: developer on product, content-writer on content, agents-lead on loop, building what it has just stress-tested. On content the build is a pair rather than one profile, which is why that one box carries two names: content-reviewer reads the draft against the same ruler it was written against, at most two rounds, and it blocks nothing: it repairs the draft in place. The orchestrator dispatches both, like everything else in here — neither hands work to the other directly. Out of that comes one merge request per story, reaching tier 3 — fresh context, no authorship bias — where quality-assurance checks the Definition of Done and, separately, whether this can break production; it is the only one that may merge. The loop lane reaches that same box rather than going round it, and it answers for more there rather than less: on a change to the machinery itself, quality-assurance checks the same Definition of Done and the same question about production, and additionally requires that agents-lead left its verdict marker before it may merge at all — a reviewer that has to have been present, not a review that is skipped. Safe-class work it merges itself, and the merge is the deploy. Boundary-class work is three things — infrastructure and anything that threatens the site's continuity, a change to the loop's own rules, publishing an article — and the gate merges none of them before my go: each leaves the AFK stretch and comes back to me, my go is a comment of mine on the merge request, the gate reads that comment itself rather than taking anyone's word for it, and only then does it merge. Once a merge request exists, refusal is a single channel: the gate asking for changes and my no-go land in the same sent-back box, and that box returns through the orchestrator, never straight to whoever built it. Nine persona boxes, eight names, for two different reasons: product-lead and agents-lead each appear twice, because the same profile is dispatched at different moments; and one box carries two names rather than one, because the content lane is a pair. And there is a dashed channel between me and the orchestrator for when something is stuck — it exists throughout and it is not on the path. That is the claim this drawing makes: between the ready label and the merge there is no human on the path, and I appear only at the two ends — what crosses that stretch alone is the safe class only.
  H(["HITL · ME<br/>the only origin of demand<br/>I open the Issue"])
  subgraph L3["TIER 1 · loop"]
    LM["agents-lead<br/>alone — the machinery is its object"]
  end
  subgraph L1["TIER 1 · product"]
    PL["product-lead"]
    TL["tech-lead<br/>they disagree by design"]
  end
  subgraph L2["TIER 1 · content"]
    PC["product-lead<br/>alone — whether it is worth writing at all"]
  end
  RQ{{"TIER 1 CLOSES HERE · the ready label<br/>the description closed — on a loop issue,<br/>my decision, applied by the main session"}}
  subgraph AFK["AFK · from ready to merge, nothing on the path is human"]
    ORCH["ORCHESTRATOR ·<br/>the main session<br/>dispatches every persona<br/>the merge: no hook refuses it, a rule holds it<br/>a trunk push: a deny rule, by its spelling<br/>the repository edit: nothing refuses it"]
    SM["scrum-master · holds no tools at all<br/>ranks the pool, names who acts next<br/>a record it writes itself — nothing reads it"]
    DEV["TIER 2 · BUILD<br/>developer — product"]
    WRT["TIER 2 · BUILD<br/>content-writer with content-reviewer — content<br/>at most two rounds, against the same ruler"]
    LB["TIER 2 · BUILD<br/>agents-lead — loop<br/>builds what it stress-tested"]
    MR{{"MERGE REQUEST · one per story"}}
    QA["TIER 3 · GATE<br/>— fresh context, no authorship bias<br/>quality-assurance · the only one that may merge<br/>every lane — the Definition of Done,<br/>and whether this breaks production<br/>loop — plus an agents-lead verdict marker"]
    V["sent back — one return channel"]
    M{{"merge to main = the deploy"}}
  end
  HO(["HITL · ME<br/>boundary class: infrastructure<br/>and continuity, the loop's rules,<br/>an article<br/>go / no-go"])
  H -- "product" --> PL
  H -- "product" --> TL
  H -- "content" --> PC
  H -- "loop" --> LM
  PL --> RQ
  TL --> RQ
  PC --> RQ
  LM --> RQ
  RQ --> ORCH
  ORCH -- "product" --> DEV
  ORCH -- "content" --> WRT
  ORCH -- "loop" --> LB
  DEV --> MR
  WRT --> MR
  LB --> MR
  MR -- "dispatched by the orchestrator" --> QA
  QA -- "safe class" --> M
  QA -- "boundary class" --> HO
  HO -- "go" --> M
  QA -- "changes" --> V
  HO -- "no-go" --> V
  V --> ORCH
  SM -.-> ORCH
  H <-.-> ORCH
```

I appear at both ends, and they are different jobs: at the start, opening the Issue, and at the end, on boundary-class work only, deciding whether it ships. Between one end and the other there is no human on the path. And the drawing claims something stricter than "at the plan": I am the **only origin of demand** — nothing enters the queue on its own — and what closes intake is the `ready` label, the artifact saying the description was closed; from `ready` downwards, only the safe class crosses alone. **No lane goes round the gate, including the one that builds the loop itself.** A change to the machinery is written by `agents-lead` and still reaches the same box, and it answers for more there rather than less: the same Definition of Done, the same question about production, and on top of both a requirement no other lane carries — that `agents-lead` left its verdict marker before the gate may merge at all. A reviewer that has to have been present, not a review that is skipped. And the cost of it, since the rest of this page states its own: what decides a change is safe is the same kind of thing that wrote the change. Mis-classify one and it takes the empty path. What makes that acceptable here is blast radius, not confidence — it is a static site, and a revert is a merge.

*(→ [ADR-0003](https://github.com/tedeuxx/tadeumendonca-io/blob/main/docs/adr/0003-trunk-based-single-environment.md) trunk-based, one environment, and its section *CI gates on the pull request*: the CI gates)*

### What the harness is made of

```mermaid
flowchart LR
  accTitle: What the harness is made of
  accDescr: The claim comes first, because the claim is what the grid is for. The grid is the plugin as published, where someone installs it; the plugin is disabled in this repository, so none of these hooks runs here. Of everything the plugin exports, exactly one kind can REFUSE — a hook — and only on two of the six events it registers on. Personas ADVISE, and skills and commands only DOCUMENT. Four kinds against three classes of force is twelve cells; five hold something and seven are empty, and the seven empty ones are the argument. Now the inventory the claim is read off. The lanes are the 16 hook registrations in hooks.json, written by 15 scripts because preflight is registered twice; the 8 personas in the agents directory; the 24 skills in the skills directory; and the 8 commands in the commands directory. The deny column holds one cell, and it holds 4 registrations across two events of different shapes: permission-guard on the matcher Bash, mcp-guard on the matcher for MCP tools and hitl-one-question-guard on AskUserQuestion, all on PreToolUse, which refuse a tool call before it runs; and preflight on UserPromptSubmit, which refuses the prompt itself, before the turn starts. Persona, skill and command have no cell there at all. The middle column holds one cell too: the 8 personas — agents-lead, content-reviewer, content-writer, developer, product-lead, quality-assurance, scrum-master and tech-lead — which ADVISE, and that is a claim about their judgement rather than about their seat, because a lens nobody dispatches fails silently. The third column, the one whose components only DOCUMENT, holds three cells: the 24 skills, which is what the model reaches for on its own; the 8 commands, which is what a person types; and the other 12 hook registrations — 5 on SessionStart, 2 on SubagentStart and SubagentStop, and 5 on Stop. Read the two columns together and preflight appears in both, because it is registered twice with a different class on each event, and that is the drawing being derived rather than drawn: nobody authoring by hand would draw one script in two columns of the same grid.
  subgraph LANE["kind · what -skills exports where installed"]
    direction TB
    LH["hooks · 16<br/>hooks.json<br/>15 scripts — one is registered twice"]
    LP["personas · 8<br/>agents/"]
    LS["skills · 24<br/>skills/"]
    LC["commands · 8<br/>commands/"]
    LH ~~~ LP ~~~ LS ~~~ LC
  end
  subgraph COLD["DENIES"]
    direction TB
    HKD["4 hooks · two events, two shapes<br/>3 hooks · PreToolUse — refuse a tool call<br/>matcher Bash · permission-guard<br/>matcher mcp__.* · mcp-guard<br/>matcher AskUserQuestion · hitl-one-question-guard<br/>1 hook · UserPromptSubmit — refuses the prompt<br/>preflight"]
    PSD["— no persona"]
    SKD["— no skill"]
    CMD["— no command"]
    HKD ~~~ PSD ~~~ SKD ~~~ CMD
  end
  subgraph COLA["ADVISES"]
    direction TB
    HKA["— no hook"]
    PS["8 personas · agents/<br/>agents-lead<br/>content-reviewer<br/>content-writer<br/>developer<br/>product-lead<br/>quality-assurance<br/>scrum-master<br/>tech-lead"]
    SKA["— no skill"]
    CMA["— no command"]
    HKA ~~~ PS ~~~ SKA ~~~ CMA
  end
  subgraph COLO["DOCUMENTS"]
    direction TB
    HKR["12 hooks · none refuses where it sits<br/>5 hooks · SessionStart<br/>preflight · session-wip · session-plugin-version · cadence-notice<br/>worktree-notice<br/>2 hooks · SubagentStart and SubagentStop<br/>dispatch-metrics-start · dispatch-metrics-stop<br/>5 hooks · Stop<br/>zombie-loop-detect · orchestrator-tool-census<br/>premature-pr-link-detect · owed-pr-link-detect<br/>closure-artifact-guard<br/>Stop and SubagentStop could block — none of the six does"]
    PSO["— no persona"]
    SK["24 skills · skills/<br/>what the model reaches for"]
    CM["8 commands · commands/<br/>what you type<br/>autonomy · blueprint · handoff<br/>need-me · new-issue · new-prd<br/>prd-to-issues · what-else"]
    HKR ~~~ PSO ~~~ SK ~~~ CM
  end
  LANE ~~~ COLD ~~~ COLA ~~~ COLO
  classDef mechanism stroke:#FF5A00,stroke-width:3px
  classDef convention stroke-dasharray:6 4
  %% `empty` must never use #FF5A00 or a stroke-dasharray: the suite counts exactly one accented box
  %% (the mechanism) and exactly one dashed box (the convention) in the compiled SVG, and either token
  %% here would make seven empty cells claim a force they do not have. It must also stay inside ADR-0008's
  %% three colours — the first draft receded these cells with #555555/#888888 and the palette gate caught
  %% it in both editions. Opacity is how a cell recedes here; a fourth grey is not available.
  classDef empty fill:none,stroke:#F5F4EF,color:#F5F4EF,opacity:0.45
  class HKD mechanism
  class PS convention
  class PSD,SKD,CMD,HKA,SKA,CMA,PSO empty
```

**Of the plugin's own components, where the plugin is installed, exactly one kind can stop you**, and that is the honest version of the adoption pitch: four of the sixteen [registrations in `hooks.json`](https://github.com/tedeuxx/tadeumendonca-skills/blob/main/hooks/hooks.json) return a denial *before* the act, and the act does not happen. They do it in **two different shapes**, which is the part worth having: [`permission-guard`](https://github.com/tedeuxx/tadeumendonca-skills/blob/main/hooks/scripts/permission-guard.sh) on `Bash`, [`mcp-guard`](https://github.com/tedeuxx/tadeumendonca-skills/blob/main/hooks/scripts/mcp-guard.sh) on the MCP tools and [`hitl-one-question-guard`](https://github.com/tedeuxx/tadeumendonca-skills/blob/main/hooks/scripts/hitl-one-question-guard.sh) on `AskUserQuestion` sit on `PreToolUse` and refuse a **tool call**; [`preflight`](https://github.com/tedeuxx/tadeumendonca-skills/blob/main/hooks/scripts/preflight.sh) sits on `UserPromptSubmit` and refuses the **prompt**, before the turn starts at all. ~~the three `PreToolUse` hooks — `permission-guard` and `wip-guard` on `Bash`, and `orchestrator-write-guard` on the file-writing tools~~ — **struck: of those four claims, one survives.** Two of those guards were deleted in the plugin and `mcp-guard` had never appeared on this page at all. **And nothing here caught it** — which is the late leg described two paragraphs down, arriving as an instance rather than as a caveat: the drawing agreed with the manifest, so that check stayed green while both sides were stale together, and a deletion over there fires nothing on this side. And `preflight` is drawn in **two** columns of the grid above, because it is registered twice with a different class on each event — which is the one thing here nobody authoring by hand would have drawn.

The other twelve registrations only report, and not for the same reason — a distinction this page owes you rather than one it can round off. **Six** of them sit on events that refuse nothing, `SessionStart` and `SubagentStart`, so those six could not block if they wanted to; note that the reason is the **event**, not the absence of a tool call, because `UserPromptSubmit` has no tool call in front of it either and denies anyway. **The other six could.** `Stop` *can* block the turn from ending and `SubagentStop` *can* block a subagent from stopping, and every one of those scripts declines: every one of their exit paths is a success. [`zombie-loop-detect`](https://github.com/tedeuxx/tadeumendonca-skills/blob/main/hooks/scripts/zombie-loop-detect.sh) notices, one turn late and once per session for that head, that a branch is sitting on a gate verdict nobody acted on; [`dispatch-metrics-stop`](https://github.com/tedeuxx/tadeumendonca-skills/blob/main/hooks/scripts/dispatch-metrics-stop.sh) files the dispatch's numbers and gets out of the way; [`orchestrator-tool-census`](https://github.com/tedeuxx/tadeumendonca-skills/blob/main/hooks/scripts/orchestrator-tool-census.sh) names what the orchestrator did with its own hands, write and post calls apart from reads, and decides nothing about it. Six hooks choosing not to be mechanisms says more about this harness than one did. And the personas **advise** — their judgement is checked by nothing, and the plugin's own guide says in as many words that a lens nobody dispatches [*fails silently*](https://github.com/tedeuxx/tadeumendonca-skills/blob/main/commands/autonomy.md). That is the guarantee the plugin's loop gives — and it is worth exactly what the inventory in the drawing above is worth.

**And that drawing's inventory is checkable — that is the second guarantee, and it is a different kind of thing.** ~~Rename a persona in the plugin and this repository's build goes red.~~ — **struck: on its own, a rename over there reddens nothing here.** It goes red the next time a pull request *here* opens one of the files this comparison reads, which is a real guarantee and a weaker one than the sentence it replaces; the second leg below is where that difference lives. The drawing above is authored by hand: a test compares it, node by node and count by count, against a [committed manifest](https://github.com/tedeuxx/tadeumendonca-io/blob/main/apps/fed/src/content/generated/harness.json), in both editions; and a [CI job](https://github.com/tedeuxx/tadeumendonca-io/blob/main/.github/workflows/app.yml) compares that manifest against the plugin's live tree. That is exactly the difference between drawing a harness and proving the drawing is still it, and it is mechanical. And it has two legs, with different limits, stated here rather than later. From drawing to manifest, the comparison includes the **enforcement class** of all twelve cells, in both editions: give a persona `denies` in the manifest and this goes red, and that is the grid's central claim. From manifest to the plugin's live tree, the check has **no trigger of its own** — and that is not the same as arriving late, which is what this page said until it was measured. The event that falsifies the manifest is a merge in the other repository, and no path filter here can match one, so the comparison runs only when a pull request *here* happens to open one of its inputs. The eighth persona landed in the plugin on 2026-08-31; this job was still being skipped on 2026-09-03, and it first ran on 2026-09-06 — red, on an unrelated pull request that had touched `CLAUDE.md` for reasons of its own. Six days, and sixty-seven runs of this workflow went by without that comparison running once. And each component's class comes from a rule about its shape — which event a hook is registered on — rather than from reading what the script does: on re-reading the manifest, what is checked is that the class is a **legal** value, not that it is true of that component.

**And that is why I call this one thing and not another.** **AI-DLC** is not mine — it is AWS's name for a delivery lifecycle whose stages are run and verified by agents; I adopt it, I did not coin it, and it runs *inside* this rather than beside it. **Context & Harness Engineering** is the claim I am making, and the two words are two different things to build. The **context** is what an agent reads before it acts: the skills, the records, the briefs that tell it what was already decided, so it does not decide it again differently. The **harness** is what stands between it and the act: the gates, the personas that read what it produced, and whatever refuses a command — hooks where the plugin is installed, a deny floor here — and the grid above is the plugin's inventory of which of those can actually stop it. Neither half is the practice on its own — context with nothing holding it is advice, and a harness with nothing to read is a wall — and building, versioning and proving *both* is the work. Adopting a methodology costs nothing to say — which is precisely why saying it is worth nothing. This one is paid for, and the payment is in the paragraph above: a build that breaks when the inventory stops being true — **at once on the leg that compares two files in this repository, and on the next pull request here for the leg that reaches the plugin.** Two grades of the same payment, and pricing them separately is the point rather than a caveat on it. It is the same **agent-led verification** ruler the rest of this page applies to code, turned on the methodology: whoever makes the claim is who produces the evidence.

*(→ [ADR-0043](https://github.com/tedeuxx/tadeumendonca-io/blob/main/docs/adr/0043-harness-inventory-derived-from-plugin-repo.md) the inventory pinned to the plugin)*

**[Eight personas](https://github.com/tedeuxx/mhw/tree/main/method/agents), what each one argues against — and what each one carries when it is dispatched.** The last column is each brief's preload in the method installed here: the skills that enter the persona's session before it reads the first line of the task.

| who | what it owns | what it argues against | which skills it carries when dispatched |
|---|---|---|---|
| `product-lead` | the reader, value, order, slice size — and positioning, voice, and the truth of anything published outside the `content` lane | `tech-lead`; and on a `product` or `loop` diff it **blocks a merge** when it finds a published claim that is untrue — by convention rather than by hook. On `content` that veto is gone since 2026-09-03: there it holds intake and nothing else, and no persona holds a copy block on that lane at all | `agents-configuration` · `engineering-standards` · `definition-of-ready` · `shell` |
| `tech-lead` | architecture, measurement, sequencing — and it writes the product and system decision records; the ones about the loop itself are `agents-lead`'s | `product-lead`, by design: product-and-market and system are genuinely different optimisations | `agents-configuration` · `engineering-standards` · `definition-of-ready` · `documentation-standard` · `scm` · `ci` · `provisioning` · `shell` |
| `developer` | the slice end to end — app, infrastructure, pipeline, and the tests written as it goes | nothing. It builds, and it is what the gate is pointed at | `agents-configuration` · `engineering-standards` · `code-review` · `quality-gates` · `scm` · `ci` · `provisioning` · `shell` |
| `quality-assurance` | delivery against the Definition of Done, and separately whether a change can break production | `developer`, on both axes in one pass — and it is the only one a rule lets merge; no hook holds that here any more | `agents-configuration` · `engineering-standards` · `definition-of-done` · `quality-gates` · `scm` · `ci` · `provisioning` · `shell` |
| `content-writer` | drafts articles, site copy and social-post language in the owner's voice — shapes, cuts, structures and translates an experience he already has, never originates one | `content-reviewer`, and that is the whole of it: it reads the draft against the very ruler it was written against, and since 2026-09-03 `product-lead` does not run the copy lens on this lane at all — its role in `content` is intake, and nothing else | `agents-configuration` · `engineering-standards` · `shell` · `published-voice` · `content-publishing` |
| `content-reviewer` | raising a draft's bar before it reaches me — at most two rounds against `published-voice`, and it **blocks nothing at all** — it repairs the draft in place, on two grounds and only two: where it can quote a clause of that skill, or where the claim is false against the source | `content-writer`, and this is the roster's first true pair: everything that meets neither ground comes back labelled advisory-and-droppable, with the prose left alone | `agents-configuration` · `engineering-standards` · `shell` · `published-voice` · `content-publishing` |
| `agents-lead` | the machinery itself: hooks, permissions, briefs, skills and commands, the plugin — and it writes the decision records about the loop, the other half of the split above | **me** — and that is the interesting case: its counterpart is not another persona, it is the one seat in this loop that had nobody to argue with | `agents-configuration` · `engineering-standards` · `documentation-standard` · `definition-of-ready` · `scm` · `ci` · `shell` |
| `scrum-master` | that the rites happen, in order, and that nothing is skipped — it ranks the eligible pool and names, in a record, which profile acts next | nobody, and it holds **no tools at all**: it cannot dispatch, edit, run a command or apply a label, so what it produces is a record the main session executes — and nothing reads it | `agents-configuration` · `engineering-standards` |

Two things in that last column are worth saying. **`agents-configuration` and `engineering-standards` are in all eight** — the universal preload: understanding the loop itself, and the engineering standards it is run against, belong to no specialty. `shell` — the file-and-command discipline — is in seven of the eight, and the one it is missing from is `scrum-master`, which holds neither `Write` nor `Bash`, so the rule would have nothing to govern there. And **13 of the method's 14 skills are preloaded by someone**: the one nobody carries, `planning-poker`, only reaches a session if the model finds it on its own, through its description. Both figures are read where the method is installed: `grep -l "managed-by: personal-multi-harness" ~/.claude/skills/*/SKILL.md | wc -l` counts the method's skills, and only those, and `awk '/^skills:/{f=1;next} /^[^ ]/{f=0} f' ~/.claude/agents/*.md | sort -u` lists what the eight briefs preload. This repository's own three skills, `backend`, `cloud-infrastructure` and `frontend`, are not part of the method and no persona preloads them.

**And this table is authored by hand — the new column included.** The persona names in the drawing above are compared against the manifest and against the plugin's live tree, so retiring a persona reddens a build here — on the next pull request that opens one of that check's inputs, per the strike above, never on the retirement itself. Down here nothing compares anything: `check-harness-drift` checks persona names and counts, and does **not** check which skills each one loads. And the column has a different source from the grid: it is the method installed here, read from the user-level agent definitions that `mhw install --method` writes, not the plugin's agent files, which still list `devops` where the method carries `scm`, `ci` and `provisioning`. No CI job here can read that source. Someone changes a brief's `skills:` block and this column starts lying the next day, with no signal at all; the one guard is a spelling check that fails if a row lists `devops` again. And a role changing hands reddens nothing either: what that check compares of a persona is its name, and how many personas there are — never what a row claims one *does*. Decision-record authorship split between two of these rows and no build anywhere noticed; those two cells were corrected by hand, like everything else in this table.


**One line runs under all of that, and it is a line about consent rather than about tooling.** Everything in the drawing above is **committed** — hooks, personas, skills, commands — in the plugin's repository, and that is deliberate: it is what makes the *work* reproducible, so whoever installs it gets the floor itself rather than a description of it. This repository is different: the irreversible floor it runs under has two layers, the workstation's deny floor, installed at user level and not committed here, and this project's own deny rules, committed in `.claude/settings.json`. A fork inherits the second layer and not the first. What is **not** committed, and will not be, is the setting that makes the *operator* reachable. Every session I run has Remote Control on from the first second — `remoteControlAtStartup`, which opens a bridge so I can watch the live local session and approve its tool calls from my phone. It is not the cloud sandbox Claude Code also offers, and the two are not interchangeable: inside a cloud session Remote Control reports itself unavailable, because the local session it exists to reach is not there. That key lives in `~/.claude/settings.json`, on my machine, in the one file this repository cannot ship.

**That asymmetry looks like a gap in the harness, and the tool had already settled the argument — I had just never read it.** So I read it: not the name of the key, which is not a specification, but the shipped binary. **Repo-scoped settings cannot turn Remote Control on.** Commit `"remoteControlAtStartup": true` to a project's `.claude/settings.json` and the CLI ignores it and says why — *"repo-scoped settings cannot enable Remote Control; set it at user scope"*. The one thing a repository **can** do with that key is set it to `false`, and that direction is honoured immediately, ahead of whatever the person running the session prefers. Enabling is a person's decision; disabling is a project's; and only the second one travels through a clone.

Which is the right way round for a repository whose whole premise is being forked. Committing the `true` would have handed a session capability to everyone who cloned this and to CI, without one of them choosing it — and, per the paragraph above, it would not even have worked: a line that does nothing while reading like it does something is the exact failure this page keeps naming. So the setup step is [in the README](https://github.com/tedeuxx/tadeumendonca-io#remote-control-and-why-it-is-not-committed), both methods, with what each one costs. This page keeps the line and not the instructions.

## Pillar 3 · the runtime

The orchestrator is the part of the harness you **cannot install**. It is in none of the inventory above — not in the components grid, not in the manifest, even though the tier flow draws it right in the middle of the AFK stretch — and it is the main session: the context that reads an Issue, decides which persona to dispatch, and weighs what comes back. The **actor** is not a plugin component, its **policy** partly is — the plugin's where it is installed, the method's here — and what you supply is the context that runs it. It is also the party the boundaries above are drawn *against*: the middle column can say no more than that a persona **advises**, and the reason it can say no more is that nothing forces a dispatch — which names the failure mode without naming who dispatches. That is the orchestrator, and a lens it forgets is a lens nobody ran.

**And its context runs out.** That is what a subagent buys: it reads, runs, gets it wrong and redoes it **inside its own session**, and what reaches the orchestrator is the conclusion. A task costs the orchestrator **its verdict, not its execution**, which is why the one real lever this harness has is verdict length, turned by writing the persona briefs. I measured it once, on this repo's own session, on 7–8 August 2026, by parsing the transcripts: what stayed inside the subagents was over an order of magnitude more than what came back. And the saving has a ceiling — even so, the returned verdicts were a large slice of everything the orchestrator took in from a tool. It is not an escape: that session compacted twice anyway. **The number is not published, because the input is a private session transcript that no gate can reach.**

**And the ground under it moves.** This is the part the rest of this page does not have: I control the site, I control the plugin, I do not control the runtime. Whoever produces it ships change constantly, and every new model changes which configuration still makes sense — not because the configuration became wrong, but because it was compensating for a weakness that is gone.

That is not my inference. When Opus 5 shipped, the Claude Code team **deleted more than 80% of their own system prompt** — their product's, not somebody's personal config — and the model got **better** without the scaffolding. And not as a one-off: every major model upgrade needs less scaffolding, so you delete rules and re-add them only where the model still fails. That is a cycle, not a spring clean.

The thesis that comes with it is the part I care about, and it is a hard one: frontier models are being **hobbled** by products built for yesterday's weaker models, and the advantage goes to whoever puts engineering effort into **verification rather than instruction**. That is the person who built the tool saying it — and the name I give that move, **agent-led verification**, is mine, not his. I am not quoting it for decoration: it is independent corroboration of a choice I had already made, from someone holding data I do not have.

And it is why this loop is made of hooks and gates rather than of a giant prompt explaining to the agent how to behave. In this repository the hook half has since moved to written rules and the workstation's deny floor; the verification half — CI, the tests and the harness-drift check — is still mechanical. The fresh-context gate still checks the result, but what makes it run is a written rule. Instruction ages with every new model, and it ages silently. A gate does not: it checks the result, and the result is the same thing before and after the upgrade. If the argument above is right, the part of my harness that survives is the part that verifies — and the part that instructs is the part I will be deleting.

Boris Cherny, who built Claude Code, on the Y Combinator channel:

https://www.youtube.com/watch?v=qyPCVqFUyDo

## What the harness costs to run

The USD 6.57 above is what the site runs on. The harness that builds it runs on paid AI subscriptions, and this section reports them as a monthly ledger that keeps three things apart: what was **paid** for the period, what harness activity was **observed**, and how much of that fixed expense was **allocated** to public work. It is a ledger of a subscription, not a price list: dividing the bill by a count of tokens gives an accounting rate inside this dataset, not what a provider charges, and not proof that an allowance was used up.

Coverage comes first, because it decides how much the rest can say. Consumption is read from the worklog events posted on public Issues of the two public repositories, and from nothing else; the spend is what I attest, per provider, in a public comment the section links to, and until that comment exists the spend reads as pending. Anything not measured says so in words and is never shown as zero, and an axis with no instrument behind it yet is listed by name and marked as such. One period is a baseline, so nothing on this ledger can move yet.

```delivery-economics
```

*(→ [ADR-0055](https://github.com/tedeuxx/tadeumendonca-io/blob/main/docs/adr/0055-delivery-economics-published-as-a-reconciled-monthly-ledger.md) the method, the privacy boundary and the readings it refuses)*

## The decision record IS the documentation

The classic argument for ADRs is the human of the future: record why the decision was taken, so that two years from now somebody does not undo it without knowing what was at stake. Here the argument is a different one, and it is what decides the format.

**In a repository where the developing is done by agents, the record is inference context.** An agent has no memory of what was discussed — it has the repository, and that is what it infers from. If the architecture that formed over time is not anchored somewhere in the code itself, every new change is decided without it, and the result is not one isolated wrong call: it is a new decision that contradicts a decision nobody remembers making. That is why a reversed decision leaves a mark: its reversal is recorded **inside the record that absorbed it**, which **says** what it replaced. Without that mark, the record of a retired architecture reads as instruction — which is the cheapest way there is to get an agent to rebuild the very thing that was cut on purpose. With one exception, and it is the only one: there were **two** WAF web ACLs and only the regional one is recorded in the library — the CloudFront-edge one was built, was cut, and its record is this sentence rather than a section of a record.

That purpose is what picks the format, not the other way round. **MADR**: context, the options that were on the table, the one decided, and the consequence. One short document per decision, one file per decision, all in the same repository the agent already reads — no wiki, no separate tool. What a format like that gives a human reader is traceability; what it gives an agent is what it needs in order not to contradict.

**There are 10 decision records, and this number is mechanical now too.** The index is **generated** from `docs/adr/`, committed as an artifact, and checked in CI: adding or superseding a decision without regenerating it turns the pipeline red, so the artifact and the directory cannot drift apart. This sentence used to say that the count itself was the exception — typed by hand, held up by nothing but the link below. It was — and it stopped being true the same day. It was written on the morning of 2026-08-25 with 49 records on disk; **record 0050 landed that evening**, and the page went on publishing `49` against a library of 50, then of 51 once record 0051 landed on 2026-09-04, until this correction (that decision now lives as ADR-0005's section *The GA4 event schema is immutable once it collects*). Since then, records have been folded into others as sections, so the count dropped without any decision being removed; [the index](https://github.com/tedeuxx/tadeumendonca-io/blob/main/docs/adr/README.md) lists each one under *Records that left the library*, with where it lives now. Predicting a failure in prose is not a control, so the figure is now compared against that same generated index by a test, and the two cannot disagree again without the pipeline going red first. The rows are still deliberately not printed here — this page **points at** canonical detail instead of restating it, and a 10-row copy would be that rule broken in the one section that exists to defend it.

*(→ [the decision library](https://github.com/tedeuxx/tadeumendonca-io/blob/main/docs/adr/README.md) · [ADR-0053](https://github.com/tedeuxx/tadeumendonca-io/blob/main/docs/adr/0053-this-library-records-presence-and-site-architecture-one-document-per-capability.md) lean by design)*

## Replicate it for your own context

It's all public — three repos, no secrets.

[https://github.com/tedeuxx/tadeumendonca-io](https://github.com/tedeuxx/tadeumendonca-io)

[https://github.com/tedeuxx/mhw](https://github.com/tedeuxx/mhw)

[https://github.com/tedeuxx/tadeumendonca-skills](https://github.com/tedeuxx/tadeumendonca-skills)

The fork-to-live steps are in the READMEs, not on this page: [this repo's](https://github.com/tedeuxx/tadeumendonca-io#fork-to-live) has the cloud path end to end, from the domain to the first merge. The loop half comes from [the workstation repository](https://github.com/tedeuxx/mhw), which installs the method at user level with `mhw install --method`; [the plugin](https://github.com/tedeuxx/tadeumendonca-skills) is still published, but it is deprecated as a source, and its README points to `tedeuxx/mhw`. And the bar a project has to clear to be listed in the portfolio here is public too, in [docs/catalog-ready.md](https://github.com/tedeuxx/tadeumendonca-io/blob/main/docs/catalog-ready.md) — the proof-of-engineering gate.

**One thing I would copy without thinking twice.** The deploy enters AWS over OIDC, so there is **no stored secret**: a leaked key is access until somebody revokes it, and a leaked token is access until it expires — and only if whoever took it can also satisfy the trust condition, which here is that repository's *immutable* subject, by numeric ID rather than by name, because a name can be transferred to someone else and the IDs cannot. The trade is that the root of that trust has to be created outside: **Terraform here does not create the OIDC provider, nor the two roles that run Terraform itself: one that only reads, for the plan on the pull request, and one that applies.** It is a documented hole in a floor, and no `plan` will ever tell you it has drifted.

*(→ [ADR-0013](https://github.com/tedeuxx/tadeumendonca-io/blob/main/docs/adr/0013-s3-cloudfront-hosting.md), sections _The trust root outside Terraform_ and _Pipeline credentials by OIDC_)*

The part I would be nervous seeing someone copy without the rest is **merging straight to production**. Trunk-based with a single environment is fast and unforgiving in equal measure; without the gates in front of it, only the second half survives.

This is in the open because there are more configuration choices here than one person has sessions to run. If you have run any of those choices differently, you are the one holding the half this page is missing: **tell me your counter-example, or share the page and say what you would change.**
