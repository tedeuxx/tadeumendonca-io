import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { URL } from 'node:url';
import { PNG } from 'pngjs';
import { BinaryBitmap, DecodeHintType, HybridBinarizer, QRCodeReader, RGBLuminanceSource } from '@zxing/library';
import { decodeScaled as decode, decodesAtEveryScale } from './story-decode.mjs';

import { articleKeysIn, diffCards } from './og-cards.mjs';
import { SITE_URL, localizedArticleRouteFor, localizedRoutes, neutralArticleRouteFor } from './routes.mjs';
import {
  LAYOUT,
  LOCALES,
  OVERLAY_INSET,
  SAFE_ZONE,
  QR_ECL,
  QR_MAX_PX,
  QR_MODULE_PX,
  QR_QUIET_MODULES,
  STORY_HEIGHT,
  STORY_WIDTH,
  TITLE_MAX_LINES,
  TITLE_SIZES,
  fitTitle,
  generatedStoryCardsIn,
  qrGeometry,
  qrMatrix,
  qrSvg,
  requiredStoryCards,
  storyCardPath,
  storyFrameHtml,
  storyLayout,
  FIGURE,
  storyPayload,
  titleFrom,
  ownerStoryPayload,
  QR_ECL_PREFERENCE,
  qrEclFor,
  parseStoryArgs,
} from './story-cards.mjs';
import { withShareUtm, STORY_CAMPAIGN } from '../src/lib/utm';
import { storyCardPath as runtimeStoryCardPath, storyCardFileName } from '../src/lib/storyCard';
import { HELD_KEY } from '../src/content/heldFixture';
import { authorLink } from './gen-distribution.mjs';
import { STORY_CARDS } from '../src/data/storyCards.ts';

const root = resolve(import.meta.dirname, '..');
const blogDir = join(root, 'src', 'content', 'blog');
const storyDir = join(root, 'public', 'story');

const keys = articleKeysIn(blogDir);
const cards = requiredStoryCards(keys);
// The title-only cards: an article with a `STORY_CARDS` entry has layout C (#933), asserted in
// story-card-c.test.mjs.
const titleCards = cards.filter(({ key }) => !Object.hasOwn(STORY_CARDS, key));

// ---------------------------------------------------------------------------------------------------
// Reading the committed PNG. Every assertion below is about the FILE that ships, not about what the
// generator would draw today: a stale card (a slug renamed, the campaign changed, the matrix drawn at the
// wrong offset) is exactly the defect this gate exists for, and only reading the artifact can see it.
// ---------------------------------------------------------------------------------------------------
const pngCache = new Map();
function readCard(path) {
  if (!pngCache.has(path)) pngCache.set(path, PNG.sync.read(readFileSync(join(root, 'public', path))));
  return pngCache.get(path);
}

const rgbAt = (png, x, y) => {
  const i = (y * png.width + x) * 4;
  return [png.data[i], png.data[i + 1], png.data[i + 2]];
};
const hex = ([r, g, b]) => `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0').toUpperCase()).join('')}`;

describe('the Story card set matches the article set (criterion 1)', () => {
  it('has a card for every published article in both locales, and no card without one', () => {
    const { missing, orphaned } = diffCards(cards, generatedStoryCardsIn(storyDir));
    expect(missing.map((c) => c.path), 'run `npm run gen-story-cards`').toEqual([]);
    expect(orphaned, 'stale Story cards — run `npm run gen-story-cards`').toEqual([]);
  });

  // The false-green guard: an empty key list makes both lists above empty, having compared nothing.
  it('found articles at all, and exactly one card per article per locale', () => {
    expect(keys.length).toBeGreaterThan(0);
    expect(generatedStoryCardsIn(storyDir).length).toBe(keys.length * LOCALES.length);
  });

  it('requires and ships no card for a held article', () => {
    expect(keys).not.toContain(HELD_KEY);
    expect(generatedStoryCardsIn(storyDir).filter((p) => p.includes(HELD_KEY))).toEqual([]);
  });
});

describe('card naming — the path helper #789 consumes', () => {
  it('is keyed by the article key and the locale, in its own directory', () => {
    expect(storyCardPath('my-commitment', 'pt')).toBe('/story/my-commitment.pt.png');
    expect(storyCardPath('my-commitment', 'en')).toBe('/story/my-commitment.en.png');
  });

  // Keyed by KEY, never slug: this article's English slug is not its key, so a slug-named card would be a
  // different file. Asserted against the real content so the discriminating case is not hypothetical.
  it('does not follow the slug — the-problem-stopped-changing keeps its key', () => {
    expect(neutralArticleRouteFor('the-problem-stopped-changing')).toBe('/blog/from-cloud-to-ai-same-badge');
    expect(storyCardPath('the-problem-stopped-changing', 'en')).toBe('/story/the-problem-stopped-changing.en.png');
  });

  // #789. The browser fetches the card through the SAME function the generator writes it with: the
  // helper is defined in `src/lib/storyCard.ts` and this module re-exports it. Identity, not equal
  // outputs, so a second implementation that happens to agree today still reddens.
  it('is the one function the browser imports, not a copy', () => {
    expect(storyCardPath).toBe(runtimeStoryCardPath);
  });

  it('names the shared file after the last segment of the path', () => {
    expect(storyCardFileName('my-commitment', 'pt')).toBe('my-commitment.pt.png');
    for (const { key, locale, path } of requiredStoryCards(['my-commitment', 'the-problem-stopped-changing'])) {
      expect(path.endsWith(`/${storyCardFileName(key, locale)}`)).toBe(true);
    }
  });

  it('reads a missing directory as no cards', () => {
    expect(generatedStoryCardsIn(join(storyDir, 'does-not-exist'))).toEqual([]);
  });
});

describe('the QR payload is derived, never typed (criterion 4)', () => {
  // The values, pinned as literals, one per language: everything below compares the generator against
  // derivations, and a derivation that drifted would agree with itself. This is where a wrong string goes red.
  it('is the address of the card\'s own language with the three Story parameters', () => {
    const tail = '?utm_source=instagram&utm_medium=social&utm_campaign=story-card';
    expect(storyPayload('my-commitment', 'pt')).toBe(`https://tadeumendonca.io/pt/blog/meu-compromisso${tail}`);
    expect(storyPayload('my-commitment', 'en')).toBe(`https://tadeumendonca.io/en/blog/my-commitment${tail}`);
    expect(storyPayload('the-problem-stopped-changing', 'en')).toBe(
      `https://tadeumendonca.io/en/blog/from-cloud-to-ai-same-badge${tail}`,
    );
  });

  // The coupling, for every article and language: each payload is one of the routes the prerender
  // snapshots, in the card's own locale, tagged through utm.ts — never the neutral address.
  it('is, for every article, a prerendered route of the card\'s locale tagged through withShareUtm', () => {
    const routes = localizedRoutes();
    for (const { key, locale } of cards) {
      const payload = storyPayload(key, locale);
      const u = new URL(payload);
      expect(routes.some((r) => r.locale === locale && r.url === u.pathname), `${key} ${locale}: ${u.pathname}`).toBe(true);
      expect(payload).toBe(withShareUtm(`${u.origin}${u.pathname}`, 'instagram', STORY_CAMPAIGN));
      expect(u.pathname.startsWith(`/${locale}/blog/`)).toBe(true);
    }
  });

  it('refuses a held or unknown key rather than printing /blog/undefined', () => {
    expect(() => storyPayload(HELD_KEY, 'pt')).toThrow(/held/);
    expect(() => storyPayload('no-such-article', 'en')).toThrow(/no-such-article/);
  });
});

describe("the owner's own card (#904)", () => {
  it('tags the address of its language instagram / social / author-post, never story-card', () => {
    const tail = '?utm_source=instagram&utm_medium=social&utm_campaign=author-post';
    expect(ownerStoryPayload('my-commitment', 'pt')).toBe(`https://tadeumendonca.io/pt/blog/meu-compromisso${tail}`);
    expect(ownerStoryPayload('my-commitment', 'en')).toBe(`https://tadeumendonca.io/en/blog/my-commitment${tail}`);
    expect(() => ownerStoryPayload(HELD_KEY, 'en')).toThrow(/held/);
  });

  it('is the same link the distribution kit gives him, in each language', () => {
    for (const { key, locale } of cards) {
      const edition = `${SITE_URL}${localizedArticleRouteFor(key, locale)}`;
      expect(ownerStoryPayload(key, locale)).toBe(authorLink(edition, 'instagram'));
    }
  });

  // The frame the command draws, for every title-only article and language: it fits the 12px floor and
  // decodes to his link. The same frames drawn by the browser, and his layout C cards, are decoded in
  // e2e/owner-story.spec.mjs.
  it('draws a frame whose QR fits the 12px module and decodes at 100%, 50% and 33%, for every title-only article', { timeout: 60_000 }, () => {
    for (const { key, locale } of titleCards) {
      const { qrPayload, qrEcl } = parseStoryArgs(['--owner', key, locale], keys);
      expect(() => storyLayout(qrGeometry(qrMatrix(qrPayload, qrEcl).length)), key).not.toThrow();
      const html = storyFrameHtml({ title: 'x', locale, qrPayload, qrEcl, fonts: FONTS });
      for (const factor of [1, 2, 3]) expect(decodeFrameQr(html, factor), `${key} ${locale} 1/${factor}`).toBe(qrPayload);
    }
  });

  it('parses no argument as the committed set, and --owner as one card', () => {
    expect(parseStoryArgs([], keys)).toBeNull();
    for (const locale of ['pt', 'en']) {
      expect(parseStoryArgs(['--owner', 'my-commitment', locale], keys)).toEqual({
        key: 'my-commitment',
        locale,
        qrPayload: ownerStoryPayload('my-commitment', locale),
        qrEcl: qrEclFor(ownerStoryPayload('my-commitment', locale)),
        fileName: `my-commitment.story.${locale}.png`,
      });
    }
  });

  // The default run replaces the whole committed set, so nothing unknown may fall through to it.
  it('refuses anything else', () => {
    // npm swallows a flag given without `--` and sets npm_config_<flag>: what is left must not run.
    for (const argv of [[], ['my-commitment', 'pt']]) {
      expect(() => parseStoryArgs(argv, keys, { npm_config_owner: 'true' }), argv.join(' ')).toThrow(/usage:/);
    }
    // The controls: no such variable is the default run, and the flag that did arrive is honoured.
    expect(parseStoryArgs([], keys, {})).toBeNull();
    expect(parseStoryArgs(['--owner', 'my-commitment', 'pt'], keys, { npm_config_owner: 'true' })).not.toBeNull();

    for (const argv of [
      ['my-commitment', 'pt'],
      ['--onwer', 'my-commitment', 'pt'],
      ['--owner'],
      ['--owner', 'my-commitment'],
      ['--owner', 'my-commitment', 'fr'],
      ['--owner', 'my-commitment', 'pt', 'extra'],
    ]) {
      expect(() => parseStoryArgs(argv, keys), argv.join(' ')).toThrow(/usage:/);
    }
    expect(() => parseStoryArgs(['--owner', HELD_KEY, 'pt'], keys)).toThrow(/no published article/);
    expect(() => parseStoryArgs(['--owner', '../x', 'pt'], keys)).toThrow(/no published article/);
  });
});

describe('the error-correction level is chosen per payload (#926)', () => {
  it('never goes below M', () => {
    expect([...QR_ECL_PREFERENCE]).toEqual(['Q', 'M', 'H']);
  });

  // One payload per level that the preference actually reaches, so a function that always answers one
  // level goes red. Which level each needs was measured with this decoder, not chosen.
  it('answers Q where Q decodes, M where only M does, and H where neither does', () => {
    expect(qrEclFor(storyPayload('my-commitment', 'en'))).toBe('Q');
    expect(qrEclFor(storyPayload('ai-answers-in-seconds-you-dont-have-to', 'pt'))).toBe('M');
    expect(qrEclFor(ownerStoryPayload('my-commitment', 'en'))).toBe('H');
  });

  it('gives a level under which the panel decodes, and keeps giving it', () => {
    for (const { key, locale } of cards) {
      for (const payload of [storyPayload(key, locale), ownerStoryPayload(key, locale)]) {
        const ecl = qrEclFor(payload);
        expect(QR_ECL_PREFERENCE).toContain(ecl);
        expect(qrEclFor(payload)).toBe(ecl);
      }
    }
  });

  it('throws, naming the payload, when no level decodes', () => {
    const tooLong = `https://tadeumendonca.io/en/blog/${'a'.repeat(200)}`;
    expect(() => qrEclFor(tooLong)).toThrow(/no error-correction level .* for https:\/\/tadeumendonca\.io/);
  });

  it('reads an image with no QR as not decoding, rather than throwing', () => {
    expect(decodesAtEveryScale({ width: 30, height: 30, data: new Uint8Array(3600) }, 'x')).toBe(false);
  });
});

describe('the committed QR decodes to the derived payload (criteria 2 and 3)', () => {
  // THE DETERMINISM GATE. Decoded from the committed PNG with an independent decoder, so a card left
  // stale by a slug rename or a campaign change is red here even though the file still exists.
  for (const { key, locale, path } of cards) {
    it(`${path} decodes at 100%, 50% and 33%`, { timeout: 30_000 }, () => {
      const png = readCard(path);
      const expected = storyPayload(key, locale);
      expect(decode(png, 1), `${key}.${locale} at 100%`).toBe(expected);
      expect(decode(png, 2), `${key}.${locale} at 50%`).toBe(expected);
      expect(decode(png, 3), `${key}.${locale} at 33%`).toBe(expected);
    });
  }
});

describe('the QR matrix is deterministic (criterion 4)', () => {
  it('encodes one payload to equal matrices, and different payloads to different ones', () => {
    const p = storyPayload('my-commitment', 'en');
    expect(qrMatrix(p)).toEqual(qrMatrix(p));
    // The control: without it, a function returning a constant matrix would satisfy the line above.
    expect(qrMatrix(p)).not.toEqual(qrMatrix(storyPayload('blast-radius-supernova', 'en')));
  });

  it('uses error correction M or higher (criterion 6)', () => {
    expect(['M', 'Q', 'H']).toContain(QR_ECL);
  });
});

describe('the QR physical targets, read off the committed PNG (criteria 6 to 9)', () => {
  for (const { key, locale, path } of titleCards) {
    it(`${path}: whole-pixel modules ≥ ${QR_MODULE_PX}px, a ≥4-module quiet zone, two colours, the matrix drawn exactly`, () => {
      const png = readCard(path);
      expect([png.width, png.height]).toEqual([STORY_WIDTH, STORY_HEIGHT]);
      const payload = storyPayload(key, locale);
      const matrix = qrMatrix(payload, qrEclFor(payload));
      const g = qrGeometry(matrix.length);
      expect(g.moduleSize).toBeGreaterThanOrEqual(QR_MODULE_PX);
      expect(QR_QUIET_MODULES).toBeGreaterThanOrEqual(4);

      // Every pixel of the panel is exactly one of the two colours — no anti-aliased module edge, no
      // accent, nothing overlaid. Light field, dark modules, never inverted.
      const seen = new Set();
      for (let y = g.top; y < g.top + g.size; y += 1) {
        for (let x = g.left; x < g.left + g.size; x += 1) seen.add(hex(rgbAt(png, x, y)));
      }
      expect([...seen].sort((a, b) => a.localeCompare(b))).toEqual(['#0A0A0A', '#F5F4EF']);

      // Each module is uniform and agrees with the matrix; the quiet zone ring is uniformly light.
      const quiet = QR_QUIET_MODULES * g.moduleSize;
      const n = matrix.length;
      for (let r = -QR_QUIET_MODULES; r < n + QR_QUIET_MODULES; r += 1) {
        for (let c = -QR_QUIET_MODULES; c < n + QR_QUIET_MODULES; c += 1) {
          const dark = r >= 0 && c >= 0 && r < n && c < n && matrix[r][c];
          const want = dark ? '#0A0A0A' : '#F5F4EF';
          const x0 = g.left + quiet + c * g.moduleSize;
          const y0 = g.top + quiet + r * g.moduleSize;
          for (const [dx, dy] of [[0, 0], [g.moduleSize - 1, 0], [0, g.moduleSize - 1], [g.moduleSize - 1, g.moduleSize - 1]]) {
            expect(hex(rgbAt(png, x0 + dx, y0 + dy)), `${key} module ${r},${c}`).toBe(want);
          }
        }
      }
    });
  }

  // Criterion 9 (and the wordmark with it): nothing is drawn where Instagram overlays its interface.
  for (const { path } of cards) {
    it(`${path}: the top and bottom ${OVERLAY_INSET}px are empty background`, () => {
      const png = readCard(path);
      const bands = [
        [0, OVERLAY_INSET],
        [STORY_HEIGHT - OVERLAY_INSET, STORY_HEIGHT],
      ];
      for (const [from, to] of bands) {
        const seen = new Set();
        for (let y = from; y < to; y += 1) for (let x = 0; x < STORY_WIDTH; x += 1) seen.add(hex(rgbAt(png, x, y)));
        expect([...seen], `rows ${from}–${to}`).toEqual(['#0A0A0A']);
      }
    });
  }
});

describe('qrGeometry', () => {
  it('places the panel in whole pixels, centred, above the lower overlay inset', () => {
    const g = qrGeometry(53);
    expect(g).toEqual({ moduleSize: 12, size: 732, left: 174, top: STORY_HEIGHT - OVERLAY_INSET - 30 - 732 });
    expect(g.size).toBeLessThanOrEqual(QR_MAX_PX);
  });

  it('refuses a QR it could only fit by shrinking the modules', () => {
    expect(qrGeometry(57).size).toBe(780);
    expect(() => qrGeometry(61)).toThrow(/too long to print safely/);
  });
});

describe('qrSvg', () => {
  it('draws one rect per run of dark modules, offset by the quiet zone, on the light field', () => {
    const svg = qrSvg(
      [
        [true, true, false],
        [false, false, true],
        [false, false, false],
      ],
      10,
    );
    expect(svg).toContain('width="110" height="110"');
    expect(svg).toContain('fill="#F5F4EF"');
    expect(svg).toContain('<g fill="#0A0A0A"><rect x="40" y="40" width="20" height="10"/><rect x="60" y="50" width="10" height="10"/></g>');
    expect(svg).toContain('shape-rendering="crispEdges"');
  });
});

describe('fitTitle (criterion 5)', () => {
  const fits = (from) => (size) => ({ lines: 3, overflowX: size > from, overflowY: false });

  it('picks the largest size on the ladder that fits', () => {
    expect(fitTitle(fits(88))).toBe(88);
    expect(fitTitle(fits(1000))).toBe(TITLE_SIZES[0]);
  });

  it('rejects a size that overflows vertically, or takes too many lines', () => {
    expect(fitTitle((s) => ({ lines: 2, overflowX: false, overflowY: s > 64 }))).toBe(64);
    expect(fitTitle((s) => ({ lines: s > 76 ? TITLE_MAX_LINES + 1 : TITLE_MAX_LINES, overflowX: false, overflowY: false }))).toBe(76);
  });

  it('returns null when even the smallest size does not fit, which the generator turns into a throw', () => {
    expect(fitTitle(() => ({ lines: 1, overflowX: true, overflowY: false }))).toBeNull();
  });
});

describe('titleFrom', () => {
  it('reads the frontmatter title, quoted or not', () => {
    expect(titleFrom('---\ntitle: "A: b"\nslug: x\n---\nbody', 'a.en.md')).toBe('A: b');
    expect(titleFrom('---\ntitle: Plain\n---\n', 'a.en.md')).toBe('Plain');
  });

  it('throws, naming the file, when there is no title', () => {
    expect(() => titleFrom('---\nslug: x\n---\n', 'a.pt.md')).toThrow(/a\.pt\.md/);
    expect(() => titleFrom('no frontmatter', 'b.en.md')).toThrow(/b\.en\.md/);
  });

  it('reads every real article title in both locales', () => {
    for (const key of keys) {
      for (const locale of LOCALES) {
        expect(titleFrom(readFileSync(join(blogDir, `${key}.${locale}.md`), 'utf8'), key).length).toBeGreaterThan(0);
      }
    }
  });
});

// ---------------------------------------------------------------------------------------------------
// The visual base #820 consumes: one template, the QR optional, the safe zones shared.
// ---------------------------------------------------------------------------------------------------
const FONTS = { display: 'data:font/woff2;base64,AAAA', mono: 'data:font/woff2;base64,BBBB' };

/**
 * Rasterise the QR panel a frame's HTML carries (its light field and dark rects), box-averaged down by an
 * integer `factor`, and decode it.
 */
function decodeFrameQr(html, factor = 1) {
  const panel = /<div class="qr"><svg[^>]* width="(\d+)"[^>]*>([^]*?)<\/svg><\/div>/.exec(html);
  if (!panel) return null;
  const size = Number(panel[1]);
  const lum = new Uint8ClampedArray(size * size).fill(245);
  for (const [, x, y, w, h] of panel[2].matchAll(/<rect x="(\d+)" y="(\d+)" width="(\d+)" height="(\d+)"\/>/g)) {
    for (let yy = Number(y); yy < Number(y) + Number(h); yy += 1) lum.fill(10, yy * size + Number(x), yy * size + Number(x) + Number(w));
  }
  const small = Math.floor(size / factor);
  const out = new Uint8ClampedArray(small * small);
  for (let y = 0; y < small; y += 1) {
    for (let x = 0; x < small; x += 1) {
      let sum = 0;
      for (let dy = 0; dy < factor; dy += 1) {
        for (let dx = 0; dx < factor; dx += 1) sum += lum[(y * factor + dy) * size + x * factor + dx];
      }
      out[y * small + x] = sum / (factor * factor);
    }
  }
  const bitmap = new BinaryBitmap(new HybridBinarizer(new RGBLuminanceSource(out, small, small)));
  return new QRCodeReader().decode(bitmap, new Map([[DecodeHintType.TRY_HARDER, true]])).getText();
}

describe('storyFrameHtml — the title-only and video frame template, QR optional', () => {
  it('draws no QR layer at all when no payload is given', () => {
    const html = storyFrameHtml({ title: 'A title', locale: 'en', fonts: FONTS });
    expect(html).not.toContain('class="qr"');
    expect(html).not.toContain('.qr {');
    expect(decodeFrameQr(html)).toBeNull();
    // The control: the wordmark and the title are still drawn, so "no QR" is not "nothing at all".
    expect(html).toContain('tadeumendonca<span class="io">.io</span>');
    expect(html).toContain('id="t">A title</div>');
  });

  it('draws a QR that decodes to exactly the payload it was given, not a hard-wired Instagram tag', () => {
    const payload = 'https://tadeumendonca.io/blog/my-commitment?utm_source=youtube&utm_medium=video&utm_campaign=short';
    const html = storyFrameHtml({ title: 'A title', locale: 'pt', qrPayload: payload, fonts: FONTS });
    expect(decodeFrameQr(html)).toBe(payload);
    const story = storyPayload('my-commitment', 'en');
    expect(decodeFrameQr(storyFrameHtml({ title: 'A title', locale: 'pt', qrPayload: story, fonts: FONTS }))).toBe(story);
  });

  it('sets the document language to the frame locale, and refuses one it does not know', () => {
    expect(storyFrameHtml({ title: 'x', locale: 'pt', fonts: FONTS })).toContain('<html lang="pt">');
    expect(storyFrameHtml({ title: 'x', locale: 'en', fonts: FONTS })).toContain('<html lang="en">');
    expect(() => storyFrameHtml({ title: 'x', locale: 'fr', fonts: FONTS })).toThrow(/unknown locale "fr"/);
  });

  it('draws a background image only when one is given', () => {
    const bg = 'data:image/png;base64,CCCC';
    expect(storyFrameHtml({ title: 'x', locale: 'en', background: bg, fonts: FONTS })).toContain(`background-image:url('${bg}')`);
    expect(storyFrameHtml({ title: 'x', locale: 'en', fonts: FONTS })).not.toContain('background-image');
  });

  it('draws the figure band and its caption only when a figure is given (#820), and escapes the caption', () => {
    const figure = { src: 'data:image/jpeg;base64,DDDD', caption: 'AI & <cover>' };
    const html = storyFrameHtml({ title: 'x', locale: 'en', fonts: FONTS, figure });
    expect(html).toContain('<img class="fig" src="data:image/jpeg;base64,DDDD" alt="">');
    expect(html).toContain('<div class="cap" id="c">AI &#38; &#60;cover&#62;</div>');
    expect(html).toContain(`.fig { position:absolute; left:${LAYOUT.side}px; top:${FIGURE.top}px;`);
    const plain = storyFrameHtml({ title: 'x', locale: 'en', fonts: FONTS });
    expect(plain).not.toContain('class="fig"');
    expect(plain).not.toContain('.cap {');
    // The title box moves below the band: its top in the HTML is the layout's, not the plain frame's.
    const top = (h) => Number(/\.tbox \{ position:absolute; left:\d+px; top:(\d+)px;/.exec(h)[1]);
    expect(top(html)).toBe(storyLayout(null, { figure: true }).title.top);
    expect(top(plain)).toBe(storyLayout(null).title.top);
  });

  it('uses the fonts it is given and escapes the title', () => {
    const html = storyFrameHtml({ title: 'Tom & "Jerry" <b>', locale: 'en', fonts: FONTS });
    expect(html).toContain(`src:url('${FONTS.display}')`);
    expect(html).toContain(`src:url('${FONTS.mono}')`);
    expect(html).toContain('Tom &#38; &#34;Jerry&#34; &#60;b&#62;');
  });

  it('is the template the title-only card is drawn through — no second copy of the layout', () => {
    const gen = readFileSync(join(root, 'scripts', 'gen-story-cards.mjs'), 'utf8');
    const render = readFileSync(join(root, 'scripts', 'story-render.mjs'), 'utf8');
    expect(gen).toMatch(/drawStoryCard\(page, \{/);
    expect(render).toMatch(/renderStoryCard\(page, \{/);
    expect(render).toMatch(/storyFrameHtml\(\{ title, locale, qrPayload, qrEcl, fonts \}\)/);
    expect(`${gen}${render}`).not.toMatch(/<html|<style|position:absolute/);
  });
});

describe('the safe zones are shared constants, and every box sits inside them', () => {
  it('is the band between the two overlay insets', () => {
    expect(SAFE_ZONE).toEqual({ top: OVERLAY_INSET, bottom: STORY_HEIGHT - OVERLAY_INSET });
    expect(Object.isFrozen(SAFE_ZONE)).toBe(true);
  });

  const inside = (box, label) => {
    expect(box.top, `${label} top`).toBeGreaterThanOrEqual(SAFE_ZONE.top);
    expect(box.top + box.height, `${label} bottom`).toBeLessThanOrEqual(SAFE_ZONE.bottom);
    expect(box.height, `${label} height`).toBeGreaterThan(0);
    expect(box.left, `${label} left`).toBeGreaterThanOrEqual(0);
    expect(box.left + box.width, `${label} right`).toBeLessThanOrEqual(STORY_WIDTH);
  };

  for (const { key, locale, path } of titleCards) {
    it(`${path}: the wordmark, title, rule and QR boxes sit inside the safe zone`, () => {
      const payload = storyPayload(key, locale);
      const layout = storyLayout(qrGeometry(qrMatrix(payload, qrEclFor(payload)).length));
      expect(LAYOUT.wordmarkTop).toBeGreaterThanOrEqual(SAFE_ZONE.top);
      inside(layout.title, 'title');
      inside(layout.rule, 'rule');
      inside(layout.qr, 'qr');
      // The title box ends above the rule, and the rule above the QR: nothing overlaps.
      expect(layout.title.top + layout.title.height).toBeLessThan(layout.rule.top);
      expect(layout.rule.top + layout.rule.height).toBeLessThan(layout.qr.top);
    });
  }

  it('with a figure (#820), the figure, caption and title stack without overlap inside the safe zone', () => {
    const l = storyLayout(null, { figure: true });
    inside(l.figure, 'figure');
    inside(l.caption, 'caption');
    inside(l.title, 'title');
    expect(l.figure.top).toBeGreaterThan(LAYOUT.wordmarkTop + LAYOUT.wordmarkHeight);
    expect(l.figure.top + l.figure.height).toBeLessThan(l.caption.top);
    expect(l.caption.top + l.caption.height).toBeLessThan(l.title.top);
    expect(l.title.top + l.title.height).toBeLessThan(l.rule.top);
    expect(l.figure.width / l.figure.height).toBeCloseTo(16 / 9, 2);
    // A figure beside a full-size QR leaves no title box, so the pair is refused rather than drawn.
    expect(() => storyLayout(qrGeometry(53), { figure: true })).toThrow(/a figure and a QR cannot share one frame/);
    expect(storyLayout(null).figure).toBeNull();
    expect(storyLayout(null).caption).toBeNull();
  });

  it('without a QR, the title box grows into the space and still sits inside the safe zone', () => {
    const none = storyLayout(null);
    const withQr = storyLayout(qrGeometry(53));
    expect(none.qr).toBeNull();
    inside(none.title, 'title');
    inside(none.rule, 'rule');
    expect(none.title.height).toBeGreaterThan(withQr.title.height);
  });
});
