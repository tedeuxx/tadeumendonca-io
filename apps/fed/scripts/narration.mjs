// The narration half of the short-video generator (#821): a per-locale voice track, synthesised in a
// clone of the owner's voice, under a monthly spending ceiling the job itself enforces. `gen-video.mjs
// --narration` drives it; every DECISION is here, where a test reaches it with the service stubbed (the
// split `video.mjs` / `gen-video.mjs` already uses).
//
// What the owner ruled on #821, and what this file holds to:
// - the ceiling is USD 10 a month, and the provider is chosen to fit under it (ElevenLabs Starter, see
//   PLAN below and ADR-0005's *Narration in a clone of the owner's voice*);
// - the script is the committed `## Narration` section of `docs/social/<key>.md`, one `### <locale>`
//   subsection per locale. The job never reads the private directory and takes no script as an input;
// - synthesis runs ONCE per locale per piece and is reused by that locale's three platform renders;
// - the credential is an environment secret the owner adds. Nothing here writes one.
import { join } from 'node:path';

import { LOCALES, MAX_SECONDS, renders } from './video.mjs';

/** The monthly spend the owner authorised on #821 (2026-11-20), in US dollars. */
export const CEILING_USD = 10;

/**
 * The provider plan, as read from its official pricing page on 2026-12-05 (the PR that adds this file
 * records the page and the reading): Starter, USD 6 a month billed monthly, Instant Voice Cloning
 * included, 30k credits a month, and no "Additional Credits" (the page lists that only from Creator up),
 * so the plan cannot buy usage past its allowance. `tier` is the string the provider's subscription
 * endpoint is expected to return for it: a PREMISE until the first real run, and a wrong guess fails
 * CLOSED (the budget check refuses and names the tier it read).
 */
export const PLAN = Object.freeze({
  provider: 'ElevenLabs',
  tier: 'starter',
  monthlyUsd: 6,
  pricingUrl: 'https://elevenlabs.io/pricing',
  readOn: '2026-12-05',
});

/** The environment secret holding the API key, named per the secrets standard (a tool-named token). */
export const TOKEN_ENV = 'ELEVENLABS_API_TOKEN';
/** The environment variable naming the cloned voice. An identifier, not a credential. */
export const VOICE_ENV = 'ELEVENLABS_VOICE_ID';

export const API_ROOT = 'https://api.elevenlabs.io';
/** The provider's multilingual model: it speaks both pt and en from one cloned voice. */
export const MODEL_ID = 'eleven_multilingual_v2';
/** 128 kbps MP3 at 44.1 kHz: the best MP3 the Starter tier may request (192 kbps needs Creator). */
export const OUTPUT_FORMAT = 'mp3_44100_128';

/**
 * Spoken characters per second used to estimate a script's length BEFORE paying for it. A PREMISE
 * (ordinary narration runs at roughly 14 to 16 characters a second in either language); the low end is
 * taken so the estimate errs long. The measured length of the real track is checked again after
 * synthesis, so a wrong premise costs one refused run, never a video whose voice outruns its frames.
 */
export const CHARS_PER_SECOND = 14;
/** Credits the provider deducts per character. A PREMISE: the pricing page says the rate is plan-specific. */
export const CREDITS_PER_CHARACTER = 1;
/** Silence kept after the narration ends, before the last frame. */
export const TAIL_SECONDS = 1;

/** Where a piece's social record lives, relative to the repository root. */
export const socialRecordPath = (repoRoot, key) => join(repoRoot, 'docs', 'social', `${key}.md`);

/** The heading of the narration section inside a social record. */
export const NARRATION_HEADING = 'Narration';

const KEY_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** An article key as the CLI and the workflow accept it: lowercase words joined by hyphens, nothing else. */
export function assertKey(key) {
  if (typeof key !== 'string' || !KEY_RE.test(key)) {
    throw new Error(`narration: "${key}" is not an article key (lowercase letters, digits and hyphens)`);
  }
  return key;
}

/**
 * The PER-LOCALE SPLIT: `{ pt, en }` read from the record's `## Narration` section, each locale from its
 * own `### <locale>` subsection and nothing else. Paragraphs are kept, lines inside one are joined.
 * Throws on a missing section, a missing or empty locale, a duplicate, or an unknown subsection, naming
 * the file, so a half-written script never reaches the paid service.
 */
export function narrationScripts(raw, label) {
  const lines = raw.split(/\r?\n/);
  const start = lines.findIndex((l) => new RegExp(`^##\\s+${NARRATION_HEADING}\\s*$`).test(l));
  if (start === -1) throw new Error(`${label}: no "## ${NARRATION_HEADING}" section — nothing to narrate`);
  const end = lines.findIndex((l, i) => i > start && /^##\s/.test(l));
  const section = lines.slice(start + 1, end === -1 ? undefined : end);

  const scripts = {};
  let current = null;
  for (const line of section) {
    const sub = /^###\s+(\S+)\s*$/.exec(line);
    if (sub) {
      const locale = sub[1];
      if (!LOCALES.includes(locale)) throw new Error(`${label}: unknown narration locale "### ${locale}"`);
      if (locale in scripts) throw new Error(`${label}: "### ${locale}" appears twice under ## ${NARRATION_HEADING}`);
      scripts[locale] = [];
      current = locale;
    } else if (current) {
      scripts[current].push(line.trim());
    } else if (line.trim() !== '') {
      throw new Error(`${label}: text under ## ${NARRATION_HEADING} before any "### <locale>" subsection`);
    }
  }
  return Object.fromEntries(
    LOCALES.map((locale) => {
      const text = (scripts[locale] ?? [])
        .join('\n')
        .split(/\n{2,}/)
        .map((p) => p.split('\n').join(' ').trim())
        .filter((p) => p !== '')
        .join('\n\n');
      if (text === '') throw new Error(`${label}: the ${locale} narration script is missing or empty`);
      return [locale, text];
    }),
  );
}

/** Estimated spoken length of a script, in seconds. */
export const estimateSeconds = (text) => text.length / CHARS_PER_SECOND;

/**
 * The LENGTH GUARD, run before any spend: a script whose estimated length, plus the tail, would not fit
 * inside the video's 45 s ceiling is refused. Returns the estimate.
 */
export function assertScriptFits(text, locale) {
  const seconds = estimateSeconds(text);
  const limit = MAX_SECONDS - TAIL_SECONDS;
  if (seconds > limit) {
    throw new Error(
      `narration: the ${locale} script is ${text.length} characters, about ${seconds.toFixed(1)} s spoken; ` +
        `at most ${Math.floor(limit * CHARS_PER_SECOND)} characters fit the ${MAX_SECONDS} s video. Shorten it.`,
    );
  }
  return seconds;
}

/** The same check on the MEASURED track: its length plus the tail must fit the video. */
export function assertTrackFits(seconds, locale) {
  if (!Number.isFinite(seconds) || seconds <= 0) throw new Error(`narration: the ${locale} track has no readable length`);
  if (seconds + TAIL_SECONDS > MAX_SECONDS) {
    throw new Error(`narration: the ${locale} track runs ${seconds.toFixed(1)} s, longer than the ${MAX_SECONDS} s video allows`);
  }
  return seconds;
}

/** Credits a run will spend: every locale's script, at the plan's rate. */
export const runCredits = (scripts) =>
  LOCALES.reduce((sum, locale) => sum + scripts[locale].length * CREDITS_PER_CHARACTER, 0);

/**
 * THE SPEND GUARD — the half of the ceiling the job enforces, run before any synthesis and FAIL CLOSED.
 * `subscription` is the provider's `GET /v1/user/subscription` body. The month's spend is the plan's fixed
 * price plus any usage-based overage already billed; the run is refused when:
 * - the plan's own price is above the ceiling (a constant edited past the ruling);
 * - the usage cannot be read, or a field the decision needs is missing;
 * - the account is on any tier but the one the ceiling was priced for;
 * - usage-based billing is not disabled, because then nothing bounds the month's spend;
 * - an overage is already billed, which means the spend is no longer the plan's fixed price;
 * - the run's credits exceed what is left of the month's allowance.
 * With all of that true, the month's spend is exactly the plan's price, at or under the ceiling, whatever
 * the run does. Returns the figures the job prints.
 */
export function assessBudget(subscription, credits, { ceilingUsd = CEILING_USD, plan = PLAN } = {}) {
  const refuse = (why) => {
    throw new Error(`narration budget: ${why} — refusing before any synthesis (ceiling USD ${ceilingUsd}/month)`);
  };
  if (plan.monthlyUsd > ceilingUsd) refuse(`the ${plan.provider} ${plan.tier} plan costs USD ${plan.monthlyUsd}, above the ceiling`);
  if (subscription === null || typeof subscription !== 'object') {
    refuse('the provider usage could not be read');
  }
  const { tier, character_count: used, character_limit: limit } = subscription;
  if (tier !== plan.tier) refuse(`the account is on the "${tier}" tier, not the "${plan.tier}" plan the ceiling was priced for`);
  const overageDisabled =
    subscription.max_credit_limit_extension === 0 || subscription.can_extend_character_limit === false;
  if (!overageDisabled) refuse('usage-based billing is not disabled on the account, so nothing bounds the spend');
  const overage = Number(subscription.current_overage?.amount);
  if (!Number.isFinite(overage)) refuse('the current overage could not be read');
  if (overage > 0) refuse(`an overage of ${overage} ${subscription.current_overage.currency} is already billed this month`);
  if (!Number.isInteger(used) || !Number.isInteger(limit)) refuse('the credit usage could not be read');
  const remaining = limit - used;
  if (credits > remaining) refuse(`this run needs ${credits} credits and ${remaining} of ${limit} are left this month`);
  return {
    provider: plan.provider,
    tier,
    spendUsd: plan.monthlyUsd + overage,
    ceilingUsd,
    used,
    limit,
    credits,
    remainingAfter: remaining - credits,
  };
}

/** Reads the account's subscription. Any failure throws: the spend guard has nothing to decide on. */
export async function readSubscription({ fetch, token, apiRoot = API_ROOT }) {
  let res;
  try {
    res = await fetch(`${apiRoot}/v1/user/subscription`, { headers: { 'xi-api-key': token } });
  } catch (e) {
    throw new Error(`narration budget: the provider usage could not be read (${e.message}) — refusing`);
  }
  if (!res.ok) throw new Error(`narration budget: the provider usage could not be read (HTTP ${res.status}) — refusing`);
  return res.json();
}

/** One paid synthesis: `text` in the cloned voice, as MP3 bytes. */
export async function synthesize({ fetch, token, voiceId, text, apiRoot = API_ROOT }) {
  const url = `${apiRoot}/v1/text-to-speech/${encodeURIComponent(voiceId)}?output_format=${OUTPUT_FORMAT}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'xi-api-key': token, 'content-type': 'application/json', accept: 'audio/mpeg' },
    body: JSON.stringify({ text, model_id: MODEL_ID }),
  });
  if (!res.ok) throw new Error(`narration: synthesis failed (HTTP ${res.status})`);
  return Buffer.from(await res.arrayBuffer());
}

/**
 * ONE synthesis per locale per piece: `synth(locale, text)` is called once for each locale, in order,
 * and its result is that locale's track. The three platform renders reuse it (`narratedRenders`).
 */
export async function synthesizeTracks(scripts, synth) {
  const tracks = {};
  for (const locale of LOCALES) tracks[locale] = await synth(locale, scripts[locale]);
  return tracks;
}

/** Every render of the piece with the track it carries: the locale's one track, whatever the platform. */
export const narratedRenders = (tracks) => renders().map((r) => ({ ...r, track: tracks[r.locale] }));

/**
 * The refusal the job prints when a credential it needs is absent. Named here so the CLI and the
 * workflow say the same thing.
 */
export function requireCredentials(env) {
  const missing = [TOKEN_ENV, VOICE_ENV].filter((name) => !env[name]);
  if (missing.length > 0) {
    throw new Error(
      `narration: ${missing.join(' and ')} ${missing.length > 1 ? 'are' : 'is'} not set. The owner adds the ` +
        `API key as the "${TOKEN_ENV}" secret and the cloned voice's id as the "${VOICE_ENV}" variable of ` +
        'the "narration" environment; no agent writes either. Use --dry-run to exercise the pipeline without them.',
    );
  }
  return { token: env[TOKEN_ENV], voiceId: env[VOICE_ENV] };
}

/**
 * The whole narration step, with every effect injected so a test runs it stubbed:
 * - `socialRaw` — the text of `docs/social/<key>.md`;
 * - `env` — where the credential is read from (ignored on a dry run);
 * - `fetch` — the HTTP client (never called on a dry run);
 * - `writeTrack(locale, bytes)` — stores a synthesised track and returns its path;
 * - `silentTrack(locale, seconds)` — the dry run's stand-in: a silent track of the estimated length;
 * - `probeSeconds(path)` — the measured length of a track.
 * Order matters and is the point: scripts, length guard, credentials, budget, THEN synthesis.
 */
export async function narrate({ key, socialRaw, env, fetch, writeTrack, silentTrack, probeSeconds, dryRun = false }) {
  const label = `docs/social/${assertKey(key)}.md`;
  const scripts = narrationScripts(socialRaw, label);
  const estimates = Object.fromEntries(LOCALES.map((l) => [l, assertScriptFits(scripts[l], l)]));
  const credits = runCredits(scripts);

  let budget = null;
  let synth;
  if (dryRun) {
    synth = async (locale) => silentTrack(locale, estimates[locale]);
  } else {
    const { token, voiceId } = requireCredentials(env);
    budget = assessBudget(await readSubscription({ fetch, token }), credits);
    synth = async (locale, text) => writeTrack(locale, await synthesize({ fetch, token, voiceId, text }));
  }
  const files = await synthesizeTracks(scripts, synth);
  const tracks = Object.fromEntries(
    LOCALES.map((l) => [l, { file: files[l], seconds: assertTrackFits(probeSeconds(files[l]), l) }]),
  );
  return { scripts, credits, budget, tracks, dryRun };
}

/** ffmpeg arguments for the dry run's silent stand-in track, `seconds` long, as MP3. */
export const silentTrackArgs = (file, seconds) => [
  '-hide_banner', '-loglevel', 'error', '-y',
  '-f', 'lavfi', '-i', 'anullsrc=r=44100:cl=mono',
  '-t', seconds.toFixed(3),
  '-c:a', 'libmp3lame', '-b:a', '128k',
  file,
];

/** ffprobe arguments that print a file's duration in seconds, and nothing else. */
export const ffprobeArgs = (file) => ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file];

/** The budget lines the job prints and appends to the run summary. */
export function budgetSummary({ budget, credits, dryRun }) {
  if (dryRun) return [`Dry run: no provider call, no spend. ${credits} credits would be requested.`];
  return [
    `Provider: ${budget.provider}, tier "${budget.tier}".`,
    `Month's spend: USD ${budget.spendUsd} of the USD ${budget.ceilingUsd} ceiling (fixed plan price; usage-based billing off).`,
    `Credits: ${budget.credits} this run; ${budget.used} of ${budget.limit} used before it; ${budget.remainingAfter} left after it.`,
  ];
}
