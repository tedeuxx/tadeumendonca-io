// Draws one Story card in a browser page and returns its PNG (#662): the frame from `storyFrameHtml`, the
// title fitted by measurement. Shared by `gen-story-cards.mjs` and by the end-to-end spec that renders
// the owner's frame for every published article (#926), so what is tested is what the command draws.
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { STORY_HEIGHT, STORY_WIDTH, TITLE_MAX_LINES, TITLE_SIZES, fitTitle, storyFrameHtml } from './story-cards.mjs';

const fontsDir = join(resolve(import.meta.dirname, '..'), 'node_modules', '@fontsource');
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
