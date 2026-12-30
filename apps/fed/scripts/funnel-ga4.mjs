// The funnel review's read of GA4 (#873): `node apps/fed/scripts/funnel-ga4.mjs <start-date> <end-date>`
// prints the `figure:` and `session-row:` lines of a period's collection file; `--check` prints the status
// and the row count of one query and nothing else.
//
// THERE IS NO CREDENTIAL IN THIS FILE, AND NONE IN THE SESSION. The request carries no `Authorization`
// header: the cloud environment holds the service account as a network secret, and its proxy adds the
// token to calls to analyticsdata.googleapis.com. Outside that environment the call answers 401.
//
// Node's `fetch` ignores HTTPS_PROXY unless told otherwise, and a request that skips the proxy carries no
// token. So the entry point turns the proxy on (`useEnvProxy`), and a 401 or 403 from a runtime that could
// not is reported as a runtime problem, never as a bad secret.
//
// `GA_PROPERTY_ID` is the numeric property id, a plain variable of the cloud environment. It is never
// printed: the output is committed to a public repository.
import http from 'node:http';
import { readFileSync, readdirSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';

export const ENDPOINT = 'https://analyticsdata.googleapis.com/v1beta';
/** The day the internal-traffic filter entered Testing (docs/funnel-review/collected/sprint-06.tsv). Earlier traffic is unmarked. */
export const TESTING_SINCE = '2026-10-15';
const ROW_LIMIT = 100000;
const TIMEOUT_MS = 30_000;
const CHECK_RANGE = { startDate: '28daysAgo', endDate: 'yesterday' };
const USAGE = 'usage: node apps/fed/scripts/funnel-ga4.mjs <start-date> <end-date> | --check [<start-date> <end-date>]';

export class Failure extends Error {}

/**
 * Route Node's own `fetch` through HTTPS_PROXY. True when the request will use the proxy, or when there is
 * none to use. `setGlobalProxyFromEnv` exists on Node 26; Node 22 needs NODE_USE_ENV_PROXY=1 at start.
 */
export function useEnvProxy(env, httpModule = http) {
  if (!(env.HTTPS_PROXY || env.https_proxy)) return true;
  if (typeof httpModule.setGlobalProxyFromEnv === 'function') {
    httpModule.setGlobalProxyFromEnv();
    return true;
  }
  return env.NODE_USE_ENV_PROXY === '1';
}

function refused(status, proxied) {
  const cause = proxied
    ? "Check the environment's network secret for analyticsdata.googleapis.com (the service account), its Viewer " +
      'role on the property, and GA_PROPERTY_ID. Outside that cloud environment there is no token.'
    : "This run did NOT go through the proxy that adds the token from the environment's network secret, so the " +
      'secret is not at fault and must not be replaced. This Node has no setGlobalProxyFromEnv: run on Node 26, ' +
      'or set NODE_USE_ENV_PROXY=1.';
  return new Failure(`BLOCKER analytics credential refused: HTTP ${status}. ${cause}`);
}

/** One `runReport`. Returns `{ rows, thresholded }`, rows as `{ d: [...], m: [...] }`. Never prints a response body. */
async function runReport(body, { fetchImpl, property, proxied }) {
  let response;
  try {
    response = await fetchImpl(`${ENDPOINT}/properties/${property}:runReport`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ limit: ROW_LIMIT, returnPropertyQuota: false, ...body }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    throw new Failure(
      'BLOCKER analytics unreachable: the service did not answer. The service or the network failed, not the credential.',
    );
  }
  const { status } = response;
  if (status === 401 || status === 403) throw refused(status, proxied);
  if (status === 429 || status >= 500) {
    throw new Failure(`BLOCKER analytics service failing: HTTP ${status}. The service failed, not the credential. Retry later.`);
  }
  if (status !== 200) {
    throw new Failure(`the report request was rejected: HTTP ${status}. Check GA_PROPERTY_ID and the query.`);
  }
  let report;
  try {
    report = await response.json();
  } catch {
    throw new Failure('BLOCKER analytics service failing: unreadable report. The service failed, not the credential.');
  }
  const rows = (report.rows ?? []).map((row) => ({
    d: (row.dimensionValues ?? []).map((v) => v.value ?? ''),
    m: (row.metricValues ?? []).map((v) => Number(v.value)),
  }));
  // A number or nothing: the value comes from the response and is printed in the message below.
  const rowCount = Number(report.rowCount ?? 0);
  if (rowCount !== rows.length) {
    throw new Failure(`the report has ${rowCount} rows and ${rows.length} were received: more than one page, not collected.`);
  }
  return { status, rows, thresholded: report.metadata?.subjectToThresholding === true };
}

const request = (dateRange, dimensions, metrics, filter) => ({
  dateRanges: [dateRange],
  dimensions: dimensions.map((name) => ({ name })),
  metrics: metrics.map((name) => ({ name })),
  ...(filter ? { dimensionFilter: filter } : {}),
});

/** The queries of one period. Every one but the two `all*`/`marked` reads excludes the marked traffic. */
export function queries(dateRange, filterName) {
  const marked = { filter: { fieldName: 'testDataFilterName', stringFilter: { matchType: 'EXACT', value: filterName } } };
  const external = { notExpression: marked };
  const clean = (dimensions, metrics) => request(dateRange, dimensions, metrics, external);
  return {
    totals: clean([], ['sessions', 'engagedSessions', 'totalUsers', 'eventCount']),
    all: request(dateRange, [], ['sessions', 'eventCount']),
    marked: request(dateRange, [], ['sessions', 'eventCount'], marked),
    sources: clean(['sessionSource', 'sessionMedium'], ['sessions', 'engagedSessions']),
    landings: clean(['landingPage'], ['sessions']),
    locales: clean(['customEvent:locale'], ['sessions']),
    sessionRows: clean(
      ['sessionSource', 'sessionMedium', 'sessionCampaignName', 'landingPage', 'customEvent:locale'],
      ['sessions'],
    ),
    events: clean(['eventName'], ['eventCount', 'totalUsers']),
    pieces: clean(['eventName', 'customEvent:slug', 'customEvent:locale'], ['eventCount', 'totalUsers']),
    marks: clean(['eventName', 'customEvent:slug', 'customEvent:locale', 'customEvent:percent'], ['totalUsers']),
  };
}

/** A value inside a `session-row:` line: one token, spaces as hyphens (declarations.md). */
export const token = (value) => (value.trim() === '' ? '(not-set)' : value.trim().replace(/\s+/g, '-'));

/** A source or medium inside a metric name: `l.instagram.com` is `l_instagram`, `(none)` is `none`. */
export const slugify = (value) =>
  value
    .toLowerCase()
    .replace(/\.com$/, '')
    .split(/[^a-z0-9]+/)
    .filter(Boolean)
    .join('_') || 'not_set';

/** The channel a session source belongs to, in the spelling of the earlier collection files. */
export function channelOf(source) {
  const s = source.toLowerCase();
  if (s.includes('linkedin') || s === 'lnkd.in') return 'linkedin';
  if (s.includes('instagram')) return 'instagram';
  if (s.includes('whatsapp') || s === 'wa.me') return 'whatsapp';
  if (['x', 'x.com', 't.co', 'twitter', 'twitter.com'].includes(s)) return 'x';
  return slugify(s);
}

/** A landing page inside a metric name, spelled as the earlier `views_path_*` lines spell a path. */
export function pathName(path) {
  if (path === '' || path === '(not set)') return 'not_set';
  const parts = path.split('?')[0].split('/').filter(Boolean);
  if (parts.length === 0) return 'root';
  return (parts[0] === 'blog' ? ['neutral', ...parts] : parts).join('_').replace(/\s+/g, '-');
}

/** Sum `metric index` of rows under a key; rows that share a name are one figure. */
function sumBy(rows, keyOf, index = 0) {
  const sums = new Map();
  for (const row of rows) sums.set(keyOf(row), (sums.get(keyOf(row)) ?? 0) + row.m[index]);
  return sums;
}

const figure = (metric, value, n) => `figure: ga4 ${metric} ${value} ${n}`;
const none = (what) => `# ${what}: no rows returned`;

function totalLines(totals) {
  if (!totals) return [none('sessions')];
  const [sessions, engaged, users, events] = totals.m;
  return [
    figure('sessions', sessions, sessions),
    figure('engaged_sessions', engaged, sessions),
    figure('total_users', users, users),
    figure('event_count', events, events),
  ];
}

function markedLines(marked, all) {
  if (!marked || !all) return [none('marked internal traffic')];
  return [
    figure('marked_internal_sessions', marked.m[0], all.m[0]),
    figure('marked_internal_events', marked.m[1], all.m[1]),
  ];
}

function sourceLines(rows, total) {
  if (total === undefined || rows.length === 0) return [none('sessions by source and medium')];
  const bySource = sumBy(rows, (r) => `${slugify(r.d[0])}_${slugify(r.d[1])}`);
  const byChannel = sumBy(rows, (r) => channelOf(r.d[0]));
  const engaged = sumBy(rows, (r) => channelOf(r.d[0]), 1);
  return [
    ...[...byChannel].map(([name, v]) => figure(`sessions_channel_${name}`, v, total)),
    ...[...byChannel].map(([name, v]) => figure(`engaged_sessions_channel_${name}`, engaged.get(name), v)),
    ...[...bySource].map(([name, v]) => figure(`sessions_source_${name}`, v, total)),
  ];
}

function splitLines(rows, total, prefix, nameOf, what) {
  if (total === undefined || rows.length === 0) return [none(what)];
  return [...sumBy(rows, (r) => nameOf(r.d[0]))].map(([name, v]) => figure(`${prefix}_${name}`, v, total));
}

function eventLines(rows, declared, total) {
  const seen = new Set(rows.map((r) => r.d[0]));
  const absent = declared.filter((name) => !seen.has(name)).map((name) => none(`event ${name}`));
  if (total === undefined || rows.length === 0) return [none('events'), ...absent];
  return [...rows.map((r) => figure(`event_${r.d[0]}`, r.m[0], total)), ...absent];
}

/** `slug` to the piece key that owns it. A slug that is no published article's maps to nothing. */
export function pieceKeys(editions) {
  const keys = new Map();
  for (const [key, pair] of editions) for (const slug of Object.values(pair)) keys.set(slug, key);
  return keys;
}

/** `<event>_events:<piece>:<language>` and `<event>_users:...`; the sample size is the whole site's count of that event. */
function pieceLines(rows, events, editions) {
  const keys = pieceKeys(editions);
  const totals = new Map(events.map((r) => [r.d[0], r.m]));
  const groups = new Map();
  for (const row of rows) {
    const [event, slug, locale] = row.d;
    if (!keys.has(slug) || !['pt', 'en'].includes(locale) || !totals.has(event)) continue;
    const id = `${event} ${keys.get(slug)} ${locale}`;
    groups.set(id, [...(groups.get(id) ?? []), row]);
  }
  if (groups.size === 0) return [none('events by piece and language')];
  return [...groups].flatMap(([id, members]) => {
    const [event, piece, locale] = id.split(' ');
    const [eventTotal, userTotal] = totals.get(event);
    const count = members.reduce((n, r) => n + r.m[0], 0);
    const lines = [figure(`${event}_events:${piece}:${locale}`, count, eventTotal)];
    // Users cannot be added across two slugs of one piece: the same reader may be in both.
    if (members.length === 1) lines.push(figure(`${event}_users:${piece}:${locale}`, members[0].m[1], userTotal));
    return lines;
  });
}

/** The percentages `useArticleProgress` sends. A mark is a block entering the screen, not proof of reading. */
const MARKS = ['25', '50', '75'];

/**
 * `article_progress_<mark>_users:<piece>:<language>`, one per mark; the sample size is the whole site's
 * `article_progress` users. A mark with no row is named in a `#` line and never written as zero.
 */
function markLines(rows, events, editions) {
  const keys = pieceKeys(editions);
  const userTotal = events.find((r) => r.d[0] === 'article_progress')?.m[1];
  const pieces = new Map();
  for (const row of rows) {
    const [event, slug, locale, percent] = row.d;
    if (event !== 'article_progress' || !keys.has(slug) || !['pt', 'en'].includes(locale)) continue;
    if (!MARKS.includes(percent)) continue;
    const id = `${keys.get(slug)}:${locale}`;
    const marks = pieces.get(id) ?? new Map();
    pieces.set(id, marks.set(percent, [...(marks.get(percent) ?? []), row.m[0]]));
  }
  if (userTotal === undefined || pieces.size === 0) return [none('article_progress by mark')];
  return [...pieces].flatMap(([id, marks]) =>
    MARKS.map((mark) => {
      const name = `article_progress_${mark}_users:${id}`;
      const users = marks.get(mark);
      if (!users) return none(name);
      // The same rule as for events: a reader may be under both slugs.
      if (users.length > 1) return `# ${name}: no figure, two slugs of this piece have rows and their users cannot be added`;
      return figure(name, users[0], userTotal);
    }),
  );
}

function sessionRowLines(rows) {
  if (rows.length === 0) return [none('session rows')];
  return rows.map((r) => `session-row: ${r.d.map(token).join(' ')} ${r.m[0]}`);
}

/** The collection file of one period. */
export function collectionLines(reports, { startDate, endDate, today, filterName, declaredEvents, editions }) {
  const rows = (name) => reports[name].rows;
  const totals = rows('totals')[0];
  const sessions = totals?.m[0];
  const lines = [
    `collected: yes ${today} ga4-data-api`,
    `internal-traffic: testing-excluded-by-query ${TESTING_SINCE} every figure and session row excludes testDataFilterName "${filterName}"; marked_internal_* counts what was removed`,
    `# Window (site): ${startDate} through ${endDate}. Read by apps/fed/scripts/funnel-ga4.mjs; never compared with the GA interface.`,
  ];
  if (startDate < TESTING_SINCE) {
    lines.push(`# warning: the window starts before ${TESTING_SINCE}, so it is only partly filtered.`);
  }
  if (Object.values(reports).some((r) => r.thresholded)) {
    lines.push('# warning: GA4 applied thresholding and hid small rows; totals may be low.');
  }
  lines.push(
    ...totalLines(totals),
    ...markedLines(rows('marked')[0], rows('all')[0]),
    ...sourceLines(rows('sources'), sessions),
    ...splitLines(rows('landings'), sessions, 'sessions_landing', pathName, 'sessions by landing page'),
    '# locale is an event parameter: one session can count under two values, so the sessions_locale_* lines',
    '# can add up to more than `sessions`. Take the total from `sessions`.',
    ...splitLines(rows('locales'), sessions, 'sessions_locale', slugify, 'sessions by locale'),
    ...eventLines(rows('events'), declaredEvents, totals?.m[3]),
    ...pieceLines(rows('pieces'), rows('events'), editions),
    ...markLines(rows('marks'), rows('events'), editions),
    '# Session rows are split by locale, so their sum can exceed `sessions` for the same reason.',
    ...sessionRowLines(rows('sessionRows')),
  );
  return lines;
}

/** The event names the site emits, read from `lib/analytics.ts` so no list is kept here. */
export const declaredEvents = (source) => [...source.matchAll(/trackEvent\('([a-z_]+)'/g)].map((m) => m[1]);

/** The filter's exact name, from the `internal-traffic-filter:` line of the declarations file. */
export function readFilterName(declarations) {
  const match = /^internal-traffic-filter: verified \S+ \S+ (.+) (Testing|Active)$/m.exec(declarations);
  if (!match) throw new Failure('declarations.md carries no verified internal-traffic-filter: line');
  if (match[2] !== 'Testing') {
    throw new Failure(`the internal-traffic filter is ${match[2]}; this script excludes it by query only while it is Testing`);
  }
  return match[1];
}

const isDay = (value) => /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value));

export function parseArgs(argv) {
  const check = argv[0] === '--check';
  const dates = check ? argv.slice(1) : argv;
  if (check && dates.length === 0) return { check, ...CHECK_RANGE };
  const [startDate, endDate] = dates;
  if (dates.length !== 2 || !isDay(startDate) || !isDay(endDate) || startDate > endDate) throw new Failure(USAGE);
  return { check, startDate, endDate };
}

function readRepository(repo) {
  const read = (...path) => readFileSync(join(repo, ...path), 'utf8');
  return {
    declarations: read('docs', 'funnel-review', 'declarations.md'),
    analytics: read('apps', 'fed', 'src', 'lib', 'analytics.ts'),
  };
}

async function readEditions(repo) {
  const routes = await import(join(repo, 'apps', 'fed', 'scripts', 'routes.mjs'));
  const blog = join(repo, 'apps', 'fed', 'src', 'content', 'blog');
  return routes.buildBlogEditions(readdirSync(blog), (f) => readFileSync(join(blog, f), 'utf8'));
}

async function collect(args, { repo, today, ...context }) {
  const { declarations, analytics } = readRepository(repo);
  const filterName = readFilterName(declarations);
  const dateRange = { startDate: args.startDate, endDate: args.endDate };
  const reports = {};
  // One at a time, and nothing is printed until all answered: a failure leaves no partial file.
  for (const [name, body] of Object.entries(queries(dateRange, filterName))) {
    reports[name] = await runReport(body, context);
  }
  return collectionLines(reports, {
    ...dateRange,
    today,
    filterName,
    declaredEvents: declaredEvents(analytics),
    editions: await readEditions(repo),
  });
}

/** The CLI. Returns the exit code. */
export async function main(argv, { env, repo, fetchImpl, proxied, today, out = console.log, err = console.error }) {
  try {
    const args = parseArgs(argv);
    const property = env.GA_PROPERTY_ID;
    if (!/^\d+$/.test(property ?? '')) {
      throw new Failure('BLOCKER analytics property not declared: set GA_PROPERTY_ID to the numeric GA4 property id.');
    }
    const context = { fetchImpl, property, proxied };
    if (args.check) {
      const dateRange = { startDate: args.startDate, endDate: args.endDate };
      const { status, rows } = await runReport(request(dateRange, ['date'], ['sessions']), context);
      out(rows.length === 0 ? `status ${status}, no rows returned` : `status ${status}, rows ${rows.length}`);
      return 0;
    }
    for (const line of await collect(args, { ...context, repo, today })) out(line);
    return 0;
  } catch (error) {
    if (!(error instanceof Failure)) throw error;
    // One line per failure: no value inside a message can start a second one.
    err(error.message.replace(/[\r\n]+/g, ' '));
    return error.message === USAGE ? 2 : 1;
  }
}

/* c8 ignore start -- the entry guard; main() and useEnvProxy() are what the suite exercises */
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = await main(process.argv.slice(2), {
    env: process.env,
    repo: resolve(import.meta.dirname, '..', '..', '..'),
    fetchImpl: fetch,
    proxied: useEnvProxy(process.env),
    today: new Date().toISOString().slice(0, 10),
  });
}
/* c8 ignore stop */
