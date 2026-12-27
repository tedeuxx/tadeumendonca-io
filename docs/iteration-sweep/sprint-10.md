# Iteration sweep: sprint-10

routes emitted: 36 / routes visited: 36

This sweep is a lower bound, not a certification: see *Lower bound* at the end.

**This is a rerun.** The first attempt, on 2026-12-21, FAILED: no browser and no network route to the site. It stays readable at [`4998f32`](https://github.com/tedeuxx/tadeumendonca-io/blob/4998f32165b1248b203eac6985c69c7cf55bfa17/docs/iteration-sweep/sprint-10.md).

- **Emitted:** 28 from `localizedRoutes()` in `apps/fed/scripts/routes.mjs`, plus 8 ADR-0036 extras (the bare root and the 7 neutral article paths). The live `sitemap.xml` lists the same 36 URLs. Repository at `5e8b903a72a7e53d8b9abaa7d652b5cbfa46e553`.
- **Visited:** all 36 routes at both viewports, 72 page loads. Desktop was 1440x900. Phone was Playwright's "iPhone 13" profile, 390 wide with a 664 px high viewport, DPR 1, on the Chromium engine, not Safari.
- **Origin:** `https://tadeumendonca.io`, from the tracked `HARNESS_SWEEP_ORIGIN`.
- **Browser:** the cloud container's headless Chromium, driven by Playwright from the main session, with a fresh context and no cookies for each load. Nothing was logged into and no form was submitted.
- **How it was read:** `product-lead` had no browser. It read saved full-page views, the console and network logs, and the rendered text. **There were no element snapshots**; scripted checks on each page stood in for them. All 138 image tiles were opened. The 7 neutral article paths and the desktop root have no tile of their own, because their pixels were identical to the `/en` twin.
- **Build seen:** the footer reads `v1.2.106` on all 36 routes, while `VERSION` is `1.2.108`. The two later merges touched only docs, and the deploy skips the application for those. Expected, not a defect.
- **Swept on:** 2026-12-27.

## Mechanical

| check | result |
|---|---|
| route rendered (document `200` and a route-specific title) | 72 / 72 loads |
| console errors and warnings | **0** on 72 loads |
| failed requests, or any response of 400 or above | **0** on 72 loads |
| broken images / images with no `alt` attribute | **0** / **0** |
| horizontal page overflow | **0** on 72 loads |
| links or buttons with no name, empty `href`, dead in-page anchors | **0** |
| `og:image` in the served HTML resolves to `200 image/png` | 36 / 36 |
| language, canonical and title in the served HTML | 36 / 36 |
| internal links landing where they say | **1 defect**, below |
| CV PDF | `/cv.pdf` returns `200 application/pdf`, 474,104 bytes; not opened |

**Defects found:**

1. **A broken internal link in the investment-app article.** On `/en/blog/build-your-first-ai-app`, `/pt/blog/crie-seu-primeiro-ai-app` and the neutral `/blog/build-your-first-ai-app`, at both viewports (6 loads):
   - The link "in another piece" / "em outro texto" renders as `/en/en/blog/three-agent-loops-one-month` / `/pt/pt/blog/tres-loops-de-agentes-um-mes`.
   - Clicked in the browser, it lands on the landing page, not on the article.
   - **Cause, read in source:** line 83 of `apps/fed/src/content/blog/build-your-first-ai-app.{en,pt}.md` writes the link with its locale prefix, and `MarkdownLink` in `apps/fed/src/components/Markdown.tsx` adds the prefix again to every internal link. These two lines are the only prefixed Markdown links under `apps/fed/src/content`.
   - The status code hides it: this site answers `200` for any path.
2. **Literal backticks in two repository cards.** On `/en/ramp-up` and `/pt/ramp-up`, the `mattpocock/skills` card shows `` `.claude` `` and the `garrytan/gstack` card shows `` `skills.md` ``, backticks included. The card prints its description as plain text, and `apps/fed/src/data/repoCards.ts` (lines 89, 90, 99, 100) writes it as Markdown. Seen in the view on the `pt` phone; the other views share the same data.
3. **Numbered and bulleted lists render with no numbers and no bullets.** Every Markdown list on the site is affected, at both viewports: `/ramp-up`, `/architecture` and five of the seven articles, in both locales.
   - It costs meaning on `/en/ramp-up` and `/pt/ramp-up`, section 4. The text says the five pillars are "In order", and the source numbers them, but the page shows no number.
   - **Cause, read in source:** `.markdown ul, .markdown ol` in `apps/fed/src/styles/index.css` sets only padding, with no `list-style`. The CV (`/me`) sets `list-disc` itself and does show bullets.
   - Whether the missing markers were chosen was not established.
4. **Heading structure.** From the page checks, at both viewports:
   - `/en/portfolio` and `/pt/portfolio` have no `h1`. The visible label is an `h2`.
   - Every article has two: the "Blog" bar and the title.

**Notes on the mechanical half:**

- **The paragraph this iteration changed rendered in both locales.** "One thing I would copy without thinking twice" / "Uma coisa eu recomendaria copiar sem pensar duas vezes", with the two Terraform roles, is on `/en/architecture` and `/pt/architecture`, with its ADR-0013 pointer under it.
- **The bare root and the neutral paths resolved to `/en`** in this browser, which ran from a US address in `en-US`. The sprint-08 sweep, from Brazil, saw `/pt`. Both are ADR-0036's documented behaviour.
- **The neutral paths are self-canonical only in the served HTML.** After the scripts run and the path resolves, the canonical link in the browser is the `/en/blog/…` one.

## Judgement

**Weighting.** `/en/architecture` and `/pt/architecture` got the most attention. The only reader-facing text the iteration changed is one paragraph there, beside development-dependency bumps in the application. Every other route was still opened.

**Rulers.** There is no ruler for layout, so every layout item is taste. The private positioning directory (`.brand/`) is not in this cloud checkout, so nothing here was judged against it. The wording ruler used is the project skill `published-voice`; an item with no clause of it is labelled a preference.

**Layout, all taste:**

1. **Diagrams cannot be read inline on a phone.** On `/architecture` (the lanes, the agent tiers, the harness inventory), the articles `what-my-agents-do` and `build-your-first-ai-app` (two of its three), both locales, phone. The drawing shrinks to the column until its text is a few pixels high. "Enlarge" sits above each one, but was not exercised. Expected: readable text, or a sign that the inline drawing is only a thumbnail.
2. **The persona table is cut at the right edge on a phone.** On `/en/architecture` and `/pt/architecture`, the third column is sliced mid-word and the fourth, which the next paragraph discusses, is out of view. The table scrolls inside its box by design, but nothing in the still view says so. The three-circle diagram above it does carry an edge cue.
3. **Repository cards are orange from top to bottom.** On `/architecture` and `/ramp-up`, both viewports, name, description, tag and link all take the accent colour, so nothing leads and the description is the hardest text on the page to read. The cards on `/portfolio` keep the accent for details. On the `pt` phone the first name also breaks mid-word: "tedeuxx/tadeumendo" / "nca-io".
4. **Most of the video covers on `/ramp-up` do not say what the video is.** Three of the four show only the site's own logo, a channel name and "Watch", in a large dark box. The same happens with one cover on `/blog/three-agent-loops-one-month`. The code says that the cover leaves the title out on purpose; the reader still has to click to find out.
5. **Opening quotation marks look like closing ones.** Straight quotes in the text are drawn as `”` on both sides, for example `”Near-zero”` on `/en/architecture`. Seen on most text routes, both viewports. It appears to come from the display face; that was not confirmed.

**Wording:**

6. **`/en/blog/build-your-first-ai-app` and `/pt/blog/crie-seu-primeiro-ai-app` do not close as the ruler says.** They end on "This is what I think." / "Isso é o que eu penso.", with no closing quotation and no footer image.
   - Rule 28: "Every article ends with one article-specific open reflection set as a quotation, followed immediately by the fixed signature `THIS IS WHAT I THOUGHT · tadeumendonca.io`."
   - Rule 30: "Every article publication carries a recurring two-image composition: a cover directly below the title, and a reflective footer after the final substantive act."
   - The article is dated 2026-10-30, after those rules were ruled (2026-09-30 to 2026-10-01). The same-mark-in-Portuguese decision came later, on 2026-12-05.
   - Only the article of 2026-10-01 follows both. The five older ones predate the rules, and whether they should be brought up to them is the owner's call.
7. **`/architecture`, "Pillar 2", describes a method that has since moved.** Both locales. *Preference as wording; the facts were checked where said.*
   - "This repository's own three skills, backend, cloud-infrastructure and frontend" is out of date: `.claude/skills/` holds seven at this commit.
   - The page names the method `mhw` throughout. `AGENTS.md` says it has been called phw since 2026-12-26.
   - It lists eight personas. The phw copy loaded in this session ships six agents, and this repository holds the two content ones. `agents-lead` and `developer` are in neither.
   - The page itself warns that this table goes stale with no signal.
8. **`/en/blog/blast-radius-supernova` leaves one line in Portuguese.** The English parody ends on "(repete até o solo do Weller acabar)", with no gloss. *Preference:* it may be a deliberate joke, but an English reader cannot tell.

### The five findings of sprint-08

| sprint-08 finding | now |
|---|---|
| 1. "AI-" / "native" breaks across lines in the title of `/en/blog/what-my-agents-do`, desktop | **persists** |
| 2. Two stacked banners cover the lower third of a phone's first screen | **not comparable.** The language banner did not appear, because the browser language matched the page. The consent banner alone covers about a quarter (160 of 664 px) |
| 3. "Share" wraps onto its own indented line in an article's meta row, phone | **persists** on most articles. On three `pt` articles (`blast-radius-supernova`, `meu-compromisso`, `o-que-os-meus-agentes-fazem`) the category wraps with it, so it is not alone |
| 4. A thin off-white outline around the content | **persists, and is explained.** The side lines are a border on the page shell (`border-x-2` in `AppShell.tsx`), not a focus ring |
| 5. "MEASURED" on the coverage rows reads as if consumption had been measured, `/architecture` | **persists**, both locales |

These are observations for the next iteration. The owner decides which, if any, become Issues. None is a gate.

## Lower bound

What this sweep did not see:

- **External links.** 174 distinct ones, not verified: the session's network refuses most hosts, so a refusal there says nothing about the link.
- **Anything after a click**, apart from the one broken link above: the phone menu, "Enlarge", video playback, share buttons, the language toggle, keyboard and focus.
- **Anything after "Accept"** on the consent banner, which includes Google Analytics.
- **The language-suggestion banner**, which a reader meets when the browser language differs from the page.
- **A real phone, Safari, or a tablet.** The phone was emulated on Chromium at DPR 1, so fine text looks coarser here than on a device.
- **The content and language of the CV PDF.**
- **Text hidden behind the consent banner.** It stays on screen in every saved view and covers one strip of each page. The rendered text of those strips was captured, but not their layout.
- **Movement.** The views are still images; the ticker strip was not judged.
