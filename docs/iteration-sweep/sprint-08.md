# Iteration sweep: sprint-08

routes emitted: 36 / routes visited: 36

- **Emitted:** 28 from `localizedRoutes()` plus 8 ADR-0036 extras (the bare root and the 7 neutral article paths from `neutralArticleRoutes()`, its section *A neutral, self-canonical share URL per article*), from `apps/fed/scripts/routes.mjs` at `origin/main` `de562c69397a8e5fc21e37ac412876b63b5b0bed`. Run in a temporary worktree after `npm ci`; the worktree was removed afterwards. The live `sitemap.xml` lists 36 URLs, which matches.
- **Visited:** all 36 routes at both viewports, 72 page loads in total. Desktop was 1440x900 at DPR 1. Phone was 390x844 at DPR 3, emulated as mobile with touch.
- **Browser:** the owner's Chrome, attached through `chrome-devtools`, in an isolated context (`sweep-reader`) with none of his cookies. Nothing was logged into and no form was submitted.
- **Build seen:** the footer reads `v1.2.85`, linking to the `v1.2.85` release, on `/pt/me`, `/en/architecture` and `/pt/architecture`. That meets the 1.2.85-or-later bar.
- **Swept on:** 2026-12-05. This is the rerun of the earlier FAILED attempt, where the browser attach never answered.

## Mechanical

| check | result |
|---|---|
| route rendered (document `200`, route-specific title) | 72 / 72 loads |
| console errors | **0** on 72 loads |
| console warnings | **0** on 72 loads |
| failed network requests (any status other than 200) | **0** on 72 loads |
| missing images (image request not 200) | **0** |
| OG image per route (served `og:image` resolves to `image/png`) | 36 / 36 |
| canonical link in served HTML | 36 / 36 |
| CV PDF | `/cv.pdf` returns `200 application/pdf`, 474,104 bytes, `%PDF-` header, 3 pages |

**Notes on the mechanical half:**

- **One DevTools issue, not an error.** The issue is *Lazy-loaded images should have explicit dimensions*. Counts per route: `/pt/me` and `/en/me` 5; `/pt/architecture` and `/en/architecture` 2; `/pt/blog/da-cloud-a-ia-com-o-mesmo-cracha` and `/en/blog/from-cloud-to-ai-same-badge` 1, which the neutral `/blog/from-cloud-to-ai-same-badge` reproduces. It was seen at both viewports. It is a layout-shift risk, not a broken asset.
- **Both locales link the same `/cv.pdf`** (`href="/cv.pdf"` on `/en/me` and `/pt/me`). The download was checked by HTTP fetch, not by clicking it in the browser. Which language the PDF is in was not verified: its text is glyph-encoded.
- **In a browser, the bare root and the 7 neutral article paths resolve to the `/pt` route.** ADR-0036's locale precedence applies (path, then stored choice, then IP geolocation, then browser language), and this browser runs from Brazil. Served without scripts, as a crawler sees them, all 8 are `lang="en"`. The neutral paths are self-canonical. The bare root's canonical link points to `/en`. This is the documented behaviour, recorded so the redirect is not read as a defect.
- **Calibration of the `200`s.** This site's catch-all rewrite answers `200` for any path. So "rendered" above rests on the route-specific document title each load produced, not on the status code alone.

## Judgement

**Weighting.** Every route got the mechanical pass. The judgement half concentrated on these routes:

- `/pt/architecture` and `/en/architecture`, changed by #828, #848 and #849 (the delivery-economics component and generator).
- The 14 localized article routes, plus the 7 neutral paths. #840 and #841 changed `ArticlePage.tsx`.
- `/pt/analytics` and `/en/analytics`. #840 and #798 changed `analytics.{en,pt}.md`.
- The landing. #841 changed `ArticlesSection.tsx`.

The PR file lists were read with `gh pr view <n> --json files`.

**The checks requested on the ledger both hold.**

- *Allocation per Issue* shows no `0` in either locale. It reads "NOT YET INSTRUMENTED: This period was published under method 1.0.0, which records no Issue table. Allocation per Issue starts with method 1.1.0." The `pt` text is equivalent.
- The movement row reads "Movement needs comparable complete periods under the same method: 1 of 3" (`en`) and "… pelo mesmo método: 1 de 3" (`pt`).
- Both were confirmed at desktop and phone.

**No wording finding below can quote a `published-voice` clause**: that skill was not loaded for this sweep. Every wording item is therefore labelled a preference. Every layout item is observation plus taste. No layout ruler exists.

1. **`/en/blog/what-my-agents-do`, desktop 1440.** *Layout, taste.* The H1 breaks inside the compound "AI-native": "…like an AI-" ends one line and "native company" starts the next. At phone 390 the `pt` title keeps "AI-native" on one line.
2. **Every route, phone 390, first visit with no stored language choice.** *Layout, taste.* The language-suggestion banner and the cookie banner stack at the bottom. Together they cover roughly the lower third of the viewport, about y 570 to 844 CSS px. Screenshots on `/pt/architecture`, `/pt`, `/pt/blog/a-ia-responde-em-segundos-voce-nao-precisa` and `/pt/blog/o-que-os-meus-agentes-fazem` show it. On an article, the cover and its caption sit under them.
3. **Article meta row, phone 390.** *Layout, taste.* "Share" / "Compartilhar" wraps onto its own line, indented from the left edge rather than aligned with the date above it. Seen on `/en/blog/ai-answers-in-seconds-you-dont-have-to`, `/en/blog/three-agent-loops-one-month` and `/pt/blog/a-ia-responde-em-segundos-voce-nao-precisa`.
4. **Every route, both viewports.** *Layout, observation; cause not verified.* A thin off-white outline frames the content region below the header, on the left, right and bottom edges. It is consistent with a focus ring on the route container after navigation. That was not confirmed, because script evaluation is excluded from this sweep's browser tools.
5. **`/en/architecture` and `/pt/architecture`, ledger "The axes, each in its state", both viewports.** *Wording, preference.* "MEASUREMENT COVERAGE — MEASURED" and "SHARED / UNALLOCATED — MEASURED" use the same status vocabulary as the vendor cards above them. Those cards say "OBSERVED HARNESS CONSUMPTION — NOT MEASURED" and "Native usage reported: 0 of 4 recorded runs". A reader scanning the grid can take "MEASURED" to describe consumption. It means the coverage figure itself was measured.

These are observations for the next iteration. The owner decides which, if any, become Issues. None is a gate.

## Lower bound

This sweep is a lower bound, not a certification:

- **Routes** came from the product's own generator and match the live sitemap.
- **Viewports** were one enumerated desktop and one emulated phone. An emulated phone is not a phone: no real device, browser engine variant or network condition was exercised.
- **Language.** The browser ran from one geolocation (BR) and one browser language, so locale resolution was exercised for that pair only.
- **Layout was judged from viewport screenshots**, not from whole-page renders. Screenshots were taken on the two architecture routes (ledger region at phone), on four article routes and the `pt` landing at phone, and on one article at desktop. On the other routes, layout evidence is limited to a clean render with no errors and no failed requests.
- **No interaction was exercised**: menu, language toggle, share, video embeds and cookie choice were not clicked, and no form was submitted.
- **The CV PDF** was fetched over HTTP and parsed for page count. It was not downloaded through the browser UI, and its language was not checked.
