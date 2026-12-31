// The suite for scripts/funnel-ga4.mjs (#873). Every request goes to a stub: nothing here reaches a network.
import { describe, expect, it, vi } from 'vitest';
import { resolve } from 'node:path';
import { readFileSync } from 'node:fs';
import { matchSessions, parsePostRecord, parseSessionRows, postFigures } from './funnel-posts.mjs';
import {
  channelOf,
  declaredEvents,
  main,
  parseArgs,
  pathName,
  queries,
  readFilterName,
  slugify,
  token,
  useEnvProxy,
} from './funnel-ga4.mjs';

const REPO = resolve(import.meta.dirname, '..', '..', '..');
const PROPERTY = '123456';
const PIECE = 'build-your-first-ai-app';

const reply = (status, body = {}) => ({ status, json: async () => body });
const report = (rows, extra = {}) =>
  reply(200, {
    rowCount: rows.length,
    rows: rows.map(([d, m]) => ({
      dimensionValues: d.map((value) => ({ value })),
      metricValues: m.map((v) => ({ value: String(v) })),
    })),
    ...extra,
  });

async function run(argv, { fetchImpl, env = { GA_PROPERTY_ID: PROPERTY }, proxied = true } = {}) {
  const out = [];
  const err = [];
  const code = await main(argv, {
    env,
    repo: REPO,
    fetchImpl,
    proxied,
    today: '2026-12-28',
    out: (line) => out.push(line),
    err: (line) => err.push(line),
  });
  return { code, out, err, text: out.join('\n') };
}

const PERIOD = ['2026-12-01', '2026-12-27'];

/** Answers each query of a period by its shape. */
function property(data, extra = {}) {
  return vi.fn(async (url, init) => {
    const body = JSON.parse(init.body);
    const dims = body.dimensions.map((d) => d.name).join(',');
    const filtered = body.dimensionFilter?.filter;
    const excluded = body.dimensionFilter?.notExpression;
    let name = {
      'sessionSource,sessionMedium': 'sources',
      landingPage: 'landings',
      'customEvent:locale': 'locales',
      'sessionSource,sessionMedium,sessionCampaignName,landingPage,customEvent:locale': 'sessionRows',
      eventName: 'events',
      'eventName,customEvent:slug,customEvent:locale': 'pieces',
      'eventName,customEvent:slug,customEvent:locale,customEvent:percent': 'marks',
    }[dims];
    if (!name) name = filtered ? 'marked' : excluded ? 'totals' : 'all';
    return report(data[name] ?? [], extra[name]);
  });
}

const DATA = {
  totals: [[[], [20, 7, 6, 80]]],
  all: [[[], [21, 93]]],
  marked: [[[], [1, 13]]],
  sources: [
    [['(direct)', '(none)'], [12, 5]],
    [['linkedin.com', 'referral'], [6, 0]],
    [['linkedin', 'social'], [2, 1]],
  ],
  landings: [
    [['/'], [12]],
    [[`/blog/${PIECE}`], [8]],
  ],
  locales: [
    [['(not set)'], [20]],
    [['pt'], [3]],
  ],
  sessionRows: [
    [['linkedin', 'social', 'author-post', `/blog/${PIECE}`, 'en'], [2]],
    [['(direct)', '(none)', '(direct)', '', '(not set)'], [3]],
  ],
  events: [
    [['page_view'], [30, 7]],
    [['article_progress'], [6, 2]],
    [['share_open'], [3, 2]],
  ],
  pieces: [
    [['article_progress', PIECE, 'en'], [3, 1]],
    [['article_progress', 'crie-seu-primeiro-ai-app', 'pt'], [2, 1]],
    [['article_progress', PIECE, 'pt'], [1, 1]],
    [['share_open', 'architecture', 'en'], [2, 1]],
    [['page_view', '(not set)', '(not set)'], [30, 7]],
  ],
};

describe('a collected period', () => {
  it('prints the collection file', async () => {
    const fetchImpl = property(DATA);
    const { code, out, err, text } = await run(PERIOD, { fetchImpl });

    expect(err).toEqual([]);
    expect(code).toBe(0);
    expect(out[0]).toBe('collected: yes 2026-12-28 ga4-data-api');
    expect(out[1]).toMatch(/^internal-traffic: testing-excluded-by-query 2026-10-15 .*"Internal Traffic"/);
    for (const line of [
      'figure: ga4 sessions 20 20',
      'figure: ga4 engaged_sessions 7 20',
      'figure: ga4 total_users 6 6',
      'figure: ga4 marked_internal_sessions 1 21',
      'figure: ga4 marked_internal_events 13 93',
      'figure: ga4 sessions_channel_linkedin 8 20',
      'figure: ga4 engaged_sessions_channel_linkedin 1 8',
      'figure: ga4 sessions_source_direct_none 12 20',
      'figure: ga4 sessions_landing_root 12 20',
      `figure: ga4 sessions_landing_neutral_blog_${PIECE} 8 20`,
      'figure: ga4 sessions_locale_not_set 20 20',
      'figure: ga4 event_page_view 30 80',
      '# event contact_click: no rows returned',
    ]) {
      expect(out).toContain(line);
    }
    expect(text).not.toMatch(/warning/);
    expect(text).toContain('can add up to more than `sessions`');
    expect(text).not.toContain(PROPERTY);
  });

  it('maps a slug to its piece key, drops other slugs, and does not add users across slugs', async () => {
    const { out, text } = await run(PERIOD, { fetchImpl: property(DATA) });
    expect(out).toContain(`figure: ga4 article_progress_events:${PIECE}:en 3 6`);
    expect(out).toContain(`figure: ga4 article_progress_users:${PIECE}:en 1 2`);
    expect(out).toContain(`figure: ga4 article_progress_events:${PIECE}:pt 3 6`);
    expect(text).not.toContain(`article_progress_users:${PIECE}:pt`);
    expect(text).not.toContain('architecture');
  });

  it('writes session rows that funnel-posts parses and matches to a post', async () => {
    const { text } = await run(PERIOD, { fetchImpl: property(DATA) });
    const { rows, malformed } = parseSessionRows(text);
    expect(malformed).toEqual([]);
    expect(rows).toHaveLength(2);
    expect(rows[1]).toMatchObject({ source: '(direct)', landing: '(not-set)', locale: '(not-set)', sessions: 3 });
    const post = {
      platform: 'linkedin',
      address: `https://tadeumendonca.io/blog/${PIECE}?utm_source=linkedin&utm_medium=social&utm_campaign=author-post`,
    };
    expect(matchSessions(post, rows, { en: PIECE, pt: 'crie-seu-primeiro-ai-app' })).toEqual([rows[0]]);
  });

  it('leaves only marked_internal figures when all traffic is marked and a post is recorded (#925)', async () => {
    const fetchImpl = property({ all: [[[], [3, 9]]], marked: [[[], [3, 9]]] });
    const { out, text } = await run(PERIOD, { fetchImpl });
    const { posts } = parsePostRecord(
      [
        `post: ${PIECE} linkedin pt-en 2026-12-01 https://tadeumendonca.io/blog/${PIECE}?utm_source=linkedin&utm_medium=social&utm_campaign=author-post https://www.linkedin.com/posts/a1 F1`,
        // A Story in each language (#926): an empty period prints no figure for either.
        ...[
          ['pt', 'crie-seu-primeiro-ai-app'],
          ['en', PIECE],
        ].map(
          ([l, slug]) =>
            `post: ${PIECE} instagram ${l} 2026-12-01 https://tadeumendonca.io/${l}/blog/${slug}?utm_source=instagram&utm_medium=social&utm_campaign=author-post https://www.instagram.com/stories/u/${l} unlabelled`,
        ),
      ].join('\n'),
    );
    const editions = new Map([[PIECE, { en: PIECE, pt: 'crie-seu-primeiro-ai-app' }]]);
    const collection = [...out, ...postFigures(posts, parseSessionRows(text).rows, editions)];
    expect(collection.filter((l) => l.startsWith('figure:'))).toEqual([
      'figure: ga4 marked_internal_sessions 3 3',
      'figure: ga4 marked_internal_events 9 9',
    ]);
  });

  it('writes every figure in the four-field shape with a digits-only sample size', async () => {
    const { out } = await run(PERIOD, { fetchImpl: property(DATA) });
    const figures = out.filter((l) => l.startsWith('figure:'));
    expect(figures.length).toBeGreaterThan(10);
    for (const line of figures) expect(line).toMatch(/^figure: ga4 [^\s]+ \d+ \d+$/);
    const names = figures.map((l) => l.split(' ')[2]);
    expect(new Set(names).size).toBe(names.length);
  });

  it('excludes marked traffic from every query but the calibration pair, and sends no credential', async () => {
    const fetchImpl = property(DATA);
    await run(PERIOD, { fetchImpl });
    for (const [url, init] of fetchImpl.mock.calls) {
      expect(url).toBe(`https://analyticsdata.googleapis.com/v1beta/properties/${PROPERTY}:runReport`);
      expect(Object.keys(init.headers)).toEqual(['content-type']);
    }
    const q = queries({ startDate: PERIOD[0], endDate: PERIOD[1] }, 'Internal Traffic');
    const unfiltered = Object.entries(q)
      .filter(([, body]) => !body.dimensionFilter?.notExpression)
      .map(([name]) => name);
    expect(unfiltered).toEqual(['all', 'marked']);
    expect(fetchImpl).toHaveBeenCalledTimes(Object.keys(q).length);
  });

  it('warns when GA4 reports thresholding, and when the window predates the filter', async () => {
    const fetchImpl = property(DATA, { landings: { metadata: { subjectToThresholding: true } } });
    const { out } = await run(['2026-10-01', '2026-10-31'], { fetchImpl });
    expect(out).toContain('# warning: GA4 applied thresholding and hid small rows; totals may be low.');
    expect(out.join('\n')).toContain('# warning: the window starts before 2026-10-15');
  });

  it('prints "no rows returned" and no figure at all for an empty 200', async () => {
    const { code, out, text } = await run(PERIOD, { fetchImpl: vi.fn(async () => reply(200, {})) });
    expect(code).toBe(0);
    expect(out).toContain('# sessions: no rows returned');
    expect(out).toContain('# events: no rows returned');
    expect(text).not.toMatch(/^(figure|session-row):/m);
  });

  it('prints no figure for a breakdown whose total is missing', async () => {
    const { text } = await run(PERIOD, { fetchImpl: property({ ...DATA, totals: [], events: [], marked: [] }) });
    expect(text).not.toMatch(/^figure:/m);
    expect(text).toContain('# marked internal traffic: no rows returned');
  });

  it('fails when rowCount differs from the rows received', async () => {
    const fetchImpl = vi.fn(async () => reply(200, { rowCount: 2, rows: [] }));
    const { code, out, err } = await run(PERIOD, { fetchImpl });
    expect(code).toBe(1);
    expect(out).toEqual([]);
    expect(err[0]).toContain('2 rows and 0 were received');
  });
});

describe('reading marks', () => {
  const mark = (slug, locale, percent, users, event = 'article_progress') => [[event, slug, locale, percent], [users]];
  const collect = async (marks, data = DATA) => {
    const { code, out } = await run(PERIOD, { fetchImpl: property({ ...data, marks }) });
    expect(code).toBe(0);
    return out;
  };
  const named = (out) => out.filter((l) => /article_progress_(\d+|[a-z]+)_users:|article_progress by mark/.test(l));

  it('prints exactly one users line per mark, against the site-wide article_progress users', async () => {
    const out = await collect([mark(PIECE, 'en', '75', 1), mark(PIECE, 'en', '25', 2), mark(PIECE, 'en', '50', 1)]);
    expect(named(out)).toEqual([
      `figure: ga4 article_progress_25_users:${PIECE}:en 2 2`,
      `figure: ga4 article_progress_50_users:${PIECE}:en 1 2`,
      `figure: ga4 article_progress_75_users:${PIECE}:en 1 2`,
    ]);
  });

  it('names a mark with no row in a # line and writes no figure for it', async () => {
    const out = await collect([mark(PIECE, 'en', '50', 1)]);
    expect(named(out)).toEqual([
      `# article_progress_25_users:${PIECE}:en: no rows returned`,
      `figure: ga4 article_progress_50_users:${PIECE}:en 1 2`,
      `# article_progress_75_users:${PIECE}:en: no rows returned`,
    ]);
  });

  it('prints no figure for a mark that two slugs of one piece share, and says why', async () => {
    const out = await collect([
      mark(PIECE, 'pt', '25', 2),
      mark('crie-seu-primeiro-ai-app', 'pt', '25', 1),
      mark('crie-seu-primeiro-ai-app', 'pt', '50', 1),
      mark(PIECE, 'en', '75', 1),
    ]);
    expect(named(out)).toEqual([
      `# article_progress_25_users:${PIECE}:pt: no figure, two slugs of this piece have rows and their users cannot be added`,
      `figure: ga4 article_progress_50_users:${PIECE}:pt 1 2`,
      `# article_progress_75_users:${PIECE}:pt: no rows returned`,
      `# article_progress_25_users:${PIECE}:en: no rows returned`,
      `# article_progress_50_users:${PIECE}:en: no rows returned`,
      `figure: ga4 article_progress_75_users:${PIECE}:en 1 2`,
    ]);
  });

  it.each([
    ['a slug of no published article', mark('architecture', 'en', '25', 1)],
    ['another locale', mark(PIECE, 'es', '25', 1)],
    ['another percent', mark(PIECE, 'en', '90', 1)],
    ['a percent that is not set', mark(PIECE, 'en', '(not set)', 1)],
    ['another event', mark(PIECE, 'en', '25', 1, 'article_end_reached')],
  ])('prints nothing for %s', async (_, row) => {
    expect(named(await collect([row]))).toEqual(['# article_progress by mark: no rows returned']);
  });

  it('prints no mark figure when the site-wide article_progress total is missing', async () => {
    const out = await collect([mark(PIECE, 'en', '25', 1)], { ...DATA, events: [[['page_view'], [30, 7]]] });
    expect(named(out)).toEqual(['# article_progress by mark: no rows returned']);
  });

  it('leaves every line the other queries print unchanged', async () => {
    const before = await collect([]);
    const after = await collect([mark(PIECE, 'en', '25', 1)]);
    const rest = (out) => out.filter((l) => !named(out).includes(l));
    expect(rest(after)).toEqual(rest(before));
    expect(rest(after)).toContain(`figure: ga4 article_progress_events:${PIECE}:en 3 6`);
    expect(rest(after)).toContain(`figure: ga4 article_progress_users:${PIECE}:en 1 2`);
  });

  it('splits article_progress by slug, locale and percent', () => {
    const { marks } = queries({ startDate: PERIOD[0], endDate: PERIOD[1] }, 'Internal Traffic');
    expect(marks.dimensions.map((d) => d.name)).toEqual([
      'eventName',
      'customEvent:slug',
      'customEvent:locale',
      'customEvent:percent',
    ]);
    expect(marks.dimensionFilter.notExpression.filter.stringFilter.value).toBe('Internal Traffic');
  });
});

describe('what a response can put in the log', () => {
  it('prints a row count that is not a number as NaN, never as the text it carried', async () => {
    const fetchImpl = vi.fn(async () => reply(200, { rowCount: '2\nstatus 200, rows 9', rows: [] }));
    const { code, err } = await run(['--check'], { fetchImpl });
    expect(code).toBe(1);
    expect(err).toEqual(['the report has NaN rows and 0 were received: more than one page, not collected.']);
  });

  it('keeps a failure on one line', async () => {
    const fetchImpl = vi.fn(async () => reply('400\r\nstatus 200, rows 9'));
    const { err } = await run(['--check'], { fetchImpl });
    expect(err).toHaveLength(1);
    expect(err[0]).not.toMatch(/[\r\n]/);
    expect(err[0]).toContain('HTTP 400 status 200');
  });
});

describe('--check', () => {
  it('prints the status and the row count only', async () => {
    const fetchImpl = vi.fn(async () => report([[['20261201'], [4]], [['20261202'], [9]]]));
    const { code, out, err } = await run(['--check'], { fetchImpl });
    expect({ code, out, err }).toEqual({ code: 0, out: ['status 200, rows 2'], err: [] });
    expect(JSON.parse(fetchImpl.mock.calls[0][1].body).dateRanges).toEqual([{ startDate: '28daysAgo', endDate: 'yesterday' }]);
  });

  it('says no rows returned, with no zero', async () => {
    const { out } = await run(['--check', ...PERIOD], { fetchImpl: vi.fn(async () => reply(200, {})) });
    expect(out).toEqual(['status 200, no rows returned']);
  });
});

describe('failures', () => {
  const failing = (status) => vi.fn(async () => reply(status, { error: { message: `property ${PROPERTY}` } }));

  it.each([401, 403])('names the network secret on %i', async (status) => {
    const { code, out, err } = await run(PERIOD, { fetchImpl: failing(status) });
    expect(code).toBe(1);
    expect(out).toEqual([]);
    expect(err[0]).toContain(`HTTP ${status}`);
    expect(err[0]).toContain("Check the environment's network secret");
    expect(err[0]).not.toContain(PROPERTY);
  });

  it('blames the runtime, not the secret, when the request bypassed the proxy', async () => {
    const { code, err } = await run(['--check'], { fetchImpl: failing(401), proxied: false });
    expect(code).toBe(1);
    expect(err[0]).toContain('network secret');
    expect(err[0]).toContain('must not be replaced');
    expect(err[0]).toContain('NODE_USE_ENV_PROXY=1');
    expect(err[0]).not.toContain('Check the');
  });

  it.each([429, 500, 503])('says the service failed on %i', async (status) => {
    const { code, err } = await run(['--check'], { fetchImpl: failing(status) });
    expect(code).toBe(1);
    expect(err[0]).toContain('The service failed, not the credential');
  });

  it('says the service or network failed when nothing answers', async () => {
    const fetchImpl = vi.fn(async () => {
      throw new TypeError('fetch failed');
    });
    const { code, err } = await run(['--check'], { fetchImpl });
    expect(code).toBe(1);
    expect(err[0]).toContain('not the credential');
  });

  it('says the service failed on an unreadable 200', async () => {
    const fetchImpl = vi.fn(async () => ({
      status: 200,
      json: async () => {
        throw new SyntaxError('bad');
      },
    }));
    const { code, err } = await run(['--check'], { fetchImpl });
    expect(code).toBe(1);
    expect(err[0]).toContain('unreadable report');
  });

  it('reports a rejected request without the response body', async () => {
    const { code, err } = await run(['--check'], { fetchImpl: failing(400) });
    expect(code).toBe(1);
    expect(err[0]).toContain('rejected: HTTP 400');
    expect(err[0]).not.toContain(PROPERTY);
  });

  it.each([{}, { GA_PROPERTY_ID: 'G-ABC' }])('names GA_PROPERTY_ID when it is missing or not numeric', async (env) => {
    const fetchImpl = vi.fn();
    const { code, err } = await run(PERIOD, { fetchImpl, env });
    expect(code).toBe(1);
    expect(err[0]).toContain('GA_PROPERTY_ID');
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it.each([[[]], [['2026-12-01']], [['2026-12-27', '2026-12-01']], [['yesterday', 'today']]])(
    'prints the usage and exits 2 for %j',
    async (argv) => {
      const { code, err } = await run(argv, { fetchImpl: vi.fn() });
      expect(code).toBe(2);
      expect(err[0]).toContain('usage:');
    },
  );

  it('lets an unexpected error through', async () => {
    await expect(run(PERIOD, { env: null })).rejects.toThrow(TypeError);
  });
});

describe('useEnvProxy', () => {
  it('has nothing to do without a proxy', () => {
    expect(useEnvProxy({}, {})).toBe(true);
  });

  it('turns the proxy on where the runtime can', () => {
    const http = { setGlobalProxyFromEnv: vi.fn() };
    expect(useEnvProxy({ HTTPS_PROXY: 'http://proxy' }, http)).toBe(true);
    expect(http.setGlobalProxyFromEnv).toHaveBeenCalledOnce();
  });

  it('relies on NODE_USE_ENV_PROXY where it cannot', () => {
    expect(useEnvProxy({ https_proxy: 'http://proxy', NODE_USE_ENV_PROXY: '1' }, {})).toBe(true);
    expect(useEnvProxy({ https_proxy: 'http://proxy' }, {})).toBe(false);
  });
});

describe('names', () => {
  it('spells values for a session row and a metric', () => {
    expect(token('a b  c')).toBe('a-b-c');
    expect(token(' ')).toBe('(not-set)');
    expect(slugify('l.instagram.com')).toBe('l_instagram');
    expect(slugify('()')).toBe('not_set');
    expect(['', '(not set)', '/', '/en/me?x=1'].map(pathName)).toEqual(['not_set', 'not_set', 'root', 'en_me']);
    expect(['lnkd.in', 'l.instagram.com', 'wa.me', 't.co', 'x', 'google'].map(channelOf)).toEqual([
      'linkedin',
      'instagram',
      'whatsapp',
      'x',
      'x',
      'google',
    ]);
  });

  it('reads the event names the site emits', () => {
    const source = readFileSync(resolve(REPO, 'apps/fed/src/lib/analytics.ts'), 'utf8');
    expect(declaredEvents(source)).toEqual(
      expect.arrayContaining(['article_end_reached', 'article_progress', 'contact_click', 'nav_click', 'share_open']),
    );
  });

  it('reads the filter name the declarations carry, and refuses a filter that is not in Testing', () => {
    const declarations = readFileSync(resolve(REPO, 'docs/funnel-review/declarations.md'), 'utf8');
    expect(readFilterName(declarations)).toBe('Internal Traffic');
    expect(() => readFilterName('internal-traffic-filter: verified 2026-10-24 owner-ga-ui X Active')).toThrow('Active');
    expect(() => readFilterName('nothing')).toThrow('internal-traffic-filter');
  });

  it('parses a checked range', () => {
    expect(parseArgs(['--check', ...PERIOD])).toEqual({ check: true, startDate: PERIOD[0], endDate: PERIOD[1] });
  });
});
