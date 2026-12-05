// Renders the short vertical videos of one article (#820), silent or narrated (#821).
// Run: `npm --prefix apps/fed run gen-video -- <article-key> [--out <dir>] [--narration] [--dry-run]`.
// Output: <out>/<key>/<platform>.<locale>.mp4 — six files (LinkedIn, X, YouTube × pt, en), 1080×1920,
// 30–45 s, H.264. Default <out> is apps/fed/dist-video/, which is gitignored: the videos are derived
// artifacts and never committed.
//
// Without --narration: no audio stream, no credential, no network. With --narration: one track per
// locale is synthesised from docs/social/<key>.md's `## Narration` section in the owner's cloned voice
// (ELEVENLABS_API_TOKEN and ELEVENLABS_VOICE_ID from the environment), after the length and spend
// guards pass; the track is muxed into that locale's three renders, every frame carries the catalog's
// AI-voice label, and the tracks are kept beside the videos as narration.<locale>.mp3. --dry-run does
// the same with a silent stand-in track: no credential, no provider call, no spend.
//
// NOT `gen-video-thumbs`, which draws the poster art of embedded YouTube videos — a different script.
//
// Not wired into `build`, `build:static` or any merge-request gate; it posts nothing. Its only workflow
// is `.github/workflows/video.yml`, dispatched by hand. Every decision lives in video.mjs and
// narration.mjs and is unit-tested there; this file drives the Playwright Chromium the build already
// installs (each scene is one still, drawn through the Story card's frame template, `storyFrameHtml`)
// and the system ffmpeg and ffprobe, which it checks for first.
import { chromium } from '@playwright/test';
import { spawnSync } from 'node:child_process';
import { appendFileSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';

import { coverFile, coverOf } from './og-cards.mjs';
import { COVER_MARK } from './og-copy.mjs';
import { SITE_URL, buildBlogEditions, localizedRoutes, neutralArticleRouteFor } from './routes.mjs';
import { STORY_HEIGHT, STORY_WIDTH, TITLE_MAX_LINES, TITLE_SIZES, fitTitle, storyFrameHtml } from './story-cards.mjs';
import {
  LOCALES,
  OUTPUT_ROOT,
  concatList,
  durationOf,
  ffmpegArgs,
  localeUrlFor,
  parseArgs,
  renders,
  requireFfmpeg,
  timeline,
  videoPath,
  videoPayload,
  videoTexts,
  voiceLabel,
} from './video.mjs';
import {
  TAIL_SECONDS,
  budgetSummary,
  ffprobeArgs,
  narratedRenders,
  narrate,
  silentTrackArgs,
  socialRecordPath,
} from './narration.mjs';

const root = resolve(import.meta.dirname, '..');
const blogDir = join(root, 'src', 'content', 'blog');
const publicDir = join(root, 'public');
const fontsDir = join(root, 'node_modules', '@fontsource');

let opts;
try {
  opts = parseArgs(process.argv.slice(2));
} catch (e) {
  console.error(e.message);
  process.exit(2);
}
const ffmpeg = process.env.FFMPEG || 'ffmpeg';
const ffprobe = process.env.FFPROBE || 'ffprobe';
let ffmpegVersion;
try {
  ffmpegVersion = requireFfmpeg(spawnSync, ffmpeg);
  if (opts.narration) requireFfmpeg(spawnSync, ffprobe);
} catch (e) {
  console.error(e.message);
  process.exit(1);
}

const { key } = opts;
const outDir = resolve(opts.out ?? join(root, OUTPUT_ROOT));
const read = (name) => readFileSync(join(blogDir, name), 'utf8');

// Text, per locale, from each locale's own file; a held or unknown key stops here.
const texts = videoTexts(key, read);
const pair = buildBlogEditions(readdirSync(blogDir), read).get(key);
const neutralUrl = `${SITE_URL}${neutralArticleRouteFor(key)}`;
const routes = localizedRoutes();
const localeUrls = Object.fromEntries(LOCALES.map((l) => [l, localeUrlFor(routes, SITE_URL, l, pair[l])]));

const font = (pkg, file) =>
  `data:font/woff2;base64,${readFileSync(join(fontsDir, pkg, 'files', file)).toString('base64')}`;
const fonts = {
  display: font('space-grotesk', 'space-grotesk-latin-700-normal.woff2'),
  mono: font('jetbrains-mono', 'jetbrains-mono-latin-500-normal.woff2'),
};

const coverDataUrl = (cover) => {
  const file = coverFile(publicDir, cover);
  const ext = cover.split('.').pop().toLowerCase();
  const mime = ext === 'jpg' || ext === 'jpeg' ? 'image/jpeg' : `image/${ext}`;
  return `data:${mime};base64,${readFileSync(file).toString('base64')}`;
};

mkdirSync(join(outDir, key), { recursive: true });

// Narration (#821) runs BEFORE the browser starts: the scripts, the length guard, the credential, the
// spend guard, then one synthesis per locale. Any refusal stops here, before a frame is drawn.
let narration = null;
if (opts.narration) {
  const run = (bin, args) => {
    const r = spawnSync(bin, args, { encoding: 'utf8' });
    if (r.status !== 0) throw new Error(`${bin} failed: ${r.stderr || r.error}`);
    return r.stdout;
  };
  const trackFile = (locale) => join(outDir, key, `narration.${locale}.mp3`);
  try {
    narration = await narrate({
      key,
      socialRaw: readFileSync(socialRecordPath(resolve(root, '..', '..'), key), 'utf8'),
      env: process.env,
      fetch: globalThis.fetch,
      dryRun: opts.dryRun,
      writeTrack: (locale, bytes) => {
        writeFileSync(trackFile(locale), bytes);
        return trackFile(locale);
      },
      silentTrack: (locale, seconds) => {
        run(ffmpeg, silentTrackArgs(trackFile(locale), seconds));
        return trackFile(locale);
      },
      probeSeconds: (file) => Number.parseFloat(run(ffprobe, ffprobeArgs(file))),
    });
  } catch (e) {
    console.error(e.message);
    process.exit(1);
  }
  const lines = budgetSummary(narration);
  for (const line of lines) console.log(line);
  if (process.env.GITHUB_STEP_SUMMARY) {
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, `### Narration — ${key}\n\n${lines.map((l) => `- ${l}`).join('\n')}\n`);
  }
}
const tracks = narration ? narration.tracks : null;

// Stills are scratch: written beside the output (inside the gitignored root) and removed at the end.
const work = mkdtempSync(join(outDir, `.${key}-frames-`));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: STORY_WIDTH, height: STORY_HEIGHT }, deviceScaleFactor: 1 });

/* eslint-disable no-undef -- serialized and evaluated in the browser page, not in Node */
const measureIn = (size) =>
  page.evaluate((px) => {
    const t = document.getElementById('t');
    const box = t.parentElement;
    t.style.fontSize = `${px}px`;
    const lineHeight = Number.parseFloat(getComputedStyle(t).lineHeight);
    return {
      lines: Math.round(t.scrollHeight / lineHeight),
      overflowX: t.scrollWidth > t.clientWidth || box.scrollWidth > box.clientWidth,
      overflowY: t.scrollHeight > box.clientHeight,
    };
  }, size);
const captionOverflows = () =>
  page.evaluate(() => {
    const c = document.getElementById('c');
    return c ? c.scrollWidth > c.clientWidth : false;
  });
const voiceLabelOverflows = () =>
  page.evaluate(() => {
    const v = document.getElementById('v');
    return v ? v.scrollWidth > v.clientWidth : false;
  });
/* eslint-enable no-undef */

/** Draw one frame and write its still; throws when the text does not fit, naming article and locale. */
async function still(frame, file, label) {
  await page.setContent(storyFrameHtml({ ...frame, fonts }), { waitUntil: 'networkidle' });
  // eslint-disable-next-line no-undef -- serialized and evaluated in the browser page, not in Node
  await page.evaluate(() => document.fonts.ready);
  const measured = new Map();
  for (const size of TITLE_SIZES) measured.set(size, await measureIn(size));
  const size = fitTitle((s) => measured.get(s));
  if (size === null) {
    throw new Error(
      `${label}: "${frame.title}" does not fit the frame at ${TITLE_SIZES.at(-1)}px within ${TITLE_MAX_LINES} lines.`,
    );
  }
  if (await captionOverflows()) throw new Error(`${label}: the cover caption does not fit on one line.`);
  if (await voiceLabelOverflows()) throw new Error(`${label}: the AI-voice label does not fit on one line.`);
  await measureIn(size);
  await page.screenshot({ path: file, clip: { x: 0, y: 0, width: STORY_WIDTH, height: STORY_HEIGHT } });
  return size;
}

const written = [];
try {
  for (const locale of LOCALES) {
    const { title, headings } = texts[locale];
    const track = tracks ? tracks[locale] : null;
    const scenes = timeline({ title, headings }, { atLeastSeconds: track ? track.seconds + TAIL_SECONDS : 0 });
    // Every frame of a narrated render carries the label; a silent one carries none.
    const voice = track ? { voiceLabel: voiceLabel(locale) } : {};
    const specs = [];
    const draw = async (frame, file, what) => {
      const spec = { ...frame, ...voice };
      specs.push(spec);
      await still(spec, file, what);
    };
    const raw = read(`${key}.${locale}.md`);
    const cover = coverOf(raw);
    const label = `${key}.${locale}`;

    // Opening and beats are shared by the three platforms of a locale; only the closing QR differs.
    const opening = join(work, `${locale}-00-opening.png`);
    const figure = cover ? { src: coverDataUrl(cover), caption: COVER_MARK[locale] } : null;
    await draw({ title, locale, figure }, opening, `${label} opening`);
    const beatFiles = [];
    for (const [i, s] of scenes.filter((x) => x.kind === 'beat').entries()) {
      const file = join(work, `${locale}-${String(i + 1).padStart(2, '0')}-beat.png`);
      await draw({ title: s.text, locale }, file, `${label} beat ${i + 1}`);
      beatFiles.push(file);
    }

    // With narration, each of the locale's three renders carries the locale's ONE track (#821).
    const plan = tracks ? narratedRenders(tracks) : renders();
    for (const render of plan.filter((r) => r.locale === locale)) {
      const { platform } = render;
      const qrPayload = videoPayload({ platform, locale, neutralUrl, localeUrls });
      const closing = join(work, `${locale}-99-closing-${platform}.png`);
      const closingSpec = { title, locale, qrPayload, ...voice };
      await still(closingSpec, closing, `${label} closing (${platform})`);
      const frameSpecs = [...specs, closingSpec];

      const files = [opening, ...beatFiles, closing];
      const stills = scenes.map((s, i) => ({ file: files[i], frames: s.frames }));
      const listFile = join(work, `${locale}-${platform}.txt`);
      writeFileSync(listFile, concatList(stills));
      const outFile = videoPath(outDir, key, platform, locale);
      const frames = scenes.reduce((a, s) => a + s.frames, 0);
      const narrationArgs = render.track ? { audioFile: render.track.file, frames: frameSpecs, locale } : null;
      const r = spawnSync(ffmpeg, ffmpegArgs({ listFile, outFile, frames, narration: narrationArgs }), {
        encoding: 'utf8',
      });
      if (r.status !== 0) throw new Error(`ffmpeg failed on ${platform}.${locale}: ${r.stderr || r.error}`);
      written.push(outFile);
      console.log(
        `${platform}.${locale}: ${durationOf(scenes)}s, ${scenes.length} scenes, ` +
          `${render.track ? `narrated (${render.track.seconds.toFixed(1)}s track)` : 'silent'} ` +
          `(${cover ? 'cover' : 'title'} opening, ${scenes.length - 2} headings); QR → ${qrPayload}`,
      );
    }
  }
} finally {
  await browser.close();
  rmSync(work, { recursive: true, force: true });
}

console.log(`${ffmpegVersion}`);
console.log(
  `Wrote ${written.length} video(s) to ${relative(process.cwd(), join(outDir, key)) || '.'}/ ` +
    `(${STORY_WIDTH}x${STORY_HEIGHT}, ${tracks ? 'narrated' : 'no audio'}).`,
);
