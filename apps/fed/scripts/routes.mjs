// The single source of truth for the site's public routes at build time. Both the prerender
// (scripts/prerender.mjs) and the sitemap generator (scripts/gen-sitemap.mjs) import from here, so the
// snapshotted HTML and the advertised sitemap URLs can NEVER drift apart — a route enumerated once is
// prerendered and listed together, or neither. Slug derivation must match src/lib/content.ts.
import { load } from 'js-yaml';
import { readdirSync, readFileSync } from 'node:fs';
import { resolve, join } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const contentDir = join(root, 'src', 'content', 'blog');

// Per-locale URLs (ADR-0036): every route is first-class under both prefixes.
export const LOCALES = ['pt', 'en'];

// The static (non-article) UNPREFIXED logical routes, in a stable order. This list is the build-time
// source of truth: compare it against the `<Route>` set in src/App.tsx, which is the only other place
// a route exists.
//
// `App.tsx` declares thirteen `<Route>`s and this list holds seven of them. The other six, accounted for
// so the comparison closes:
//   - `blog/:slug` (inside `LocaleApp`) — a destination, and prerendered: the article half of
//     `localizedRoutes()` below adds it per locale, from the markdown, because its slug is content
//     rather than a literal.
//   - `blog/:slug` (top level, #660) — the UNPREFIXED neutral share address. Also a destination and also
//     prerendered, but by `neutralArticleRoutes()` rather than `localizedRoutes()`, because it belongs to
//     no locale: one snapshot per article, keyed on the CURRENT ENGLISH SLUG.
//   - `:locale/*` — the wrapper that renders `LocaleApp`. Not a route to a page; it is how every route
//     above is reached.
//   - three that REDIRECT, and are therefore never snapshotted or advertised: `/blog` → the landing's
//     #artigos, the in-locale `*` → the locale landing, and the outer `*` → `RootRedirect`, which sends
//     an unprefixed path to the reader's edition.
//
// `/library` is ONE ENGLISH SLUG PREFIXED TWICE, like every other entry here — `/pt/library` and
// `/en/library`, with a bilingual LABEL and a bilingual page. The localized pair `/pt/biblioteca ⇄
// /en/library` was proposed and then declined by the owner (2026-08-05): what he needed was a
// self-sufficient per-language URL that carries the language when a link is forwarded, and ADR-0036's
// locale prefix already delivers exactly that — each edition is prerendered with its own head and its
// own OG card. A localized slug WORD adds Portuguese readability of the word, not language pinning,
// and it would have cost a second permanent URL contract plus a per-locale addressing mechanism this
// route table does not have. The 2026-07-25 amendment in ADR-0036's *Client-side routing and the public surfaces* therefore still stands: dual localized
// slugs remain deferred for non-article routes, and the per-locale slugs of ADR-0036's *Localized article slugs* remain blog-only.
//
// (Until #262 this comment named /articles, /cv and /profile instead. Those were dropped pre-launch in
// #234 and the comment outlived them, which made archaeology read as load-bearing exclusion — someone
// asking why /cv is excluded would go looking for a /cv to exclude. The counts in the first paragraph
// are the same class of prose and go stale the same way, so they are asserted in routes.test.mjs
// rather than trusted.)
// `/analytics` (#640) is the first public route that is NOT in the nav (`AppShell`'s `NAV`): it is
// linked from `/architecture` and from nowhere else, by the owner's decision on that Issue. It is listed
// here exactly like the six above it — off-menu is a property of the nav, not of the route table, so it
// is prerendered, advertised in the sitemap and given hreflang alternates like any other page.
const STATIC_ROUTES = ['/', '/me', '/portfolio', '/ramp-up', '/architecture', '/library', '/analytics'];

// Read every blog article's PER-LOCALE frontmatter slug, grouped by filename KEY — must match
// src/lib/content.ts (the filename base is the grouping key, slug is per-locale frontmatter, ADR-0036, *Localized article slugs*).
// Files are `<key>.<locale>.md`; a missing frontmatter slug falls back to the key. Returns one
// `{ pt, en }` slug pair per article.
// Memoised (#184). BEFORE the memo, `blogEditions` was called from `localizedRoutes`, from
// `slugPairIndex`, and again on every `alternatesFor` invocation — and `gen-sitemap` calls that once per
// route, so the directory was re-read and re-parsed once per URL. Now the read and the YAML parse happen
// once per process. The slug→pair index is memoised separately (below): caching only this one left the
// index still rebuilding per call, so the per-URL cost was reduced, not removed — #220 said otherwise
// and #221 corrected it.
//
// A module-level memo is safe precisely because this module is build-only: each `node scripts/*.mjs`
// process is short-lived and the content cannot change under it. It would NOT be safe in a watch server,
// which is why the cache lives here rather than in `src/lib/content.ts` (that one is a Vite glob, already
// resolved once at module load).
let editionsCache;
let editionsByKeyCache;

// Private (#222). The memo is asserted by COUNTING PARSE CALLS from a fresh module instance
// (`vi.resetModules()` + dynamic import), not by reference identity — identity needed an export, and it
// was a weaker assertion anyway: it stays green for a memo caching the wrong thing as long as it returns
// the same object. #184's justification for exporting — that the alternative was an fs mock shared with
// every other test in the file — was a strawman; module isolation is what removes the sharing.
function blogEditions() {
  // Assignment as a statement, not inside the `return` expression (S1121): the compact
  // `return (cache ??= f())` hides that the line has a side effect, which is the one thing a reader
  // needs to notice about a memo.
  editionsCache ??= [...blogEditionsByKey().values()];
  return editionsCache;
}

// The same parse, kept addressable by article KEY (#662): a card, a video and a kit are named after the
// key and need that article's address, so their generators ask "which route does THIS key have" — a
// question the slug-pair list above cannot answer, because it dropped the keys. One memo
// feeds both, so the directory is still read and parsed once per process.
function blogEditionsByKey() {
  editionsByKeyCache ??= readBlogEditions();
  return editionsByKeyCache;
}

/**
 * The PURE half of the blog scan: filenames + a reader → the slug pairs. Split out so the parsing rules
 * are testable without touching the filesystem, which is the same injected-reader shape
 * `buildDrafts(files, routes, readFile)` already uses in `gen-distribution.mjs` — one pattern in this
 * directory rather than a per-module improvisation.
 *
 * Three behaviours live here that nothing pinned before (#228), and each silently changes a PUBLISHED URL
 * if it breaks:
 *  - a file that is not `<key>.<locale>.md` is skipped, not guessed at;
 *  - a file with no frontmatter falls back to the filename key as the slug;
 *  - frontmatter without a `slug` does the same — `|| key`, not `?? key`, so an empty string also falls
 *    back rather than producing `/blog/`.
 *
 * A FOURTH behaviour since #510: a key whose frontmatter carries `draft: true` is DROPPED, so a held
 * article leaves `localizedRoutes()` and therefore BOTH the sitemap and the prerender. The never-drift
 * invariant this module states at the top is preserved rather than broken — the two sets shrink together,
 * which is exactly the property that makes one enumeration the source of truth for both. The URL still
 * answers: `custom_error_response` maps 404 to `/index.html` with a 200 and the SPA routes client-side.
 *
 * Dropped at the END rather than skipped inline, so the slug-shape contract is still enforced on a held
 * article. A slug is validated when it is authored, not when it is published — deferring it would move
 * the error to the promotion commit, which is the one commit nobody wants to discover a build break in.
 */
export function buildBlogEditions(files, readFile) {
  const byKey = new Map();
  const held = new Set();
  for (const file of files.filter((f) => f.endsWith('.md'))) {
    const m = /^(.+)\.(pt|en)\.md$/.exec(file);
    if (!m) continue;
    const [, key, locale] = m;
    const raw = readFile(file);
    const fmm = /^---\r?\n([\s\S]*?)\r?\n---/.exec(raw);
    const fm = fmm ? load(fmm[1]) : null;
    // ANY edition held holds the KEY. `content.ts` makes `draft` a fact the two editions must agree on,
    // so this cannot normally differ — but this module re-derives everything independently (it runs in
    // Node and cannot import the Vite-glob module), and if the two ever disagree the safe answer is the
    // one that does not publish half an article.
    if (fm?.draft === true) held.add(key);
    const pair = byKey.get(key) ?? {};
    pair[locale] = fm?.slug || key;
    assertSlugIsUrlSafe(pair[locale], file);
    byKey.set(key, pair);
  }
  for (const key of held) byKey.delete(key);
  return byKey;
}

function readBlogEditions() {
  return buildBlogEditions(readdirSync(contentDir), (file) => readFileSync(join(contentDir, file), 'utf8'));
}

/**
 * The same slug-shape contract `src/lib/content.ts` enforces (#213), asserted here too because this
 * module re-derives slugs independently — it runs in Node at build time and cannot import the Vite-glob
 * module. Same reason `slugPairIndexOf` re-asserts uniqueness (#208/#211).
 *
 * Keep the pattern identical to SLUG_SHAPE in content.ts. `routes.test.mjs` asserts the two derivations
 * agree on the slugs they produce, so a divergence in what they ACCEPT would surface there.
 *
 * The binding constraint is the dot: `cloudfront-functions/spa-rewrite.js` reads a dot in the last path
 * segment as a FILE, so such a URL is never rewritten to its prerendered index.html — it 404s and
 * `custom_error_response` answers 200 with the home page's OG card, pinned permanently (ADR-0005).
 */
export const SLUG_SHAPE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function assertSlugIsUrlSafe(slug, file) {
  if (SLUG_SHAPE.test(slug)) return;
  throw new Error(
    `routes: "${file}" has an unusable slug "${slug}" — a slug becomes a URL segment and must match ` +
      `${SLUG_SHAPE.source}. A dot in particular makes CloudFront serve the home page with a 200 (#213).`,
  );
}

/**
 * Index any-locale slug → its `{ pt, en }` pair, so alternatesFor() can resolve an article route (in
 * either locale) to the reciprocal localized pair. Both directions land the same pair.
 *
 * A slug must identify ONE article (#208/#211). `src/lib/content.ts` enforces this for the app, but this
 * module re-derives slugs independently — it runs in Node at build time and cannot import the Vite-glob
 * module — so the guarantee has to be asserted here too. Without it a duplicate silently overwrote (last
 * write wins) and the SITEMAP advertised the wrong pairing, with no error on the one path that tells
 * Google what exists.
 *
 * Exported as a pure function over the pair list so the throw can be tested with a synthetic collision —
 * the real content is always collision-free, so a test against the glob could never reach it. Same seam,
 * and same reason, as `buildEditions` in src/lib/content.ts.
 */
export function slugPairIndexOf(pairs) {
  const idx = new Map();
  for (const pair of pairs) {
    for (const locale of LOCALES) {
      const seen = idx.get(pair[locale]);
      if (seen && seen !== pair) {
        throw new Error(
          `routes: slug "${pair[locale]}" is claimed by two different articles — a slug must identify ` +
            'one article, or the sitemap and hreflang advertise the wrong pairing.',
        );
      }
      idx.set(pair[locale], pair);
    }
  }
  return idx;
}

// Memoised alongside the parse (#184). Caching only `blogEditions` left this rebuilding a fresh Map on
// EVERY `alternatesFor` call, and gen-sitemap calls that once per route — so the fs read became
// once-per-process while the index stayed once-per-URL.
//
// The shared-Map widening this used to carry is closed (#222): the memo is still one Map, but the
// function is private again, so the only callers are inside this module and none of them mutates it.
// While it was exported, any importer calling `.set`/`.delete` would have corrupted `alternatesFor` for
// the rest of the process — a capability the private function never had, created purely so a test could
// observe the cache.
let indexCache;

// Private (#222) — and UNLIKE the parse memo above, this one is NOT observed by any test in isolation.
// Removing `indexCache ??=` on its own leaves the whole suite green: rebuilding the index runs
// `slugPairIndexOf` over an already-parsed array, so it touches neither the filesystem nor the YAML
// parser, and the parse counter cannot see it. (Removing BOTH memos does go red — so it is guarded in
// combination, unguarded alone.)
//
// Shipped that way deliberately: the alternative was keeping this exported, which handed every importer
// a shared mutable Map. The memo is pure, so losing it would cost performance and never correctness.
// The fix, if it ever matters, is an injected seam like `buildBlogEditions` has — tracked in #264.
function slugPairIndex() {
  indexCache ??= slugPairIndexOf(blogEditions()); // statement, not expression — see blogEditions (S1121)
  return indexCache;
}

/**
 * The UNPREFIXED article routes — one per published article, keyed on that article's CURRENT ENGLISH
 * SLUG (#660, ADR-0036, *A neutral, self-canonical share URL per article*). `{ route, url }` with `route === url`, because a neutral address belongs to no
 * locale and therefore has no prefix to add: `/blog/<en-slug>`.
 *
 * WHY THE ENGLISH SLUG AND NOT THE ARTICLE KEY. `scripts/og-cards.mjs` keys card FILENAMES on the key
 * precisely because a slug is per-locale and editable after publication (ADR-0036, *Localized article slugs*) — a card named after
 * a slug is orphaned the day that slug is corrected. That property is right for a private, regenerable
 * artifact and WRONG for a URL, which is a permanent public contract (ADR-0036). On this repository's
 * own content it is worse than unrecognisable, and that is measured rather than argued:
 * `the-problem-stopped-changing.en.md` carries `slug: from-cloud-to-ai-same-badge` and lists its own
 * filename under `previousSlugs`, so a key-keyed scheme would publish a RETIRED slug as that article's
 * canonical share address — the exact string `supersededSlugTarget` exists to take out of circulation.
 *
 * ONE neutral URL per article, not two. The localized PT slug still resolves for a human without a
 * prefix (`articlePathForLocale`, #204) and is deliberately NOT advertised: `x-default` is singular by
 * specification, so two neutral URLs for one alternate set are two x-default candidates — advertising
 * both is invalid, and advertising one makes the other an unadvertised prerendered duplicate.
 *
 * A HELD article is absent for free rather than by a second rule: `blogEditions()` has already dropped
 * it, so the neutral set shrinks with the localized one instead of gaining a public address the hold
 * exists to withhold (ADR-0005's *A held article is isolated, not private*).
 */
export function neutralArticleRoutes() {
  return blogEditions().map((pair) => {
    const route = neutralRouteOf(pair);
    return { route, url: route };
  });
}

const neutralRouteOf = (pair) => `/blog/${pair.en}`;

/**
 * The neutral route of ONE article, addressed by its KEY (#662) — what the closing QR of a LinkedIn or X
 * video encodes. A generated file is named after the key (the orphaning argument in ADR-0005's *Per-article OG cards*) while the URL it prints is
 * keyed on the current English slug (ADR-0036, *A neutral, self-canonical share URL per article*), and this is the one place the two meet, so the QR can
 * never be typed by hand.
 *
 * Throws on an unknown or HELD key rather than returning undefined: a QR is printed once and read from
 * someone's screen long after, so a payload built from `/blog/undefined` must stop the generator, not
 * ship.
 */
export function neutralArticleRouteFor(key) {
  const pair = blogEditionsByKey().get(key);
  if (!pair) {
    throw new Error(`routes: no published article has the key "${key}" — it is unknown or held, so it has no neutral URL.`);
  }
  return neutralRouteOf(pair);
}

/**
 * The locale-prefixed route of ONE article's edition, addressed by its KEY (#818): the address a
 * YouTube Short's description carries, one Short per language (ADR-0005's *Distribution to LinkedIn and
 * X*, 2026-12-05 amendment: text posts carry the neutral URL, the Shorts the per-language ones; since #926
 * the Instagram Story carries them too).
 *
 * The sibling of `neutralArticleRouteFor`, for the same reason: the distribution kit reads only the
 * English edition's file (ADR-0024), so the Portuguese slug comes from the one place that already
 * derived it, never retyped or re-parsed. Each locale has its OWN slug (ADR-0036, *Localized article
 * slugs*), so this is `/pt/blog/<pt-slug>` or `/en/blog/<en-slug>`.
 *
 * Throws on an unknown or HELD key, and on a locale this site does not serve, rather than returning a
 * path with `undefined` in it: a Short's description is written once and read long after.
 */
export function localizedArticleRouteFor(key, locale) {
  if (!LOCALES.includes(locale)) {
    throw new Error(`routes: "${locale}" is not one of the site's locales (${LOCALES.join(', ')}).`);
  }
  const pair = blogEditionsByKey().get(key);
  if (!pair) {
    throw new Error(`routes: no published article has the key "${key}" — it is unknown or held, so it has no ${locale} edition URL.`);
  }
  return localePath(locale, `/blog/${pair[locale]}`);
}

// Every real route under both locales: `{ locale, route (logical), url (path to navigate/write) }`. The
// static routes share a path across locales; each ARTICLE carries its locale's OWN slug (per-locale slugs,
// ADR-0036, *Localized article slugs*), so `/blog/<slug>` differs by locale. The prerender walks this and the sitemap advertises it,
// so snapshot and sitemap can NEVER drift.
export function localizedRoutes() {
  const editions = blogEditions();
  return LOCALES.flatMap((locale) => [
    ...STATIC_ROUTES.map((route) => ({ locale, route, url: localePath(locale, route) })),
    ...editions.map((pair) => {
      const route = `/blog/${pair[locale]}`;
      return { locale, route, url: localePath(locale, route) };
    }),
  ]);
}

export const SITE_URL = process.env.VITE_SITE_URL?.replace(/\/$/, '') ?? 'https://tadeumendonca.io';

// A locale-prefixed path: localePath('pt', '/me') → '/pt/me', localePath('en', '/') → '/en'.
export const localePath = (locale, route) => (route === '/' ? `/${locale}` : `/${locale}${route}`);

// The absolute self-canonical URL for a (locale, logical route) — never cross-locale.
export const canonicalFor = (locale, route) => `${SITE_URL}${localePath(locale, route)}`;

// The hreflang alternates a logical route exposes: pt + en editions, plus x-default. Article routes carry
// a per-locale slug (ADR-0036, *Localized article slugs*), so a `/blog/<slug>` route (in EITHER locale) is resolved through the
// slug→pair index to the reciprocal localized pair — both editions therefore advertise the SAME set.
//
// INVARIANT (#200): x-default must point at a URL the prerender actually SNAPSHOTS. It previously pointed
// at the bare, unprefixed URL for every route, on the reasoning that the client-side redirect resolves it
// per visitor — but only `localizedRoutes()` targets plus the bare ROOT are snapshotted, and CloudFront
// maps 404 → /index.html with response code 200 (iac/frontend.tf). So five of the six advertised
// x-defaults answered 200 carrying the HOME page's OG card and canonical, which a scraper then pins
// permanently (ADR-0005). The article case was worse still: unprefixed paths redirect PRESERVING the path,
// and slugs are per-locale, so a pt-BR reader following `/blog/<en-slug>` landed on `/pt/blog/<en-slug>`
// — a route that does not exist — and fell through to the blog listing.
//
// Hence: the ROOT keeps its bare x-default (it IS prerendered — ADR-0036 chose it as the JS-less crawler's
// entry point); every other STATIC route advertises the ENGLISH CANONICAL, which is prerendered and
// self-consistent.
//
// ARTICLES MOVED (#660, ADR-0036, *A neutral, self-canonical share URL per article*). An article's x-default is now the bare `/blog/<en-slug>` again — but
// the two sentences above are the reason that is a different decision rather than a reversal. Both
// halves of what made it wrong are gone: the URL IS snapshotted now (`neutralArticleRoutes()`), and the
// pt-BR dead end it produced was fixed at its own source by #204's `articlePathForLocale`, which maps an
// unprefixed slug into the reader's own edition from either direction. ADR-0036's clause forbidding the
// bare URL in hreflang and the sitemap is struck for articles, and only for articles.
export const alternatesFor = (route) => {
  // Trailing slash tolerated, matching `articleSlugOf` in src/lib/content.ts (#211) — the two
  // derivations must accept the same shapes or the served HTML and the sitemap describe different sets.
  const blogM = /^\/blog\/([^/]+)\/?$/.exec(route);
  if (blogM) {
    const pair = slugPairIndex().get(blogM[1]);
    if (pair) {
      // The logical route is hoisted per locale rather than interpolated inline: a template literal
      // nested inside another is a Sonar smell (S4624) and, more to the point, it hides which locale's
      // slug is being used at exactly the line where getting that wrong is the #200 bug.
      const ptRoute = `/blog/${pair.pt}`;
      const enRoute = `/blog/${pair.en}`;
      const en = `${SITE_URL}${localePath('en', enRoute)}`;
      return {
        pt: `${SITE_URL}${localePath('pt', ptRoute)}`,
        en,
        // ARTICLES ONLY (#660, ADR-0036, *A neutral, self-canonical share URL per article*): x-default is the NEUTRAL, unprefixed English-slug URL — the
        // address that belongs to no edition and performs the selection, which is what x-default means.
        // #200's invariant is HONOURED rather than traded away: `neutralArticleRoutes()` prerenders this
        // exact URL, so the advertised x-default is still a URL the build snapshots. Non-article routes
        // keep the English canonical below — ADR-0036's 2026-07-27 amendment made that trade for the four
        // static routes knowingly, and nothing has asked for it back.
        'x-default': `${SITE_URL}${enRoute}`,
      };
    }
  }
  const en = `${SITE_URL}${localePath('en', route)}`;
  return {
    pt: `${SITE_URL}${localePath('pt', route)}`,
    en,
    // The bare origin is the ONE unprefixed URL the prerender snapshots (dist/index.html).
    'x-default': route === '/' ? `${SITE_URL}/` : en,
  };
};
