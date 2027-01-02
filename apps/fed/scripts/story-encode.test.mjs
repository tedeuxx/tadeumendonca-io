// #944 — the palette encoding of the layout C cards: what the encoder refuses, and the limits the four
// committed files hold, read off their bytes.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { PNG } from 'pngjs';

import { C_ART_ROWS, layoutCGeometry } from './story-card-c.mjs';
import { LOCALES, QR_QUIET_MODULES, qrMatrix, storyPayload } from './story-cards.mjs';
import { STORY_PALETTE_COLOURS, assertEncodedCard, encodeStoryCard } from './story-encode.mjs';
import { STORY_CARDS } from '../src/data/storyCards.ts';

const root = resolve(import.meta.dirname, '..');
const GROUND = [10, 10, 10, 255];
const LIGHT = [245, 244, 239, 255];
const ORANGE = [255, 90, 0, 255];
const payload = storyPayload('build-your-first-ai-app', 'en');
const context = { label: 'some-card.en', payload };

const at = (x, y) => (y * 1080 + x) * 4;

/** A drawn card: the ground, one accent pixel, and the payload's QR where layout C draws it. */
function screenshot({ accent = true, extra = () => {} } = {}) {
  const matrix = qrMatrix(payload, 'M');
  const { moduleSize, size, left, top } = layoutCGeometry(matrix.length);
  const png = new PNG({ width: 1080, height: 1920 });
  for (let i = 0; i < png.data.length; i += 4) png.data.set(GROUND, i);
  for (let y = 0; y < size; y += 1) {
    const row = matrix[Math.floor(y / moduleSize) - QR_QUIET_MODULES];
    for (let x = 0; x < size; x += 1) {
      if (!row?.[Math.floor(x / moduleSize) - QR_QUIET_MODULES]) png.data.set(LIGHT, at(left + x, top + y));
    }
  }
  if (accent) png.data.set(ORANGE, at(100, 900));
  extra(png);
  return PNG.sync.write(png);
}

/** `file` with the pixel at `x, y` painted `colour`. */
function painted(file, x, y, colour) {
  const png = PNG.sync.read(file);
  png.data.set(colour, at(x, y));
  return PNG.sync.write(png);
}

const drawn = screenshot();

describe('encodeStoryCard', () => {
  it('returns a palette PNG that is not the screenshot and passes the checks', async () => {
    const encoded = await encodeStoryCard(drawn, context);
    expect(encoded[25]).toBe(3);
    expect(encoded.equals(drawn)).toBe(false);
    expect(() => assertEncodedCard(encoded, drawn, context)).not.toThrow();
  }, 30_000);

  it('refuses a card whose encoded file loses a colour it must keep', async () => {
    // More colours than a palette holds, all outside the illustration's rows: some must be merged, and the
    // one pixel of light colour a hair away from its neighbours is among the casualties.
    const crowded = screenshot({
      extra: (png) => {
        for (let n = 0; n < 4096; n += 1) {
          png.data.set([(n & 15) * 17, ((n >> 4) & 15) * 17, ((n >> 8) & 15) * 17, 255], at(n % 1080, 900 + (n % 7)));
        }
        for (let n = 0; n < 256; n += 1) png.data.set([n, n, n, 255], at(n, 950));
      },
    });
    await expect(encodeStoryCard(crowded, context)).rejects.toThrow('some-card.en: the encoding changed a brand-colour pixel');
  }, 30_000);
});

describe('assertEncodedCard', () => {
  it.each([
    ['an accent pixel changed', 100, 900, GROUND],
    ['a ground pixel of the top band changed', 5, 5, [11, 10, 10, 255]],
    ['a ground pixel of the row above the illustration changed', 5, C_ART_ROWS.top - 1, [11, 10, 10, 255]],
    ['a ground pixel of the row below the caption changed', 5, C_ART_ROWS.bottom, [11, 10, 10, 255]],
  ])('refuses a file with %s', (_what, x, y, colour) => {
    expect(() => assertEncodedCard(painted(drawn, x, y, colour), drawn, context)).toThrow(`at ${x},${y}.`);
  });

  it('lets the illustration rows change, which is where the colours are lost', () => {
    for (const y of [C_ART_ROWS.top, C_ART_ROWS.bottom - 1]) {
      expect(() => assertEncodedCard(painted(drawn, 5, y, [11, 10, 10, 255]), drawn, context)).not.toThrow();
    }
  });

  it('refuses a file whose QR no longer reads', () => {
    const blank = PNG.sync.write(new PNG({ width: 1080, height: 1920 }));
    expect(() => assertEncodedCard(blank, drawn, context)).toThrow(/does not decode at 100%, 50% and 33%/);
  });

  it('refuses a file of another size', () => {
    const small = PNG.sync.write(new PNG({ width: 30, height: 30 }));
    expect(() => assertEncodedCard(small, drawn, context)).toThrow(/the encoded card is 30x30/);
  });

  it('refuses a card drawn without the accent', () => {
    const plain = screenshot({ accent: false });
    expect(() => assertEncodedCard(plain, plain, context)).toThrow('has no #FF5A00 pixel');
  });
});

describe('the committed layout C cards are light (#944)', () => {
  const CEILING = 270_000;
  // What each file weighed before the palette encoding, from `ls -l apps/fed/public/story/*.png` at 631536f.
  const BEFORE = {
    'ai-answers-in-seconds-you-dont-have-to.pt': 675_813,
    'ai-answers-in-seconds-you-dont-have-to.en': 659_999,
    'build-your-first-ai-app.pt': 194_919,
    'build-your-first-ai-app.en': 198_117,
  };
  const labels = Object.keys(STORY_CARDS).flatMap((key) => LOCALES.map((locale) => `${key}.${locale}`));

  it('has a figure for every layout C card', () => {
    expect(Object.keys(BEFORE).sort()).toEqual([...labels].sort());
  });

  it.each(labels)('%s: a palette of at most 256 colours, within both byte limits, with the accent', (label) => {
    const file = readFileSync(join(root, 'public', 'story', `${label}.png`));
    // Byte 25 is the PNG's colour type: 3 is a palette.
    expect(file[25]).toBe(3);
    const plte = file.indexOf('PLTE', 'latin1');
    expect(file.readUInt32BE(plte - 4) / 3).toBeLessThanOrEqual(STORY_PALETTE_COLOURS);
    expect(file.length).toBeLessThanOrEqual(CEILING);
    // A new article has no earlier file: it is held to the ceiling alone.
    expect(file.length).toBeLessThanOrEqual(BEFORE[label] ?? CEILING);
    const { data } = PNG.sync.read(file);
    let accent = 0;
    for (let i = 0; i < data.length; i += 4) if (data[i] === 255 && data[i + 1] === 90 && data[i + 2] === 0) accent += 1;
    expect(accent).toBeGreaterThan(0);
  });
});
