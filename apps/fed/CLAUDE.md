# tadeumendonca-fed

The public **static SPA** of **tadeumendonca.io** — interactive CV, portfolio catalog and blog.
No backend: content is in the repo — markdown for long-form, typed TypeScript for structured data —
prerendered at build time, in both locales, for OG/SEO. The Terraform that serves it lives alongside,
in `iac/`.

## Stack
- **React 18 + Vite + TypeScript**, **Tailwind v3** (preflight on).
- **No shadcn/ui** — own Tailwind components in `src/components/`, with shadcn-style HSL tokens
  (`src/styles/index.css` + `tailwind.config.js`). Class util: `cn()` in `src/lib/cn.ts`
  (clsx + tailwind-merge). No `cva`.
- React Query (kept for local/async state), react-router v6, lucide-react (icons),
  react-markdown + rehype-highlight (content).
- Tests: **Vitest + React Testing Library** (queries by role/text; no snapshot/visual tests).

## Architecture (fully static)
- **No backend, no auth, no XHR at runtime.** Everything the page needs ships in the bundle or in the
  prerendered HTML. Content is in the repo in **two shapes**: **markdown** for long-form (articles,
  ramp-up, architecture — read through `src/lib/content.ts`) and **typed TypeScript** for structured data
  (`src/data/profile.ts` is the CV, `catalog.ts` the portfolio, `repoCards.ts` the embedded cards).
- `scripts/prerender.mjs` snapshots each route **in both locales** off `vite preview`, so OG/SEO tags land
  in the served HTML, and prints `/cv.pdf` from `/en/me` in the same pass. **The prerender is not a
  visitor** (ADR-0036 amendment): it runs one en-US browser and its HTML is served to everyone, so
  anything rendering off the visitor rather than the route must opt out via `window.__PRERENDER__` — a
  post-mount flag does not do it, because the snapshot comes from an already-hydrated page.
- **No PWA** — no service worker, no manifest, no offline shell. `src/lib/serviceWorker.ts` only
  unregisters the retired worker for returning visitors; delete it once it can no longer be in the wild.

## Visual identity (non-obvious decisions — confirm before changing)
- **Single fixed theme, NO dark/light toggle.** No `ThemeProvider`. Palette: **modern brutalism** —
  near-black `#0A0A0A`, warm off-white `#F5F4EF`, and **one** accent, safety orange `#FF5A00`
  (`--primary: 21 100% 50%`). Tokens live in `src/styles/index.css` (single `:root`) + `tailwind.config.js`.
- Typography: **Space Grotesk** (display/sans) + **JetBrains Mono** (labels, data, meta). Self-hosted
  via `@fontsource`, imported in `src/main.tsx`.
- Shape: **radius 0, no shadow, no gradient** — enforced in the Tailwind scale itself, so a leftover
  `rounded-*` / `shadow-*` renders square and flat. **One carved exception:** the portrait is round,
  via the hand-written `.avatar-round` utility in `src/styles/index.css` — deliberately NOT reachable
  through Tailwind, so the guard above stays intact (ADR-0008 amendment). A face is a portrait, not a
  UI box; every actual surface (cards, buttons, inputs, rules) is still radius 0. Visible 12-col grid; rules (`--rule` / `--rule-strong`)
  are the layout's main device.
- Motion is decoration: CSS only (no framer-motion), every animation gated on `prefers-reduced-motion`.
- Reference: the approved hi-fi comp and the design-to-code plan in `docs/redesign/` (repo root).

## Language
- **The site UI is bilingual (pt-BR + en)** via a **light in-repo locale layer** (`src/i18n/`: a typed
  pt/en catalog, `LocaleProvider`, `useT()`/`useLocale()`; **ADR-0036, *The locale layer***, which superseded the pt-BR-only UI). It
  **auto-detects the visitor's native language** and offers a **PT/EN toggle** (persisted, overrides
  detection). **Add every new UI-chrome string to the `src/i18n/` catalog in both locales — never hardcode
  a UI string.** Dates use the active locale. **Both locales are prerendered** — ADR-0036 **retired**
  0032's English-pinned crawlable baseline: every route is snapshotted in each locale with its own head,
  and the en-US browser context in `scripts/prerender.mjs` is the *browser*, not a content baseline. The
  one bare-root snapshot is still English, as the x-default entry for the JS-less crawler.
  **The CV content localizes too**: `src/data/profile.ts` is authored bilingually (`ProfileSource`, same
  key-first shape as the message catalog) and flattened per locale by `resolveProfile`, so chrome and
  content are always in the same language. **English stays the canonical edition** (ADR-0024) — it is what
  LinkedIn carries, what `/cv.pdf` is printed from, and what `profile` (the resolved constant) exports;
  pt-BR is a translation of it, and facts (dates, employers, official job titles, certification names) are
  authored **once** and shared, so the two editions cannot disagree.
- **EVERYTHING the reader reads is authored in both languages** — chrome, CV, catalog copy, and
  **long-form prose**. There is no category where chrome and body may disagree (owner rule, 2026-07-23;
  supersedes the locale layer's long-form deferral, ADR-0036's *The locale layer*). **In every reader-facing module a missing translation is a
  COMPILE error, not a runtime surprise** — `profile.ts` via `ProfileSource`, `src/i18n/messages.ts` via
  its `satisfies`, `data/repoCards.ts` and `data/catalog.ts` via a leaf `Record<Locale, string>`, and the
  blog loader by throwing at module load. `catalog.ts` was the one module typed as a plain string, and it
  shipped Portuguese to `/en/portfolio` for three days because nothing objected (#235). **Long-form uses
  one markdown file per locale** — `<name>.pt.md` / `<name>.en.md`,
  selected through a `Record<Locale, string>` so a missing translation is a **compile error**
  (`src/content/rampup.*.md` is the reference implementation). This is deliberately NOT the key-first
  `{ pt, en }` shape used for the catalog and the CV: a paragraph is not a leaf, and interleaving two
  languages in one document makes both unreadable to edit. Same contract, different granularity.
  *Two files can drift where an object cannot*, so parity is asserted — both editions must expose the
  same links and embedded videos in the same order, and each must render without the other's text.
  **The blog is bilingual too** (#83): `lib/content.ts` loads the per-locale `<key>.pt.md` / `<key>.en.md`
  pair and **throws at module load if either is missing** — the single-language case fails the build, the
  prerender and the tests, so it cannot ship. The **filename base is the article's stable KEY** (the
  grouping identity, by convention the canonical English slug) — it is never a URL. **`slug` is per-locale
  frontmatter** (#182, ADR-0036, *Localized article slugs*), so the two editions carry different URLs — EN `/en/blog/my-commitment`,
  PT `/pt/blog/meu-compromisso` — while the remaining facts (date, tag, track, links, media) are still
  authored once and shared. `getPostBySlug` matches on the active locale's own slug, and the toggle maps
  `/blog/<thisSlug>` → `/blog/<otherSlug>` across locales (`localizeArticlePath`); hreflang advertises the
  reciprocal localized pair, and **x-default → the NEUTRAL, unprefixed English-slug URL**
  (`/blog/<en-slug>`, #660,
  [ADR-0036, *A neutral, self-canonical share URL per article*](../../docs/adr/0036-per-locale-urls-prerender-hreflang.md#a-neutral-self-canonical-share-url-per-article)) — the share address
  LinkedIn and X posts carry (a Story's link names its language, #926), prerendered by
  `neutralArticleRoutes()` and SELF-canonical. The rule is unchanged and is what permits it: **advertise
  only what the build prerenders** (ADR-0036 amendment).

  ~~**x-default → the PREFIXED English URL** (`/en/blog/<en-slug>`, #200 — never the bare
  `/blog/<slug>`, which the prerender does not snapshot, so a scraper there reads the HOME page's OG
  card). **Resolving ≠ advertising:** the bare form *does* now reach the article in both editions (#204
  — the unprefixed redirect maps the slug via `articlePathForLocale`, since re-prefixing it verbatim
  dead-ended a pt-BR reader), but it is still un-prerendered and must **not** be re-added to hreflang or
  the sitemap.~~ **Struck by #660, and struck rather than deleted because it is the sentence a reader
  would take the old rule from.** Both of its reasons are discharged rather than overruled: the bare
  article URL **is** snapshotted now, and the pt-BR dead end was fixed at its own source by #204. The
  clause applies **to articles only** — `/me`, `/portfolio`, `/library` and the other static routes keep
  the prefixed x-default and are still never advertised bare. The decision, its rejected options (an edge
  302 is obeyed by the scraper too) and its accepted costs are
  [ADR-0036, *A neutral, self-canonical share URL per article*](../../docs/adr/0036-per-locale-urls-prerender-hreflang.md#a-neutral-self-canonical-share-url-per-article), which also strikes
  ADR-0036's own copies of that clause in place.

  **The neutral URL is ONE URL serving TWO consumers differently, on purpose.** A scraper reads the
  document and never runs the page, so it gets the English preview — one stable card per article. A
  human executes the page and is resolved into their own edition by `RootRedirect`. The split works
  because it is a split by **JavaScript execution**, not by request-time inspection, which is why an edge
  redirect was rejected: it would have followed the unfurler too. `App.tsx`'s `NeutralArticleRoute`
  renders only for the snapshot browser (`window.__PRERENDER__`) and redirects everyone else.
  **An article can be HELD** (#510, ADR-0005 (*A held article is isolated, not private*)): `draft: true` in frontmatter — a **shared fact**, so both
  editions must agree — takes it out of **four** public enumerations and no more. `lib/content.ts` drops
  it from `byLocale` (the index, the feed, the track filters) while `getPostBySlug`/`getEditions` still
  resolve it; `scripts/routes.mjs` drops it from `localizedRoutes()`, so it leaves the sitemap **and** the
  prerender together (the never-drift invariant holds — both sets shrink) — **and from
  `neutralArticleRoutes()` with it (#660, ADR-0036, *A neutral, self-canonical share URL per article*), for free rather than by a second rule, since both derive from
  the same `blogEditions()` that dropped the key**; `scripts/og-cards.mjs` requires
  no card for it; `scripts/gen-distribution.mjs` writes no draft kit for it. The URL still answers, because
  `custom_error_response` maps 404 → `/index.html` with a 200 and the SPA routes client-side. **`?preview`
  is what distinguishes reading it from not finding it** (`lib/preview.ts`): without it, `ArticleRoute`
  redirects to the locale home; with it, the article renders in the real chrome and declares
  `robots: noindex, nofollow`. **Promotion is one source edit, made in both editions** — `draft: false`
  plus the real date in the `.pt.md` and the `.en.md` front matter — **but it is not self-contained**
  (#635, ADR-0005's *A held article is isolated, not private*, 2026-11-01 amendment). `npm run build:static` derives the index, the landing list,
  the sitemap and the prerendered locale and neutral addresses on its own. Two artifacts come from
  scripts the build does not run: **the OG cards** — run `npm --prefix apps/fed run gen-og-articles` and
  commit `public/og/<key>.{pt,en}.png` in the same merge request, because without them the build still
  passes, its `og:image` answers `200 text/html` (the SPA fallback, not a 404, so a check must read the
  content type: `curl -sS -o /dev/null -w '%{http_code} %{content_type}\n'
  https://tadeumendonca.io/og/no-such-card-probe.en.png` → `200 text/html`, while an existing card
  answers `200 image/png`, measured 2026-11-01), and only `scripts/og-cards.test.mjs` goes red — and **the
  distribution kit**, `npm --prefix apps/fed run gen-distribution`, run by hand; its output is gitignored
  and nothing checks that it ran. Nothing gates that these sentences stay true either.
  **An explicit flag, never a future `date`**: a wall-clock comparison would make the same
  commit build differently tomorrow, breaking *rebuild the tag to reproduce production*.
  **It buys isolation, not privacy, and the difference is not cosmetic:** while a held draft is deployed
  its full body — both editions — ships inside `dist/assets/index-*.js` and is fetchable by anyone with no
  parameter at all. Nobody stumbles into it; anybody who knows to look will find it. ADR-0005 (*A held article is isolated, not private*) records that
  consequence with the command that measures it, and the upgrade path to a genuinely private draft.
  **So what may be held follows from what the hold does:** hold a piece that is merely UNFINISHED, and
  never one whose *existence* is the sensitive part — a draft that names something confidential is fully
  readable in the bundle from the moment it deploys, and the hold protects it not at all. Being out of
  the index buys time to write, not secrecy; if it must not be readable, it must not be committed.
  **Reviewing a held draft is two controls, and they are gated by the PARAMETER and not by the flag**
  (#506): behind `?preview` an article renders a review bar with **a link to its `content` Issue** and
  **a button that copies the whole article to the clipboard**. The Issue is named in frontmatter —
  `contentIssue: <number>`, a **shared fact**, so both editions must agree; ~~**omit it and no link is
  rendered**~~ **only a PUBLISHED article may omit it, and then no link is rendered** (a button opening
  the wrong Issue is worse than none). **A held draft or a pending revision without it fails the build**
  (#575): every held draft and pending revision rendered under `?preview` must link to its review Issue. A value that is present and
  not a positive integer **fails the build** rather than degrading silently. Copy and never a prefilled
  `?body=` URL: browsers and servers cut around 8 KB and the articles run 6–12 KB, so a URL would work on
  the short pieces and truncate the long ones invisibly. **The gate is the parameter alone**, which means
  a PUBLISHED article reached with `?preview` renders the bar too — that is why promotion needs no change
  to the review bar (it does need the OG cards and the kit above), and it is why **none of these strings (~~four~~ six since #741) is ever seen at a URL that does not carry the
  parameter**. ~~is ever seen by a reader who did not type the parameter~~ — **struck: a reader who
  CLICKS such a link did not type it**, and the copy payload's citation carries `?preview` into the public
  `content` Issue every review round, so links carrying it are published deliberately. The claim that
  holds is about the URL, not about how the reader got it; it is pinned by `ArticlePage.test.tsx`'s
  *"renders NOTHING for a visitor with no preview parameter"* and `e2e/draft-review.spec.ts`'s
  *"a published article shows nothing of it to an ordinary reader"*.
  The committed fixture pair (`src/content/blog/held-draft-fixture.{pt,en}.md`, identified once in
  `src/content/heldFixture.ts`) is what every gate asserts against — **do not publish it**; flipping its
  flag is the mutation that proves those gates can go red.
  **A PUBLISHED article is corrected through a PENDING REVISION, never through the hold** (#741,
  ADR-0005's *A held article is isolated, not private*, as amended). `draft: true` on a live article unpublishes it: it leaves the index and the route set, its
  URLs redirect, and its committed OG cards become orphans that redden the build. Instead, write the
  correction to `src/content/revisions/<key>.<locale>.md`, **both locales**, keyed by the article KEY (the
  `blog/` filename stem), each a full copy of the published edition with **frontmatter byte-identical**
  and only the body corrected. `?preview` at the article's real URL renders the revision, and the review
  bar says **Pending revision**; every other visitor and every prerendered snapshot gets the published
  text. `?preview` on an article with no revision says **Published text, no pending revision**.
  `lib/content.ts` refuses, at module load: an orphan key, a half pair, a held host (edit a held draft in
  place), a host with no `contentIssue` (#575: add it to the published `blog/` pair first, then copy that
  frontmatter into the revision), frontmatter that is not byte-equal (title and slug changes are an
  ordinary edit), and a body equal to the published one. Routes, the sitemap, the OG cards and the social kit read `blog/` flat and
  never see a revision. The diagram and video-poster walkers are recursive and do see it, so run
  `npm run gen-diagrams` when a revision edits a mermaid fence. **Release is the SECOND merge, never the
  first:** the merge that adds the revision deploys it, the owner reads it at `?preview` on the live site,
  and only after that is release made, in its own merge request — never in the one that adds the revision,
  or nobody reads the correction before it is published. **Release is one commit:**
  `git mv -f src/content/revisions/<key>.en.md src/content/blog/<key>.en.md`
  `git mv -f src/content/revisions/<key>.pt.md src/content/blog/<key>.pt.md`
  (plus `gen-diagrams` if a fence changed). That commit's diff on `blog/` is exactly the text that was
  read. **Isolation, not privacy, as for the hold:** while a revision is pending, both of its bodies ship
  in the main bundle every visitor downloads. `e2e/revision-preview.spec.ts` runs over whatever is in
  `revisions/` and reports *skipped* when it is empty.
  (Everything published on GitHub — this file, READMEs, commit and PR text — is written in English.)

## Conventions
- Explicit UI states (loading/empty/error) via the primitives in `src/components/Column.tsx`.
- "Blog" is the articles feature. The only article route is `/blog/:slug`, per-locale (ADR-0036, *Localized article slugs*);
  `/blog` itself redirects to the landing's `#artigos`. There is no `/articles` compat route — it was
  dropped pre-launch (#234) and `e2e/seo.spec.ts` asserts the site never advertises one.
- Reader-first copy: the product is the reader learning something; self-promotion is a by-product.

## Commands
```bash
npm run dev        # vite dev server (localhost:5173)
npm test           # vitest run --coverage — coverage ≥85% (lines/funcs/branches/stmts) is a gate.
                   # It is a GLOBAL AVERAGE, not a per-file floor: a file below 85 passes if the whole
                   # clears it (ADR-0003, CI gates section, 2026-07-29, #228). Read the per-file table when
                   # adding tooling — the green does not say what it looks like it says.
npm run lint       # eslint
npm run typecheck  # tsc --noEmit
npm run build      # tsc + vite build
npm run build:static  # build + prerender (the deploy artifact)
npm run e2e:local        # build:static (build + PRERENDER), THEN Playwright against a preview.
                         # This is the local gate and it now matches CI exactly (#189). It used to run
                         # plain `build`, so 9 specs that assert the prerendered artifact — /cv.pdf, the
                         # per-locale HTML, hreflang, x-default — failed by construction on a healthy
                         # branch. A gate that is only correct if you read the docs is not a gate.
npm run e2e:local:built  # skips the build; use right after one (CI does) — `vite build` empties dist/
npm run e2e              # bare: now FAILS FAST with guidance if no target is set — no silent default (#88).
                         #   the deploy job sets E2E_ENV for its post-deploy smoke; locally use e2e:local.
npm run e2e:production   # ⚠️ drives the LIVE apex on purpose (E2E_ENV=production)
```
**One spec is post-deploy-only and SKIPS locally** — `e2e/edge-rewrite.spec.ts` (#216). It requests the
advertised **slash-less** URLs and compares the served canonical to the requested one, which is the only
thing that catches the CloudFront rewrite function being **detached, stale, or rejected by the JS 2.0
runtime** (the unit test at `scripts/spa-rewrite.test.mjs` proves the logic, never that the edge runs it).
`vite preview` does not rewrite, so locally it would fail for a harness reason rather than a site reason —
which #195's rule for the post-deploy step forbids. It reports **skipped**, not passed, anywhere it cannot
run: a check that did not run must not read like one that did.

**It runs in `infra-apply`, not in `deploy`** (#237). `infra-apply` is the workflow that changes the
function; `deploy` never fires on the change this guards — it triggers on the version bump and its `gate`
job filters the release range to `apps/fed`, `packages/shared` and its own workflow file (#299), so an
`iac/` change reaches it in neither form — and moving
the trigger there instead would have raced the apply and asserted against the *previous* function. `deploy`
still runs it as part of the full smoke, which is legitimate redundancy on an `apps/fed`-only merge.

## Workflow (see platform)
- **Trunk-based**: branch from `main`; PR required (0 approvals). Merge to `main` → **automatic deploy**
  to the single environment (`https://tadeumendonca.io`).
- CI (`build-test`): lint + typecheck + test + build + E2E + **SonarCloud quality gate**. Numeric SemVer auto-bump.
