// Generates the vertical Story card, per article and per locale, at build time (#662).
// Run: `npm run gen-story-cards`. Output: public/story/<key>.<locale>.png, 1080×1920, committed.
//
// The second card class beside gen-og-articles.mjs (ADR-0005, *Per-article OG cards*, amended in #662), in the same shape:
// rendered in the Playwright Chromium the build already installs, committed, never rendered at runtime
// or in CI. Every decision — the set, the path, the QR payload, its geometry, the title fit, and the
// frame template itself — lives in story-cards.mjs and is unit-tested there; this file only drives the
// browser. The cards are consumed by the reader's share-to-Story (#789); the template is also the
// visual base of the short-video generator (#820).
//
// With `--owner <key> <pt|en>` (`npm run gen-owner-story`, #904) it draws ONE card, with the owner's own
// QR (`instagram` / `author-post`), into the ignored `.brand/distribution/`, and touches no committed card.
//
// What the card carries, and nothing else (the owner's rulings on #662): the `tadeumendonca.io`
// wordmark in the display face with the accent, as on the OG cards (`«Domínio»`); the article title in
// the card's locale (`«Título no idioma»`, no new copy for the format); and a QR encoding the article's
// address in that same language with the Story campaign tag (#926). Nothing is overlaid on the QR.
import { chromium } from '@playwright/test';
import { readFileSync, writeFileSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { resolve, join, relative } from 'node:path';
import { PNG } from 'pngjs';

import { outputDir as privateDir } from './gen-distribution.mjs';
import { articleKeysIn } from './og-cards.mjs';
import {
  LOCALES,
  STORY_DIR,
  STORY_HEIGHT,
  STORY_WIDTH,
  parseStoryArgs,
  qrEclFor,
  qrMatrix,
  storyPayload,
  titleFrom,
} from './story-cards.mjs';
import { decodesAtEveryScale } from './story-decode.mjs';
import { renderStoryCard, storyFonts } from './story-render.mjs';
const root = resolve(import.meta.dirname, '..');
const blogDir = join(root, 'src', 'content', 'blog');
const outDir = join(root, 'public', STORY_DIR);
// The layout, the brand mark and the CSS are NOT here: they are `storyFrameHtml` in story-cards.mjs,
// the one template this generator and the short-video generator (#820) both draw through.
const fonts = storyFonts();

const keys = articleKeysIn(blogDir);
if (keys.length === 0) {
  console.log('::notice::no articles found — no Story cards to generate');
  process.exit(0);
}

// Read before anything is deleted: an argument it does not know stops the run here.
const owner = parseStoryArgs(process.argv.slice(2), keys, process.env);
const targetDir = owner ? privateDir : outDir;
// The level of every card is settled here, before anything is deleted: a payload that no level can print
// stops the run with the committed cards still in place.
const cards = owner
  ? [owner]
  : keys.flatMap((key) =>
      LOCALES.map((locale) => {
        const qrPayload = storyPayload(key, locale);
        return { key, locale, qrPayload, qrEcl: qrEclFor(qrPayload), fileName: `${key}.${locale}.png` };
      }),
    );

mkdirSync(targetDir, { recursive: true });
// Regenerated from scratch: an incremental write would leave a retired article's card behind, and a
// printed QR for an article the site no longer lists is the stale artifact this feature cannot recall.
if (!owner) for (const f of readdirSync(outDir)) if (f.endsWith('.png')) rmSync(join(outDir, f));

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: STORY_WIDTH, height: STORY_HEIGHT }, deviceScaleFactor: 1 });

let written = 0;
for (const { key, locale, qrPayload, qrEcl, fileName } of cards) {
  const modules = qrMatrix(qrPayload, qrEcl).length;
  const label = `${key}.${locale}`;
  const title = titleFrom(readFileSync(join(blogDir, `${label}.md`), 'utf8'), `${label}.md`);
  const { png, size, lines } = await renderStoryCard(page, { label, title, locale, qrPayload, qrEcl, fonts });
  // The level was chosen on the panel alone; the drawn card is what gets printed, so it is read back.
  if (!decodesAtEveryScale(PNG.sync.read(png), qrPayload)) {
    throw new Error(`${label}: the drawn card does not decode at 100%, 50% and 33% under ${qrEcl}.`);
  }
  writeFileSync(join(targetDir, fileName), png);
  console.log(`${label}: ${size}px title, ${lines} line(s); QR ${qrEcl}, ${modules} modules`);
  written += 1;
}

await browser.close();
if (!owner) writeFileSync(join(outDir, '.gitkeep'), '');
console.log(`Wrote ${written} Story card(s) to ${relative(root, targetDir)}/ (${STORY_WIDTH}x${STORY_HEIGHT} each).`);
