// Should we OFFER the reader their preferred language? (#172, #926)
//
// Per-locale URLs made the path authoritative (ADR-0036): a shared `/en/…` link pins English for whoever
// opens it, including a pt-BR native who would rather read Portuguese. The answer is deliberately an
// OFFER, never a redirect — the sharer's link keeps working exactly as sent, and the reader opts in.
//
// The reader's PREFERENCE is the valid saved choice, or else the browser's language (#926). The edge
// hint is not one: it is a guess from the country, which nobody chose.
//
// The decision is pure and lives here rather than in the component so every branch can be exercised
// without a DOM: the interesting part is not the toast, it is when it must stay silent.
import { isLocale, STORAGE_KEY, type Locale } from '../i18n/config';

/**
 * sessionStorage key recording that the reader dismissed the offer in this visit (#926): one browser tab
 * until it closes. Distinct from `locale` (STORAGE_KEY, in localStorage), which records a CHOICE. The same
 * name in localStorage is the retired permanent dismissal, and nothing reads it any more.
 */
export const SUGGESTION_DISMISSED_KEY = 'locale-suggestion-dismissed';

/**
 * Is this the build-time snapshot browser rather than a visitor? (`scripts/prerender.mjs` sets the flag
 * through `addInitScript`.)
 *
 * The prerender context is pinned to en-US and its output is served to EVERYONE, so anything that renders
 * off the visitor's language must not render into it. Without this, `/pt` snapshots contained an offer to
 * read in English — shipped in the HTML, shown to every Portuguese reader until hydration removed it.
 *
 * A post-mount `mounted` flag does not cover this, and the reason is easy to get wrong: the prerender
 * snapshots a LIVE, already-hydrated page, so effects have run and `mounted` is true. Measured, not
 * assumed — the first implementation used the mount flag and the offer was in `dist/pt/**` anyway.
 */
export function isPrerender(): boolean {
  return typeof window !== 'undefined' && window.__PRERENDER__ === true;
}

// `browserLocale` USED TO LIVE HERE, with its own copy of the rule, and that duplication is what #661
// repaired rather than merely worked around. The detection (`detectLocale`) and the offer
// (`localeToOffer`) are two answers to the same question — what language is this reader? — and
// `localeToOffer` returns null precisely when the two agree. Two implementations of one question is a
// contradiction waiting for one of them to be edited: fix the detection alone and the site serves
// Portuguese while offering English on top of it; fix the offer alone and it fires on every page for a
// reader the detection never served. There is now ONE implementation, in `i18n/config`, and divergence
// is not expressible.

export interface SuggestionInput {
  /** The locale the URL pins (ADR-0036) — what the reader is currently being served. */
  pathLocale: Locale;
  /** The browser's language. */
  visitorLocale: Locale;
  /** A previously PERSISTED explicit choice (the PT/EN toggle), if any. */
  storedChoice: string | null;
  /** Whether the reader already dismissed the offer in this visit. */
  dismissed: boolean;
}

/**
 * The locale to offer, or null to stay silent. The offer is the reader's preference, and it is made when
 * the page is in the other language. Null when:
 *
 *  - the page matches the saved choice, whatever the browser says — a pt-BR speaker who chose the English
 *    edition is not second-guessed;
 *  - nothing valid is saved and the page matches the browser's language;
 *  - the reader dismissed the offer earlier in this visit.
 *
 * A saved choice that the page does NOT match is offered even when the page matches the browser: the
 * link set that choice aside, which is what the notice exists to say (#926).
 */
export function localeToOffer({ pathLocale, visitorLocale, storedChoice, dismissed }: SuggestionInput): Locale | null {
  const preferred = isLocale(storedChoice) ? storedChoice : visitorLocale;
  if (preferred === pathLocale || dismissed) return null;
  return preferred;
}

/**
 * A choice made on this page that storage refused to take. It lasts as long as the page does, so the
 * notice never contradicts a reader who has just chosen (#926). Null whenever the last write was saved:
 * with storage working, the saved value alone is read.
 */
let unsavedChoice: Locale | null = null;

/**
 * Read the persisted state. Each store is read on its own and wrapped: a browser with storage disabled
 * must not break the page, and one blocked store must not hide what the other holds.
 */
export function readSuggestionState(): { storedChoice: string | null; dismissed: boolean } {
  let storedChoice: string | null = unsavedChoice;
  let dismissed = false;
  try {
    storedChoice ??= window.localStorage.getItem(STORAGE_KEY);
  } catch {
    // Storage unavailable (private mode, blocked cookies): no saved choice.
  }
  try {
    dismissed = window.sessionStorage.getItem(SUGGESTION_DISMISSED_KEY) === '1';
  } catch {
    // Same: not dismissed. The component still hides the notice it was just dismissed from.
  }
  return { storedChoice, dismissed };
}

/** Record the dismissal for this visit (this tab), so the offer is not repeated on the next page. */
export function storeDismissal(): void {
  try {
    window.sessionStorage.setItem(SUGGESTION_DISMISSED_KEY, '1');
  } catch {
    // Nothing to do — the offer may reappear after a reload, which is preferable to throwing on a click.
  }
}

/**
 * Persist a locale CHOICE without navigating. Both the PT/EN toggle and the notice write through here, so a
 * saved choice outranks detection from here on (`detectLocale`: path → stored → edge hint → navigator).
 *
 * Separate from the toggle's `setLocale` on purpose: that one also navigates, which is right
 * when the reader is changing edition and wrong when they are staying put. Calling it with the locale
 * already on screen would push a history entry for a navigation to the page you are on.
 *
 * #323 is why this exists. The dismiss button reads "Continue in Portuguese" — an affirmative statement
 * of preference — and its handler wrote only the dismissal key. So a reader who answered the offer with
 * it had stated a language and the site stored NOTHING, then silenced the one control that would have
 * asked again. Next open at the bare root fell through to `navigator.language`, in the other language,
 * permanently. From the reader's seat that is "it does not remember", which is exactly how it was
 * reported.
 */
export function storeChoice(locale: Locale): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, locale);
    unsavedChoice = null;
  } catch {
    // Same posture as `storeDismissal`: a browser with storage disabled must not break a click. The
    // cost is that the preference does not survive the page, which is the failure that costs least.
    unsavedChoice = locale;
  }
}
