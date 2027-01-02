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

**The cut is not this page's subject; it is the consequence.** What is left is three things — a static site, a dev-loop plugin and an agent runtime — and they are not tiers of one system: **each one exists without the other two.** The site runs without the plugin. The plugin installs in any repository. The runtime is not mine. The plugin is [phw](https://github.com/tedeuxx/phw), my personal harness workstation: one versioned baseline that sets how AI agents work, what they may do alone and what stops them. What sits in the middle is the one thing none of the three delivers on its own — and it is where the way I build this lives, which is the way I want to be hired to build: AI-native development with the SDLC rigor most AI work skips, a loop built on **Context & Harness Engineering**, with AI-DLC running inside it.

```venn
accTitle: The three pillars, and what sits in the intersection
accDescr: Three circles of the same size, overlapping, with one shared intersection at the centre. The first circle is the solution, the tadeumendonca-io repository, and inside it sit the React SPA built with Vite and TypeScript, the Terraform that provisions CloudFront and S3, the pipeline with its gates and its deploy, and the markdown content held in the repository itself. The second is the harness customization, the phw repository, and inside it sit the personas in the agents directory, the hooks registered in hooks.json, the skill library in the skills directory, the commands a person types, which are ten of those same skills, and the methodology ADRs. The third is the harness runtime, Claude Code, and inside it sit the orchestrator and the subagents, the hook events it fires, of which phw uses four — SessionStart, SubagentStart, UserPromptSubmit and PreToolUse — the permission policy, and the tools with MCP. At the centre, where all three overlap, it reads Context & Harness Engineering. That is the claim the drawing makes: none of the three circles is the discipline on its own, it is what exists where the three meet.
centre: Context & Harness | Engineering
pillar: The solution | tadeumendonca-io
- React SPA · Vite · TS
- Terraform: CloudFront, S3
- Pipeline: gates, deploy
- Markdown in the repo
pillar: The customization | phw
- Personas in agents/
- Hooks in hooks.json
- The skill library
- Commands you type
- Methodology ADRs
pillar: The runtime | Claude Code
- Orchestrator, subagents
- The hook events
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
  accDescr: A grid read from left to right, four columns wide — public, devices, frontend and cloud infra — with three lanes stacked inside them. The top lane is the audience, what the reader meets on the site: the public arrives from a link, the device asks for a URL, and what comes back is prerendered HTML in both locales, with the React SPA taking over afterwards and no third party loaded before the reader allows it — GA4 only on consent, YouTube only on a click. That page comes whole from the cloud infra column: Route 53, ACM, CloudFront with its two functions, the URL rewrite and the language hint, and a private S3 bucket that answers only that distribution. Between frontend and infra there is no backend column, and that absence is the claim this drawing makes: there is no application tier, because the requirement never asked for one, and what of mine runs when a request arrives is at most those two small functions at the edge, neither of which renders anything. The two lower lanes are the backstage, what nobody sees and what keeps the operation running. The production lane: I open the Issue and ratify the irreversible; GitHub is the console, from any device, and a claude mention runs the agent inside CI with no machine of mine switched on; the repository and the build carry the CI gates every merge request runs, and produce both locales and the CV PDF, while the personas and the deny list that refuses the irreversible commands come from phw; Terraform applies the infrastructure pipeline-only, with state in Terraform Cloud. The operation lane is the thinnest, and it is thin as a finding rather than by design: what I measure is GA4 after consent, so whoever declines is never counted; nothing watches the reader's device, no RUM, no access log and no uptime monitor; after every deploy a smoke run hits the live apex and checks that each published function is this repository's; and over the whole account there is a budget that emails, which is the only continuous watcher there is.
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
    B3["the repository and the build<br/>the CI gates on every merge request<br/>phw's deny list on the irreversible<br/>both locales and the CV PDF"]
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

**The absence is the design, not a gap.** A picture like this, for a system like this, usually carries an application column, a database and internal integrations between the frontend and the infrastructure; here there is no column there at all, and what the reader asks for comes whole out of a bucket. There are two third parties at runtime: YouTube, only once you click a video, and analytics, only once you accept it. What it sends, event by event, and what each event can and cannot prove, is on a page of its own: [Analytics: the event schema](/analytics). And "no backend" raises one question before all others — how does a crawler see this — whose answer is that nothing has to be **rendered** for it to: what it asks for comes back as complete HTML, with the OG tags already in it, straight from a static file. No SSR, no edge rendering — two small functions run at the edge. One rewrites the URL of every request for a page, on the way in. The other adds a cookie on the way out carrying a language hint: whether the country the connection appears to come from speaks Portuguese. It does that only where there is a file to serve: the bare domain, the pages under `/en` and `/pt`, and each article's address with no language in it, spelled in English. An address with no file, such as `/me`, comes back as the landing page without the cookie. That is all the edge does: it never routes, never redirects and never renders, and the language is still chosen in the browser; the hint counts only at an address that names no language, unless you have already chosen a language, and with no choice and no hint the browser's language decides. Only a full page load renews the cookie, not moving around inside the site.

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

The interesting part isn't the stack — it's how it's built: **agent-led verification, human-residual**. The agent proves "done" with mechanical gates and real evidence (lint, types, tests ≥85%, a green build, SonarCloud, functional E2E, a fresh-context reviewer); the human keeps the irreversible and architectural calls. It is a methodology you can adopt, not something bespoke to this site, and most of it does not live in this repository: the agents, the skills, the commands and the hooks come from **[phw](https://github.com/tedeuxx/phw)**, my personal harness workstation, published as a Claude Code plugin. A cloud session loads it from my claude.ai account; my own machine has it installed; [the README says how](https://github.com/tedeuxx/tadeumendonca-io#where-the-method-comes-from).

What is mechanical here, and what is not, is worth separating before the drawings. phw refuses a list of irreversible commands: through the plugin's hooks in a cloud session, through native deny rules on my machine. This project adds its own deny rules, committed in `.claude/settings.json`. A ruleset on `main` asks every change for a pull request and three green checks. **Who may merge is not mechanical**: it is a written rule, because phw's hooks do not check which agent is asking.

```mermaid
flowchart TB
  accTitle: How work crosses the agent tiers — and where I come in
  accDescr: A top-to-bottom flow in three tiers, with the owner at both ends and one large box in the middle that runs without him. At the top is me, the only origin of demand: I open the Issue. Tier 1 is intake, and the type of the issue decides which of three lanes it enters. A product issue is closed by two leads who disagree by design, product-lead and tech-lead. A content issue is closed by product-lead alone, judging whether it is worth writing at all. A loop issue, which changes the machinery itself, is closed by harness-engineer alone. All three lanes end at the same ready label, the artifact that says the description is closed; on a loop issue, applying that label is my decision, which the main session carries out. From ready downwards the AFK stretch begins, the part that runs without asking me. Everything in it goes through the orchestrator, which is the main session: it dispatches every persona, and it neither builds, judges nor merges. The irreversible commands are refused by phw's deny list; the merge is held by a rule. Beside it sits scrum-master, drawn off the path: every escalation to me passes through it first, and it dispatches nobody, so what it returns is text that the orchestrator carries out. Tier 2 is the build. On product and on loop the builder is software-engineer. On content it is a pair that belongs to this repository rather than to phw: content-writer drafts and content-reviewer reads the draft against the same ruler, for at most two rounds, and it blocks nothing: it repairs the draft in place. Out of the build comes one merge request per story, and it reaches tier 3, a context that did not write the change, where quality-assurance checks the Definition of Done and, separately, whether the change can break production. A loop change answers for more there: it also needs the verdict marker of harness-engineer, who reviews what software-engineer built. The gate approves, and here it does not merge: a merge to main is the deploy, so every one of them leaves the AFK stretch and waits for my go. A refusal has a single return channel: changes asked by the gate and my no-go both land in the same sent-back box, which returns through the orchestrator and never straight to whoever built. A dashed channel joins me and the orchestrator for when something is stuck; it is always there and never on the path. The claim the drawing makes is this: between the ready label and the gate's verdict no human stands on the path, and nothing reaches production without passing both the gate and me.
  H(["HITL · ME<br/>the only origin of demand<br/>I open the Issue"])
  subgraph L3["TIER 1 · loop"]
    LM["harness-engineer<br/>alone — the machinery is its object"]
  end
  subgraph L1["TIER 1 · product"]
    PL["product-lead"]
    TL["tech-lead<br/>they disagree by design"]
  end
  subgraph L2["TIER 1 · content"]
    PC["product-lead<br/>alone — whether it is worth writing at all"]
  end
  RQ{{"TIER 1 CLOSES HERE · the ready label<br/>the description closed — on a loop issue,<br/>my decision, applied by the main session"}}
  subgraph AFK["AFK · from ready to the verdict, nothing on the path is human"]
    ORCH["ORCHESTRATOR ·<br/>the main session<br/>dispatches every persona<br/>an irreversible command: the deny list refuses it<br/>the merge: no hook refuses it, a rule holds it"]
    SM["scrum-master · dispatches nobody<br/>every escalation to me passes through it<br/>the orchestrator carries out what it returns"]
    DEV["TIER 2 · BUILD<br/>software-engineer — product"]
    WRT["TIER 2 · BUILD<br/>content-writer with content-reviewer — content<br/>this repository's own pair, at most two rounds"]
    LB["TIER 2 · BUILD<br/>software-engineer — loop<br/>harness-engineer reviews it, never builds it"]
    MR{{"MERGE REQUEST · one per story"}}
    QA["TIER 3 · GATE<br/>— fresh context, no authorship bias<br/>quality-assurance · the one gate<br/>every lane — the Definition of Done,<br/>and whether this breaks production<br/>loop — plus a harness-engineer verdict marker"]
    V["sent back — one return channel"]
  end
  HO(["HITL · ME<br/>every merge here publishes,<br/>so every merge is mine<br/>go / no-go"])
  M{{"merge to main = the deploy"}}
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
  QA -- "approved" --> HO
  HO -- "go" --> M
  QA -- "changes" --> V
  HO -- "no-go" --> V
  V --> ORCH
  SM -.-> ORCH
  H <-.-> ORCH
```

I appear at both ends, and they are different jobs: at the start, opening the Issue; at the end, deciding whether it ships. In between there is no human on the path. I am the **only origin of demand** — nothing enters the queue on its own — and what closes intake is the `ready` label, the artifact saying the description is closed. **No lane goes round the gate, including the one that changes the loop itself**: a change to the machinery reaches the same box and answers for more there, because `harness-engineer` has to have left its verdict marker first.

The end is mine for a plain reason: this site has one environment, so a merge is a deploy, and phw's rule is that a merge that publishes to production waits for the owner. In phw's own repository, where a merge publishes no site, the same gate merges what it approves. What that costs here is my time on every change. What it buys is that no agent's judgement about another agent's work is the last thing between a change and the reader.

*(→ [ADR-0003](https://github.com/tedeuxx/tadeumendonca-io/blob/main/docs/adr/0003-trunk-based-single-environment.md) trunk-based, one environment, and its section *CI gates on the pull request*: the CI gates)*

### What the harness is made of

```mermaid
flowchart LR
  accTitle: What the harness is made of
  accDescr: The claim comes first, because the claim is what the grid is for. The grid is phw as published. Of everything the plugin ships, exactly one kind can refuse: only the hooks REFUSE, and only on two of the four events they are registered on. The personas ADVISE, and the skills and the commands only DOCUMENT. Four kinds against three enforcement classes make twelve cells; five hold something and seven are empty, and the seven empty ones are the argument. Now the inventory the claim is read off. The lanes are the 7 hook registrations in hooks.json, the 6 personas in the agents directory, the 35 skills in the skills directory, and the 10 commands, which are not a fourth directory: they are ten of those same skills, the ones a person can type. In the column that denies there is a single cell, with 3 registrations on two events of different shapes: guard, on every tool, and push, on Bash, both on PreToolUse, refuse a tool call before it runs; prompt, on UserPromptSubmit, refuses the prompt itself, before the turn starts. Persona, skill and command have no cell there at all. The middle column also has only one: the 6 personas — harness-engineer, product-lead, quality-assurance, scrum-master, software-engineer and tech-lead — which ADVISE, and that is a statement about their judgement and not about their seat, because a lens nobody dispatches fails silently. The third column, the components that only DOCUMENT, has three cells: the 35 skills, which is what the model reaches for; the 10 commands, which is what a person types; and the other 4 hook registrations, 3 on SessionStart and 1 on SubagentStart, which put the working rules in front of the session and of each subagent and say whether the protections are running in full.
  subgraph LANE["kind · what phw ships"]
    direction TB
    LH["hooks · 7<br/>hooks/hooks.json"]
    LP["personas · 6<br/>agents/"]
    LS["skills · 35<br/>skills/"]
    LC["commands · 10<br/>ten of those 35 skills"]
    LH ~~~ LP ~~~ LS ~~~ LC
  end
  subgraph COLD["DENIES"]
    direction TB
    HKD["3 hooks · two events, two shapes<br/>2 hooks · PreToolUse — refuse a tool call<br/>every tool · guard<br/>matcher Bash · push<br/>1 hook · UserPromptSubmit — refuses the prompt<br/>prompt"]
    PSD["— no persona"]
    SKD["— no skill"]
    CMD["— no command"]
    HKD ~~~ PSD ~~~ SKD ~~~ CMD
  end
  subgraph COLA["ADVISES"]
    direction TB
    HKA["— no hook"]
    PS["6 personas · agents/<br/>harness-engineer<br/>product-lead<br/>quality-assurance<br/>scrum-master<br/>software-engineer<br/>tech-lead"]
    SKA["— no skill"]
    CMA["— no command"]
    HKA ~~~ PS ~~~ SKA ~~~ CMA
  end
  subgraph COLO["DOCUMENTS"]
    direction TB
    HKR["4 hooks · none of them refuses<br/>3 hooks · SessionStart<br/>brief-1 · brief-2 · where<br/>1 hook · SubagentStart<br/>brief-subagent"]
    PSO["— no persona"]
    SK["35 skills · skills/<br/>what the model reaches for"]
    CM["10 commands · also in skills/<br/>what you type<br/>autonomy · backlog-grooming · blueprint<br/>handoff · need-me · new-issue · new-prd<br/>prd-to-issues · welcome · what-else"]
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

**Of everything phw ships as a plugin, exactly one kind can stop you**, and that is the honest version of the adoption pitch: three of the seven [registrations in `hooks.json`](https://github.com/tedeuxx/phw/blob/main/plugins/phw/hooks/hooks.json) refuse *before* the act, and the act does not happen. They do it in **two different shapes**. `guard` and `push` sit on `PreToolUse` and refuse a **tool call**: `guard` refuses what is on the deny list, such as a forced push, `sudo`, an `rm -rf` or a read of an `.env` file, and `push` stops a push or a pull request that would carry a credential or personal data in a fixed format. `prompt` sits on `UserPromptSubmit` and refuses the **prompt**, when it holds a credential. The other four report: three put the working rules in front of the session and of each subagent, and `where` says whether the checks are running in full, because without Node.js `guard` falls back to a reduced list, and `push` and `prompt` check nothing.

**And the limits are part of the inventory.** `guard` matches a command by its text and does not know which agent is asking, so the rule that only the gate may merge is still only a rule. The personas **advise**: nothing checks their judgement, and a lens nobody dispatches fails silently.

**That drawing's inventory is checkable, and that is a different kind of guarantee.** The drawing is authored by hand. A test compares it, node by node and count by count, with a [committed manifest](https://github.com/tedeuxx/tadeumendonca-io/blob/main/apps/fed/src/content/generated/harness.json), in both editions, down to which of the twelve cells are empty. Then a [CI job](https://github.com/tedeuxx/tadeumendonca-io/blob/main/.github/workflows/app.yml) compares that manifest with phw's live tree. The two legs are not worth the same. The first goes red at once. The second has **no trigger of its own**: what makes the manifest false is a release in the other repository, and no path filter here can see one, so the comparison waits for the next pull request here that opens one of its inputs. And each component's class comes from its shape, the event a hook is registered on, and not from reading what the script does.

**And that is why I call this one thing and not another.** **AI-DLC** is not mine — it is AWS's name for a delivery lifecycle whose stages are run and verified by agents; I adopt it, I did not coin it, and it runs *inside* this rather than beside it. **Context & Harness Engineering** is the claim I am making, and the two words are two different things to build. The **context** is what an agent reads before it acts: the skills, the records, the briefs that tell it what was already decided, so it does not decide it again differently. The **harness** is what stands between it and the act: the gates, the personas that read what it produced, and the deny list that refuses a command. Neither half is the practice on its own — context with nothing holding it is advice, and a harness with nothing to read is a wall — and building, versioning and proving *both* is the work. Saying you adopted a methodology costs nothing. This one is paid for in the paragraph above: a build that breaks when the inventory stops being true, at once on one leg and late on the other.

*(→ [ADR-0043](https://github.com/tedeuxx/tadeumendonca-io/blob/main/docs/adr/0043-harness-inventory-derived-from-plugin-repo.md) the inventory pinned to the plugin)*

**[Six personas](https://github.com/tedeuxx/phw/tree/main/plugins/phw/agents), what each one argues against — and what each one carries when it is dispatched.** The last column is the brief's preload: the skill that enters the persona's session before it reads the first line of the task.

| who | what it owns | what it argues against | what it carries when dispatched |
|---|---|---|---|
| `product-lead` | the reader, value and order: it says what comes next, closes the description of a `content` Issue alone and of a `product` one with `tech-lead`, and reviews what a change publishes | `tech-lead`; and a published claim it shows to be false goes back to whoever wrote it and **holds the merge** until repaired — by a rule, not by a hook. Everything else it says is advice | `shell` |
| `tech-lead` | architecture, measurement, sequencing — and it writes the product and system decision records; the ones about the loop are `harness-engineer`'s | `product-lead`, by design: product-and-market and system are genuinely different optimisations | `shell` |
| `software-engineer` | the slice end to end — app, infrastructure, pipeline, and the tests written as it goes; it builds the changes to the harness too | nothing. It builds, and it is what the gate is pointed at | `shell` |
| `quality-assurance` | delivery against the Definition of Done, and separately whether a change can break production | `software-engineer`, on both axes in one pass. A rule makes it the one gate, and the only persona that may merge; here, where a merge publishes, it approves and leaves the merge to me | `quality-gate` |
| `harness-engineer` | the machinery itself: hooks, permissions, briefs, skills — it closes the description of a `loop` Issue, reviews the change and writes the decision records about the loop, and never builds | **me** — its counterpart is not another persona, it is the one seat in this loop that had nobody to argue with | `shell` |
| `scrum-master` | that the sprint finishes and the rites happen, and that whatever comes up to me arrives prepared: every escalation passes through it first | whatever is holding the work up — but it neither dispatches nor merges: it returns text, and the main session carries it out | `escalation` |

That last column is short on purpose. **Of the 35 skills, only 3 are preloaded by someone**: `shell`, the file-and-command discipline, by four of the six; `quality-gate` by the one that judges; `escalation` by the one everything passes through on its way to me. Each brief names the others by task, and the persona loads one when it gets to the step that needs it. That keeps the context small, and it has a price: a skill nobody remembers to load is a rule nobody applied. The briefs say to stop when a skill will not load; nothing catches one that was forgotten.

The `content` lane has two more, and they belong to this repository and not to phw: [`content-writer` and `content-reviewer`](https://github.com/tedeuxx/tadeumendonca-io/tree/main/.claude/agents). The first drafts in my voice, from an experience I already have. The second reads the draft against the same ruler and repairs it, on two grounds only: a clause of that ruler it can quote, or a claim that is false against the source.

**Half of this table is checked, and half is mine to keep true.** Who is on it and what each one preloads are compared with the manifest, in both editions, and the manifest with phw's live tree. What a row says a persona *does* is compared with nothing: if a role changes hands over there, no build here notices.

**One line runs under all of that, and it is a line about consent rather than about tooling.** Everything in the drawing above is **committed** — hooks, personas, skills, commands — in phw's repository, and that is deliberate: it is what makes the *work* reproducible, so whoever installs it gets the floor itself rather than a description of it. This repository commits only its own layer, in `.claude/`: the project's deny rules, its own skills and the two content agents. A fork inherits that layer, and gets the other by installing phw. What is **not** committed, and will not be, is the setting that makes the *operator* reachable. Every session I run on my own machine has Remote Control on from the first second — `remoteControlAtStartup`, which opens a bridge so I can watch the live local session and approve its tool calls from my phone. It is not the cloud sandbox Claude Code also offers, and the two are not interchangeable: inside a cloud session Remote Control reports itself unavailable, because the local session it exists to reach is not there. That key lives in `~/.claude/settings.json`, on my machine, in the one file this repository cannot ship.

**That asymmetry looks like a gap in the harness, and the tool had already settled the argument — I had just never read it.** So I read it: not the name of the key, which is not a specification, but the shipped binary. **Repo-scoped settings cannot turn Remote Control on.** Commit `"remoteControlAtStartup": true` to a project's `.claude/settings.json` and the CLI ignores it and says why — *"repo-scoped settings cannot enable Remote Control; set it at user scope"*. The one thing a repository **can** do with that key is set it to `false`, and that direction is honoured immediately, ahead of whatever the person running the session prefers. Enabling is a person's decision; disabling is a project's; and only the second one travels through a clone.

Which is the right way round for a repository whose whole premise is being forked. Committing the `true` would have handed a session capability to everyone who cloned this and to CI, without one of them choosing it — and, per the paragraph above, it would not even have worked: a line that does nothing while reading like it does something is the exact failure this page keeps naming. So the setup step is [in the README](https://github.com/tedeuxx/tadeumendonca-io#remote-control-and-why-it-is-not-committed), both methods, with what each one costs. This page keeps the line and not the instructions.

## Pillar 3 · the runtime

The orchestrator is the part of the harness you **cannot install**. It is in none of the inventory above — not in the components grid, not in the manifest, even though the tier flow draws it right in the middle of the AFK stretch — and it is the main session: the context that reads an Issue, decides which persona to dispatch, and weighs what comes back. The **actor** is not a component of phw, its **policy** is — a brief at the start of the session and the skills it loads — and what you supply is the context that runs it. It is also the party the boundaries above are drawn *against*: the middle column can say no more than that a persona **advises**, and the reason it can say no more is that nothing forces a dispatch — which names the failure mode without naming who dispatches. That is the orchestrator, and a lens it forgets is a lens nobody ran.

**And its context runs out.** That is what a subagent buys: it reads, runs, gets it wrong and redoes it **inside its own session**, and what reaches the orchestrator is the conclusion. A task costs the orchestrator **its verdict, not its execution**, which is why the one real lever this harness has is verdict length, turned by writing the persona briefs. I measured it once, on this repo's own session, on 7–8 August 2026, by parsing the transcripts: what stayed inside the subagents was over an order of magnitude more than what came back. And the saving has a ceiling — even so, the returned verdicts were a large slice of everything the orchestrator took in from a tool. It is not an escape: that session compacted twice anyway. **The number is not published, because the input is a private session transcript that no gate can reach.**

**And the ground under it moves.** This is the part the rest of this page does not have: I control the site, I control the plugin, I do not control the runtime. Whoever produces it ships change constantly, and every new model changes which configuration still makes sense — not because the configuration became wrong, but because it was compensating for a weakness that is gone.

That is not my inference. When Opus 5 shipped, the Claude Code team **deleted more than 80% of their own system prompt** — their product's, not somebody's personal config — and the model got **better** without the scaffolding. And not as a one-off: every major model upgrade needs less scaffolding, so you delete rules and re-add them only where the model still fails. That is a cycle, not a spring clean.

The thesis that comes with it is the part I care about, and it is a hard one: frontier models are being **hobbled** by products built for yesterday's weaker models, and the advantage goes to whoever puts engineering effort into **verification rather than instruction**. That is the person who built the tool saying it — and the name I give that move, **agent-led verification**, is mine, not his. I am not quoting it for decoration: it is independent corroboration of a choice I had already made, from someone holding data I do not have.

And it is why this loop is made of hooks and gates rather than of a giant prompt explaining to the agent how to behave. Two parts of it are mechanical: the deny list, which refuses before the act, and the verification — CI, the tests and the harness-drift check. The fresh-context gate checks the result too, but what makes it run is a written rule. Instruction ages with every new model, and it ages silently. A gate does not: it checks the result, and the result is the same thing before and after the upgrade. If the argument above is right, the part of my harness that survives is the part that verifies — and the part that instructs is the part I will be deleting.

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

It's all public — two repos, no secrets.

[https://github.com/tedeuxx/tadeumendonca-io](https://github.com/tedeuxx/tadeumendonca-io)

[https://github.com/tedeuxx/phw](https://github.com/tedeuxx/phw)

The fork-to-live steps are in the READMEs, not on this page: [this repo's](https://github.com/tedeuxx/tadeumendonca-io#fork-to-live) has the cloud path end to end, from the domain to the first merge. The loop half comes from [phw's](https://github.com/tedeuxx/phw#readme), which says how to add the plugin to your account or install it on your machine. And the bar a project has to clear to be listed in the portfolio here is public too, in [docs/catalog-ready.md](https://github.com/tedeuxx/tadeumendonca-io/blob/main/docs/catalog-ready.md) — the proof-of-engineering gate.

**One thing I would copy without thinking twice.** The deploy enters AWS over OIDC, so there is **no stored secret**: a leaked key is access until somebody revokes it, and a leaked token is access until it expires. What the trust condition limits is whose jobs get a way in at all: here, that repository's *immutable* subject, by numeric ID rather than by name, because a name can be transferred to someone else and the IDs cannot. The trade is that the root of that trust has to be created outside: **Terraform here does not create the OIDC provider, nor the two roles that run Terraform itself: one that only reads, for the plan on the pull request, and one that applies.** It is a documented hole in a floor, and no `plan` will ever tell you it has drifted.

*(→ [ADR-0013](https://github.com/tedeuxx/tadeumendonca-io/blob/main/docs/adr/0013-s3-cloudfront-hosting.md), sections _The trust root outside Terraform_ and _Pipeline credentials by OIDC_)*

The part I would be nervous seeing someone copy without the rest is **merging straight to production**. Trunk-based with a single environment is fast and unforgiving in equal measure; without the gates in front of it, only the second half survives.

This is in the open because there are more configuration choices here than one person has sessions to run. If you have run any of those choices differently, you are the one holding the half this page is missing: **tell me your counter-example, or share the page and say what you would change.**
