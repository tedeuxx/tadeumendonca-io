// The delivery-economics snapshot contract, version 1 (#691, ADR-0055).
//
// ONE VALIDATOR, AND IT IS THIS FILE. The producer (`scripts/economics-source.mjs`) builds a snapshot from a
// closed key set; this module decides whether a snapshot is admissible. The loader (`./economics.ts`) runs it
// at module load, so a committed snapshot that fails it fails the build and the prerender, and the data test
// runs it over every committed file. The producer's own test runs it over what the producer emits, so the two
// halves cannot disagree about the shape without a red suite.
//
// HAND-WRITTEN, NOT A SCHEMA LIBRARY. No validation library is a dependency of this app, and adding one for a
// single contract is a new dependency class (ADR-0055 records the choice). The cost is that the shape below is
// spelled twice, once as types and once as checks; the producer test is what keeps them honest.
//
// WHAT IS REFUSED, AND WHY EACH IS A REFUSAL RATHER THAN A WARNING:
//   - an unknown key at any level: the public boundary is an allowlist, so a field nobody decided to publish
//     must not ride along because it was convenient for the producer;
//   - a machine-local path or a private directory name in any string;
//   - an Issue or repository outside the allowlisted public repositories;
//   - a number where the money must reconcile and does not;
//   - zero where the contract says unknown: unknown is `null`, and a `0` that stands for "not measured" is the
//     defect this whole surface exists to prevent.

export const SCHEMA_VERSION = 1;
/** The method the producer writes today. */
export const METHOD_VERSION = '1.2.0';
/**
 * Every method a committed snapshot may carry. A published period is immutable, so a snapshot written under an
 * earlier method stays valid under the contract it was written to: 1.0.0 has no Issue table (October 2026);
 * 1.1.0 adds the Issue table, the per-Issue allocation and the coverage threshold (#823); 1.2.0 adds the per-Issue
 * delivery rows that throughput, flow time and quality yield are derived from (#824).
 */
export const METHOD_VERSIONS = ['1.0.0', '1.1.0', '1.2.0'] as const;
export type MethodVersion = (typeof METHOD_VERSIONS)[number];

/**
 * The coverage a provider's runs must reach before its spend is allocated to Issues, in basis points of runs that
 * reported native usage. The builder's reversible choice (ADR-0055, #823); the snapshot carries it and this pins it
 * to the method, so a snapshot cannot claim a lower bar than the method it names.
 */
export const COVERAGE_THRESHOLD_BP = 8000;

/** The tracker's routing labels, the only values an Issue's declared type may take. */
export const ISSUE_TYPES = ['product', 'loop', 'content'] as const;
export type IssueType = (typeof ISSUE_TYPES)[number];

/** The worklog contract's outcome vocabulary (method 1.2.0). */
export const OUTCOMES = ['accepted', 'reopened', 'cancelled', 'superseded', 'no_longer_relevant'] as const;
export type Outcome = (typeof OUTCOMES)[number];

/**
 * How many comparable complete periods movement needs before it may be stated (ADR-0055: one period is a baseline,
 * and no trend before three comparable complete periods).
 */
export const MOVEMENT_MIN_PERIODS = 3;

/** The public repositories whose Issues may be counted. Anything else is refused, never filtered. */
export const ALLOWED_REPOSITORIES = ['tedeuxx/mhw', 'tedeuxx/tadeumendonca-io'] as const;

/** The providers, in display order. Each one is always present, so an absent provider cannot read as zero. */
export const PROVIDERS = ['anthropic', 'openai', 'kiro'] as const;
export type Provider = (typeof PROVIDERS)[number];

/** The native consumption metric each provider reports through the worklog `usage` object. */
export const PROVIDER_METRICS: Record<Provider, readonly Metric[]> = {
  anthropic: ['tokens_input', 'tokens_output'],
  openai: ['tokens_input', 'tokens_output'],
  kiro: ['credits'],
};

export const METRICS = ['tokens_input', 'tokens_output', 'credits'] as const;
export type Metric = (typeof METRICS)[number];

/** Currencies with a known minor unit. No FX policy exists in method 1.0.0, so nothing is ever converted. */
export const CURRENCY_MINOR_DIGITS = { USD: 2, BRL: 2, EUR: 2 } as const;
export type Currency = keyof typeof CURRENCY_MINOR_DIGITS;

export const SPEND_STATES = ['owner-attested', 'pending-attestation', 'no-subscription'] as const;
export type SpendState = (typeof SPEND_STATES)[number];

export const COVERAGE_STATES = ['complete', 'partial', 'none'] as const;
export type CoverageState = (typeof COVERAGE_STATES)[number];

export const AXES = [
  'throughput',
  'laborIntensity',
  'aiConsumption',
  'allocatedCost',
  'aiConsumptionIntensity',
  'costIntensity',
  'flowTime',
  'qualityYield',
  'baselineChange',
  'deliveryMix',
  'regime',
  'coverage',
  'sharedUnallocated',
  'movement',
] as const;
export type Axis = (typeof AXES)[number];

export const AXIS_STATES = [
  'measured',
  'partial',
  'not-measured',
  'pending',
  'not-estimable',
  'not-yet-instrumented',
] as const;
export type AxisState = (typeof AXIS_STATES)[number];

export interface BillingPeriod {
  start: string;
  end: string;
}

export interface Spend {
  state: SpendState;
  plan: string | null;
  basis: 'subscription' | null;
  billing_period: BillingPeriod | null;
  amount_minor: number | null;
  currency: Currency | null;
  evidence_ref: string | null;
}

export interface MetricSum {
  sum: number | null;
  runs: number;
}

export interface Consumption {
  coverage: CoverageState;
  runs: number;
  native_runs: number;
  unavailable_runs: number;
  unrecorded_runs: number;
  issues: number;
  metrics: Record<Metric, MetricSum>;
}

export interface RegimeEntry {
  model: string;
  effort: string | null;
  runs: number;
}

/** One Issue's share of one provider's period (method 1.1.0). `null` is unknown, never zero. */
export interface IssueAllocation {
  ref: string;
  runs: number;
  native_runs: number;
  units: number | null;
  share_bp: number | null;
  allocated_minor: number | null;
}

export interface Allocation {
  state: 'estimable' | 'not-estimable';
  allocated_minor: number | null;
  shared_unallocated_minor: number | null;
  rounding_minor: number | null;
  /** Method 1.1.0 and later. */
  issues?: IssueAllocation[];
}

/** One Issue the period's runs touched: its declared type and its frozen story points (method 1.1.0). */
export interface IssueEntry {
  ref: string;
  type: IssueType | null;
  sp: number | null;
}

/**
 * One Issue's delivery in the period (method 1.2.0, #824): its latest outcome inside the period, the elapsed flow
 * hours when that outcome is `accepted`, and how many reopens were recorded on it inside the period.
 */
export interface DeliveryRow {
  ref: string;
  outcome: Outcome | null;
  flow_hours: number | null;
  reopened: number;
}

export interface ProviderCard {
  provider: Provider;
  spend: Spend;
  consumption: Consumption;
  regime: RegimeEntry[];
  allocation: Allocation;
}

export interface CoverageSource {
  instrument: 'worklog-export-v1';
  command: string;
  export_sha256: string;
  cutoff: string;
  repositories: { repository: string; pagination_complete: boolean }[];
  issues_in_export: number;
  issues_refused: string[];
  unattributed_runs: number;
}

export interface ScorecardEntry {
  axis: Axis;
  state: AxisState;
}

export interface Snapshot {
  schema_version: 1;
  method_version: string;
  period: { id: string; start: string; end: string };
  as_of: string;
  coverage_source: CoverageSource;
  /** Method 1.1.0 and later. */
  coverage_threshold_bp?: number;
  /** Method 1.1.0 and later. */
  issues?: IssueEntry[];
  /** Method 1.2.0 and later. */
  delivery?: DeliveryRow[];
  providers: ProviderCard[];
}

/** The same family of machine-local spellings the worklog producer refuses, applied to every public string. */
export const PRIVATE_PATTERN =
  /\/tmp\/|~\/|\/var\/folders\/|\/home\/|\/Users\/|\/private\/|file:\/\/|\.brand(?![a-z0-9_-])|\b[a-z]:\\/i;

const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** How many of a set of runs carried a native usage report: none, all, or some of them. */
type NativeShare = 'none' | 'all' | 'some';
function nativeShare(native: number, runs: number): NativeShare {
  if (native === 0) return 'none';
  return native === runs ? 'all' : 'some';
}
const COVERAGE_BY_SHARE: Record<NativeShare, CoverageState> = { none: 'none', all: 'complete', some: 'partial' };
const CONSUMPTION_BY_SHARE: Record<NativeShare, AxisState> = { none: 'not-measured', all: 'measured', some: 'partial' };
const PERIOD_ID = /^(\d{4})-(0[1-9]|1[0-2])$/;
const SHA256 = /^[0-9a-f]{64}$/;
const ISSUE_REF = /^[^/\s]+\/[^/#\s]+#[1-9]\d*$/;
const UTC = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/;
/** A model or effort identifier, as the worklog contract admits one. */
export const IDENTIFIER = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,63}$/;
/** A plan label is a vendor's product name: short, printable, no path separators. */
export const PLAN_LABEL = /^[A-Za-z0-9][A-Za-z0-9 .+()-]{0,47}$/;
/** The only place an attestation may live: an owner comment on this Issue. */
export const EVIDENCE_REF = /^https:\/\/github\.com\/tedeuxx\/tadeumendonca-io\/issues\/691#issuecomment-[1-9]\d*$/;

export class SnapshotError extends Error {}

const fail = (where: string, why: string): never => {
  throw new SnapshotError(`${where}: ${why}`);
};

type Obj = Record<string, unknown>;

function object(value: unknown, keys: readonly string[], where: string): Obj {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) fail(where, 'must be an object');
  const obj = value as Obj;
  const extra = Object.keys(obj).filter((k) => !keys.includes(k));
  if (extra.length) fail(where, `unknown key ${[...extra].sort((a, b) => a.localeCompare(b)).join(', ')}`);
  const missing = keys.filter((k) => !(k in obj));
  if (missing.length) fail(where, `missing ${missing.join(', ')}`);
  return obj;
}

function count(value: unknown, where: string): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0) fail(where, 'must be a non-negative integer');
  return value as number;
}

function nullableCount(value: unknown, where: string): number | null {
  return value === null ? null : count(value, where);
}

function str(value: unknown, pattern: RegExp, where: string): string {
  if (typeof value !== 'string' || !pattern.test(value)) fail(where, 'has an invalid value');
  return value as string;
}

function member<T extends string>(value: unknown, set: readonly T[], where: string): T {
  if (typeof value !== 'string' || !(set as readonly string[]).includes(value)) fail(where, `must be one of ${set.join(', ')}`);
  return value as T;
}

/** Every string anywhere in the snapshot, checked against the private-path pattern in one pass. */
function noPrivateStrings(value: unknown, where: string): void {
  if (typeof value === 'string') {
    if (PRIVATE_PATTERN.test(value)) fail(where, 'contains private or machine-local material');
  } else if (Array.isArray(value)) {
    value.forEach((item, index) => noPrivateStrings(item, `${where}[${index}]`));
  } else if (typeof value === 'object' && value !== null) {
    for (const [key, item] of Object.entries(value)) noPrivateStrings(item, `${where}.${key}`);
  }
}

/** A period id's calendar bounds: its first and last day, as YYYY-MM-DD. */
export function periodBounds(id: string): { start: string; end: string } {
  const match = PERIOD_ID.exec(id);
  if (!match) throw new SnapshotError(`period ${id}: must be YYYY-MM`);
  const year = Number(match[1]);
  const month = Number(match[2]);
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return { start: `${match[1]}-${match[2]}-01`, end: `${match[1]}-${match[2]}-${String(last).padStart(2, '0')}` };
}

function validateSpend(value: unknown, where: string): void {
  const spend = object(value, ['state', 'plan', 'basis', 'billing_period', 'amount_minor', 'currency', 'evidence_ref'], where);
  const state = member(spend.state, SPEND_STATES, `${where}.state`);
  if (state === 'owner-attested') {
    str(spend.plan, PLAN_LABEL, `${where}.plan`);
    member(spend.basis, ['subscription'] as const, `${where}.basis`);
    const period = object(spend.billing_period, ['start', 'end'], `${where}.billing_period`);
    const start = str(period.start, DATE, `${where}.billing_period.start`);
    const end = str(period.end, DATE, `${where}.billing_period.end`);
    if (end < start) fail(`${where}.billing_period`, 'ends before it starts');
    count(spend.amount_minor, `${where}.amount_minor`);
    member(spend.currency, Object.keys(CURRENCY_MINOR_DIGITS) as Currency[], `${where}.currency`);
    str(spend.evidence_ref, EVIDENCE_REF, `${where}.evidence_ref`);
    return;
  }
  // Pending and no-subscription carry NO amount. A `0` here would be the exact reading the surface refuses.
  for (const key of ['plan', 'basis', 'billing_period', 'amount_minor', 'currency'] as const) {
    if (spend[key] !== null) fail(`${where}.${key}`, `must be null when the spend is ${state}`);
  }
  if (state === 'no-subscription') str(spend.evidence_ref, EVIDENCE_REF, `${where}.evidence_ref`);
  else if (spend.evidence_ref !== null) fail(`${where}.evidence_ref`, 'must be null while attestation is pending');
}

function validateConsumption(value: unknown, provider: Provider, where: string): void {
  const c = object(value, ['coverage', 'runs', 'native_runs', 'unavailable_runs', 'unrecorded_runs', 'issues', 'metrics'], where);
  const coverage = member(c.coverage, COVERAGE_STATES, `${where}.coverage`);
  const runs = count(c.runs, `${where}.runs`);
  const native = count(c.native_runs, `${where}.native_runs`);
  const unavailable = count(c.unavailable_runs, `${where}.unavailable_runs`);
  const unrecorded = count(c.unrecorded_runs, `${where}.unrecorded_runs`);
  const issues = count(c.issues, `${where}.issues`);
  if (native + unavailable + unrecorded !== runs) fail(where, 'run counts do not add up to runs');
  if (issues > runs) fail(`${where}.issues`, 'cannot exceed runs');
  if ((runs === 0) !== (issues === 0)) fail(`${where}.issues`, 'runs and issues must be zero together');
  const expected: CoverageState = COVERAGE_BY_SHARE[nativeShare(native, runs)];
  if (coverage !== expected) fail(`${where}.coverage`, `must be ${expected} for these counts`);
  const metrics = object(c.metrics, METRICS, `${where}.metrics`);
  for (const metric of METRICS) {
    const m = object(metrics[metric], ['sum', 'runs'], `${where}.metrics.${metric}`);
    const sum = nullableCount(m.sum, `${where}.metrics.${metric}.sum`);
    const metricRuns = count(m.runs, `${where}.metrics.${metric}.runs`);
    if (metricRuns > native) fail(`${where}.metrics.${metric}.runs`, 'cannot exceed native runs');
    // Null iff no run reported the metric: an observed sum is never invented, and an unobserved one is never 0.
    if ((sum === null) !== (metricRuns === 0)) fail(`${where}.metrics.${metric}`, 'sum must be null exactly when no run reported it');
    if (metricRuns > 0 && !PROVIDER_METRICS[provider].includes(metric)) {
      fail(`${where}.metrics.${metric}`, `is not a native unit for ${provider}`);
    }
  }
}

function validateRegime(value: unknown, where: string): void {
  if (!Array.isArray(value)) fail(where, 'must be an array');
  const seen = new Set<string>();
  (value as unknown[]).forEach((item, index) => {
    const at = `${where}[${index}]`;
    const entry = object(item, ['model', 'effort', 'runs'], at);
    const model = str(entry.model, IDENTIFIER, `${at}.model`);
    const effort = entry.effort === null ? null : str(entry.effort, IDENTIFIER, `${at}.effort`);
    if (count(entry.runs, `${at}.runs`) === 0) fail(`${at}.runs`, 'must be positive');
    const key = `${model}\u0000${effort ?? ''}`;
    if (seen.has(key)) fail(at, 'duplicates an earlier model and effort pair');
    seen.add(key);
  });
}

/**
 * The reconciliation, in integer minor units: allocated + shared/unallocated + rounding == paid, per provider.
 * While allocation is not estimable nothing is allocated, so the whole attested amount is shared/unallocated.
 */
function validateAllocation(value: unknown, card: Obj, method: MethodVersion, issueRefs: Set<string>, where: string): void {
  const spend = card.spend as Spend;
  const keys = ['state', 'allocated_minor', 'shared_unallocated_minor', 'rounding_minor'];
  const a = object(value, method === '1.0.0' ? keys : [...keys, 'issues'], where);
  const state = member(a.state, ['estimable', 'not-estimable'] as const, `${where}.state`);
  const allocated = nullableCount(a.allocated_minor, `${where}.allocated_minor`);
  const shared = nullableCount(a.shared_unallocated_minor, `${where}.shared_unallocated_minor`);
  const rounding = nullableCount(a.rounding_minor, `${where}.rounding_minor`);
  if (state === 'not-estimable' && allocated !== null) fail(`${where}.allocated_minor`, 'must be null while not estimable');
  if (state === 'estimable' && allocated === null) fail(`${where}.allocated_minor`, 'must be a number when estimable');
  reconcile(spend, state, allocated, shared, rounding, where);
  if (method !== '1.0.0') validateIssueAllocations(a.issues, card, state, allocated, issueRefs, `${where}.issues`);
}

/** The money half of an allocation: nothing without an attested spend, and an exact sum with one. */
function reconcile(
  spend: Spend,
  state: 'estimable' | 'not-estimable',
  allocated: number | null,
  shared: number | null,
  rounding: number | null,
  where: string,
): void {
  if (spend.state !== 'owner-attested') {
    if (state === 'estimable') fail(`${where}.state`, 'cannot be estimable without an attested amount');
    if (shared !== null || rounding !== null) fail(where, 'carries amounts without an attested spend');
    return;
  }
  if (shared === null || rounding === null) fail(where, 'must carry shared/unallocated and rounding for an attested spend');
  if ((allocated ?? 0) + (shared as number) + (rounding as number) !== spend.amount_minor) {
    fail(where, 'does not reconcile with the attested amount');
  }
}

/** floor(a × b / c) exactly, for counts that may exceed a float's exact range once multiplied. */
const floorDiv = (a: number, b: number, c: number): number => Number((BigInt(a) * BigInt(b)) / BigInt(c));

/** A largest-remainder part is the floor of its exact proportion or one more, and never anything else. */
function withinRemainder(part: number, total: number, units: number, sum: number, where: string): void {
  const floor = floorDiv(total, units, sum);
  if (part !== floor && part !== floor + 1) fail(where, 'is not the largest-remainder share of its units');
}

interface IssueRow {
  at: string;
  ref: string;
  runs: number;
  native: number;
  units: number | null;
  share: number | null;
  amount: number | null;
}

/** One row of a provider's Issue table, checked on its own. */
function issueRow(item: unknown, issueRefs: Set<string>, at: string): IssueRow {
  const row = object(item, ['ref', 'runs', 'native_runs', 'units', 'share_bp', 'allocated_minor'], at);
  const ref = str(row.ref, ISSUE_REF, `${at}.ref`);
  if (!issueRefs.has(ref)) fail(`${at}.ref`, 'is not in the period’s Issue list');
  const runs = count(row.runs, `${at}.runs`);
  const native = count(row.native_runs, `${at}.native_runs`);
  if (runs === 0) fail(`${at}.runs`, 'must be positive');
  if (native > runs) fail(`${at}.native_runs`, 'cannot exceed runs');
  const units = nullableCount(row.units, `${at}.units`);
  if ((units === null) !== (native === 0)) fail(`${at}.units`, 'must be null exactly when no run reported native usage');
  return {
    at,
    ref,
    runs,
    native,
    units,
    share: nullableCount(row.share_bp, `${at}.share_bp`),
    amount: nullableCount(row.allocated_minor, `${at}.allocated_minor`),
  };
}

/**
 * One largest-remainder column of the table (the unit shares or the amounts). Where `applies` is false, or the
 * Issue reported nothing, the cell must be null; elsewhere it must be the floor of its proportion or one more.
 */
function validateParts(
  rows: IssueRow[],
  field: 'share' | 'amount',
  column: string,
  whole: number,
  total: number,
  applies: boolean,
  messages: { mustBeNull: string; mustBeNumber: string },
): void {
  for (const row of rows) {
    const part = row[field];
    if (!applies || row.units === null) {
      if (part !== null) fail(`${row.at}.${column}`, messages.mustBeNull);
    } else if (part === null) {
      fail(`${row.at}.${column}`, messages.mustBeNumber);
    } else {
      withinRemainder(part, whole, row.units, total, `${row.at}.${column}`);
    }
  }
}

/**
 * The Issue table of one provider (method 1.1.0). Every count agrees with the provider's consumption, the unit
 * shares sum to 10000 exactly when anything was reported, and an allocation exists exactly when the coverage
 * reaches the threshold: a snapshot cannot claim an allocation its own counts do not support.
 */
function validateIssueAllocations(
  value: unknown,
  card: Obj,
  state: 'estimable' | 'not-estimable',
  allocated: number | null,
  issueRefs: Set<string>,
  where: string,
): void {
  if (!Array.isArray(value)) fail(where, 'must be an array');
  const provider = card.provider as Provider;
  const consumption = card.consumption as Consumption;
  const spend = card.spend as Spend;
  const rows = (value as unknown[]).map((item, index) => issueRow(item, issueRefs, `${where}[${index}]`));
  rows.forEach((row, index) => {
    if (index > 0 && compareRefs(rows[index - 1].ref, row.ref) >= 0) fail(row.at, 'must follow the previous Issue in order');
  });
  const sum = (pick: (row: IssueRow) => number) => rows.reduce((n, row) => n + pick(row), 0);
  if (sum((r) => r.runs) !== consumption.runs) fail(where, 'runs do not add up to the provider’s runs');
  if (sum((r) => r.native) !== consumption.native_runs) fail(where, 'native runs do not add up to the provider’s');
  if (rows.length !== consumption.issues) fail(where, 'must list every Issue the provider’s runs touched');
  const total = sum((r) => r.units ?? 0);
  const reported = PROVIDER_METRICS[provider].reduce((n, metric) => n + (consumption.metrics[metric].sum ?? 0), 0);
  if (total !== reported) fail(where, 'units do not add up to the provider’s reported consumption');

  // Unit shares: what was measured, so they render whatever the coverage.
  validateParts(rows, 'share', 'share_bp', 10000, total, total > 0, {
    mustBeNull: 'must be null when nothing was reported',
    mustBeNumber: 'must be a number when units were reported',
  });
  if (total > 0 && sum((r) => r.share ?? 0) !== 10000) fail(where, 'unit shares must sum to 10000');

  // The threshold decides whether an amount exists at all; nothing else may.
  const coverage = consumption.runs === 0 ? null : Math.floor((consumption.native_runs * 10000) / consumption.runs);
  const estimable =
    spend.state === 'owner-attested' && coverage !== null && coverage >= COVERAGE_THRESHOLD_BP && total > 0;
  if ((state === 'estimable') !== estimable) {
    fail(where, estimable ? 'reaches the coverage threshold, so it must be estimable' : 'is below the coverage threshold, so it cannot be estimable');
  }
  validateParts(rows, 'amount', 'allocated_minor', spend.amount_minor ?? 0, total, estimable, {
    mustBeNull: 'must be null when no amount is estimable for it',
    mustBeNumber: 'must be a number when the allocation is estimable',
  });
  if (estimable && sum((r) => r.amount ?? 0) !== allocated) fail(where, 'Issue amounts do not add up to the allocated amount');
}

const compareRefs = (a: string, b: string): number => a.localeCompare(b, 'en', { numeric: true });

/** The period's Issues (method 1.1.0): allowlisted, in order, each with a declared type or null and frozen points. */
function validateIssues(value: unknown, where: string): Set<string> {
  if (!Array.isArray(value)) fail(where, 'must be an array');
  const refs = new Set<string>();
  let previous: string | null = null;
  (value as unknown[]).forEach((item, index) => {
    const at = `${where}[${index}]`;
    const entry = object(item, ['ref', 'type', 'sp'], at);
    const ref = str(entry.ref, ISSUE_REF, `${at}.ref`);
    member(ref.split('#')[0], ALLOWED_REPOSITORIES, `${at}.ref.repository`);
    if (previous !== null && compareRefs(previous, ref) >= 0) fail(at, 'must follow the previous Issue in order');
    previous = ref;
    if (entry.type !== null) member(entry.type, ISSUE_TYPES, `${at}.type`);
    if (entry.sp !== null && count(entry.sp, `${at}.sp`) === 0) fail(`${at}.sp`, 'must be positive');
    refs.add(ref);
  });
  return refs;
}

/**
 * The delivery rows (method 1.2.0): exactly one per period Issue, in the Issue list's order. A flow time exists only
 * for an Issue delivered in the period, and a reopen cannot be recorded without an outcome to show for it.
 */
function validateDelivery(value: unknown, refs: string[], where: string): void {
  if (!Array.isArray(value)) fail(where, 'must be an array');
  const rows = value as unknown[];
  if (rows.length !== refs.length) fail(where, 'must carry one row per period Issue');
  rows.forEach((item, index) => {
    const at = `${where}[${index}]`;
    const row = object(item, ['ref', 'outcome', 'flow_hours', 'reopened'], at);
    if (row.ref !== refs[index]) fail(`${at}.ref`, `must be ${refs[index]} at this position`);
    const outcome = row.outcome === null ? null : member(row.outcome, OUTCOMES, `${at}.outcome`);
    const reopened = count(row.reopened, `${at}.reopened`);
    if (reopened > 0 && outcome === null) fail(`${at}.outcome`, 'cannot be null when a reopen was recorded');
    const flow = nullableCount(row.flow_hours, `${at}.flow_hours`);
    if (flow !== null && outcome !== 'accepted') fail(`${at}.flow_hours`, 'must be null unless the Issue was delivered');
    if (flow === 0) fail(`${at}.flow_hours`, 'must be at least one whole hour');
  });
}

function validateCoverageSource(value: unknown, where: string): void {
  const s = object(
    value,
    ['instrument', 'command', 'export_sha256', 'cutoff', 'repositories', 'issues_in_export', 'issues_refused', 'unattributed_runs'],
    where,
  );
  member(s.instrument, ['worklog-export-v1'] as const, `${where}.instrument`);
  if (typeof s.command !== 'string' || !s.command.startsWith('npm --prefix apps/fed run gen-economics -- ')) {
    fail(`${where}.command`, 'must be the producer command');
  }
  str(s.export_sha256, SHA256, `${where}.export_sha256`);
  str(s.cutoff, UTC, `${where}.cutoff`);
  if (!Array.isArray(s.repositories) || s.repositories.length === 0) fail(`${where}.repositories`, 'must be a non-empty array');
  (s.repositories as unknown[]).forEach((item, index) => {
    const repo = object(item, ['repository', 'pagination_complete'], `${where}.repositories[${index}]`);
    member(repo.repository, ALLOWED_REPOSITORIES, `${where}.repositories[${index}].repository`);
    if (typeof repo.pagination_complete !== 'boolean') fail(`${where}.repositories[${index}].pagination_complete`, 'must be a boolean');
  });
  count(s.issues_in_export, `${where}.issues_in_export`);
  if (!Array.isArray(s.issues_refused)) fail(`${where}.issues_refused`, 'must be an array');
  (s.issues_refused as unknown[]).forEach((ref, index) => {
    const at = `${where}.issues_refused[${index}]`;
    const repo = str(ref, ISSUE_REF, at).split('#')[0];
    member(repo, ALLOWED_REPOSITORIES, `${at}.repository`);
  });
  count(s.unattributed_runs, `${where}.unattributed_runs`);
}

/** Validates a snapshot and returns it typed, or throws a `SnapshotError` naming the first violation. */
export function validateSnapshot(value: unknown, where = 'snapshot'): Snapshot {
  const raw = typeof value === 'object' && value !== null ? (value as Obj).method_version : undefined;
  const method = member(raw, METHOD_VERSIONS, `${where}.method_version`);
  const top = ['schema_version', 'method_version', 'period', 'as_of', 'coverage_source', 'providers'];
  const keys: Record<MethodVersion, string[]> = {
    '1.0.0': top,
    '1.1.0': [...top, 'coverage_threshold_bp', 'issues'],
    '1.2.0': [...top, 'coverage_threshold_bp', 'issues', 'delivery'],
  };
  const s = object(value, keys[method], where);
  if (s.schema_version !== SCHEMA_VERSION) fail(`${where}.schema_version`, `must be ${SCHEMA_VERSION}`);
  const period = object(s.period, ['id', 'start', 'end'], `${where}.period`);
  const bounds = periodBounds(str(period.id, PERIOD_ID, `${where}.period.id`));
  if (period.start !== bounds.start || period.end !== bounds.end) fail(`${where}.period`, 'start and end must bound its month');
  const asOf = str(s.as_of, DATE, `${where}.as_of`);
  if (asOf <= bounds.end) fail(`${where}.as_of`, 'must fall after the period ends');
  validateCoverageSource(s.coverage_source, `${where}.coverage_source`);
  let issueRefs = new Set<string>();
  if (method !== '1.0.0') {
    if (s.coverage_threshold_bp !== COVERAGE_THRESHOLD_BP) fail(`${where}.coverage_threshold_bp`, `must be ${COVERAGE_THRESHOLD_BP} under method ${method}`);
    issueRefs = validateIssues(s.issues, `${where}.issues`);
  }
  if (method === '1.2.0') validateDelivery(s.delivery, [...issueRefs], `${where}.delivery`);
  if (!Array.isArray(s.providers) || s.providers.length !== PROVIDERS.length) fail(`${where}.providers`, 'must list every provider');
  (s.providers as unknown[]).forEach((item, index) => {
    const at = `${where}.providers[${index}]`;
    const card = object(item, ['provider', 'spend', 'consumption', 'regime', 'allocation'], at);
    if (card.provider !== PROVIDERS[index]) fail(`${at}.provider`, `must be ${PROVIDERS[index]} at this position`);
    validateSpend(card.spend, `${at}.spend`);
    validateConsumption(card.consumption, PROVIDERS[index], `${at}.consumption`);
    validateRegime(card.regime, `${at}.regime`);
    validateAllocation(card.allocation, card, method, issueRefs, `${at}.allocation`);
  });
  noPrivateStrings(value, where);
  return value as Snapshot;
}

/**
 * The fourteen scorecard axes, each in its state for this snapshot.
 *
 * DERIVED, NOT STORED. A stored state is a second statement of something the snapshot already says, and the
 * two could disagree; deriving it means a snapshot cannot claim `measured` for an axis its own numbers do not
 * support. What a method cannot measure is fixed here and nowhere else: when an axis gains an instrument
 * (#823, #824) this function changes in the same merge request as the method version. Method 1.1.0 (#823) gave
 * delivery mix an instrument, the declared Issue types, and only a snapshot that carries them reads it. Method
 * 1.2.0 (#824) gave throughput, flow time and quality yield one, the delivery rows.
 *
 * `history` is every committed period; movement reads it (see `deriveMovement`). Observed human labour intensity
 * has no instrument in any method and stays `not-yet-instrumented`: no labour interval enters the snapshot.
 */
export function deriveScorecard(snapshot: Snapshot, history: Snapshot[] = [snapshot]): ScorecardEntry[] {
  const cards = snapshot.providers;
  const native = cards.reduce((n, c) => n + c.consumption.native_runs, 0);
  const runs = cards.reduce((n, c) => n + c.consumption.runs, 0);
  const consumption: AxisState = CONSUMPTION_BY_SHARE[nativeShare(native, runs)];
  let regime: AxisState = 'not-measured';
  if (cards.some((c) => c.regime.length > 0)) regime = native === runs ? 'measured' : 'partial';
  const pending = cards.some((c) => c.spend.state === 'pending-attestation');
  // Allocated cost is about the attested subscriptions only: a provider with none has nothing to allocate.
  const attested = cards.filter((c) => c.spend.state === 'owner-attested');
  const estimable = attested.filter((c) => c.allocation.state === 'estimable').length;
  let allocated: AxisState = 'not-estimable';
  if (estimable > 0) allocated = estimable === attested.length ? 'measured' : 'partial';
  const delivery = deliveryStates(deriveDelivery(snapshot));
  const state: Record<Axis, AxisState> = {
    throughput: delivery.throughput,
    laborIntensity: 'not-yet-instrumented',
    aiConsumption: consumption,
    allocatedCost: allocated,
    aiConsumptionIntensity: 'not-yet-instrumented',
    costIntensity: 'not-yet-instrumented',
    flowTime: delivery.flowTime,
    qualityYield: delivery.qualityYield,
    // One period is a baseline: there is nothing yet to change from or move against.
    baselineChange: 'not-estimable',
    deliveryMix: deliveryMixState(snapshot),
    regime,
    coverage: 'measured',
    sharedUnallocated: pending ? 'pending' : 'measured',
    movement: deriveMovement(snapshot, history).state,
  };
  return AXES.map((axis) => ({ axis, state: state[axis] }));
}

/**
 * What the period delivered, DERIVED from the delivery rows and the frozen points (method 1.2.0), never stored.
 *
 *   delivered        Issues whose latest outcome inside the period is `accepted`;
 *   points           the sum of their frozen story points: planned-scope weight, never value;
 *   unestimated      how many of them carry no frozen estimate, so the sum is never read as complete;
 *   flows            their flow hours where a start was recorded, ascending;
 *   firstPass        delivered Issues with no reopen recorded inside the period;
 *   reopens          reopen outcomes recorded inside the period, over every period Issue;
 *   reopenedIssues   how many period Issues carry at least one;
 *   withOutcome      how many period Issues recorded any outcome inside the period.
 *
 * `null` before method 1.2.0, which records no delivery rows.
 */
export interface DeliverySummary {
  delivered: number;
  points: number;
  unestimated: number;
  flows: number[];
  firstPass: number;
  reopens: number;
  reopenedIssues: number;
  withOutcome: number;
}

export function deriveDelivery(snapshot: Snapshot): DeliverySummary | null {
  if (!snapshot.delivery) return null;
  const sp = new Map((snapshot.issues ?? []).map((issue) => [issue.ref, issue.sp]));
  const delivered = snapshot.delivery.filter((row) => row.outcome === 'accepted');
  return {
    delivered: delivered.length,
    points: delivered.reduce((n, row) => n + (sp.get(row.ref) ?? 0), 0),
    unestimated: delivered.filter((row) => (sp.get(row.ref) ?? null) === null).length,
    flows: delivered.flatMap((row) => (row.flow_hours === null ? [] : [row.flow_hours])).sort((a, b) => a - b),
    firstPass: delivered.filter((row) => row.reopened === 0).length,
    reopens: snapshot.delivery.reduce((n, row) => n + row.reopened, 0),
    reopenedIssues: snapshot.delivery.filter((row) => row.reopened > 0).length,
    withOutcome: snapshot.delivery.filter((row) => row.outcome !== null).length,
  };
}

/** Measured when every one of `total` carries the value, partial when some do, not measured when none do. */
function shareState(have: number, total: number): AxisState {
  if (have === 0) return 'not-measured';
  return have === total ? 'measured' : 'partial';
}

/**
 * The three delivery axes. NOTHING DELIVERED IS NOT A ZERO: a period with no accepted outcome cannot tell "delivered
 * nothing" from "recorded no outcome", so throughput and flow time read `not-measured` rather than 0.
 */
function deliveryStates(d: DeliverySummary | null): Record<'throughput' | 'flowTime' | 'qualityYield', AxisState> {
  if (!d) return { throughput: 'not-yet-instrumented', flowTime: 'not-yet-instrumented', qualityYield: 'not-yet-instrumented' };
  return {
    throughput: shareState(d.delivered - d.unestimated, d.delivered),
    flowTime: shareState(d.flows.length, d.delivered),
    qualityYield: d.withOutcome === 0 ? 'not-measured' : 'measured',
  };
}

/** The lower median of an ascending list: an observed value, never an average of two (the builder's choice). */
export const lowerMedian = (sorted: number[]): number | null => (sorted.length ? sorted[(sorted.length - 1) >> 1] : null);

/**
 * System movement. Comparable periods are the committed ones up to this one, written under the same method, with
 * no spend pending. Below MOVEMENT_MIN_PERIODS it is `not-estimable`, with the count so the page can say why.
 *
 * AT OR ABOVE IT THIS THROWS, on purpose. Which axis moving which way reads as improved, mixed or deteriorated is not
 * decided by any ruling, so a third comparable period fails the build until ADR-0055 is amended with that rule,
 * rather than rendering a movement nobody decided.
 */
export function deriveMovement(snapshot: Snapshot, history: Snapshot[]): { state: AxisState; comparable: number } {
  const comparable = history.filter(
    (s) =>
      s.method_version === snapshot.method_version &&
      s.period.id <= snapshot.period.id &&
      s.providers.every((card) => card.spend.state !== 'pending-attestation'),
  ).length;
  if (comparable >= MOVEMENT_MIN_PERIODS) {
    throw new SnapshotError(`movement: ${comparable} comparable periods exist and no movement rule is decided; amend ADR-0055`);
  }
  return { state: 'not-estimable', comparable };
}

/** Delivery mix is an instrument from method 1.1.0: measured when every Issue's type is declared. */
function deliveryMixState(snapshot: Snapshot): AxisState {
  if (!snapshot.issues) return 'not-yet-instrumented';
  const declared = snapshot.issues.filter((issue) => issue.type !== null).length;
  if (declared === 0) return 'not-measured';
  return declared === snapshot.issues.length ? 'measured' : 'partial';
}

export interface MixRow {
  /** `null` gathers the Issues whose type was not declared. */
  type: IssueType | null;
  issues: number;
  /** The sum of frozen story points over the Issues that carry one: planned-scope weight, never value. */
  points: number;
  /** How many of them carry no frozen estimate, so the sum is never read as complete when it is not. */
  unestimated: number;
}

/**
 * The delivery mix of a period: its Issues by declared type, with their frozen story points. DERIVED from the
 * Issue list, never stored (ADR-0055, option 8). Counted over Issues, never over a provider's units, because units
 * do not add across providers. `null` for a method-1.0.0 snapshot, which has no Issue list.
 */
export function deriveDeliveryMix(snapshot: Snapshot): MixRow[] | null {
  if (!snapshot.issues) return null;
  const order: (IssueType | null)[] = [...ISSUE_TYPES, null];
  return order
    .map((type) => {
      const issues = snapshot.issues!.filter((issue) => issue.type === type);
      return {
        type,
        issues: issues.length,
        points: issues.reduce((n, issue) => n + (issue.sp ?? 0), 0),
        unestimated: issues.filter((issue) => issue.sp === null).length,
      };
    })
    .filter((row) => row.issues > 0);
}
