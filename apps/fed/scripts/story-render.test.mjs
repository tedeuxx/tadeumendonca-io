// The drawing step of a Story card (#662, #926), with the browser stubbed: what it asks the page for, how
// it reads a title's fit, and that a title which fits at no size stops it before a PNG is taken. The
// functions handed to `page.evaluate` run here against a stand-in `document`, so their arithmetic is
// tested too. Drawing in a real Chromium is `e2e/owner-story.spec.mjs`.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PNG } from 'pngjs';

import { layoutCGeometry } from './story-card-c.mjs';
import { QR_QUIET_MODULES, TITLE_SIZES, qrMatrix, storyPayload } from './story-cards.mjs';
import { drawStoryCard, renderStoryCard, storyFonts } from './story-render.mjs';

const LINE_HEIGHT = 100;

/** A page whose title box is described by `boxAt(px)`: the title's and its box's scroll and client sizes. */
function stubPage(boxAt) {
  const title = { style: { fontSize: '' } };
  const layout = () => boxAt(Number.parseFloat(title.style.fontSize));
  Object.defineProperties(title, {
    scrollHeight: { get: () => layout().lines * LINE_HEIGHT },
    scrollWidth: { get: () => layout().scrollWidth ?? 900 },
    clientWidth: { get: () => 900 },
  });
  title.parentElement = {
    get scrollWidth() {
      return layout().boxScrollWidth ?? 900;
    },
    clientWidth: 900,
    get clientHeight() {
      return layout().boxHeight ?? 1000;
    },
  };
  vi.stubGlobal('document', { fonts: { ready: Promise.resolve() }, getElementById: () => title });
  vi.stubGlobal('getComputedStyle', () => ({ lineHeight: `${LINE_HEIGHT}px` }));
  return {
    title,
    setContent: vi.fn(async () => {}),
    evaluate: vi.fn(async (fn, arg) => fn(arg)),
    screenshot: vi.fn(async () => 'png-bytes'),
  };
}

const card = {
  label: 'some-article.en',
  title: 'A title of the article',
  locale: 'en',
  qrPayload: 'https://example.test/en/blog/some-article',
  qrEcl: 'Q',
  fonts: { display: 'data:font/woff2;base64,AA==', mono: 'data:font/woff2;base64,AA==' },
};

afterEach(() => vi.unstubAllGlobals());

describe('renderStoryCard', () => {
  it('draws at the largest size that fits and screenshots the whole canvas', async () => {
    const [largest, next] = TITLE_SIZES;
    const page = stubPage((px) => ({ lines: px === largest ? 9 : 3 }));

    await expect(renderStoryCard(page, card)).resolves.toEqual({ png: 'png-bytes', size: next, lines: 3 });

    expect(page.setContent.mock.calls[0][0]).toContain(card.title);
    // The ladder is measured first; the page must be left at the chosen size, not at the last one tried.
    expect(page.title.style.fontSize).toBe(`${next}px`);
    expect(page.screenshot).toHaveBeenCalledWith({ clip: { x: 0, y: 0, width: 1080, height: 1920 } });
  });

  it.each([
    ['the title is wider than its box', { scrollWidth: 901 }],
    ['the box is wider than it shows', { boxScrollWidth: 901 }],
    ['the title is taller than the box', { boxHeight: 299 }],
  ])('skips a size where %s', async (_why, overflow) => {
    const [largest, next] = TITLE_SIZES;
    const page = stubPage((px) => ({ lines: 3, ...(px === largest ? overflow : {}) }));

    await expect(renderStoryCard(page, card)).resolves.toMatchObject({ size: next });
  });

  it('stops, naming the card, when the title fits at no size, and takes no picture', async () => {
    const page = stubPage(() => ({ lines: 30 }));

    await expect(renderStoryCard(page, card)).rejects.toThrow(
      `some-article.en: the title does not fit the Story card at ${TITLE_SIZES.at(-1)}px`,
    );
    expect(page.screenshot).not.toHaveBeenCalled();
  });
});

describe('storyFonts', () => {
  it('returns both faces as woff2 data URLs of the files in the packages', () => {
    const { display, mono } = storyFonts();
    for (const url of [display, mono]) {
      // "wOF2", the format's signature, is "d09GMg" in base64.
      expect(url.startsWith('data:font/woff2;base64,d09GMg')).toBe(true);
    }
    expect(display).not.toBe(mono);
  });
});

/** A 1080×1920 PNG with the payload's QR where layout C draws it, and nothing else. */
function cardPng(payload, ecl) {
  const matrix = qrMatrix(payload, ecl);
  const { moduleSize, size, left, top } = layoutCGeometry(matrix.length);
  const png = new PNG({ width: 1080, height: 1920 });
  for (let i = 0; i < png.data.length; i += 4) png.data.set([10, 10, 10, 255], i);
  for (let y = 0; y < size; y += 1) {
    const row = matrix[Math.floor(y / moduleSize) - QR_QUIET_MODULES];
    for (let x = 0; x < size; x += 1) {
      if (!row?.[Math.floor(x / moduleSize) - QR_QUIET_MODULES]) {
        png.data.set([245, 244, 239, 255], ((top + y) * 1080 + left + x) * 4);
      }
    }
  }
  return PNG.sync.write(png);
}

const BLANK = () => {
  const png = new PNG({ width: 30, height: 30 });
  return PNG.sync.write(png);
};

/** A layout C page: `measureAt(px)` is what the page reports at a title size, `shots` its screenshots in turn. */
function stubLayoutC(measureAt, shots) {
  const title = { style: { fontSize: '' } };
  const now = () => measureAt(Number.parseFloat(title.style.fontSize));
  Object.defineProperty(title, 'scrollHeight', { get: () => now().titleLines * LINE_HEIGHT });
  const bottom = (field) => ({ getBoundingClientRect: () => ({ bottom: now()[field] }) });
  const elements = { t: title, 'flow-end': bottom('flowBottom'), call: bottom('callBottom') };
  vi.stubGlobal('document', {
    fonts: { ready: Promise.resolve() },
    images: [{ decode: async () => {} }],
    getElementById: (id) => elements[id],
    querySelectorAll: () => [{ scrollWidth: 900, clientWidth: 900 }],
  });
  vi.stubGlobal('getComputedStyle', () => ({ lineHeight: `${LINE_HEIGHT}px`, paddingTop: '0px' }));
  return {
    setContent: vi.fn(async () => {}),
    evaluate: vi.fn(async (fn, arg) => fn(arg)),
    screenshot: vi.fn(async () => shots.shift()),
  };
}

const KEY = 'build-your-first-ai-app';
const payload = storyPayload(KEY, 'en');
const layoutC = { key: KEY, locale: 'en', title: 'A title', qrPayload: payload, fonts: card.fonts };
const FITS = { titleLines: 3, flowBottom: 1000, callBottom: 1400 };

describe('drawStoryCard, layout C (#933)', () => {
  it('returns the first level whose drawn card decodes, at the first title size that fits', async () => {
    // The M picture does not decode: the Q one is drawn next and wins.
    const good = cardPng(payload, 'Q');
    const page = stubLayoutC((px) => ({ ...FITS, flowBottom: px > 56 ? 1900 : 1000 }), [BLANK(), good]);

    const drawn = await drawStoryCard(page, layoutC);

    expect(drawn).toEqual({ png: good, size: 56, qrEcl: 'Q', modules: qrMatrix(payload, 'Q').length });
    expect(page.setContent).toHaveBeenCalledTimes(2);
    expect(page.setContent.mock.calls[0][0]).toContain('data:image/jpeg;base64,');
  });

  it('stops, taking no picture, when the text fits at no size', async () => {
    const page = stubLayoutC(() => ({ ...FITS, callBottom: 1600 }), []);
    await expect(drawStoryCard(page, layoutC)).rejects.toThrow(`${KEY}.en: the text does not fit the layout C card`);
    expect(page.screenshot).not.toHaveBeenCalled();
  });

  it('stops when no level gives a card that decodes', async () => {
    const page = stubLayoutC(() => FITS, [BLANK(), BLANK(), BLANK()]);
    await expect(drawStoryCard(page, layoutC)).rejects.toThrow(/no error-correction level \(M, Q, H\)/);
    expect(page.screenshot).toHaveBeenCalledTimes(3);
  });
});

describe('drawStoryCard, the title-only card', () => {
  const titleOnly = { key: 'my-commitment', locale: 'en', title: 'A title', qrEcl: 'Q', fonts: card.fonts };
  const qrPayload = storyPayload('my-commitment', 'en');

  it('draws it and reads the picture back', async () => {
    const page = stubPage(() => ({ lines: 3 }));
    const png = cardPng(qrPayload, 'Q');
    page.screenshot.mockResolvedValue(png);
    await expect(drawStoryCard(page, { ...titleOnly, qrPayload })).resolves.toEqual({
      png,
      size: TITLE_SIZES[0],
      qrEcl: 'Q',
      modules: qrMatrix(qrPayload, 'Q').length,
    });
  });

  it('refuses a drawn card that does not decode', async () => {
    const page = stubPage(() => ({ lines: 3 }));
    page.screenshot.mockResolvedValue(BLANK());
    await expect(drawStoryCard(page, { ...titleOnly, qrPayload })).rejects.toThrow(/does not decode .* under Q/);
  });
});
