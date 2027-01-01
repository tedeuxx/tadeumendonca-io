// Layout C of the Story card (#933): the store's contract, the template, and the four committed cards read
// off their PNGs. Drawing in a real Chromium is the generator's and `e2e/owner-story.spec.mjs`.
/* global structuredClone -- a Node global the lint config does not list */
import { describe, expect, it } from 'vitest';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { PNG } from 'pngjs';

import { articleKeysIn } from './og-cards.mjs';
import {
  C_LAYOUT,
  C_QR_ECL_PREFERENCE,
  C_QR_MODULE_PX,
  C_STICKER_MIN_PX,
  C_TITLE_SIZES,
  assertStoryCards,
  isWholeSentences,
  layoutCFits,
  layoutCGeometry,
  layoutCHtml,
  missingStoryFields,
} from './story-card-c.mjs';
import {
  LAYOUT,
  LOCALES,
  QR_QUIET_MODULES,
  SAFE_ZONE,
  STORY_WIDTH,
  TITLE_MAX_LINES,
  parseStoryArgs,
  qrMatrix,
  storyFrameHtml,
  storyPayload,
} from './story-cards.mjs';
import { decodeScaled } from './story-decode.mjs';
import { STORY_CARDS, STORY_SCAN_LINE } from '../src/data/storyCards.ts';

const root = resolve(import.meta.dirname, '..');
const blogDir = join(root, 'src', 'content', 'blog');
const keys = articleKeysIn(blogDir);
const contract = {
  articleKeys: keys,
  readEdition: (key, locale) => readFileSync(join(blogDir, `${key}.${locale}.md`), 'utf8'),
  hasAsset: (publicPath) => existsSync(join(root, 'public', publicPath)),
};
const BUILD = 'build-your-first-ai-app';
const AI = 'ai-answers-in-seconds-you-dont-have-to';

describe('the layout C store', () => {
  // The two entries, pinned as literals: the words are the ones settled on the Issue.
  it('holds exactly the two articles, with their words and illustrations', () => {
    expect(STORY_SCAN_LINE).toEqual({ pt: 'Escaneie pra ver mais →', en: 'Scan to see more →' });
    expect(STORY_CARDS).toEqual({
      [BUILD]: {
        illustration: {
          src: {
            pt: '/illustrations/build-your-first-ai-app-cover.pt.jpg',
            en: '/illustrations/build-your-first-ai-app-cover.en.jpg',
          },
          position: '50% 12.5%',
          caption: { pt: 'Ilustração com dados fictícios', en: 'Illustration with fictional data' },
        },
        teasers: [
          { pt: 'Cada um mostra um pedaço. Nenhum mostra o todo.', en: 'Each one shows a piece. None shows the whole.' },
          {
            pt: 'Hoje tem um app de investimentos no meu celular que não está em loja nenhuma.',
            en: 'Today there is an investment app on my phone that sits in no app store.',
          },
        ],
        call: { pt: 'Abra o app de exemplo e copie o prompt.', en: 'Open the sample app and copy the prompt.' },
      },
      [AI]: {
        illustration: {
          src: {
            pt: '/illustrations/ai-answers-in-seconds-workstation.jpg',
            en: '/illustrations/ai-answers-in-seconds-workstation.jpg',
          },
          position: '50% 50%',
          caption: { pt: 'Ilustração gerada por IA', en: 'AI-generated illustration' },
        },
        teasers: [
          {
            pt: 'O verdadeiro problema de gestão de tempo não está na minha agenda.',
            en: 'The real time-management problem is not my calendar.',
          },
          {
            pt: 'As palavras voltam mais rápido do que o meu corpo consegue perceber o que aconteceu com elas.',
            en: 'Words come back faster than my body can notice what happened to them.',
          },
        ],
        call: { pt: 'Dois experimentos para levar com você.', en: 'Two experiments to take with you.' },
      },
    });
  });

  it('passes its contract against the real articles and images', () => {
    expect(() => assertStoryCards(STORY_CARDS, contract)).not.toThrow();
  });

  const withEntry = (change) => {
    const entry = structuredClone(STORY_CARDS[BUILD]);
    change(entry);
    return { [BUILD]: entry };
  };

  it.each([
    ['one word changed', (e) => (e.teasers[0].en = 'Each one shows a part. None shows the whole.')],
    ['a sentence cut at its start', (e) => (e.teasers[1].pt = 'tem um app de investimentos no meu celular que não está em loja nenhuma.')],
    ['a sentence cut at its end', (e) => (e.teasers[0].pt = 'Cada um mostra um pedaço. Nenhum mostra')],
    ['the other edition’s sentence', (e) => (e.teasers[0].pt = e.teasers[0].en)],
  ])('refuses a teaser with %s', (_why, change) => {
    expect(() => assertStoryCards(withEntry(change), contract)).toThrow(/not whole sentences copied exactly/);
  });

  it('refuses a teaser that only the frontmatter holds', () => {
    const readEdition = () => '---\nexcerpt: "Only here. Nowhere else."\n---\nThe body.\n';
    const entries = withEntry((e) => {
      for (const teaser of e.teasers) for (const locale of LOCALES) teaser[locale] = 'Nowhere else.';
    });
    expect(() => assertStoryCards(entries, { ...contract, readEdition })).toThrow(/not whole sentences/);
  });

  it.each([
    ['illustration.src.pt', (e) => delete e.illustration.src.pt],
    ['illustration.caption.en', (e) => (e.illustration.caption.en = '  ')],
    ['illustration.position', (e) => delete e.illustration.position],
    ['teasers (two)', (e) => e.teasers.pop()],
    ['teasers[1].pt', (e) => delete e.teasers[1].pt],
    ['call.en', (e) => delete e.call.en],
  ])('refuses a partial entry, naming %s', (field, change) => {
    expect(() => assertStoryCards(withEntry(change), contract)).toThrow(`is partial, missing ${field}`);
  });

  it('names every field of an empty entry', () => {
    expect(missingStoryFields({})).toHaveLength(8);
  });

  it('refuses an unknown key and an image that is not there', () => {
    expect(() => assertStoryCards({ nope: STORY_CARDS[BUILD] }, contract)).toThrow(/"nope" is not a published article/);
    expect(() => assertStoryCards(STORY_CARDS, { ...contract, hasAsset: () => false })).toThrow(/has no image at/);
  });

  it('is checked by the generator before it draws or deletes any card', () => {
    const gen = readFileSync(join(root, 'scripts', 'gen-story-cards.mjs'), 'utf8');
    const check = gen.indexOf('assertStoryCards(STORY_CARDS');
    expect(check).toBeGreaterThan(-1);
    expect(check).toBeLessThan(gen.indexOf('drawStoryCard(page'));
    expect(gen.indexOf('drawStoryCard(page')).toBeLessThan(gen.indexOf('rmSync(join(outDir'));
  });
});

describe('isWholeSentences', () => {
  const body = 'First one. Second one? "Quoted." Third.\n\nAlone on a line.';
  it('accepts sentences from the start of a line or after another sentence', () => {
    for (const passage of ['First one.', 'Second one?', 'First one. Second one?', 'Third.', 'Alone on a line.']) {
      expect(isWholeSentences(body, passage), passage).toBe(true);
    }
  });

  it('refuses a fragment, an empty text and a passage that is not there', () => {
    for (const passage of ['one.', 'First one', 'Second', '', 'Fourth.']) {
      expect(isWholeSentences(body, passage), passage).toBe(false);
    }
  });

  it('keeps looking after a first match that is not a sentence', () => {
    expect(isWholeSentences('Not one. Yes. one.', 'one.')).toBe(true);
  });
});

const FONTS = { display: 'data:font/woff2;base64,AAAA', mono: 'data:font/woff2;base64,BBBB' };
const frame = (over = {}) =>
  layoutCHtml({
    title: 'A & title',
    locale: 'en',
    entry: STORY_CARDS[BUILD],
    scanLine: STORY_SCAN_LINE,
    illustrationSrc: 'data:image/jpeg;base64,CCCC',
    qrPayload: storyPayload(BUILD, 'en'),
    qrEcl: 'M',
    fonts: FONTS,
    ...over,
  });

describe('layoutCHtml', () => {
  it('sets, in order, wordmark, illustration, caption, title, two teasers, scan line, call and QR', () => {
    const body = frame().split('<body>')[1];
    const order = [
      'class="wm"',
      'class="fig" src="data:image/jpeg;base64,CCCC"',
      'Illustration with fictional data',
      'A &#38; title',
      '“Each one shows a piece. None shows the whole.”',
      '“Today there is an investment app on my phone that sits in no app store.”',
      'Scan to see more <svg class="arrow"',
      'Open the sample app and copy the prompt.',
      'class="qr"',
    ].map((part) => body.indexOf(part));
    expect(order).not.toContain(-1);
    expect(order).toEqual([...order].sort((a, b) => a - b));
    expect(body).not.toContain('→');
  });

  it('keeps a scan line without an arrow as it is, and refuses an unknown locale', () => {
    expect(frame({ scanLine: { en: 'Scan me' } })).toContain('data-fit>Scan me</div>');
    expect(() => frame({ locale: 'fr' })).toThrow(/unknown locale "fr"/);
  });

  it('draws the QR at 6px a module, against the right margin and on the lower safe edge', () => {
    const geometry = layoutCGeometry(49);
    expect(geometry).toEqual({ moduleSize: 6, size: 342, left: STORY_WIDTH - LAYOUT.side - 342, top: SAFE_ZONE.bottom - 342 });
    expect([...C_QR_ECL_PREFERENCE]).toEqual(['M', 'Q', 'H']);
    expect([...C_TITLE_SIZES]).toEqual([64, 56, 48]);
  });
});

describe('layoutCFits', () => {
  const geometry = layoutCGeometry(49);
  const ok = {
    overflowX: false,
    titleLines: TITLE_MAX_LINES,
    flowBottom: geometry.top - C_LAYOUT.rowGap,
    callBottom: SAFE_ZONE.bottom - C_STICKER_MIN_PX,
  };
  it('accepts a page exactly at its limits', () => expect(layoutCFits(ok, geometry)).toBe(true));
  it.each([
    ['overflowX', true],
    ['titleLines', TITLE_MAX_LINES + 1],
    ['flowBottom', ok.flowBottom + 1],
    ['callBottom', ok.callBottom + 1],
  ])('refuses %s past its limit', (field, value) => {
    expect(layoutCFits({ ...ok, [field]: value }, geometry)).toBe(false);
  });
});

describe('the committed layout C cards, read off the PNG', () => {
  const rgbHex = (png, x, y) => {
    const i = (y * png.width + x) * 4;
    return `#${[0, 1, 2].map((c) => png.data[i + c].toString(16).padStart(2, '0').toUpperCase()).join('')}`;
  };
  for (const key of Object.keys(STORY_CARDS)) {
    for (const locale of LOCALES) {
      const label = `${key}.${locale}`;
      const read = () => PNG.sync.read(readFileSync(join(root, 'public', 'story', `${label}.png`)));

      it(`${label}: decodes at 100%, 50% and 33%`, { timeout: 30_000 }, () => {
        const png = read();
        for (const factor of [1, 2, 3]) expect(decodeScaled(png, factor), `1/${factor}`).toBe(storyPayload(key, locale));
      });

      it(`${label}: the QR is a level M, Q or H matrix drawn exactly at ${C_QR_MODULE_PX}px a module`, () => {
        const png = read();
        const drawnAs = (ecl) => {
          const matrix = qrMatrix(storyPayload(key, locale), ecl);
          const g = layoutCGeometry(matrix.length);
          for (let y = 0; y < g.size; y += 1) {
            const row = matrix[Math.floor(y / g.moduleSize) - QR_QUIET_MODULES];
            for (let x = 0; x < g.size; x += 1) {
              const want = row?.[Math.floor(x / g.moduleSize) - QR_QUIET_MODULES] ? '#0A0A0A' : '#F5F4EF';
              if (rgbHex(png, g.left + x, g.top + y) !== want) return false;
            }
          }
          return true;
        };
        expect(C_QR_ECL_PREFERENCE.filter(drawnAs)).toHaveLength(1);
        expect(drawnAs('L')).toBe(false);
      });

      it(`${label}: below the call and left of the QR, at least ${C_STICKER_MIN_PX}px are empty`, () => {
        const png = read();
        // The QR's left edge, found in the picture: the first light pixel of the last row of the safe zone.
        let qrLeft = 0;
        while (rgbHex(png, qrLeft, SAFE_ZONE.bottom - 1) !== '#F5F4EF') qrLeft += 1;
        const empty = (y) => {
          for (let x = 0; x < qrLeft; x += 1) if (rgbHex(png, x, y) !== '#0A0A0A') return false;
          return true;
        };
        let rows = 0;
        while (empty(SAFE_ZONE.bottom - 1 - rows)) rows += 1;
        expect(rows).toBeGreaterThanOrEqual(C_STICKER_MIN_PX);
      });
    }
  }

  it("leaves the owner's card of these articles without a 12px level: it is read off the drawn card", () => {
    for (const key of Object.keys(STORY_CARDS)) {
      for (const locale of LOCALES) expect(parseStoryArgs(['--owner', key, locale], keys).qrEcl).toBeNull();
    }
  });
});

// #820 — layout C has its own template, so the video frames are what they were. The hashes were taken from
// `main` at aff3919, before this change, over these four frame specs. A deliberate change of the frame
// template updates them.
describe('the video frames are unchanged by layout C', () => {
  const qrPayload = 'https://tadeumendonca.io/blog/my-commitment?utm_source=youtube&utm_medium=social&utm_campaign=author-post';
  it.each([
    [
      'opening',
      { title: 'A title', locale: 'en', figure: { src: 'data:image/jpeg;base64,CCCC', caption: 'A caption' } },
      '0f34eea9eef9f9174085b651d233c89be3498a825b2b75f81fe6f97d9cfd2f12',
    ],
    ['beat', { title: 'A section', locale: 'pt' }, '5555a40b7fa746382ee79a87f99eba5b1bf1abdfeb158dffb4fe9b64537bf3e1'],
    ['closing', { title: 'A title', locale: 'en', qrPayload }, '6d0f1d5c7bba2cae274de31b70a4817e93af325d8bcc5d93cf92b0ffd0cf1f63'],
    [
      'narrated closing',
      { title: 'A title', locale: 'pt', qrPayload, voiceLabel: 'Voz gerada por IA' },
      '52e99391173e2ce52dd955dad80c23363956170ea9474562097594f9c872bc49',
    ],
  ])('%s frame', (_name, spec, hash) => {
    expect(createHash('sha256').update(storyFrameHtml({ ...spec, fonts: FONTS })).digest('hex')).toBe(hash);
  });
});
