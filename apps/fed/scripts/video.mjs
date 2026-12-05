// The pure half of the short-video generator (#820): which words go on screen in each locale, how long
// each scene is held, which URL each platform's QR encodes, where the files go, and how ffmpeg is asked
// to assemble them. `gen-video.mjs` drives the browser and the encoder; every DECISION is here, where a
// test reaches it without either (the split `story-cards.mjs` / `gen-story-cards.mjs` already uses).
//
// What a video carries, and nothing else (the owner's rulings and the leads' intake on #820):
// - the visual base is the vertical Story card's frame (#662), drawn through `storyFrameHtml`;
// - the first frame is the article's cover with its AI-generated mark (#710), or, for an article without
//   a cover, the Story card's title frame;
// - every on-screen word is already published in THAT locale's article: its title and its `## ` section
//   headings, read from the locale's own file. No copy is written for the format;
// - the closing frame carries a QR per platform, tagged with that platform's source and the
//   `author-post` campaign (owner ruling, 2026-11-20): the neutral address for LinkedIn and X, the
//   per-language address for YouTube. Built through `utm.ts`, never retyped;
// - no audio track at all (narration is #821), and nothing is posted.
import { join } from 'node:path';

import { LOCALES } from './og-cards.mjs';
import { titleFrom } from './story-cards.mjs';
import { parseArticle } from './gen-distribution.mjs';
import { withShareUtm, AUTHOR_CAMPAIGN, YOUTUBE_SOURCE } from '../src/lib/utm.ts';

export { LOCALES };

/** The article's `##` section headings, in order: one scene each. Moved here from `gen-distribution.mjs`
 *  when #818 stopped scaffolding headings into the drafts, which left the video its only consumer. */
export function sectionHeadings(body) {
  return [...body.matchAll(/^##\s+(.+?)\s*$/gm)].map((m) => m[1]);
}

/** The platforms a piece is rendered for, in output order (ADR-0005, the 2026-12-05 amendment). */
export const VIDEO_PLATFORMS = ['linkedin', 'x', 'youtube'];

/** The UTM source each platform's QR carries. `linkedin` and `x` are `ShareSource` values; `youtube` is the author-only source (#817). */
export const PLATFORM_SOURCE = Object.freeze({ linkedin: 'linkedin', x: 'x', youtube: YOUTUBE_SOURCE });

/** Frames per second of the encoded file. Every scene length is a whole number of frames. */
export const FPS = 30;

/** The owner's ruling on #820: the rendered video lasts 30 to 45 seconds. */
export const MIN_SECONDS = 30;
export const MAX_SECONDS = 45;

/** Default scene lengths, in frames, before the total is brought inside the bounds. */
export const OPENING_FRAMES = 6 * FPS;
export const BEAT_FRAMES = 4 * FPS;
export const CLOSING_FRAMES = 8 * FPS;
/** The shortest a section beat may be held and still be read: below this the generator refuses. */
export const MIN_BEAT_FRAMES = 2 * FPS;

/**
 * A heading as it is SEEN, not as it is written: inline markdown (emphasis, code, links) is reduced to
 * its text. The words stay the article's own.
 */
export function plainHeading(heading) {
  return heading
    .replaceAll(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replaceAll(/[*`]/g, '')
    .replaceAll(/(^|\s)_+|_+(\s|$)/g, '$1$2')
    .replaceAll(/\s+/g, ' ')
    .trim();
}

/**
 * The on-screen text of one edition: `{ title, headings }`, from that edition's own file.
 * Throws on a held edition: a held article has no public address for its QR, and a video of it would
 * publish what the hold withholds (ADR-0005, *A held article is isolated, not private*).
 */
export function editionText(raw, label) {
  const { frontmatter, body } = parseArticle(raw);
  if (frontmatter.draft === true) {
    throw new Error(`${label} is held (draft: true) — a held article gets no video`);
  }
  const title = titleFrom(raw, label);
  const headings = sectionHeadings(body).map(plainHeading).filter((h) => h !== '');
  return { title, headings };
}

/**
 * The PER-LOCALE SPLIT: each locale's text read from `<key>.<locale>.md` and nothing else, so a
 * Portuguese word can never reach the English video. `readFile(name)` returns the file's text.
 */
export function videoTexts(key, readFile) {
  return Object.fromEntries(
    LOCALES.map((locale) => {
      const label = `${key}.${locale}.md`;
      return [locale, editionText(readFile(label), label)];
    }),
  );
}

/**
 * The scenes of one video, in order: `opening` (the cover, or the title frame), one `beat` per section
 * heading, and `closing` (the title and the QR). Each scene carries its length in frames.
 *
 * The total is brought inside [MIN_SECONDS, MAX_SECONDS]: a short article stretches its beats (or, with
 * no headings, its opening and closing), a long one compresses its beats. A beat that would fall under
 * MIN_BEAT_FRAMES throws instead of flashing past unread.
 */
export function timeline({ title, headings }) {
  const minFrames = MIN_SECONDS * FPS;
  const maxFrames = MAX_SECONDS * FPS;
  let opening = OPENING_FRAMES;
  let closing = CLOSING_FRAMES;
  let beats = headings.map(() => BEAT_FRAMES);
  const fixed = opening + closing;
  const total = () => opening + closing + beats.reduce((a, b) => a + b, 0);

  if (total() < minFrames) {
    const missing = minFrames - total();
    if (beats.length > 0) {
      beats = spread(beats.length * BEAT_FRAMES + missing, beats.length);
    } else {
      opening += Math.floor(missing / 2);
      closing += missing - Math.floor(missing / 2);
    }
  } else if (total() > maxFrames) {
    beats = spread(maxFrames - fixed, beats.length);
    if (beats[beats.length - 1] < MIN_BEAT_FRAMES) {
      throw new Error(
        `video: ${headings.length} section headings cannot each be held ${MIN_BEAT_FRAMES / FPS}s inside ` +
          `${MAX_SECONDS}s — "${title}"`,
      );
    }
  }

  const scenes = [
    { kind: 'opening', text: title, frames: opening },
    ...headings.map((text, i) => ({ kind: 'beat', text, frames: beats[i] })),
    { kind: 'closing', text: title, frames: closing },
  ];
  assertDuration(scenes);
  return scenes;
}

/** `frames` split over `n` scenes in whole frames, the remainder given to the first ones. */
function spread(frames, n) {
  const base = Math.floor(frames / n);
  const rest = frames - base * n;
  return Array.from({ length: n }, (_, i) => base + (i < rest ? 1 : 0));
}

/** Seconds of a scene list. */
export const durationOf = (scenes) => scenes.reduce((a, s) => a + s.frames, 0) / FPS;

/** Throws when a scene list runs outside the owner's 30–45 s. */
export function assertDuration(scenes) {
  const seconds = durationOf(scenes);
  if (seconds < MIN_SECONDS || seconds > MAX_SECONDS) {
    throw new Error(`video: ${seconds}s is outside the ${MIN_SECONDS}–${MAX_SECONDS}s the owner ruled`);
  }
  return seconds;
}

/**
 * The URL a platform's QR encodes — DERIVED, never typed.
 * - LinkedIn and X: the neutral share address (their posts carry it; ADR-0005, 2026-12-05 amendment);
 * - YouTube: the address in the video's own language (a Short carries the per-language URL).
 * All three tagged with the platform's source and `author-post`, so a scan is attributed to the author's
 * post on that platform and never to a reader's share or to Instagram.
 */
export function videoPayload({ platform, locale, neutralUrl, localeUrls }) {
  if (!VIDEO_PLATFORMS.includes(platform)) throw new Error(`video: unknown platform "${platform}"`);
  if (!LOCALES.includes(locale)) throw new Error(`video: unknown locale "${locale}"`);
  const url = platform === 'youtube' ? localeUrls[locale] : neutralUrl;
  if (!url) throw new Error(`video: no ${platform === 'youtube' ? locale : 'neutral'} URL to encode`);
  return withShareUtm(url, PLATFORM_SOURCE[platform], AUTHOR_CAMPAIGN);
}

/** Every render of one piece, as `{ platform, locale }`: three platforms × two locales. */
export const renders = () => VIDEO_PLATFORMS.flatMap((platform) => LOCALES.map((locale) => ({ platform, locale })));

/**
 * The per-language address of an article, by LOOKUP in the prerendered route list (`localizedRoutes()`),
 * never by construction alone: a URL the prerender does not snapshot is one no scraper can read.
 */
export function localeUrlFor(routes, siteUrl, locale, slug) {
  const url = `/${locale}/blog/${slug}`;
  if (!routes.some((r) => r.locale === locale && r.url === url)) {
    throw new Error(`video: ${url} is not a prerendered route — refusing to print it in a QR`);
  }
  return `${siteUrl}${url}`;
}

/** The repository-relative output root: gitignored, never committed (the orchestrator's decision on #820). */
export const OUTPUT_ROOT = 'dist-video';

/** Where one render lands: `<outDir>/<key>/<platform>.<locale>.mp4`. */
export const videoPath = (outDir, key, platform, locale) => join(outDir, key, `${platform}.${locale}.mp4`);

/**
 * ffmpeg's concat-demuxer list for a scene list: one still per scene, held for its length. The last
 * file is repeated without a duration, because the demuxer ignores the final entry's `duration`.
 */
export function concatList(stills) {
  const lines = [];
  for (const { file, frames } of stills) {
    lines.push(`file '${file.replaceAll("'", String.raw`'\''`)}'`, `duration ${(frames / FPS).toFixed(6)}`);
  }
  const last = stills.at(-1);
  if (last) lines.push(`file '${last.file.replaceAll("'", String.raw`'\''`)}'`);
  return `${lines.join('\n')}\n`;
}

/**
 * The ffmpeg arguments that turn the list into the delivered file: H.264, yuv420p (the pixel format the
 * networks accept), constant FPS, `+faststart` for streaming, and `-an` — NO audio stream, not a silent
 * one. The exact frame count is pinned with `-frames:v` so the duration is the timeline's, not the
 * demuxer's rounding.
 */
export function ffmpegArgs({ listFile, outFile, frames }) {
  return [
    '-hide_banner', '-loglevel', 'error', '-y',
    '-f', 'concat', '-safe', '0', '-i', listFile,
    '-vf', `fps=${FPS},format=yuv420p`,
    '-frames:v', String(frames),
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '20',
    '-movflags', '+faststart',
    '-an',
    outFile,
  ];
}

/**
 * Refuses to start without ffmpeg, with an install hint. `run(cmd, args)` is `spawnSync`-shaped.
 * ffmpeg is a system tool, not an npm dependency: the binary packages fetch it in a postinstall script,
 * which `npm ci --ignore-scripts` (this repository's install floor) never runs.
 */
export function requireFfmpeg(run, bin = 'ffmpeg') {
  const r = run(bin, ['-version'], { encoding: 'utf8' });
  if (r.error || r.status !== 0) {
    throw new Error(
      `gen-video: ffmpeg was not found (tried "${bin}"). Install it (macOS: \`brew install ffmpeg\`; ` +
        'Debian/Ubuntu: `sudo apt-get install ffmpeg`) or set FFMPEG to its path, then run again.',
    );
  }
  return String(r.stdout).split('\n')[0];
}

/** The CLI's arguments: `<article-key> [--out <dir>]`. */
export function parseArgs(argv) {
  const args = [...argv];
  let out = null;
  const keys = [];
  while (args.length > 0) {
    const a = args.shift();
    if (a === '--out') {
      out = args.shift();
      if (!out) throw new Error('gen-video: --out needs a directory');
    } else if (a.startsWith('--out=')) {
      out = a.slice('--out='.length);
      if (!out) throw new Error('gen-video: --out needs a directory');
    } else if (a.startsWith('-')) {
      throw new Error(`gen-video: unknown option "${a}"`);
    } else {
      keys.push(a);
    }
  }
  if (keys.length !== 1) {
    throw new Error('usage: npm --prefix apps/fed run gen-video -- <article-key> [--out <dir>]');
  }
  return { key: keys[0], out };
}
