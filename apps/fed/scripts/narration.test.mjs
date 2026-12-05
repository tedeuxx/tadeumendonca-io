import { describe, it, expect, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import yaml from 'js-yaml';

import {
  API_ROOT,
  CEILING_USD,
  CHARS_PER_SECOND,
  MODEL_ID,
  OUTPUT_FORMAT,
  PLAN,
  TAIL_SECONDS,
  TOKEN_ENV,
  VOICE_ENV,
  assertKey,
  assertScriptFits,
  assertTrackFits,
  assessBudget,
  budgetSummary,
  estimateSeconds,
  ffprobeArgs,
  narrate,
  narratedRenders,
  narrationScripts,
  readSubscription,
  requireCredentials,
  runCredits,
  silentTrackArgs,
  socialRecordPath,
  synthesize,
  synthesizeTracks,
} from './narration.mjs';
import { LOCALES, MAX_SECONDS, VIDEO_PLATFORMS } from './video.mjs';

const repoRoot = resolve(import.meta.dirname, '..', '..', '..');

// A social record whose two scripts share no word, so a leak across locales is visible.
const RECORD = [
  '# Social pair — fixture',
  '',
  '## LinkedIn',
  '',
  'Not narrated.',
  '',
  '## Narration',
  '',
  '### pt',
  '',
  'Primeira frase em português,',
  'continuada na linha seguinte.',
  '',
  'Segundo parágrafo falado.',
  '',
  '### en',
  '',
  'Opening English sentence.',
  '',
  '## Gaps',
  '',
  'Not narrated either.',
  '',
].join('\n');

/** A provider subscription body that passes every guard; each test breaks one field. */
const SUB = Object.freeze({
  tier: 'starter',
  character_count: 1000,
  character_limit: 30000,
  max_credit_limit_extension: 0,
  can_extend_character_limit: false,
  current_overage: { amount: '0', currency: 'usd' },
});

const jsonResponse = (body, status = 200) => ({ ok: status < 400, status, json: async () => body });
const audioResponse = (bytes, status = 200) => ({
  ok: status < 400,
  status,
  arrayBuffer: async () => Uint8Array.from(Buffer.from(bytes)).buffer,
});

describe('the script — the committed `## Narration` section, one subsection per locale', () => {
  it('reads each locale from its own subsection, joining lines and keeping paragraphs', () => {
    expect(narrationScripts(RECORD, 'fx.md')).toEqual({
      pt: 'Primeira frase em português, continuada na linha seguinte.\n\nSegundo parágrafo falado.',
      en: 'Opening English sentence.',
    });
  });

  it('never puts a word of one locale into the other', () => {
    const { pt, en } = narrationScripts(RECORD, 'fx.md');
    const words = (s) => new Set(s.toLowerCase().match(/\p{L}+/gu));
    const ptWords = words(pt);
    for (const w of words(en)) expect(ptWords.has(w), w).toBe(false);
    expect(pt).not.toMatch(/Not narrated/);
    expect(en).not.toMatch(/Not narrated/);
  });

  it('stops at the next `## ` heading, not at a `### `', () => {
    const raw = RECORD.replace('## Gaps', '### Gaps');
    expect(() => narrationScripts(raw, 'fx.md')).toThrow(/unknown narration locale "### Gaps"/);
  });

  it('refuses a record with no section, a missing or empty locale, a duplicate and stray text', () => {
    expect(() => narrationScripts('# x\n\n## LinkedIn\n', 'a.md')).toThrow(/a\.md: no "## Narration" section/);
    expect(() => narrationScripts('## Narration\n\n### pt\n\nTexto.\n', 'a.md')).toThrow(/en narration script is missing/);
    expect(() => narrationScripts('## Narration\n\n### pt\n\n### en\n\nText.\n', 'a.md')).toThrow(
      /pt narration script is missing or empty/,
    );
    expect(() => narrationScripts('## Narration\n### pt\nA\n### pt\nB\n### en\nC\n', 'a.md')).toThrow(/appears twice/);
    expect(() => narrationScripts('## Narration\nloose\n### pt\nA\n### en\nB\n', 'a.md')).toThrow(/before any "### <locale>"/);
  });

  it('lives in docs/social/<key>.md, and the key must be a plain article key', () => {
    expect(socialRecordPath('/r', 'what-my-agents-do')).toBe(join('/r', 'docs', 'social', 'what-my-agents-do.md'));
    expect(assertKey('what-my-agents-do')).toBe('what-my-agents-do');
    for (const bad of ['../x', 'A', 'a_b', 'a--b', '-a', 'a/b', '', undefined]) {
      expect(() => assertKey(bad), String(bad)).toThrow(/is not an article key/);
    }
  });
});

describe('the length guard — before any spend', () => {
  const limitChars = Math.floor((MAX_SECONDS - TAIL_SECONDS) * CHARS_PER_SECOND);

  it('estimates seconds from characters', () => {
    expect(estimateSeconds('x'.repeat(CHARS_PER_SECOND * 10))).toBe(10);
  });

  it('passes a script at the limit and refuses one character more, naming the locale and the limit', () => {
    expect(assertScriptFits('x'.repeat(limitChars), 'pt')).toBeLessThanOrEqual(MAX_SECONDS - TAIL_SECONDS);
    expect(() => assertScriptFits('x'.repeat(limitChars + 1), 'en')).toThrow(
      new RegExp(`the en script is ${limitChars + 1} characters.*at most ${limitChars} characters`),
    );
  });

  it('checks the measured track too: it must leave the tail inside the video', () => {
    expect(assertTrackFits(MAX_SECONDS - TAIL_SECONDS, 'pt')).toBe(MAX_SECONDS - TAIL_SECONDS);
    expect(() => assertTrackFits(MAX_SECONDS - TAIL_SECONDS + 0.01, 'pt')).toThrow(/longer than the 45 s video/);
    expect(() => assertTrackFits(Number.NaN, 'en')).toThrow(/no readable length/);
    expect(() => assertTrackFits(0, 'en')).toThrow(/no readable length/);
  });
});

describe('the spend guard — the ceiling, enforced by the job and fail closed', () => {
  it('the plan priced in is at or under the owner’s USD 10 ceiling, and includes cloning by the record', () => {
    expect(CEILING_USD).toBe(10);
    expect(PLAN.monthlyUsd).toBeLessThanOrEqual(CEILING_USD);
    expect(PLAN).toMatchObject({ provider: 'ElevenLabs', tier: 'starter', pricingUrl: 'https://elevenlabs.io/pricing' });
  });

  it('passes a healthy account and reports the month’s spend as the fixed plan price', () => {
    expect(assessBudget(SUB, 1200)).toEqual({
      provider: 'ElevenLabs',
      tier: 'starter',
      spendUsd: PLAN.monthlyUsd,
      ceilingUsd: CEILING_USD,
      used: 1000,
      limit: 30000,
      credits: 1200,
      remainingAfter: 27800,
    });
  });

  it('refuses a run that needs more credits than are left, and passes one that needs exactly what is left', () => {
    const atCeiling = { ...SUB, character_count: 29000 };
    expect(assessBudget(atCeiling, 1000).remainingAfter).toBe(0);
    expect(() => assessBudget(atCeiling, 1001)).toThrow(/needs 1001 credits and 1000 of 30000 are left/);
    expect(() => assessBudget({ ...SUB, character_count: 30000 }, 1)).toThrow(/0 of 30000 are left/);
  });

  it('refuses when usage-based billing is on, because nothing then bounds the spend', () => {
    const on = { ...SUB, max_credit_limit_extension: 'unlimited', can_extend_character_limit: true };
    expect(() => assessBudget(on, 1)).toThrow(/usage-based billing is not disabled/);
    // Either signal alone is enough to know it is off.
    expect(() => assessBudget({ ...on, max_credit_limit_extension: 0 }, 1)).not.toThrow();
    expect(() => assessBudget({ ...on, can_extend_character_limit: false }, 1)).not.toThrow();
  });

  it('refuses an overage already billed, and an unreadable one', () => {
    expect(() => assessBudget({ ...SUB, current_overage: { amount: '0.01', currency: 'usd' } }, 1)).toThrow(
      /an overage of 0\.01 usd is already billed/,
    );
    expect(() => assessBudget({ ...SUB, current_overage: undefined }, 1)).toThrow(/current overage could not be read/);
  });

  it('refuses any tier but the one the ceiling was priced for, naming the tier it read', () => {
    expect(() => assessBudget({ ...SUB, tier: 'creator' }, 1)).toThrow(/"creator" tier, not the "starter" plan/);
    expect(() => assessBudget({ ...SUB, tier: 'free' }, 1)).toThrow(/"free" tier/);
  });

  it('refuses when the usage cannot be read at all (fail closed)', () => {
    expect(() => assessBudget(null, 1)).toThrow(/the provider usage could not be read/);
    expect(() => assessBudget('nope', 1)).toThrow(/the provider usage could not be read/);
    expect(() => assessBudget({ ...SUB, character_limit: undefined }, 1)).toThrow(/credit usage could not be read/);
  });

  it('refuses a plan constant edited above the ceiling', () => {
    expect(() => assessBudget(SUB, 1, { plan: { ...PLAN, monthlyUsd: 22, tier: 'creator' } })).toThrow(
      /creator plan costs USD 22, above the ceiling/,
    );
  });

  it('counts the credits of every locale’s script', () => {
    expect(runCredits({ pt: 'abc', en: 'de' })).toBe(5);
  });
});

describe('the provider client — stubbed', () => {
  it('reads the subscription with the key in the xi-api-key header', async () => {
    const fetch = vi.fn(async () => jsonResponse(SUB));
    expect(await readSubscription({ fetch, token: 'k' })).toEqual(SUB);
    expect(fetch).toHaveBeenCalledWith(`${API_ROOT}/v1/user/subscription`, { headers: { 'xi-api-key': 'k' } });
  });

  it('fails closed on an HTTP error and on a network error', async () => {
    await expect(readSubscription({ fetch: async () => jsonResponse({}, 401), token: 'k' })).rejects.toThrow(
      /usage could not be read \(HTTP 401\) — refusing/,
    );
    await expect(
      readSubscription({
        fetch: async () => {
          throw new Error('ECONNRESET');
        },
        token: 'k',
      }),
    ).rejects.toThrow(/usage could not be read \(ECONNRESET\)/);
  });

  it('synthesises with the multilingual model, the voice in the path and MP3 bytes back', async () => {
    const fetch = vi.fn(async () => audioResponse('MP3'));
    const bytes = await synthesize({ fetch, token: 'k', voiceId: 'v/1', text: 'Olá' });
    expect(bytes.toString()).toBe('MP3');
    const [url, init] = fetch.mock.calls[0];
    expect(url).toBe(`${API_ROOT}/v1/text-to-speech/v%2F1?output_format=${OUTPUT_FORMAT}`);
    expect(init.method).toBe('POST');
    expect(init.headers['xi-api-key']).toBe('k');
    expect(JSON.parse(init.body)).toEqual({ text: 'Olá', model_id: MODEL_ID });
    await expect(synthesize({ fetch: async () => audioResponse('', 429), token: 'k', voiceId: 'v', text: 'x' })).rejects.toThrow(
      /synthesis failed \(HTTP 429\)/,
    );
  });

  it('refuses without the credential, naming what is missing and who adds it', () => {
    expect(() => requireCredentials({})).toThrow(
      new RegExp(`${TOKEN_ENV} and ${VOICE_ENV} are not set.*The owner adds.*no agent writes either`),
    );
    expect(() => requireCredentials({ [TOKEN_ENV]: 'k' })).toThrow(new RegExp(`^narration: ${VOICE_ENV} is not set`));
    expect(requireCredentials({ [TOKEN_ENV]: 'k', [VOICE_ENV]: 'v' })).toEqual({ token: 'k', voiceId: 'v' });
  });
});

describe('one synthesis per locale per piece, reused by the three platform renders', () => {
  it('calls the synthesiser exactly once per locale, with that locale’s script', async () => {
    const synth = vi.fn(async (locale) => `${locale}.mp3`);
    const tracks = await synthesizeTracks({ pt: 'texto', en: 'text' }, synth);
    expect(synth).toHaveBeenCalledTimes(LOCALES.length);
    expect(synth.mock.calls).toEqual([
      ['pt', 'texto'],
      ['en', 'text'],
    ]);
    expect(tracks).toEqual({ pt: 'pt.mp3', en: 'en.mp3' });
  });

  it('gives each of a locale’s three renders that locale’s one track', () => {
    const tracks = { pt: { file: 'pt.mp3' }, en: { file: 'en.mp3' } };
    const plan = narratedRenders(tracks);
    expect(plan).toHaveLength(VIDEO_PLATFORMS.length * LOCALES.length);
    for (const locale of LOCALES) {
      const mine = plan.filter((r) => r.locale === locale);
      expect(mine.map((r) => r.platform)).toEqual(VIDEO_PLATFORMS);
      for (const r of mine) expect(r.track).toBe(tracks[locale]);
    }
  });
});

describe('narrate — the whole step, with the service stubbed', () => {
  const env = { [TOKEN_ENV]: 'k', [VOICE_ENV]: 'voice' };
  const stubFetch = (sub = SUB) =>
    vi.fn(async (url) => (url.endsWith('/v1/user/subscription') ? jsonResponse(sub) : audioResponse(`audio:${url}`)));
  const deps = (fetch) => ({
    key: 'fx',
    socialRaw: RECORD,
    env,
    fetch,
    writeTrack: vi.fn((locale) => `/out/narration.${locale}.mp3`),
    silentTrack: vi.fn((locale) => `/out/silent.${locale}.mp3`),
    probeSeconds: vi.fn(() => 12.5),
  });

  it('reads the budget, then synthesises once per locale, and measures each track', async () => {
    const fetch = stubFetch();
    const d = deps(fetch);
    const out = await narrate(d);
    const synthCalls = fetch.mock.calls.filter(([url]) => url.includes('/text-to-speech/'));
    expect(fetch.mock.calls[0][0]).toMatch(/\/v1\/user\/subscription$/);
    expect(synthCalls).toHaveLength(LOCALES.length);
    expect(synthCalls.map(([, init]) => JSON.parse(init.body).text)).toEqual([out.scripts.pt, out.scripts.en]);
    expect(d.writeTrack).toHaveBeenCalledTimes(LOCALES.length);
    expect(out.tracks).toEqual({
      pt: { file: '/out/narration.pt.mp3', seconds: 12.5 },
      en: { file: '/out/narration.en.mp3', seconds: 12.5 },
    });
    expect(out.budget.credits).toBe(out.scripts.pt.length + out.scripts.en.length);
    expect(d.silentTrack).not.toHaveBeenCalled();
  });

  it('synthesises nothing when the budget refuses — the stub reports usage at the ceiling', async () => {
    const fetch = stubFetch({ ...SUB, character_count: SUB.character_limit });
    await expect(narrate(deps(fetch))).rejects.toThrow(/are left this month — refusing before any synthesis/);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('synthesises nothing when the usage read fails', async () => {
    const fetch = vi.fn(async () => jsonResponse({}, 500));
    await expect(narrate(deps(fetch))).rejects.toThrow(/HTTP 500/);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('calls nothing at all when the script is too long or the credential is missing', async () => {
    const fetch = stubFetch();
    const long = RECORD.replace('Opening English sentence.', 'x'.repeat(700));
    await expect(narrate({ ...deps(fetch), socialRaw: long })).rejects.toThrow(/the en script is 700 characters/);
    await expect(narrate({ ...deps(fetch), env: {} })).rejects.toThrow(/are not set/);
    expect(fetch).not.toHaveBeenCalled();
  });

  it('refuses a track the provider returned longer than the video allows', async () => {
    const d = { ...deps(stubFetch()), probeSeconds: () => MAX_SECONDS };
    await expect(narrate(d)).rejects.toThrow(/the pt track runs 45\.0 s/);
  });

  it('the dry run needs no credential and calls no provider, one silent track per locale', async () => {
    const fetch = stubFetch();
    const d = { ...deps(fetch), env: {}, dryRun: true };
    const out = await narrate(d);
    expect(fetch).not.toHaveBeenCalled();
    expect(d.silentTrack).toHaveBeenCalledTimes(LOCALES.length);
    expect(d.silentTrack.mock.calls[1]).toEqual(['en', estimateSeconds(out.scripts.en)]);
    expect(out.budget).toBeNull();
    expect(budgetSummary(out)).toEqual([`Dry run: no provider call, no spend. ${out.credits} credits would be requested.`]);
  });

  it('prints the spend against the ceiling after a real run', async () => {
    const out = await narrate(deps(stubFetch()));
    const lines = budgetSummary(out);
    expect(lines[1]).toBe(`Month's spend: USD ${PLAN.monthlyUsd} of the USD ${CEILING_USD} ceiling (fixed plan price; usage-based billing off).`);
    expect(lines[2]).toMatch(new RegExp(`^Credits: ${out.credits} this run; 1000 of 30000 used before it`));
  });
});

describe('ffmpeg and ffprobe arguments', () => {
  it('the silent stand-in is an MP3 of the given length', () => {
    const args = silentTrackArgs('/o/s.mp3', 12.3456);
    expect(args.slice(args.indexOf('-t'), args.indexOf('-t') + 2)).toEqual(['-t', '12.346']);
    expect(args).toContain('anullsrc=r=44100:cl=mono');
    expect(args.at(-1)).toBe('/o/s.mp3');
  });

  it('ffprobe prints the duration alone', () => {
    expect(ffprobeArgs('/a.mp3')).toEqual(['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', '/a.mp3']);
  });
});

describe('the workflow — dispatch only, least privilege, the credential in one step', () => {
  const wf = yaml.load(readFileSync(join(repoRoot, '.github', 'workflows', 'video.yml'), 'utf8'));
  const job = wf.jobs['gen-video'];

  it('runs only on a manual dispatch, never on push or pull request', () => {
    expect(Object.keys(wf.on)).toEqual(['workflow_dispatch']);
    expect(Object.keys(wf.on.workflow_dispatch.inputs)).toEqual(['article-key', 'dry-run']);
    expect(wf.on.workflow_dispatch.inputs['dry-run']).toMatchObject({ type: 'boolean', default: false });
  });

  it('reads contents and nothing else, and never races a second run', () => {
    expect(wf.permissions).toEqual({ contents: 'read' });
    expect(job.permissions).toBeUndefined();
    expect(wf.concurrency).toEqual({ group: 'narration', 'cancel-in-progress': false });
  });

  it('runs in the narration environment, and the key reaches exactly one step: the render', () => {
    expect(job.environment).toBe('narration');
    const withToken = job.steps.filter((s) => JSON.stringify(s).includes('secrets.ELEVENLABS_API_TOKEN'));
    expect(withToken.map((s) => s.name)).toEqual(['Refuse without the credential', 'Render narrated videos']);
    // The refusal step sees only whether the secret is set, never its value.
    expect(withToken[0].env.HAS_TOKEN).toBe("${{ secrets.ELEVENLABS_API_TOKEN != '' }}");
    expect(withToken[1].run).toMatch(/gen-video -- "\$ARTICLE_KEY" --narration/);
  });

  it('the dry-run path never maps the token: every step that reads it is skipped on a dry run', () => {
    const NOT_DRY = '${{ !inputs.dry-run }}';
    const DRY = '${{ inputs.dry-run }}';
    const reads = (s) => /secrets\.|ELEVENLABS_API_TOKEN|vars\.ELEVENLABS_VOICE_ID/.test(JSON.stringify(s.env ?? {}));
    const steps = job.steps;
    // Every step whose env touches the credential runs only when NOT a dry run.
    const credentialed = steps.filter(reads);
    expect(credentialed.length).toBeGreaterThan(0);
    for (const s of credentialed) expect(s.if, s.name).toBe(NOT_DRY);
    // The steps a dry run executes: no `if`, or the dry-run condition. None of them reads the credential.
    const dryRunSteps = steps.filter((s) => s.if === undefined || s.if === DRY);
    expect(dryRunSteps.filter(reads)).toEqual([]);
    const render = steps.find((s) => s.if === DRY);
    expect(render.name).toBe('Render narrated videos (dry run)');
    expect(render.run).toMatch(/gen-video -- "\$ARTICLE_KEY" --narration --dry-run/);
    expect(render.env).toEqual({ ARTICLE_KEY: '${{ inputs.article-key }}' });
    // No `if` names any other condition, so the two sets above are the whole job.
    for (const s of steps) expect([undefined, DRY, NOT_DRY], s.name).toContain(s.if);
  });

  it('refuses before installing anything when the credential is absent', () => {
    expect(job.steps[0].name).toBe('Refuse without the credential');
    expect(job.steps[0].run).toMatch(/::error::.*no agent writes a secret/);
    expect(job.steps[0].run).toMatch(/exit 1/);
  });

  it('installs ffmpeg itself, and never interpolates the input into a script', () => {
    expect(job.steps.find((s) => s.name === 'Install ffmpeg').run).toMatch(/apt-get install -y -q --no-install-recommends ffmpeg/);
    for (const s of job.steps) if (s.run) expect(s.run, s.name).not.toMatch(/\$\{\{/);
  });

  it('pins every action to a full commit SHA', () => {
    const uses = job.steps.filter((s) => s.uses).map((s) => s.uses);
    expect(uses.length).toBeGreaterThan(0);
    for (const u of uses) expect(u).toMatch(/^[\w.-]+\/[\w.-]+@[0-9a-f]{40}$/);
  });
});
