// Where an article's vertical Story card lives (#662), in a module the BROWSER can import (#789).
//
// The helper was born in `scripts/story-cards.mjs`, and that module still exports it: it re-exports it
// from here. It moved because the reader's share-to-Story (#789) fetches the card at runtime, and the
// script module imports `node:fs`, `js-yaml` and the QR encoder, none of which may reach the bundle.
// So the shape exists ONCE, here, and both the generator that writes the files and the component that
// fetches them read it. A second copy in the component is exactly what the issue forbids ("no second
// path"), and `scripts/story-cards.test.mjs` asserts the two exports are the same function.
//
// No runtime import here, only a type: Node runs this file through type stripping when the generator
// imports it, so it must stay plain TypeScript with nothing but erasable syntax.
import type { Locale } from '../i18n/config';

/** The public directory the cards are written to, and the first segment of their public path. */
export const STORY_DIR = 'story';

/**
 * The public path of an article's Story card.
 *
 * Keyed by the article KEY and the locale, never the slug, for the orphaning reason in ADR-0005's
 * *Per-article OG cards*: a slug is per-locale and editable, a key is not, and a card named after a slug
 * is a dead file the day the slug is corrected. A separate directory from `/og/`, so neither card class's
 * set-equality gate can mistake the other's files for orphans.
 */
export const storyCardPath = (key: string, locale: Locale): string => `/${STORY_DIR}/${key}.${locale}.png`;

/** The file name the reader's share sheet receives: the last segment of the card's own path, derived
 *  rather than retyped so the two cannot disagree. */
export const storyCardFileName = (key: string, locale: Locale): string =>
  storyCardPath(key, locale).slice(STORY_DIR.length + 2);

/** The one media type a Story card has. `canShare` is asked about a file of THIS type. */
export const STORY_CARD_TYPE = 'image/png';
