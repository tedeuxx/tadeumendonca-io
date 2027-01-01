// Draws one Story card in a browser page and returns its PNG (#662): the title-only frame from
// `storyFrameHtml`, or layout C (#933) for an article with an entry in `src/data/storyCards.ts`. The text is
// fitted by measurement. Shared by `gen-story-cards.mjs` and by the end-to-end spec that renders
// the owner's frame for every published article (#926), so what is tested is what the command draws.
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { PNG } from 'pngjs';

import {
  C_QR_ECL_PREFERENCE,
  C_TITLE_SIZES,
  layoutCFits,
  layoutCGeometry,
  layoutCHtml,
} from './story-card-c.mjs';
import {
  STORY_HEIGHT,
  STORY_WIDTH,
  TITLE_MAX_LINES,
  TITLE_SIZES,
  fitTitle,
  qrMatrix,
  storyFrameHtml,
} from './story-cards.mjs';
import { decodesAtEveryScale } from './story-decode.mjs';
import { STORY_CARDS, STORY_SCAN_LINE } from '../src/data/storyCards.ts';

const appDir = resolve(import.meta.dirname, '..');
const fontsDir = join(appDir, 'node_modules', '@fontsource');
const font = (pkg, file) =>
  `data:font/woff2;base64,${readFileSync(join(fontsDir, pkg, 'files', file)).toString('base64')}`;

/** The card's two self-hosted faces as data URLs. */
export const storyFonts = () => ({
  display: font('space-grotesk', 'space-grotesk-latin-700-normal.woff2'),
  mono: font('jetbrains-mono', 'jetbrains-mono-latin-500-normal.woff2'),
});

/** `page` must have a 1080×1920 viewport at device scale 1. Resolves to `{ png, size, lines }`. */
export async function renderStoryCard(page, { label, title, locale, qrPayload, qrEcl, fonts }) {
  await page.setContent(storyFrameHtml({ title, locale, qrPayload, qrEcl, fonts }), { waitUntil: 'networkidle' });
  // eslint-disable-next-line no-undef -- serialized and evaluated in the browser page, not in Node
  await page.evaluate(() => document.fonts.ready);

  // The browser's answer for one size: lines taken, and overflow on either axis of the fixed title box.
  /* eslint-disable no-undef -- serialized and evaluated in the browser page, not in Node */
  const measureIn = (size) =>
    page.evaluate((px) => {
      const t = document.getElementById('t');
      const box = t.parentElement;
      t.style.fontSize = `${px}px`;
      const lineHeight = Number.parseFloat(getComputedStyle(t).lineHeight);
      return {
        lines: Math.round(t.scrollHeight / lineHeight),
        overflowX: t.scrollWidth > t.clientWidth || box.scrollWidth > box.clientWidth,
        overflowY: t.scrollHeight > box.clientHeight,
      };
    }, size);
  /* eslint-enable no-undef */

  // Measured, never trusted: `overflow:hidden` would crop a title that does not fit into a valid PNG
  // with its words cut off, and a screenshot cannot tell. fitTitle needs a synchronous measure, so
  // the ladder is measured first and then decided.
  const measured = new Map();
  for (const size of TITLE_SIZES) measured.set(size, await measureIn(size));
  const size = fitTitle((s) => measured.get(s));
  if (size === null) {
    const smallest = TITLE_SIZES.at(-1);
    throw new Error(
      `${label}: the title does not fit the Story card at ${smallest}px within ${TITLE_MAX_LINES} lines ` +
        `(${JSON.stringify(measured.get(smallest))}) — "${title}". Shorten it or rework the ladder; a ` +
        'printed card with its words cut cannot be taken back.',
    );
  }
  await measureIn(size);
  const png = await page.screenshot({ clip: { x: 0, y: 0, width: STORY_WIDTH, height: STORY_HEIGHT } });
  return { png, size, lines: measured.get(size).lines };
}

const imageDataUrl = (publicPath) =>
  `data:image/jpeg;base64,${readFileSync(join(appDir, 'public', publicPath)).toString('base64')}`;

/**
 * Layout C (#933). Draws the card under each level of `C_QR_ECL_PREFERENCE` in turn and returns the first
 * whose DRAWN picture decodes at 100%, 50% and 33%. It throws when a text does not fit, and when no level
 * decodes. Resolves to `{ png, size, qrEcl, modules }`, `size` being the title's.
 */
export async function renderLayoutCCard(page, { label, title, locale, entry, qrPayload, fonts }) {
  const illustrationSrc = imageDataUrl(entry.illustration.src[locale]);
  for (const qrEcl of C_QR_ECL_PREFERENCE) {
    const modules = qrMatrix(qrPayload, qrEcl).length;
    const geometry = layoutCGeometry(modules);
    const html = layoutCHtml({
      title,
      locale,
      entry,
      scanLine: STORY_SCAN_LINE,
      illustrationSrc,
      qrPayload,
      qrEcl,
      fonts,
    });
    await page.setContent(html, { waitUntil: 'networkidle' });
    /* eslint-disable no-undef -- serialized and evaluated in the browser page, not in Node */
    await page.evaluate(async () => {
      await document.fonts.ready;
      // An image that did not load rejects here, so a card is never drawn with an empty band.
      await Promise.all([...document.images].map((image) => image.decode()));
    });
    const measureIn = (size) =>
      page.evaluate((px) => {
        const t = document.getElementById('t');
        t.style.fontSize = `${px}px`;
        const style = getComputedStyle(t);
        return {
          titleLines: Math.round((t.scrollHeight - Number.parseFloat(style.paddingTop)) / Number.parseFloat(style.lineHeight)),
          overflowX: [...document.querySelectorAll('[data-fit]')].some((el) => el.scrollWidth > el.clientWidth),
          flowBottom: document.getElementById('flow-end').getBoundingClientRect().bottom,
          callBottom: document.getElementById('call').getBoundingClientRect().bottom,
        };
      }, size);
    /* eslint-enable no-undef */

    let chosen = null;
    let last;
    for (const size of C_TITLE_SIZES) {
      last = await measureIn(size);
      if (layoutCFits(last, geometry)) {
        chosen = size;
        break;
      }
    }
    if (chosen === null) {
      throw new Error(
        `${label}: the text does not fit the layout C card with the title at ${C_TITLE_SIZES.at(-1)}px and QR ` +
          `level ${qrEcl} (${JSON.stringify(last)}). Shorten it; a printed card with its words cut cannot be ` +
          'taken back.',
      );
    }
    const png = await page.screenshot({ clip: { x: 0, y: 0, width: STORY_WIDTH, height: STORY_HEIGHT } });
    if (decodesAtEveryScale(PNG.sync.read(png), qrPayload)) return { png, size: chosen, qrEcl, modules };
  }
  throw new Error(
    `${label}: no error-correction level (${C_QR_ECL_PREFERENCE.join(', ')}) gives a card that decodes at ` +
      '100%, 50% and 33%.',
  );
}

/**
 * The one card of an article in a language, in the layout its entry asks for. Both paths refuse a card that
 * does not decode at 100%, 50% and 33%. `qrEcl` is read only by the title-only card.
 */
export async function drawStoryCard(page, { key, locale, title, qrPayload, qrEcl, fonts }) {
  const label = `${key}.${locale}`;
  const entry = STORY_CARDS[key];
  if (entry) return renderLayoutCCard(page, { label, title, locale, entry, qrPayload, fonts });
  const { png, size } = await renderStoryCard(page, { label, title, locale, qrPayload, qrEcl, fonts });
  // The level was chosen on the panel alone; the drawn card is what gets printed, so it is read back.
  if (!decodesAtEveryScale(PNG.sync.read(png), qrPayload)) {
    throw new Error(`${label}: the drawn card does not decode at 100%, 50% and 33% under ${qrEcl}.`);
  }
  return { png, size, qrEcl, modules: qrMatrix(qrPayload, qrEcl).length };
}
