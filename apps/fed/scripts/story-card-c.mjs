// Layout C of the vertical Story card (#933): the pure half, for an article that has an entry in
// `src/data/storyCards.ts`. Its own template: `storyFrameHtml`, `qrGeometry`, the 12px module and
// `QR_ECL` in story-cards.mjs serve the title-only card and the video frames, and are not touched by it.
//
// Top to bottom: wordmark, illustration, caption, title, two teasers, then the scan line and the call at
// the left and the QR at the right. The area under the call, left of the QR, stays empty for the link
// sticker Instagram lets the author place.
import {
  ACCENT,
  BRAND_MARK_SVG,
  LAYOUT,
  LOCALES,
  QR_DARK,
  QR_LIGHT,
  QR_QUIET_MODULES,
  SAFE_ZONE,
  STORY_HEIGHT,
  STORY_WIDTH,
  TITLE_MAX_LINES,
  TITLE_SIZES,
  qrMatrix,
  qrSvg,
} from './story-cards.mjs';

/** The QR's module on layout C, in whole pixels: small enough to sit in a corner. */
export const C_QR_MODULE_PX = 6;
/** The error-correction levels layout C may use, in order of preference. Never L. */
export const C_QR_ECL_PREFERENCE = Object.freeze(['M', 'Q', 'H']);
/** 48px joins the ladder; 64 is the cap, so the title does not dominate the card. */
export const C_TITLE_SIZES = Object.freeze([...TITLE_SIZES.filter((size) => size <= 64), 48]);
/** The height kept empty under the call, left of the QR, for the link sticker. */
export const C_STICKER_MIN_PX = 160;

const WIDTH = STORY_WIDTH - 2 * LAYOUT.side;

/** The fixed boxes and gaps of layout C, in whole pixels. */
export const C_LAYOUT = Object.freeze({
  width: WIDTH,
  figureTop: LAYOUT.wordmarkTop + LAYOUT.wordmarkHeight + 32,
  figureHeight: 360,
  captionGap: 16,
  captionHeight: 32,
  /** Caption to title. */
  titleGap: 24,
  /** Title to the first teaser. */
  teasersGap: 40,
  teaserGap: 32,
  /** Last teaser to the top of the QR, at least. */
  rowGap: 32,
  /** Between the call's column and the QR. */
  columnGap: 40,
});
const CAPTION_TOP = C_LAYOUT.figureTop + C_LAYOUT.figureHeight + C_LAYOUT.captionGap;
const FLOW_TOP = CAPTION_TOP + C_LAYOUT.captionHeight + C_LAYOUT.titleGap;

/** The rows of the illustration and its caption: the only ones a photographic picture is drawn in. */
export const C_ART_ROWS = Object.freeze({ top: C_LAYOUT.figureTop, bottom: CAPTION_TOP + C_LAYOUT.captionHeight });

/**
 * Where the QR panel of layout C sits, for a matrix of `moduleCount` modules: against the right margin,
 * its bottom on the lower safe edge.
 */
export function layoutCGeometry(moduleCount) {
  const size = (moduleCount + 2 * QR_QUIET_MODULES) * C_QR_MODULE_PX;
  return {
    moduleSize: C_QR_MODULE_PX,
    size,
    left: STORY_WIDTH - LAYOUT.side - size,
    top: SAFE_ZONE.bottom - size,
  };
}

const escapeHtml = (s) => s.replaceAll(/[&<>"']/g, (c) => `&#${c.codePointAt(0)};`);

// The monospace face has no arrow glyph in the subset the card embeds, so a fallback font of the machine
// would draw it: the arrow is drawn here instead.
const ARROW_SVG =
  `<svg class="arrow" viewBox="0 0 24 16" xmlns="http://www.w3.org/2000/svg"><path d="M1 8H21M15 2L21 8L15 14" ` +
  `fill="none" stroke="${ACCENT}" stroke-width="2.5"/></svg>`;

const scanLineHtml = (text) =>
  text.endsWith('→') ? `${escapeHtml(text.slice(0, -1).trimEnd())} ${ARROW_SVG}` : escapeHtml(text);

/**
 * The layout C frame as a self-contained HTML document, 1080×1920.
 *
 * `entry` is the article's `STORY_CARDS` entry, `illustrationSrc` the URL of that language's image. The
 * title is `#t`; every box whose text may overflow carries `data-fit`; the teasers end at `#flow-end` and
 * the call at `#call`, which the renderer measures.
 */
export function layoutCHtml({ title, locale, entry, scanLine, illustrationSrc, qrPayload, qrEcl, fonts }) {
  if (!LOCALES.includes(locale)) throw new Error(`story card: unknown locale "${locale}"`);
  const matrix = qrMatrix(qrPayload, qrEcl);
  const qr = layoutCGeometry(matrix.length);
  const leftWidth = qr.left - LAYOUT.side - C_LAYOUT.columnGap;
  const teasers = entry.teasers
    .map((teaser) => `<p class="teaser" data-fit>“${escapeHtml(teaser[locale])}”</p>`)
    .join('\n    ');
  return `<!doctype html><html lang="${locale}"><head><meta charset="utf-8"><style>
  @font-face { font-family:'Space Grotesk'; font-weight:700; src:url('${fonts.display}') format('woff2'); }
  @font-face { font-family:'JetBrains Mono'; font-weight:500; src:url('${fonts.mono}') format('woff2'); }
  * { margin:0; padding:0; box-sizing:border-box; }
  html, body { width:${STORY_WIDTH}px; height:${STORY_HEIGHT}px; }
  body { background:${QR_DARK}; color:${QR_LIGHT}; overflow:hidden; position:relative;
    font-family:'Space Grotesk',sans-serif; font-weight:700; }
  .wm { position:absolute; left:${LAYOUT.side}px; top:${LAYOUT.wordmarkTop}px; height:${LAYOUT.wordmarkHeight}px;
    font-family:'JetBrains Mono',monospace; font-weight:500; font-size:30px; letter-spacing:0.04em;
    display:flex; align-items:center; gap:14px; }
  .wm .badge { width:${LAYOUT.wordmarkHeight}px; height:${LAYOUT.wordmarkHeight}px; flex:none; display:block; }
  .wm .io { color:${ACCENT}; }
  .fig { position:absolute; left:${LAYOUT.side}px; top:${C_LAYOUT.figureTop}px; width:${WIDTH}px;
    height:${C_LAYOUT.figureHeight}px; display:block; object-fit:cover; object-position:${entry.illustration.position}; }
  .cap { position:absolute; left:${LAYOUT.side}px; top:${CAPTION_TOP}px; width:${WIDTH}px;
    height:${C_LAYOUT.captionHeight}px; font-family:'JetBrains Mono',monospace; font-weight:500; font-size:24px;
    line-height:${C_LAYOUT.captionHeight}px; white-space:nowrap; overflow:hidden; }
  .flow { position:absolute; left:${LAYOUT.side}px; top:${FLOW_TOP}px; width:${WIDTH}px; }
  .title { line-height:1.06; letter-spacing:-0.035em; text-transform:uppercase; padding-top:4px; overflow:hidden; }
  .teasers { margin-top:${C_LAYOUT.teasersGap}px; display:flex; flex-direction:column; gap:${C_LAYOUT.teaserGap}px; }
  .teaser { font-size:36px; line-height:1.28; border-left:6px solid ${ACCENT}; padding-left:28px; overflow:hidden; }
  .left { position:absolute; left:${LAYOUT.side}px; top:${qr.top}px; width:${leftWidth}px; }
  .scan { font-family:'JetBrains Mono',monospace; font-weight:500; font-size:26px; line-height:36px;
    color:${ACCENT}; white-space:nowrap; overflow:hidden; }
  .scan .arrow { width:24px; height:16px; vertical-align:baseline; }
  .call { margin-top:12px; font-size:42px; line-height:1.18; letter-spacing:-0.01em; overflow:hidden; }
  .qr { position:absolute; left:${qr.left}px; top:${qr.top}px; width:${qr.size}px; height:${qr.size}px; }
  .qr svg { display:block; }
</style></head><body>
  <div class="wm"><span class="badge">${BRAND_MARK_SVG}</span><span>tadeumendonca<span class="io">.io</span></span></div>
  <img class="fig" src="${escapeHtml(illustrationSrc)}" alt="">
  <div class="cap" data-fit>${escapeHtml(entry.illustration.caption[locale])}</div>
  <div class="flow">
    <div class="title" id="t" data-fit>${escapeHtml(title)}</div>
    <div class="teasers" id="flow-end">
    ${teasers}
    </div>
  </div>
  <div class="left">
    <div class="scan" data-fit>${scanLineHtml(scanLine[locale])}</div>
    <div class="call" id="call" data-fit>${escapeHtml(entry.call[locale])}</div>
  </div>
  <div class="qr">${qrSvg(matrix, qr.moduleSize)}</div>
</body></html>`;
}

/**
 * Whether the measured page fits: nothing wider than its box, the title within its line limit, the
 * teasers clear of the QR's row and the sticker's area left empty under the call.
 */
export function layoutCFits({ overflowX, titleLines, flowBottom, callBottom }, geometry) {
  return (
    !overflowX &&
    titleLines <= TITLE_MAX_LINES &&
    flowBottom <= geometry.top - C_LAYOUT.rowGap &&
    callBottom <= SAFE_ZONE.bottom - C_STICKER_MIN_PX
  );
}

// ---------------------------------------------------------------------------------------------------
// The store's contract.
// ---------------------------------------------------------------------------------------------------

/** The markdown under the frontmatter. A teaser that only the frontmatter holds is not in the article. */
const bodyOf = (raw) => raw.replace(/^---\r?\n[^]*?\r?\n---\r?\n/, '');

const SENTENCE_END = /[.!?…]/;

/**
 * True when `passage` is whole consecutive sentences of `body`, copied exactly: it ends in a sentence's
 * end followed by space or the end of the text, and starts at the start of a line or right after another
 * sentence.
 */
export function isWholeSentences(body, passage) {
  if (!SENTENCE_END.test(passage.at(-1) ?? '')) return false;
  for (let at = body.indexOf(passage); at !== -1; at = body.indexOf(passage, at + 1)) {
    const before = body.slice(0, at);
    const after = body.slice(at + passage.length);
    const starts = /(^|\n)$/.test(before) || /[.!?…]["”’)\]*_]*[ \t]+$/.test(before);
    if (starts && /^(\s|$)/.test(after)) return true;
  }
  return false;
}

const isText = (value) => typeof value === 'string' && value.trim() !== '';

/** The names of the fields of `entry` that are missing or empty. */
export function missingStoryFields(entry) {
  const missing = [];
  const perLocale = (value, name) => {
    for (const locale of LOCALES) if (!isText(value?.[locale])) missing.push(`${name}.${locale}`);
  };
  perLocale(entry?.illustration?.src, 'illustration.src');
  perLocale(entry?.illustration?.caption, 'illustration.caption');
  if (!isText(entry?.illustration?.position)) missing.push('illustration.position');
  if (entry?.teasers?.length !== 2) missing.push('teasers (two)');
  else entry.teasers.forEach((teaser, i) => perLocale(teaser, `teasers[${i}]`));
  perLocale(entry?.call, 'call');
  return missing;
}

// One locale of one entry: its panel exists and every teaser is copied from that locale's edition.
function assertStoryLocale(key, entry, locale, { readEdition, hasAsset }) {
  const src = entry.illustration.src[locale];
  if (!hasAsset(src)) throw new Error(`story cards: "${key}" (${locale}) has no image at ${src}`);
  const body = bodyOf(readEdition(key, locale));
  for (const teaser of entry.teasers) {
    if (!isWholeSentences(body, teaser[locale])) {
      throw new Error(
        `story cards: "${key}" (${locale}) has a teaser that is not whole sentences copied exactly from ` +
          `the edition: "${teaser[locale]}"`,
      );
    }
  }
}

/**
 * Throws on the first entry the generator must not draw: a key that is no published article, a missing
 * field, an image that is not there, or a teaser that is not verbatim in its edition. The generator calls
 * it before it draws or deletes anything.
 *
 * `readEdition(key, locale)` returns the article file's text; `hasAsset(publicPath)` says whether the
 * public file exists.
 */
export function assertStoryCards(entries, { articleKeys, readEdition, hasAsset }) {
  for (const [key, entry] of Object.entries(entries)) {
    if (!articleKeys.includes(key)) throw new Error(`story cards: "${key}" is not a published article`);
    const missing = missingStoryFields(entry);
    if (missing.length > 0) throw new Error(`story cards: "${key}" is partial, missing ${missing.join(', ')}`);
    for (const locale of LOCALES) assertStoryLocale(key, entry, locale, { readEdition, hasAsset });
  }
}
