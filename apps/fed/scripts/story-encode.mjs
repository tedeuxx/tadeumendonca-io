// Encodes a drawn layout C card as a palette PNG (#944): an illustrated card as the browser screenshots it
// weighs several times what it needs to, and a phone able to share files requests it on every article visit,
// downloading it whenever the browser holds no current copy (ADR-0005, *The share-target contract*). `sharp` is the encoder, because `pngjs` writes no palette PNG.
// The checks here read the ENCODED bytes, the ones that are committed, never the screenshot alone.
import { PNG } from 'pngjs';
import sharp from 'sharp';

import { C_ART_ROWS } from './story-card-c.mjs';
import { ACCENT, QR_DARK, QR_LIGHT } from './story-cards.mjs';
import { decodesAtEveryScale } from './story-decode.mjs';

/** The most a palette PNG holds. */
export const STORY_PALETTE_COLOURS = 256;
/** The share of the quantisation error spread to the neighbouring pixels, 0 to 1; 0 turns dithering off. */
export const STORY_PALETTE_DITHER = 1;

const rgb = (hex) => [1, 3, 5].map((at) => Number.parseInt(hex.slice(at, at + 2), 16));

const is = (data, i, [r, g, b]) => data[i] === r && data[i + 1] === g && data[i + 2] === b;

/**
 * Throws unless the file `encoded` still shows what the `screenshot` showed, where a card may not change:
 * its QR reads as `payload` at every scale; every accent pixel is still the accent, and there is one; and
 * outside the illustration's rows, every pixel of the ground or of the light colour is untouched, which
 * covers the QR panel, the empty overlay bands and the link sticker's area.
 */
export function assertEncodedCard(encoded, screenshot, { label, payload }) {
  const drawn = PNG.sync.read(screenshot);
  const file = PNG.sync.read(encoded);
  if (file.width !== drawn.width || file.height !== drawn.height) {
    throw new Error(`${label}: the encoded card is ${file.width}x${file.height}, the drawn one is not.`);
  }
  if (!decodesAtEveryScale(file, payload)) {
    throw new Error(`${label}: the encoded card does not decode at 100%, 50% and 33%.`);
  }
  const accent = rgb(ACCENT);
  const flat = [rgb(QR_DARK), rgb(QR_LIGHT)];
  let accentPixels = 0;
  for (let i = 0; i < drawn.data.length; i += 4) {
    const isAccent = is(drawn.data, i, accent);
    if (isAccent) accentPixels += 1;
    const y = Math.floor(i / 4 / drawn.width);
    const kept = isAccent || ((y < C_ART_ROWS.top || y >= C_ART_ROWS.bottom) && flat.some((c) => is(drawn.data, i, c)));
    if (kept && !is(file.data, i, [drawn.data[i], drawn.data[i + 1], drawn.data[i + 2]])) {
      throw new Error(`${label}: the encoding changed a brand-colour pixel at ${(i / 4) % drawn.width},${y}.`);
    }
  }
  if (accentPixels === 0) throw new Error(`${label}: the drawn card has no ${ACCENT} pixel.`);
}

/** The bytes to commit for a drawn layout C card: its palette PNG, checked by `assertEncodedCard`. */
export async function encodeStoryCard(screenshot, { label, payload }) {
  const encoded = await sharp(screenshot)
    .png({
      palette: true,
      colours: STORY_PALETTE_COLOURS,
      dither: STORY_PALETTE_DITHER,
      effort: 10,
      quality: 100,
      compressionLevel: 9,
    })
    .toBuffer();
  assertEncodedCard(encoded, screenshot, { label, payload });
  return encoded;
}
