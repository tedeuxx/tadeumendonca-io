import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { URL } from 'node:url';

import {
  BEAT_FRAMES,
  CLOSING_FRAMES,
  FPS,
  MAX_SECONDS,
  MIN_BEAT_FRAMES,
  MIN_SECONDS,
  OPENING_FRAMES,
  PLATFORM_SOURCE,
  VIDEO_PLATFORMS,
  assertDuration,
  concatList,
  durationOf,
  editionText,
  ffmpegArgs,
  localeUrlFor,
  parseArgs,
  plainHeading,
  renders,
  requireFfmpeg,
  timeline,
  videoPath,
  videoPayload,
  videoTexts,
} from './video.mjs';
import { SITE_URL, buildBlogEditions, localizedRoutes, neutralArticleRouteFor } from './routes.mjs';
import { AUTHOR_CAMPAIGN, SHARE_MEDIUM } from '../src/lib/utm';

const root = resolve(import.meta.dirname, '..');
const blogDir = join(root, 'src', 'content', 'blog');

// A fixture article: two editions whose words share nothing, so any leak across locales is visible.
const FIXTURE = {
  'fx.pt.md': '---\ntitle: "Título em português"\nslug: titulo\n---\n\nIntro.\n\n## Primeira seção\n\nTexto.\n\n## Segunda **seção**\n',
  'fx.en.md': '---\ntitle: "English title"\nslug: english\n---\n\nIntro.\n\n## First section\n\nText.\n\n## Second `section`\n',
};
const readFixture = (name) => {
  if (!(name in FIXTURE)) throw new Error(`no fixture ${name}`);
  return FIXTURE[name];
};

describe('text extraction — every on-screen word comes from the article', () => {
  it('reads the title and the `## ` headings of an edition, in order, as they are seen', () => {
    expect(editionText(FIXTURE['fx.pt.md'], 'fx.pt.md')).toEqual({
      title: 'Título em português',
      headings: ['Primeira seção', 'Segunda seção'],
    });
  });

  it('reduces inline markdown in a heading to its text', () => {
    expect(plainHeading('Second `section`')).toBe('Second section');
    expect(plainHeading('A **bold** and *em* claim')).toBe('A bold and em claim');
    expect(plainHeading('See [the record](/docs/x) now')).toBe('See the record now');
    expect(plainHeading('_lead_ and  tail_')).toBe('lead and tail');
    expect(plainHeading('snake_case_word stays')).toBe('snake_case_word stays');
  });

  it('drops a heading left empty once its markdown is gone', () => {
    expect(editionText('---\ntitle: T\n---\n## **\n## Real\n', 'x.md').headings).toEqual(['Real']);
  });

  it('refuses a held edition, and an edition without a title', () => {
    expect(() => editionText('---\ntitle: T\ndraft: true\n---\n## A\n', 'h.pt.md')).toThrow(/h\.pt\.md is held/);
    expect(() => editionText('---\nslug: s\n---\n## A\n', 'n.en.md')).toThrow(/n\.en\.md has no `title:`/);
  });
});

describe('the per-locale split — each locale reads only its own file', () => {
  it('builds the pt text from the .pt.md and the en text from the .en.md', () => {
    const texts = videoTexts('fx', readFixture);
    expect(texts.pt).toEqual({ title: 'Título em português', headings: ['Primeira seção', 'Segunda seção'] });
    expect(texts.en).toEqual({ title: 'English title', headings: ['First section', 'Second section'] });
  });

  it('never puts a word of one locale into the other on a real article', () => {
    const read = (name) => readFileSync(join(blogDir, name), 'utf8');
    const texts = videoTexts('ai-answers-in-seconds-you-dont-have-to', read);
    const words = (t) => [t.title, ...t.headings];
    for (const w of words(texts.pt)) expect(words(texts.en)).not.toContain(w);
    // The control: each side matches its own file's title, so "disjoint" is not "both empty".
    expect(texts.pt.title).toBe('A IA responde em segundos. Você não precisa.');
    expect(texts.en.title).toBe('AI answers in seconds. You don’t have to.');
    expect(texts.pt.headings.length).toBeGreaterThan(0);
  });

  it('refuses a key whose edition is missing', () => {
    expect(() => videoTexts('nope', readFixture)).toThrow(/no fixture nope\.pt\.md/);
  });
});

describe('timeline — 30 to 45 seconds, whole frames', () => {
  const total = (scenes) => scenes.reduce((a, s) => a + s.frames, 0);

  it('opens on the title, holds one beat per heading in order, and closes on the title', () => {
    const scenes = timeline({ title: 'T', headings: ['a', 'b', 'c', 'd', 'e'] });
    expect(scenes.map((s) => s.kind)).toEqual(['opening', 'beat', 'beat', 'beat', 'beat', 'beat', 'closing']);
    expect(scenes.map((s) => s.text)).toEqual(['T', 'a', 'b', 'c', 'd', 'e', 'T']);
    // Five headings sit inside the bounds at the defaults, so nothing is stretched or squeezed.
    expect(scenes.map((s) => s.frames)).toEqual([OPENING_FRAMES, ...new Array(5).fill(BEAT_FRAMES), CLOSING_FRAMES]);
    expect(durationOf(scenes)).toBe(34);
  });

  it('stretches the beats of a short article up to the 30 s floor', () => {
    const scenes = timeline({ title: 'T', headings: ['a', 'b', 'c'] });
    expect(total(scenes)).toBe(MIN_SECONDS * FPS);
    expect(scenes[0].frames).toBe(OPENING_FRAMES);
    expect(scenes.at(-1).frames).toBe(CLOSING_FRAMES);
    for (const s of scenes.filter((x) => x.kind === 'beat')) expect(s.frames).toBeGreaterThan(BEAT_FRAMES);
  });

  it('stretches the opening and closing when there are no headings at all', () => {
    const scenes = timeline({ title: 'T', headings: [] });
    expect(scenes.map((s) => s.kind)).toEqual(['opening', 'closing']);
    expect(total(scenes)).toBe(MIN_SECONDS * FPS);
  });

  it('squeezes the beats of a long article down to the 45 s ceiling, the remainder in whole frames', () => {
    const scenes = timeline({ title: 'T', headings: new Array(9).fill('h') });
    expect(total(scenes)).toBe(MAX_SECONDS * FPS);
    const beats = scenes.filter((x) => x.kind === 'beat').map((s) => s.frames);
    expect(Math.max(...beats) - Math.min(...beats)).toBeLessThanOrEqual(1);
    for (const f of beats) expect(Number.isInteger(f)).toBe(true);
  });

  it('refuses an article with too many headings to read inside 45 s', () => {
    const max = Math.floor((MAX_SECONDS * FPS - OPENING_FRAMES - CLOSING_FRAMES) / MIN_BEAT_FRAMES);
    expect(() => timeline({ title: 'Long', headings: new Array(max).fill('h') })).not.toThrow();
    expect(() => timeline({ title: 'Long', headings: new Array(max + 1).fill('h') })).toThrow(/cannot each be held 2s.*"Long"/);
  });

  it('assertDuration refuses anything outside 30–45 s and passes the bounds themselves', () => {
    expect(assertDuration([{ frames: MIN_SECONDS * FPS }])).toBe(30);
    expect(assertDuration([{ frames: MAX_SECONDS * FPS }])).toBe(45);
    expect(() => assertDuration([{ frames: MIN_SECONDS * FPS - 1 }])).toThrow(/outside the 30–45s/);
    expect(() => assertDuration([{ frames: MAX_SECONDS * FPS + 1 }])).toThrow(/outside the 30–45s/);
  });

  it('every published article fits, in both locales', () => {
    const read = (name) => readFileSync(join(blogDir, name), 'utf8');
    for (const key of buildBlogEditions(readdirSync(blogDir), read).keys()) {
      for (const t of Object.values(videoTexts(key, read))) {
        const s = durationOf(timeline(t));
        expect(s).toBeGreaterThanOrEqual(MIN_SECONDS);
        expect(s).toBeLessThanOrEqual(MAX_SECONDS);
      }
    }
  });
});

describe('the QR payload per platform — derived, and differing only in source and URI', () => {
  const key = 'ai-answers-in-seconds-you-dont-have-to';
  const read = (name) => readFileSync(join(blogDir, name), 'utf8');
  const pair = buildBlogEditions(readdirSync(blogDir), read).get(key);
  const routes = localizedRoutes();
  const neutralUrl = `${SITE_URL}${neutralArticleRouteFor(key)}`;
  const localeUrls = { pt: localeUrlFor(routes, SITE_URL, 'pt', pair.pt), en: localeUrlFor(routes, SITE_URL, 'en', pair.en) };
  const payloads = renders().map((r) => ({ ...r, url: new URL(videoPayload({ ...r, neutralUrl, localeUrls })) }));

  it('renders six videos: three platforms by two locales', () => {
    expect(renders()).toHaveLength(6);
    expect(new Set(renders().map((r) => `${r.platform}.${r.locale}`)).size).toBe(6);
    expect(VIDEO_PLATFORMS).toEqual(['linkedin', 'x', 'youtube']);
  });

  it('the six payloads differ only in source and URI', () => {
    for (const { url } of payloads) {
      expect([...url.searchParams.keys()].sort()).toEqual(['utm_campaign', 'utm_medium', 'utm_source']);
      expect(url.searchParams.get('utm_medium')).toBe(SHARE_MEDIUM);
      expect(url.searchParams.get('utm_campaign')).toBe(AUTHOR_CAMPAIGN);
    }
    const shape = new Set(payloads.map(({ url }) => `${url.origin}?${url.searchParams.get('utm_medium')}&${url.searchParams.get('utm_campaign')}`));
    expect(shape.size).toBe(1);
  });

  it('LinkedIn and X encode the neutral address; YouTube the address in the video language', () => {
    for (const { platform, locale, url } of payloads) {
      expect(url.searchParams.get('utm_source')).toBe(PLATFORM_SOURCE[platform]);
      const base = `${url.origin}${url.pathname}`;
      expect(base).toBe(platform === 'youtube' ? localeUrls[locale] : neutralUrl);
    }
    expect(localeUrls.pt).toBe(`${SITE_URL}/pt/blog/${pair.pt}`);
    expect(localeUrls.en).not.toBe(localeUrls.pt);
    expect(PLATFORM_SOURCE).toEqual({ linkedin: 'linkedin', x: 'x', youtube: 'youtube' });
  });

  it('never carries the Story card’s Instagram tag', () => {
    for (const { url } of payloads) {
      expect(url.searchParams.get('utm_source')).not.toBe('instagram');
      expect(url.searchParams.get('utm_campaign')).not.toBe('story-card');
    }
  });

  it('refuses an unknown platform or locale, and a missing URL', () => {
    expect(() => videoPayload({ platform: 'tiktok', locale: 'pt', neutralUrl, localeUrls })).toThrow(/unknown platform "tiktok"/);
    expect(() => videoPayload({ platform: 'x', locale: 'fr', neutralUrl, localeUrls })).toThrow(/unknown locale "fr"/);
    expect(() => videoPayload({ platform: 'youtube', locale: 'pt', neutralUrl, localeUrls: {} })).toThrow(/no pt URL/);
    expect(() => videoPayload({ platform: 'x', locale: 'pt', neutralUrl: '', localeUrls })).toThrow(/no neutral URL/);
  });

  it('localeUrlFor refuses a URL the prerender does not snapshot', () => {
    expect(() => localeUrlFor(routes, SITE_URL, 'pt', pair.en)).toThrow(/is not a prerendered route/);
  });
});

describe('output, encoding and the CLI', () => {
  it('names each file <out>/<key>/<platform>.<locale>.mp4', () => {
    expect(videoPath('/o', 'k', 'x', 'pt')).toBe(join('/o', 'k', 'x.pt.mp4'));
  });

  it('the output root is gitignored', () => {
    const gitignore = readFileSync(join(root, '..', '..', '.gitignore'), 'utf8');
    expect(gitignore.split('\n')).toContain('dist-video/');
  });

  it('builds the concat list with each still held for its scene, the last repeated', () => {
    const list = concatList([
      { file: '/a/1.png', frames: 180 },
      { file: "/a/it's.png", frames: 45 },
    ]);
    expect(list).toBe(
      "file '/a/1.png'\nduration 6.000000\nfile '/a/it'\\''s.png'\nduration 1.500000\nfile '/a/it'\\''s.png'\n",
    );
    expect(concatList([])).toBe('\n');
  });

  it('asks ffmpeg for H.264 yuv420p at the timeline’s exact frame count, and no audio stream', () => {
    const args = ffmpegArgs({ listFile: 'l.txt', outFile: 'o.mp4', frames: 1020 });
    expect(args).toContain('-an');
    expect(args.slice(args.indexOf('-frames:v'), args.indexOf('-frames:v') + 2)).toEqual(['-frames:v', '1020']);
    expect(args.slice(args.indexOf('-c:v'), args.indexOf('-c:v') + 2)).toEqual(['-c:v', 'libx264']);
    expect(args[args.indexOf('-vf') + 1]).toBe(`fps=${FPS},format=yuv420p`);
    expect(args.at(-1)).toBe('o.mp4');
    expect(args).not.toContain('-c:a');
  });

  it('fails with an install hint when ffmpeg is absent or broken, and returns its version line otherwise', () => {
    const missing = () => ({ error: new Error('ENOENT'), status: null });
    const broken = () => ({ status: 1, stdout: '' });
    const ok = () => ({ status: 0, stdout: 'ffmpeg version 8.1\nbuilt with clang\n' });
    expect(() => requireFfmpeg(missing)).toThrow(/ffmpeg was not found \(tried "ffmpeg"\).*brew install ffmpeg/);
    expect(() => requireFfmpeg(broken, '/x/ffmpeg')).toThrow(/tried "\/x\/ffmpeg"/);
    expect(requireFfmpeg(ok)).toBe('ffmpeg version 8.1');
  });

  it('parses a key and an optional output directory, and refuses anything else', () => {
    expect(parseArgs(['k'])).toEqual({ key: 'k', out: null });
    expect(parseArgs(['k', '--out', '/tmp/x'])).toEqual({ key: 'k', out: '/tmp/x' });
    expect(parseArgs(['--out=/tmp/y', 'k'])).toEqual({ key: 'k', out: '/tmp/y' });
    expect(() => parseArgs([])).toThrow(/usage: npm --prefix apps\/fed run gen-video/);
    expect(() => parseArgs(['a', 'b'])).toThrow(/usage/);
    expect(() => parseArgs(['k', '--out'])).toThrow(/--out needs a directory/);
    expect(() => parseArgs(['k', '--out='])).toThrow(/--out needs a directory/);
    expect(() => parseArgs(['k', '--platform', 'x'])).toThrow(/unknown option "--platform"/);
  });
});

describe('not wired into the build, and no CI gate', () => {
  it('no build script and no workflow runs gen-video', () => {
    const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
    expect(pkg.scripts['gen-video']).toBe('node scripts/gen-video.mjs');
    for (const [name, cmd] of Object.entries(pkg.scripts)) {
      if (name !== 'gen-video') expect(cmd, name).not.toMatch(/gen-video(?!-thumbs)/);
    }
    const wfDir = join(root, '..', '..', '.github', 'workflows');
    for (const f of readdirSync(wfDir)) {
      expect(readFileSync(join(wfDir, f), 'utf8'), f).not.toMatch(/gen-video(?!-thumbs)|gen-video\.mjs/);
    }
  });
});
