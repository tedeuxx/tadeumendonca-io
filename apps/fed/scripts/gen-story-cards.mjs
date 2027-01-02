// Generates the vertical Story card, per article and per locale, at build time (#662).
// Run: `npm run gen-story-cards`. Output: public/story/<key>.<locale>.png, 1080×1920, committed.
//
// The second card class beside gen-og-articles.mjs (ADR-0005, *Per-article OG cards*, amended in #662), in the same shape:
// rendered in the Playwright Chromium the build already installs, committed, never rendered at runtime
// or in CI. The decisions live in story-cards.mjs (the set, the path, the QR payload, and the title-only
// card's geometry and template) and story-card-c.mjs (layout C), and are unit-tested there; story-render.mjs
// fits the text in the page; this file drives the run. The cards are consumed by the reader's
// share-to-Story (#789); the title-only template is also the visual base of the short-video generator (#820).
//
// An article with an entry in `src/data/storyCards.ts` gets layout C (#933: illustration, title, two
// teasers, a call and a small QR in the corner); every other article gets the title-only card.
// A committed layout C card is written as a palette PNG, encoded and checked by story-encode.mjs (#944).
// A title-only card and the owner's card are written as the browser drew them.
//
// With `--owner <key> <pt|en>` (`npm run gen-owner-story`, #904) it draws ONE card, with the owner's own
// QR (`instagram` / `author-post`), into the ignored `.brand/distribution/`, and touches no committed card.
//
// What the title-only card carries, and nothing else (the owner's rulings on #662): the `tadeumendonca.io`
// wordmark in the display face with the accent, as on the OG cards (`«Domínio»`); the article title in
// the card's locale (`«Título no idioma»`, no new copy for the format); and a QR encoding the article's
// address in that same language with the Story campaign tag (#926). Nothing is overlaid on the QR.
import { chromium } from '@playwright/test';
import { existsSync, readFileSync, writeFileSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { resolve, join, relative } from 'node:path';

import { outputDir as privateDir } from './gen-distribution.mjs';
import { articleKeysIn } from './og-cards.mjs';
import {
  LOCALES,
  STORY_DIR,
  STORY_HEIGHT,
  STORY_WIDTH,
  parseStoryArgs,
  storyPayload,
  titleCardEcl,
  titleFrom,
} from './story-cards.mjs';
import { assertStoryCards } from './story-card-c.mjs';
import { encodeStoryCard } from './story-encode.mjs';
import { drawStoryCard, storyFonts } from './story-render.mjs';
import { STORY_CARDS } from '../src/data/storyCards.ts';

const root = resolve(import.meta.dirname, '..');
const blogDir = join(root, 'src', 'content', 'blog');
const outDir = join(root, 'public', STORY_DIR);
// The layouts, the brand mark and the CSS are NOT here: the title-only card is `storyFrameHtml` in
// story-cards.mjs, the template the short-video generator (#820) also draws through, and layout C is
// `layoutCHtml` in story-card-c.mjs.
const fonts = storyFonts();

const keys = articleKeysIn(blogDir);
if (keys.length === 0) {
  console.log('::notice::no articles found — no Story cards to generate');
  process.exit(0);
}

// Read before anything is deleted: an argument it does not know stops the run here.
const owner = parseStoryArgs(process.argv.slice(2), keys, process.env);
const targetDir = owner ? privateDir : outDir;
// A partial entry, or a teaser that is not verbatim in its edition, stops here.
assertStoryCards(STORY_CARDS, {
  articleKeys: keys,
  readEdition: (key, locale) => readFileSync(join(blogDir, `${key}.${locale}.md`), 'utf8'),
  hasAsset: (publicPath) => existsSync(join(root, 'public', publicPath)),
});
// The level of every title-only card is settled here, before anything is drawn.
const cards = owner
  ? [owner]
  : keys.flatMap((key) =>
      LOCALES.map((locale) => {
        const qrPayload = storyPayload(key, locale);
        return { key, locale, qrPayload, qrEcl: titleCardEcl(key, qrPayload), fileName: `${key}.${locale}.png` };
      }),
    );

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: STORY_WIDTH, height: STORY_HEIGHT }, deviceScaleFactor: 1 });

// Every card is drawn before any is deleted: a text that does not fit, or a QR that does not decode, stops
// the run with the committed cards still in place.
const drawn = [];
for (const { key, locale, qrPayload, qrEcl, fileName } of cards) {
  const label = `${key}.${locale}`;
  const title = titleFrom(readFileSync(join(blogDir, `${label}.md`), 'utf8'), `${label}.md`);
  const card = await drawStoryCard(page, { key, locale, title, qrPayload, qrEcl, fonts });
  // Only the file a reader downloads is made lighter: the owner uploads his own card, which keeps every colour.
  const png = !owner && STORY_CARDS[key] ? await encodeStoryCard(card.png, { label, payload: qrPayload }) : card.png;
  drawn.push({ fileName, png });
  console.log(`${label}: ${card.size}px title; QR ${card.qrEcl}, ${card.modules} modules`);
}
await browser.close();

mkdirSync(targetDir, { recursive: true });
// Regenerated from scratch: an incremental write would leave a retired article's card behind, and a
// printed QR for an article the site no longer lists is the stale artifact this feature cannot recall.
if (!owner) for (const f of readdirSync(outDir)) if (f.endsWith('.png')) rmSync(join(outDir, f));
for (const { fileName, png } of drawn) writeFileSync(join(targetDir, fileName), png);
if (!owner) writeFileSync(join(outDir, '.gitkeep'), '');
console.log(`Wrote ${drawn.length} Story card(s) to ${relative(root, targetDir)}/ (${STORY_WIDTH}x${STORY_HEIGHT} each).`);
