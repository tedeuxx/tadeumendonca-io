// The decoder every Story QR is judged by (#662, #926): `@zxing/library`, on the image box-averaged down
// by an integer factor. The three factors are the issue's distance proxy: 100%, 50% and 33%. It is here,
// outside the tests, because the error-correction level of a card is CHOSEN by what this reads
// (`qrEclFor` in story-cards.mjs for the title-only card, `renderLayoutCCard` in story-render.mjs for layout
// C) and the generator checks its own output with it.
import zxing from '@zxing/library';

// A CommonJS module: Node gives it as a default export, not as named ones.
const { BinaryBitmap, DecodeHintType, HybridBinarizer, QRCodeReader, RGBLuminanceSource } = zxing;

/** 1 = full size, 2 = 50%, 3 = 33%. */
export const SCALE_FACTORS = Object.freeze([1, 2, 3]);

/** Luminance of an RGBA image (`{ width, height, data }`, a parsed PNG), box-averaged down by `factor`. */
function luminance({ width, height, data }, factor) {
  const w = Math.floor(width / factor);
  const h = Math.floor(height / factor);
  const out = new Uint8ClampedArray(w * h);
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      let sum = 0;
      for (let dy = 0; dy < factor; dy += 1) {
        let i = ((y * factor + dy) * width + x * factor) * 4;
        for (let dx = 0; dx < factor; dx += 1, i += 4) {
          // Narrowed to float32 before the sum, as the gate's reader always was: the average may not move.
          sum += Math.fround(0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]);
        }
      }
      out[y * w + x] = sum / (factor * factor);
    }
  }
  return { lum: out, w, h };
}

/** The text of the QR in `image` at `factor`. Throws when the decoder finds none. */
export function decodeScaled(image, factor) {
  const { lum, w, h } = luminance(image, factor);
  const bitmap = new BinaryBitmap(new HybridBinarizer(new RGBLuminanceSource(lum, w, h)));
  return new QRCodeReader().decode(bitmap, new Map([[DecodeHintType.TRY_HARDER, true]])).getText();
}

/** True when `image` reads as exactly `payload` at every scale. */
export function decodesAtEveryScale(image, payload) {
  return SCALE_FACTORS.every((factor) => {
    try {
      return decodeScaled(image, factor) === payload;
    } catch {
      return false;
    }
  });
}
