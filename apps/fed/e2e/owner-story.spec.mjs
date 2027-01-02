import { test, expect } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, rmdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import zxing from '@zxing/library';
import { PNG } from 'pngjs';
import { articleKeysIn } from '../scripts/og-cards.mjs';
import { parseStoryArgs, titleFrom } from '../scripts/story-cards.mjs';
import { decodeScaled } from '../scripts/story-decode.mjs';
import { drawStoryCard, storyFonts } from '../scripts/story-render.mjs';

// #904 — the owner's own Story card, through the command that renders it, into the ignored
// `.brand/distribution/`. It needs a browser and no site, which is why it sits here and not in the unit
// suite. Plain `.mjs`: the specs are type-checked without Node's types. What the QR must say is spelled here, never derived from the code that draws it.
const { BinaryBitmap, DecodeHintType, HybridBinarizer, QRCodeReader, RGBLuminanceSource } = zxing;
const app = resolve(import.meta.dirname, '..');
const committedDir = join(app, 'public', 'story');
const committed = () =>
  readdirSync(committedDir)
    .sort()
    .map((f) => [f, readFileSync(join(committedDir, f)).toString('base64')]);

// The command writes into the real private directory, which may hold the owner's own render. What was
// there is put back, and only what this run created is removed.
const brandDir = resolve(app, '..', '..', '.brand');
const outputDir = join(brandDir, 'distribution');
const card = join(outputDir, 'my-commitment.story.pt.png');
let original = null;
let createdDirs = [];

test.beforeAll(() => {
  original = existsSync(card) ? readFileSync(card) : null;
  createdDirs = [outputDir, brandDir].filter((dir) => !existsSync(dir));
});

test.afterAll(() => {
  if (original) writeFileSync(card, original);
  else if (existsSync(card)) unlinkSync(card);
  for (const dir of createdDirs) if (existsSync(dir) && readdirSync(dir).length === 0) rmdirSync(dir);
});

test("renders the owner's card with his own QR, and leaves the committed cards unchanged", async ({ page }) => {
  test.setTimeout(90_000);
  const before = committed();
  execFileSync(process.execPath, ['scripts/gen-story-cards.mjs', '--owner', 'my-commitment', 'pt'], { cwd: app });
  expect(committed()).toEqual(before);

  const png = readFileSync(card);
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1080, 1920]);

  // The browser reads the pixels, so no PNG reader is needed here.
  /* eslint-disable no-undef -- serialized and evaluated in the browser page, not in Node */
  const { grey, width, height } = await page.evaluate(async (data) => {
    const image = new Image();
    image.src = `data:image/png;base64,${data}`;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = image.width;
    canvas.height = image.height;
    const context = canvas.getContext('2d');
    context.drawImage(image, 0, 0);
    const rgba = context.getImageData(0, 0, canvas.width, canvas.height).data;
    const out = [];
    for (let i = 0; i < rgba.length; i += 4) out.push(Math.round(0.299 * rgba[i] + 0.587 * rgba[i + 1] + 0.114 * rgba[i + 2]));
    return { grey: out, width: canvas.width, height: canvas.height };
  }, png.toString('base64'));
  /* eslint-enable no-undef */
  const bitmap = new BinaryBitmap(new HybridBinarizer(new RGBLuminanceSource(Uint8ClampedArray.from(grey), width, height)));
  const text = new QRCodeReader().decode(bitmap, new Map([[DecodeHintType.TRY_HARDER, true]])).getText();
  expect(text).toBe(
    'https://tadeumendonca.io/pt/blog/meu-compromisso?utm_source=instagram&utm_medium=social&utm_campaign=author-post',
  );
});

// #926 — the owner's frame for EVERY published article in both languages, drawn by the browser through the
// renderer the command uses, and read back at 100%, 50% and 33%. None of these is committed, so this is
// the one place his real frames are decoded before he asks for one.
const blogDir = join(app, 'src', 'content', 'blog');
const keys = articleKeysIn(blogDir);

test("every published article's owner frame decodes at 100%, 50% and 33%, in both languages", async ({ browser }) => {
  test.setTimeout(180_000);
  expect(keys.length).toBeGreaterThan(0);
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  const fonts = storyFonts();
  for (const key of keys) {
    for (const locale of ['pt', 'en']) {
      const { qrPayload, qrEcl } = parseStoryArgs(['--owner', key, locale], keys);
      const label = `${key}.${locale}`;
      const title = titleFrom(readFileSync(join(blogDir, `${label}.md`), 'utf8'), label);
      // An article with a layout C entry (#933) is drawn in layout C, as the command draws it.
      const { png } = await drawStoryCard(page, { key, locale, title, qrPayload, qrEcl, fonts });
      const image = PNG.sync.read(png);
      for (const factor of [1, 2, 3]) expect(decodeScaled(image, factor), `${label} 1/${factor}`).toBe(qrPayload);
    }
  }
  await page.close();
});

// #933 — the same command for an article with a layout C entry: one card, 1080×1920, with his QR small in
// the corner, and no committed card touched.
test("renders the owner's layout C card for an article with an entry", async () => {
  test.setTimeout(90_000);
  const key = 'build-your-first-ai-app';
  const file = join(outputDir, `${key}.story.en.png`);
  const had = existsSync(file) ? readFileSync(file) : null;
  const before = committed();
  try {
    const out = String(execFileSync(process.execPath, ['scripts/gen-story-cards.mjs', '--owner', key, 'en'], { cwd: app }));
    expect(out).toMatch(/QR [MQH], \d+ modules/);
    expect(committed()).toEqual(before);
    const image = PNG.sync.read(readFileSync(file));
    expect([image.width, image.height]).toEqual([1080, 1920]);
    // #944: the owner's card is not palette-encoded; byte 25 of a PNG is its colour type, 3 being a palette.
    expect(readFileSync(file)[25]).not.toBe(3);
    for (const factor of [1, 2, 3]) {
      expect(decodeScaled(image, factor)).toBe(
        'https://tadeumendonca.io/en/blog/build-your-first-ai-app?utm_source=instagram&utm_medium=social&utm_campaign=author-post',
      );
    }
  } finally {
    if (had) writeFileSync(file, had);
    else if (existsSync(file)) unlinkSync(file);
  }
});
