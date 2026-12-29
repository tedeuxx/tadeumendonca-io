import { test, expect } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import zxing from '@zxing/library';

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

test("renders the owner's card with his own QR, and leaves the committed cards unchanged", async ({ page }) => {
  test.setTimeout(90_000);
  const before = committed();
  execFileSync(process.execPath, ['scripts/gen-story-cards.mjs', '--owner', 'my-commitment', 'pt'], { cwd: app });
  expect(committed()).toEqual(before);

  const png = readFileSync(resolve(app, '..', '..', '.brand', 'distribution', 'my-commitment.story.pt.png'));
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
    'https://tadeumendonca.io/blog/my-commitment?utm_source=instagram&utm_medium=social&utm_campaign=author-post',
  );
});
