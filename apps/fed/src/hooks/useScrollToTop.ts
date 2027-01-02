// Scroll behaviour on route change. Client-side routing swaps the tree without touching the
// scroll offset, so before this hook existed, clicking an article card halfway down the landing
// opened the article at that same offset — mid-paragraph, never at the title. Nothing in the app
// handled scroll at all (`grep -rn 'scrollTo\|ScrollRestoration\|scrollIntoView' src` → 0 matches).
//
// WHY A HOOK AND NOT `<ScrollRestoration />`. React Router ships that component, and it is not
// available here: it is a data-router API, and `App.tsx` mounts a plain `<BrowserRouter>` with
// `<Routes>`. Rendered under a non-data router it throws rather than silently doing nothing, but
// either way it is not the fix — this is.
//
// THREE BRANCHES, and the order between them is the whole design:
//
// 1. POP (back / forward) — DO NOTHING, except on the FIRST run (1b). A reader who opens an article
//    and presses back expects to return to the row they were looking at, not to the top of a list they already scrolled once.
//    `history.scrollRestoration` defaults to 'auto', so the browser restores that offset itself;
//    the only thing this hook has to do is stay out of its way. This is the branch a naive
//    scroll-to-top-on-every-navigation gets wrong, and it is invisible in a forward-only test.
//    (It restores reliably here because no page waits on the NETWORK. Most render synchronously —
//    posts come from markdown compiled into the bundle — and the one that does not, `/me`, resolves
//    through React Query over a static import (`useProfile.ts`), so its height fills in on the next
//    tick rather than after a round trip. "Every page renders synchronously" would be false: that
//    page paints an `Empty` first. A page that genuinely FETCHED its body would need its own
//    restore, and that is a different fix than this one.)
//
// 1b. The first run, on a URL with a fragment — SCROLL TO IT, if nobody else has placed the reader.
//    The first entry is always a POP, and the browser's own scroll to the fragment can be LOST:
//    `createRoot` (main.tsx) replaces every prerendered node, the target included, and when that
//    swap comes before `load`, with no frame rendered since parsing ended, Chromium never starts the
//    scroll (#952). So a link to `/en/#contato` from another page left the reader at the top.
//    INSTANTLY, as in branch 3: this is an arrival, and an animation would aim at a layout the web
//    fonts still move. The repair stays out of the way in two cases: an offset other than 0 (the
//    reader, or the browser, already moved), and a `reload` or `back_forward` document, where the
//    browser restores the reader's own offset, possibly after this effect has run.
//
//    "First" is the ref below being unset, so StrictMode's second effect run in development does not
//    count: refs survive it.
//
// 2. A hash target — SCROLL TO IT, never to the top. `/blog` → `/#artigos` is a live redirect
//    (App.tsx) and `RootRedirect` preserves the hash when it re-prefixes an unprefixed URL, so a
//    router navigation carrying a hash is a real, shipped path. A blanket scroll-to-top would
//    fight it and leave the reader at the hero. Left at the default `behavior`, so it inherits the
//    `html { scroll-behavior: smooth }` in styles/index.css — an anchor jump animating is what the
//    landing's own `<a href="#artigos">` nav already does, and the two must not disagree.
//
//    The landing's `<a href="/pt/#artigos">` nav links are NOT this branch: they are plain anchors,
//    so a same-document hash click is handled by the browser and never reaches the router at all.
//
// 2b. A locale switch — DO NOTHING, for the reason branch 1 exists: same page, different language,
//    so the reader keeps their place. See `isSameDocumentInAnotherLanguage` below for why this is
//    checked here rather than fixed at the toggle's call site.
//
// 3. Everything else (PUSH / REPLACE) — top, INSTANTLY. `behavior: 'instant'` is load-bearing and
//    not a synonym for the default: the default 'auto' resolves to the CSS `scroll-behavior`, which
//    is `smooth` here, so omitting it makes every route change animate the whole page upward before
//    settling. A route change is not an anchor jump; it should be already-there on first paint.
//
// AT LOAD. The app renders over the prerendered page at navigation type POP (the initial entry
// always is). Without a fragment this hook performs no scroll then — a reader arriving straight at
// an article URL sees no jump on first paint. With a fragment, 1b applies. The prerender itself
// visits no URL with a fragment (scripts/routes.mjs). The redirects that DO run at load
// (`RootRedirect`, the superseded-slug `<Navigate>`) are REPLACEs onto a document already at the
// top, so their scroll-to-top is a no-op in practice.
import { useEffect, useRef } from 'react';
import { NavigationType, useLocation, useNavigationType } from 'react-router';
import { localeFromPath, pathWithoutLocale } from '../i18n/config';
import { localizeArticlePath } from '../lib/content';

// THE SAME DOCUMENT IN ANOTHER LANGUAGE IS NOT A NAVIGATION TO NEW CONTENT — it is the page the
// reader is already on, re-rendered. So their position must be preserved, and this is the predicate
// that recognises the case.
//
// It is NOT a pathname comparison, because an article's slug is per-locale (ADR-0036, *Localized article slugs*):
// `/pt/blog/meu-compromisso` and `/en/blog/my-commitment` are the same document, and a string compare
// says they are not. That is the case that matters most — an article is the longest read on the site,
// and the worst place to lose a reader's position.
//
// So it re-uses `localizeArticlePath`, the SAME function the toggle itself calls to build its target
// (`i18n/context.tsx:49`). Re-deriving that mapping here would be a second rule for one fact, and on
// the day the two disagreed the toggle would scroll on exactly the routes this is meant to exempt.
function isSameDocumentInAnotherLanguage(from: string, to: string): boolean {
  const fromLocale = localeFromPath(from);
  const toLocale = localeFromPath(to);
  // Both sides must sit on a real locale prefix, and the locale must be what actually changed.
  if (fromLocale === null || toLocale === null || fromLocale === toLocale) return false;
  return localizeArticlePath(pathWithoutLocale(from), fromLocale, toLocale) === pathWithoutLocale(to);
}

// A hash is percent-encoded in the URL but the `id` attribute it names is not, so it has to be
// decoded before the lookup. `decodeURIComponent` THROWS a URIError on a malformed sequence (`#%`,
// `#%zz`), and that is reachable rather than theoretical: `RootRedirect` copies the hash from the
// address bar verbatim onto its `<Navigate>`, so a hand-typed or truncated URL would put a raw `%`
// here — and an exception thrown from inside an effect takes the whole app down, not just the scroll.
// An undecodable hash names no element anyway, so falling back to the raw string reaches the same
// `getElementById(…) → null` the encoded case would, and the caller's top branch handles it.
function decodeHash(raw: string): string {
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

// A reload or a history traversal: the browser restores the offset the reader left, so the first run
// must not move them. Read from the DOCUMENT's navigation entry, because the router calls every
// first entry a POP.
function restoresReaderOffset(): boolean {
  const [entry] = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[];
  return entry?.type === 'reload' || entry?.type === 'back_forward';
}

function hashTarget(hash: string): HTMLElement | null {
  return hash ? document.getElementById(decodeHash(hash.slice(1))) : null;
}

export function useScrollToTop(): void {
  const { pathname, hash } = useLocation();
  const navigationType = useNavigationType();
  // The pathname this hook last acted on. A locale switch can only be recognised by comparing the
  // destination against where the reader came FROM, and `useLocation` only reports where they are.
  const previousPathname = useRef<string | null>(null);

  // Keyed on pathname + hash + navigation type — the three things that describe WHICH navigation
  // this is. Not on the `location` object, which is a fresh identity on every render and would fire
  // this on re-renders that navigated nowhere.
  useEffect(() => {
    const from = previousPathname.current;
    previousPathname.current = pathname;

    if (navigationType === NavigationType.Pop) {
      if (from === null && window.scrollY === 0 && !restoresReaderOffset()) {
        hashTarget(hash)?.scrollIntoView({ behavior: 'instant' });
      }
      return;
    }

    // The PT/EN toggle (`i18n/context.tsx:49`) calls `navigate()` with no `replace`, so it arrives
    // here as a PUSH carrying the current hash — indistinguishable, without this check, from opening
    // a new page. Scrolling on it would throw the reader out of the paragraph they were reading
    // purely for changing language, which is a worse defect than the one this hook was written for.
    if (from !== null && isSameDocumentInAnotherLanguage(from, pathname)) return;

    const target = hashTarget(hash);
    if (target) {
      target.scrollIntoView();
      return;
    }
    // A hash naming nothing on the page falls through to the top: the reader is being shown the
    // page from its start, which is where it is rendering anyway.

    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [pathname, hash, navigationType]);
}
