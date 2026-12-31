// The drawing step of a Story card (#662, #926), with the browser stubbed: what it asks the page for, how
// it reads a title's fit, and that a title which fits at no size stops it before a PNG is taken. The
// functions handed to `page.evaluate` run here against a stand-in `document`, so their arithmetic is
// tested too. Drawing in a real Chromium is `e2e/owner-story.spec.mjs`.
import { afterEach, describe, expect, it, vi } from 'vitest';

import { TITLE_SIZES } from './story-cards.mjs';
import { renderStoryCard, storyFonts } from './story-render.mjs';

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
