// The delivery-economics producer (#691, ADR-0055): what the two public inputs become in the snapshot.
//
// THE OUTPUT IS CHECKED BY THE PAGE'S OWN VALIDATOR, imported from `src/`, so the producer and the loader
// cannot disagree about the contract without this file going red. The inputs below are built the way the real
// ones arrive: an export's comments carry worklog event envelopes in their bodies, and an attestation capture
// is `gh issue view 691 --json url,comments` with author and edit fields.
import { describe, it, expect } from 'vitest';
import { createHash } from 'node:crypto';
import { realpathSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateSnapshot } from '../src/data/economicsSchema.ts';
import {
  COVERAGE_THRESHOLD_BP,
  ProducerError,
  allocationOf,
  coverageBp,
  declaredTypes,
  deliveryOf,
  flowHours,
  frozenPoints,
  issueUnits,
  largestRemainder,
  attestationFor,
  buildSnapshot,
  commandFor,
  confinedPath,
  consumptionOf,
  extractEvents,
  harnessKey,
  isFinal,
  minorUnits,
  periodOf,
  periodRuns,
  providerOf,
  refusedIssues,
  regimeOf,
  serialize,
} from './economics-source.mjs';

const OCT = periodOf('2026-10');
const ISSUE_URL = 'https://github.com/tedeuxx/tadeumendonca-io/issues/691';

const event = (over = {}) => ({
  event_id: `e-${Math.random()}`,
  issue: 'tedeuxx/mhw#1',
  timestamp: '2026-10-10T10:00:00Z',
  event_type: 'handoff',
  run_id: 'run-a',
  attribution: { harness: 'Claude Code' },
  revision: { repository: 'tedeuxx/mhw', branch: 'secret-branch-name', commit: 'abcdef1' },
  evidence: ['private evidence text'],
  next_act: 'resume from secret place',
  ...over,
});

const envelope = (e) => `<!-- worklog-event:v1 -->\n\`\`\`json\n${JSON.stringify(e)}\n\`\`\``;

const exportOf = (events, over = {}) => ({
  schema_version: 1,
  cutoff: '2026-11-21T00:00:00Z',
  repositories: [
    { repository: 'tedeuxx/mhw', pagination_complete: false },
    { repository: 'tedeuxx/tadeumendonca-io', pagination_complete: false },
  ],
  prior_inventory: { complete: false, comment_ids: [] },
  comments: events.map((e, i) => ({ repository: 'tedeuxx/mhw', issue: e.issue, comment_id: i + 1, body: envelope(e) })),
  ...over,
});

const attestationBody = (payload) =>
  `Spend for October.\n\n<!-- spend-attestation:v1 -->\n\`\`\`json\n${JSON.stringify(payload)}\n\`\`\`\n`;

const comment = (payload, over = {}) => ({
  url: `${ISSUE_URL}#issuecomment-${over.id ?? 9001}`,
  createdAt: over.createdAt ?? '2026-11-21T09:00:00Z',
  includesCreatedEdit: false,
  author: { login: 'tedeuxx' },
  authorAssociation: 'OWNER',
  body: attestationBody(payload),
  ...over,
});

const PAID = {
  provider: 'anthropic',
  status: 'paid',
  plan: 'Claude Max',
  basis: 'subscription',
  billing_period: { start: '2026-10-05', end: '2026-11-04' },
  amount: '100.00',
  currency: 'USD',
};

const captureOf = (...comments) => ({ url: ISSUE_URL, comments });
const NO_ATTESTATION = captureOf();

const build = (events, attestation = NO_ATTESTATION, refused = [], types = []) => {
  const data = exportOf(events);
  const text = JSON.stringify(data);
  return buildSnapshot({ periodId: '2026-10', exportData: data, exportText: text, attestationCapture: attestation, refused, types });
};

describe('the period', () => {
  it('is a calendar month with an open upper bound', () => {
    expect(OCT).toMatchObject({ start: '2026-10-01', end: '2026-10-31' });
    expect(OCT.until - OCT.from).toBe(31 * 86400000);
    expect(() => periodOf('2026-1')).toThrow(ProducerError);
  });

  it('counts an event on the first instant and refuses the first instant of the next month', () => {
    const runs = periodRuns(
      [
        event({ timestamp: '2026-10-01T00:00:00Z', run_id: 'first' }),
        event({ timestamp: '2026-10-31T23:59:59Z', run_id: 'last' }),
        event({ timestamp: '2026-11-01T00:00:00Z', run_id: 'next' }),
        event({ timestamp: '2026-09-30T23:59:59Z', run_id: 'prev' }),
      ],
      OCT,
    );
    expect(runs).toHaveLength(2);
  });
});

describe('harness → provider', () => {
  it('folds the harness the way the worklog does', () => {
    expect(harnessKey('Claude Code')).toBe('claudecode');
    expect(harnessKey('')).toBe('unknown');
  });
  it('maps each harness to its subscription, and nothing else', () => {
    expect(providerOf('claude-code')).toBe('anthropic');
    expect(providerOf('Codex')).toBe('openai');
    expect(providerOf('Kiro CLI')).toBe('kiro');
    expect(providerOf('Cursor')).toBeNull();
  });
  it('a run with an unmapped harness is counted as unattributed, never in a provider', () => {
    const s = build([event({ attribution: { harness: 'Cursor' } })]);
    expect(s.coverage_source.unattributed_runs).toBe(1);
    expect(s.providers.every((c) => c.consumption.runs === 0)).toBe(true);
  });
});

describe('runs and coverage', () => {
  it('groups events into runs per Issue and run id', () => {
    const runs = periodRuns(
      [event({ run_id: 'a' }), event({ run_id: 'a' }), event({ run_id: 'b' }), event({ issue: 'tedeuxx/mhw#2', run_id: 'a' })],
      OCT,
    );
    expect(runs).toHaveLength(3);
  });

  it('takes the harness of the usage-bearing event over a later one without usage', () => {
    const runs = periodRuns(
      [
        event({ usage: { usage_provenance: 'unavailable' }, attribution: { harness: 'Codex' } }),
        event({ attribution: { harness: 'Claude Code' } }),
      ],
      OCT,
    );
    expect(runs[0].provider).toBe('openai');
  });

  it('labels none, partial and complete exactly as the counts say', () => {
    const native = { usage: { usage_provenance: 'native', tokens_input: 10, tokens_output: 5 } };
    expect(consumptionOf('anthropic', [{ issue: 'x#1', usage: null }]).coverage).toBe('none');
    expect(consumptionOf('anthropic', [{ issue: 'x#1', ...native }, { issue: 'x#1', usage: null }]).coverage).toBe('partial');
    expect(consumptionOf('anthropic', [{ issue: 'x#1', ...native }]).coverage).toBe('complete');
  });

  it('separates unavailable from unrecorded, and counts distinct Issues', () => {
    const c = consumptionOf('anthropic', [
      { issue: 'x#1', usage: { usage_provenance: 'unavailable' } },
      { issue: 'x#1', usage: null },
      { issue: 'x#2', usage: null },
    ]);
    expect(c).toMatchObject({ runs: 3, native_runs: 0, unavailable_runs: 1, unrecorded_runs: 2, issues: 2 });
  });

  it('sums only what was reported: an unreported metric stays null, never zero', () => {
    const c = consumptionOf('anthropic', [
      { issue: 'x#1', usage: { usage_provenance: 'native', tokens_input: 10, tokens_output: null } },
      { issue: 'x#2', usage: { usage_provenance: 'native', tokens_input: 7 } },
    ]);
    expect(c.metrics.tokens_input).toEqual({ sum: 17, runs: 2 });
    expect(c.metrics.tokens_output).toEqual({ sum: null, runs: 0 });
    expect(c.metrics.credits).toEqual({ sum: null, runs: 0 });
  });

  it('refuses a metric that is not the provider’s native unit, and a non-integer one', () => {
    expect(() => consumptionOf('anthropic', [{ issue: 'x#1', usage: { usage_provenance: 'native', credits: 3 } }])).toThrow(
      /not a native unit for anthropic/,
    );
    expect(() => consumptionOf('kiro', [{ issue: 'x#1', usage: { usage_provenance: 'native', credits: 1.5 } }])).toThrow(
      /non-negative integer/,
    );
  });

  it('refuses a run carrying two usage records, as the worklog report does', () => {
    const u = { usage: { usage_provenance: 'unavailable' } };
    expect(() => periodRuns([event(u), event(u)], OCT)).toThrow(/more than one usage record/);
  });

  it('refuses a correction touching the period, and ignores one wholly outside it', () => {
    const correction = (timestamp, corrected) =>
      event({ event_type: 'correction', timestamp, corrected_event: { timestamp: corrected } });
    expect(() => periodRuns([correction('2026-11-02T00:00:00Z', '2026-10-15T00:00:00Z')], OCT)).toThrow(/correction touches/);
    expect(() => periodRuns([correction('2026-10-15T00:00:00Z', '2026-09-01T00:00:00Z')], OCT)).toThrow(/correction touches/);
    expect(periodRuns([correction('2026-12-01T00:00:00Z', '2026-11-15T00:00:00Z')], OCT)).toEqual([]);
  });

  it('refuses an Issue outside the allowlisted public repositories', () => {
    expect(() => periodRuns([event({ issue: 'someone/private#1' })], OCT)).toThrow(/not in an allowlisted public repository/);
  });

  it('refuses a timestamp that is not a date', () => {
    expect(() => periodRuns([event({ timestamp: 'yesterday' })], OCT)).toThrow(/not a date/);
  });
});

describe('the regime', () => {
  it('counts model and effort pairs, ordered, skipping runs that declare no model', () => {
    const r = regimeOf([
      { issue: 'x', usage: { model: 'opus', effort: 'high' } },
      { issue: 'x', usage: { model: 'opus', effort: 'high' } },
      { issue: 'x', usage: { model: 'opus' } },
      { issue: 'x', usage: { model: 'gpt', effort: 'low' } },
      { issue: 'x', usage: { usage_provenance: 'unavailable' } },
      { issue: 'x', usage: null },
    ]);
    expect(r).toEqual([
      { model: 'gpt', effort: 'low', runs: 1 },
      { model: 'opus', effort: null, runs: 1 },
      { model: 'opus', effort: 'high', runs: 2 },
    ]);
  });
  it('refuses a model that is not an identifier', () => {
    expect(() => regimeOf([{ issue: 'x', usage: { model: '/Users/me/model' } }])).toThrow(/not an identifier/);
  });
});

describe('extractEvents', () => {
  it('reads every envelope and de-duplicates by event id', () => {
    const e = event({ event_id: 'same' });
    expect(extractEvents(exportOf([e, e]))).toHaveLength(1);
  });
  it('refuses two different bodies under one event id', () => {
    expect(() => extractEvents(exportOf([event({ event_id: 'same' }), event({ event_id: 'same', run_id: 'z' })]))).toThrow(
      /two different bodies/,
    );
  });
  it('refuses an export that is not schema version 1', () => {
    expect(() => extractEvents({ schema_version: 2, comments: [] })).toThrow(/schema_version 1/);
  });
  it('refuses an envelope with invalid JSON or no event id', () => {
    const bad = { schema_version: 1, comments: [{ comment_id: 1, body: '<!-- worklog-event:v1 -->\n```json\n{nope}\n```' }] };
    expect(() => extractEvents(bad)).toThrow(/invalid worklog event JSON/);
    const noId = { schema_version: 1, comments: [{ comment_id: 1, body: envelope({ issue: 'x' }) }] };
    expect(() => extractEvents(noId)).toThrow(/without event_id/);
  });
  it('a marker quoted inside a sentence is prose, not an envelope', () => {
    const prose = { schema_version: 1, comments: [{ comment_id: 1, body: 'the <!-- worklog-event:v1 --> marker opens an event' }] };
    expect(extractEvents(prose)).toEqual([]);
  });
});

describe('the attestation — the owner’s own comment on #691, and nothing else', () => {
  it('reads a paid entry into an attested spend, in integer minor units', () => {
    const a = attestationFor(captureOf(comment({ period: '2026-10', entries: [PAID] })), OCT);
    expect(a.entries.anthropic).toEqual({
      state: 'owner-attested',
      plan: 'Claude Max',
      basis: 'subscription',
      billing_period: { start: '2026-10-05', end: '2026-11-04' },
      amount_minor: 10000,
      currency: 'USD',
      evidence_ref: `${ISSUE_URL}#issuecomment-9001`,
    });
  });

  it('a no-subscription entry carries no amount but keeps its evidence', () => {
    const a = attestationFor(captureOf(comment({ period: '2026-10', entries: [{ provider: 'kiro', status: 'no-subscription' }] })), OCT);
    expect(a.entries.kiro).toMatchObject({ state: 'no-subscription', amount_minor: null, evidence_ref: `${ISSUE_URL}#issuecomment-9001` });
  });

  it('ignores a marker posted by anyone but the owner', () => {
    const stranger = comment({ period: '2026-10', entries: [PAID] }, { author: { login: 'someone' }, authorAssociation: 'NONE' });
    expect(attestationFor(captureOf(stranger), OCT)).toBeNull();
    const collaborator = comment({ period: '2026-10', entries: [PAID] }, { authorAssociation: 'COLLABORATOR' });
    expect(attestationFor(captureOf(collaborator), OCT)).toBeNull();
  });

  it('ignores an attestation for another period, and returns null when there is none', () => {
    expect(attestationFor(captureOf(comment({ period: '2026-09', entries: [PAID] })), OCT)).toBeNull();
    expect(attestationFor(NO_ATTESTATION, OCT)).toBeNull();
  });

  it('the latest attestation for the period wins — a correction is a new comment', () => {
    const first = comment({ period: '2026-10', entries: [PAID] }, { id: 1, createdAt: '2026-11-21T09:00:00Z' });
    const second = comment({ period: '2026-10', entries: [{ ...PAID, amount: '90.00' }] }, { id: 2, createdAt: '2026-11-22T09:00:00Z' });
    const a = attestationFor(captureOf(second, first), OCT);
    expect(a.entries.anthropic.amount_minor).toBe(9000);
    expect(a.url).toBe(`${ISSUE_URL}#issuecomment-2`);
  });

  it('refuses an edited attestation — the cited URL would point at other text', () => {
    const edited = comment({ period: '2026-10', entries: [PAID] }, { includesCreatedEdit: true });
    expect(() => attestationFor(captureOf(edited), OCT)).toThrow(/edited/);
  });

  it('refuses a capture of any other Issue', () => {
    expect(() => attestationFor({ url: `${ISSUE_URL.slice(0, -3)}692`, comments: [] }, OCT)).toThrow(/not a capture/);
  });

  it('refuses an owner comment with two blocks, or invalid JSON', () => {
    const two = comment({ period: '2026-10', entries: [] });
    two.body += two.body;
    expect(() => attestationFor(captureOf(two), OCT)).toThrow(/exactly one v1 block/);
    const broken = comment({}, { body: '<!-- spend-attestation:v1 -->\n```json\n{broken}\n```' });
    expect(() => attestationFor(captureOf(broken), OCT)).toThrow(/invalid JSON/);
  });

  it('refuses a provider attested twice, an unknown provider and an unknown key', () => {
    expect(() => attestationFor(captureOf(comment({ period: '2026-10', entries: [PAID, PAID] })), OCT)).toThrow(/attested twice/);
    expect(() => attestationFor(captureOf(comment({ period: '2026-10', entries: [{ ...PAID, provider: 'acme' }] })), OCT)).toThrow(
      /provider: one of/,
    );
    expect(() => attestationFor(captureOf(comment({ period: '2026-10', entries: [{ ...PAID, account_id: '42' }] })), OCT)).toThrow(
      /unknown key account_id/,
    );
    expect(() => attestationFor(captureOf(comment({ period: '2026-10', entries: [PAID], note: 'x' })), OCT)).toThrow(/unknown key note/);
  });

  it('refuses a paid entry missing a field, a bad plan, basis, status or billing period', () => {
    const refuse = (entry, why) =>
      expect(() => attestationFor(captureOf(comment({ period: '2026-10', entries: [entry] })), OCT)).toThrow(why);
    const { plan: _plan, ...noPlan } = PAID;
    void _plan;
    refuse(noPlan, /missing plan/);
    refuse({ ...PAID, plan: 'a/b' }, /short product name/);
    refuse({ ...PAID, basis: 'api' }, /must be subscription/);
    refuse({ ...PAID, status: 'maybe' }, /paid or no-subscription/);
    refuse({ ...PAID, billing_period: { start: '2026-11-04', end: '2026-10-05' } }, /start first/);
    refuse({ ...PAID, billing_period: { start: '2026-12-01', end: '2026-12-31' } }, /does not overlap/);
    refuse({ provider: 'kiro', status: 'no-subscription', amount: '0.00' }, /unknown key amount/);
  });
});

describe('minorUnits — exact decimal conversion, no floating point', () => {
  it('converts a two-digit amount', () => {
    expect(minorUnits('100.00', 'USD')).toBe(10000);
    expect(minorUnits('0.07', 'BRL')).toBe(7);
    expect(minorUnits('19.99', 'EUR')).toBe(1999);
  });
  it('refuses the wrong number of decimals, a leading zero, a sign and an unknown currency', () => {
    expect(() => minorUnits('100', 'USD')).toThrow(/exactly 2 decimal places/);
    expect(() => minorUnits('100.0', 'USD')).toThrow(/exactly 2/);
    expect(() => minorUnits('0100.00', 'USD')).toThrow(/exactly 2/);
    expect(() => minorUnits('-1.00', 'USD')).toThrow(/exactly 2/);
    expect(() => minorUnits('1.00', 'JPY')).toThrow(/not one of/);
  });
});

describe('largestRemainder — integer parts that sum to the total exactly', () => {
  it('splits by proportion, the leftover units to the largest remainders', () => {
    // 100 over 1:1:1 → floors 33,33,33 and one unit left, which goes to the first of three equal remainders.
    expect(largestRemainder(100, [1, 1, 1])).toEqual([34, 33, 33]);
    // 10 over 2:3:5 is exact, so nothing is left over.
    expect(largestRemainder(10, [2, 3, 5])).toEqual([2, 3, 5]);
    // 7 over 1:2 → 2.33 and 4.67: floors 2 and 4, the left-over unit to the larger remainder (the second).
    expect(largestRemainder(7, [1, 2])).toEqual([2, 5]);
  });
  it('a zero weight takes nothing and the total still holds', () => {
    expect(largestRemainder(5, [0, 3, 1])).toEqual([0, 4, 1]);
  });
  it('sums exactly for large amounts and token counts, where a float would round', () => {
    const weights = [9007199254, 7, 123456789012, 3];
    const parts = largestRemainder(99990, weights);
    expect(parts.reduce((a, b) => a + b, 0)).toBe(99990);
    const sum = weights.reduce((a, b) => a + b, 0);
    parts.forEach((part, i) => {
      const floor = Math.floor((99990 * weights[i]) / sum);
      expect(part === floor || part === floor + 1).toBe(true);
    });
  });
  it('refuses weights that sum to zero, rather than dividing by it', () => {
    expect(() => largestRemainder(10, [0, 0])).toThrow(/sum to zero/);
  });
});

describe('the coverage the threshold reads', () => {
  it('is the share of runs that reported native usage, rounded down, and null with no run', () => {
    expect(coverageBp(4, 5)).toBe(8000);
    expect(coverageBp(2, 3)).toBe(6666);
    expect(coverageBp(0, 0)).toBeNull();
    expect(COVERAGE_THRESHOLD_BP).toBe(8000);
  });
});

const run = (issue, usage) => ({ issue, harness: 'Claude Code', provider: 'anthropic', usage });
const native = (tokens_input, tokens_output = null) => ({ usage_provenance: 'native', tokens_input, tokens_output });
const ATTESTED_SPEND = { state: 'owner-attested', amount_minor: 10000 };

describe('issueUnits — one provider’s runs, per Issue', () => {
  it('sums the provider’s native units per Issue, in reference order, and keeps unmeasured Issues as null', () => {
    const rows = issueUnits('anthropic', [
      run('tedeuxx/mhw#10', native(5, 1)),
      run('tedeuxx/mhw#9', native(2)),
      run('tedeuxx/mhw#10', native(4)),
      run('tedeuxx/mhw#11', null),
      run('tedeuxx/mhw#9', { usage_provenance: 'unavailable' }),
    ]);
    expect(rows).toEqual([
      { ref: 'tedeuxx/mhw#9', runs: 2, native_runs: 1, units: 2 },
      { ref: 'tedeuxx/mhw#10', runs: 2, native_runs: 2, units: 10 },
      { ref: 'tedeuxx/mhw#11', runs: 1, native_runs: 0, units: null },
    ]);
  });
  it('uses credits for Kiro and never a token field', () => {
    const rows = issueUnits('kiro', [{ issue: 'tedeuxx/mhw#1', usage: { usage_provenance: 'native', credits: 7, tokens_input: 999 } }]);
    expect(rows[0].units).toBe(7);
  });
});

describe('allocationOf — largest remainder above the coverage threshold, nothing below it', () => {
  // Five runs, four native: coverage 8000 bp, exactly the threshold.
  const AT_THRESHOLD = [
    run('tedeuxx/mhw#1', native(1)),
    run('tedeuxx/mhw#2', native(1)),
    run('tedeuxx/mhw#3', native(1)),
    run('tedeuxx/mhw#3', native(0)),
    run('tedeuxx/mhw#4', null),
  ];

  it('at the threshold: the paid amount is allocated over units, exactly, and an unmeasured Issue gets null', () => {
    const a = allocationOf(ATTESTED_SPEND, 'anthropic', AT_THRESHOLD);
    expect(a.state).toBe('estimable');
    expect(a.issues.map((i) => i.allocated_minor)).toEqual([3334, 3333, 3333, null]);
    expect(a.issues.map((i) => i.share_bp)).toEqual([3334, 3333, 3333, null]);
    expect(a).toMatchObject({ allocated_minor: 10000, shared_unallocated_minor: 0, rounding_minor: 0 });
    // The reconciliation, recomputed from the parts rather than read off the totals.
    const parts = a.issues.reduce((n, i) => n + (i.allocated_minor ?? 0), 0);
    expect(parts + a.shared_unallocated_minor + a.rounding_minor).toBe(ATTESTED_SPEND.amount_minor);
  });

  it('one run below the threshold: allocated is null everywhere, the whole amount shared, the shares still there', () => {
    const below = [...AT_THRESHOLD, run('tedeuxx/mhw#5', null)]; // 4 of 6 = 6666 bp
    const a = allocationOf(ATTESTED_SPEND, 'anthropic', below);
    expect(a.state).toBe('not-estimable');
    expect(a.allocated_minor).toBeNull();
    expect(a.issues.every((i) => i.allocated_minor === null)).toBe(true);
    expect(a).toMatchObject({ shared_unallocated_minor: 10000, rounding_minor: 0 });
    expect(a.issues.map((i) => i.share_bp)).toEqual([3334, 3333, 3333, null, null]);
  });

  it('full coverage with nothing reported is not estimable: there are no units to divide by', () => {
    const a = allocationOf(ATTESTED_SPEND, 'anthropic', [run('tedeuxx/mhw#1', native(0))]);
    expect(a.state).toBe('not-estimable');
    expect(a.issues[0]).toMatchObject({ units: 0, share_bp: null, allocated_minor: null });
  });

  it('a pending or absent spend carries no amount at all, whatever the coverage', () => {
    const runs = [run('tedeuxx/mhw#1', native(5))];
    expect(allocationOf({ state: 'pending-attestation', amount_minor: null }, 'anthropic', runs)).toMatchObject({
      state: 'not-estimable',
      allocated_minor: null,
      shared_unallocated_minor: null,
      rounding_minor: null,
    });
    expect(allocationOf({ state: 'no-subscription', amount_minor: null }).shared_unallocated_minor).toBeNull();
  });

  it('with no run at all, the attested amount is wholly shared/unallocated and the table is empty', () => {
    expect(allocationOf({ state: 'owner-attested', amount_minor: 12345 })).toEqual({
      state: 'not-estimable',
      allocated_minor: null,
      shared_unallocated_minor: 12345,
      rounding_minor: 0,
      issues: [],
    });
  });

  it('breaks a remainder tie by Issue reference, so the same runs in another order give the same split', () => {
    const forward = allocationOf(ATTESTED_SPEND, 'anthropic', AT_THRESHOLD);
    const reversed = allocationOf(ATTESTED_SPEND, 'anthropic', [...AT_THRESHOLD].reverse());
    expect(reversed).toEqual(forward);
  });
});

describe('frozenPoints — the estimate frozen when implementation began', () => {
  const start = (issue, points, over = {}) => event({ issue, event_type: 'implementation_start', frozen_estimate: { points, provenance: 'p', commitment_points: points }, ...over });
  it('reads the frozen points, and null when there is none', () => {
    const events = [start('tedeuxx/mhw#1', 5), event({ issue: 'tedeuxx/mhw#2' })];
    expect(frozenPoints(events, 'tedeuxx/mhw#1')).toBe(5);
    expect(frozenPoints(events, 'tedeuxx/mhw#2')).toBeNull();
  });
  it('a retried start with the same estimate is one estimate', () => {
    expect(frozenPoints([start('tedeuxx/mhw#1', 3), start('tedeuxx/mhw#1', 3)], 'tedeuxx/mhw#1')).toBe(3);
  });
  it('refuses two different estimates, or one a correction supersedes, rather than choosing', () => {
    expect(() => frozenPoints([start('tedeuxx/mhw#1', 3), start('tedeuxx/mhw#1', 5)], 'tedeuxx/mhw#1')).toThrow(/more than one/);
    const s = start('tedeuxx/mhw#1', 3, { event_id: 'frozen-1' });
    const c = event({ event_type: 'correction', supersedes_event_id: 'frozen-1' });
    expect(() => frozenPoints([s, c], 'tedeuxx/mhw#1')).toThrow(/correction supersedes/);
  });
});

describe('declaredTypes — declared, like the refusals, and only for this period’s Issues', () => {
  const REFS = ['tedeuxx/mhw#1', 'tedeuxx/tadeumendonca-io#823'];
  it('maps each declared Issue to its routing label', () => {
    const types = declaredTypes(['tedeuxx/mhw#1=loop', 'tedeuxx/tadeumendonca-io#823=product'], REFS);
    expect([...types]).toEqual([
      ['tedeuxx/mhw#1', 'loop'],
      ['tedeuxx/tadeumendonca-io#823', 'product'],
    ]);
    expect(declaredTypes(undefined, REFS).size).toBe(0);
  });
  it('refuses an unknown type, a malformed pair, an Issue outside the period and a second declaration', () => {
    expect(() => declaredTypes(['tedeuxx/mhw#1=feature'], REFS)).toThrow(/product\|loop\|content/);
    expect(() => declaredTypes(['tedeuxx/mhw#1=loop=x'], REFS)).toThrow(/product\|loop\|content/);
    expect(() => declaredTypes(['tedeuxx/mhw#2=loop'], REFS)).toThrow(/not an Issue with a run/);
    expect(() => declaredTypes(['tedeuxx/mhw#1=loop', 'tedeuxx/mhw#1=product'], REFS)).toThrow(/declared twice/);
  });
});

describe('refusedIssues — the export’s refusals, declared and published', () => {
  it('sorts numerically and de-duplicates', () => {
    expect(refusedIssues(['tedeuxx/mhw#257', 'tedeuxx/mhw#128', 'tedeuxx/mhw#257'])).toEqual(['tedeuxx/mhw#128', 'tedeuxx/mhw#257']);
    expect(refusedIssues(undefined)).toEqual([]);
  });
  it('refuses a reference outside the allowlist or malformed', () => {
    expect(() => refusedIssues(['someone/private#1'])).toThrow(/allowlisted/);
    expect(() => refusedIssues(['tedeuxx/mhw'])).toThrow(/allowlisted/);
  });
});

describe('deliveryOf — throughput, flow and quality inputs from the worklog outcome events (#824)', () => {
  const REF = 'tedeuxx/mhw#5';
  const start = (timestamp, over = {}) =>
    event({ issue: REF, event_type: 'implementation_start', timestamp, frozen_estimate: { points: 3, provenance: 'p', commitment_points: 3 }, ...over });
  const outcome = (kind, timestamp, over = {}) => event({ issue: REF, event_type: 'outcome', outcome: kind, timestamp, ...over });

  it('an Issue accepted in the period is delivered, with its elapsed hours from the earliest start', () => {
    const events = [start('2026-10-02T09:00:00Z'), start('2026-10-03T09:00:00Z'), outcome('accepted', '2026-10-03T15:00:00Z')];
    expect(deliveryOf(events, REF, OCT)).toEqual({ ref: REF, outcome: 'accepted', flow_hours: 30, reopened: 0 });
  });

  it('rounds a part hour UP, so a measured flow never reads 0', () => {
    expect(flowHours([start('2026-10-02T09:00:00Z')], outcome('accepted', '2026-10-02T09:00:01Z'))).toBe(1);
    expect(flowHours([start('2026-10-02T09:00:00Z')], outcome('accepted', '2026-10-02T09:00:00Z'))).toBe(1);
    expect(flowHours([start('2026-10-02T09:00:00Z')], outcome('accepted', '2026-10-02T11:30:00Z'))).toBe(3);
  });

  it('a start from an earlier month still counts; one after the acceptance does not, and none gives null', () => {
    const accepted = outcome('accepted', '2026-10-01T12:00:00Z');
    expect(flowHours([start('2026-09-30T12:00:00Z'), accepted], accepted)).toBe(24);
    expect(flowHours([start('2026-10-05T12:00:00Z'), accepted], accepted)).toBeNull();
    expect(deliveryOf([accepted], REF, OCT)).toEqual({ ref: REF, outcome: 'accepted', flow_hours: null, reopened: 0 });
  });

  it('the latest outcome in the period decides: accepted then reopened is not delivered, and the reopen is counted', () => {
    const events = [start('2026-10-01T00:00:00Z'), outcome('accepted', '2026-10-02T00:00:00Z'), outcome('reopened', '2026-10-03T00:00:00Z')];
    expect(deliveryOf(events, REF, OCT)).toEqual({ ref: REF, outcome: 'reopened', flow_hours: null, reopened: 1 });
  });

  it('reopened then accepted again is delivered, and still carries its reopen', () => {
    const events = [
      start('2026-10-01T00:00:00Z'),
      outcome('accepted', '2026-10-04T00:00:00Z'),
      outcome('reopened', '2026-10-02T00:00:00Z'),
    ];
    expect(deliveryOf(events, REF, OCT)).toEqual({ ref: REF, outcome: 'accepted', flow_hours: 72, reopened: 1 });
  });

  it('orders same-instant outcomes by event id, as the worklog does, not by position in the export', () => {
    const t = '2026-10-04T00:00:00Z';
    const a = outcome('accepted', t, { event_id: 'b' });
    const r = outcome('reopened', t, { event_id: 'a' });
    expect(deliveryOf([a, r], REF, OCT).outcome).toBe('accepted');
    expect(deliveryOf([r, a], REF, OCT).outcome).toBe('accepted');
  });

  it('reads only outcomes inside the period: one in another month leaves no outcome here', () => {
    const events = [outcome('accepted', '2026-09-30T23:59:59Z'), outcome('reopened', '2026-11-01T00:00:00Z')];
    expect(deliveryOf(events, REF, OCT)).toEqual({ ref: REF, outcome: null, flow_hours: null, reopened: 0 });
  });

  it('reads only this Issue’s events', () => {
    const other = event({ issue: 'tedeuxx/mhw#6', event_type: 'outcome', outcome: 'accepted' });
    expect(deliveryOf([other], REF, OCT).outcome).toBeNull();
  });

  it('refuses an outcome outside the worklog vocabulary, and one a correction supersedes', () => {
    expect(() => deliveryOf([outcome('merged', '2026-10-02T00:00:00Z')], REF, OCT)).toThrow(/not in the worklog vocabulary/);
    const o = outcome('accepted', '2026-10-02T00:00:00Z', { event_id: 'o-1' });
    const c = event({ issue: REF, event_type: 'correction', supersedes_event_id: 'o-1', timestamp: '2026-11-05T00:00:00Z' });
    expect(() => deliveryOf([o, c], REF, OCT)).toThrow(/correction supersedes an outcome/);
  });
});

describe('buildSnapshot — the whole output', () => {
  const EVENTS = [
    event({ run_id: 'a', usage: { usage_provenance: 'native', model: 'claude-opus-5-5', effort: 'high', tokens_input: 100, tokens_output: 40 } }),
    event({ run_id: 'b', issue: 'tedeuxx/tadeumendonca-io#691' }),
    event({ run_id: 'c', attribution: { harness: 'Codex' }, usage: { usage_provenance: 'unavailable', model: 'gpt-5' } }),
  ];
  const ATTESTED = captureOf(comment({ period: '2026-10', entries: [PAID, { provider: 'kiro', status: 'no-subscription' }] }));

  it('passes the page’s own validator, attested or pending', () => {
    expect(() => validateSnapshot(build(EVENTS, ATTESTED, ['tedeuxx/mhw#128']))).not.toThrow();
    expect(() => validateSnapshot(build(EVENTS))).not.toThrow();
    expect(() => validateSnapshot(build([]))).not.toThrow();
  });

  it('carries the counts per provider, and a provider absent from the worklog still gets its card', () => {
    const s = build(EVENTS, ATTESTED);
    expect(s.providers.map((c) => c.provider)).toEqual(['anthropic', 'openai', 'kiro']);
    expect(s.providers[0].consumption).toMatchObject({ runs: 2, native_runs: 1, unrecorded_runs: 1, issues: 2, coverage: 'partial' });
    expect(s.providers[1].consumption).toMatchObject({ runs: 1, unavailable_runs: 1, coverage: 'none' });
    expect(s.providers[2].consumption.runs).toBe(0);
    expect(s.providers[1].regime).toEqual([{ model: 'gpt-5', effort: null, runs: 1 }]);
  });

  it('a provider the attestation leaves out stays pending', () => {
    const s = build(EVENTS, ATTESTED);
    expect(s.providers.map((c) => c.spend.state)).toEqual(['owner-attested', 'pending-attestation', 'no-subscription']);
    expect(isFinal(s)).toBe(false);
  });

  it('is final only when no provider is pending', () => {
    const all = captureOf(
      comment({
        period: '2026-10',
        entries: [PAID, { provider: 'openai', status: 'no-subscription' }, { provider: 'kiro', status: 'no-subscription' }],
      }),
    );
    expect(isFinal(build(EVENTS, all))).toBe(true);
    expect(isFinal(build(EVENTS))).toBe(false);
  });

  it('records the coverage source: command, export hash, cutoff, repositories and refusals', () => {
    const data = exportOf(EVENTS);
    const text = JSON.stringify(data);
    const s = buildSnapshot({ periodId: '2026-10', exportData: data, exportText: text, attestationCapture: NO_ATTESTATION, refused: ['tedeuxx/mhw#128'] });
    expect(s.coverage_source).toEqual({
      instrument: 'worklog-export-v1',
      command: commandFor('2026-10'),
      export_sha256: createHash('sha256').update(text).digest('hex'),
      cutoff: '2026-11-21T00:00:00Z',
      repositories: data.repositories,
      issues_in_export: 2,
      issues_refused: ['tedeuxx/mhw#128'],
      unattributed_runs: 0,
    });
    expect(s.as_of).toBe('2026-11-21');
  });

  it('constructs, never copies: no run id, branch, commit, evidence or next act reaches the output', () => {
    const out = serialize(build(EVENTS, ATTESTED));
    for (const leaked of ['run-a', 'secret-branch-name', 'abcdef1', 'private evidence text', 'secret place', 'Spend for October']) {
      expect(out).not.toContain(leaked);
    }
  });

  it('is deterministic: the same inputs give byte-identical output', () => {
    expect(serialize(build(EVENTS, ATTESTED))).toBe(serialize(build(EVENTS, ATTESTED)));
    expect(serialize(build(EVENTS))).toMatch(/\n$/);
  });

  it('lists the period’s Issues with their declared type and frozen points, and allocates above the threshold', () => {
    const covered = [
      event({ run_id: 'a', issue: 'tedeuxx/mhw#2', usage: { usage_provenance: 'native', tokens_input: 300, tokens_output: 0 } }),
      event({ run_id: 'b', issue: 'tedeuxx/mhw#10', usage: { usage_provenance: 'native', tokens_input: 100, tokens_output: 100 } }),
      event({
        run_id: 'c',
        issue: 'tedeuxx/mhw#10',
        event_type: 'implementation_start',
        timestamp: '2026-09-28T10:00:00Z',
        frozen_estimate: { points: 5, provenance: 'median', commitment_points: 5 },
      }),
    ];
    const s = build(covered, ATTESTED, [], ['tedeuxx/mhw#10=product']);
    expect(() => validateSnapshot(s)).not.toThrow();
    expect(s.coverage_threshold_bp).toBe(8000);
    expect(s.issues).toEqual([
      { ref: 'tedeuxx/mhw#2', type: null, sp: null },
      { ref: 'tedeuxx/mhw#10', type: 'product', sp: 5 },
    ]);
    const a = s.providers[0].allocation;
    expect(a.state).toBe('estimable');
    expect(a.issues.map((i) => [i.ref, i.units, i.share_bp, i.allocated_minor])).toEqual([
      ['tedeuxx/mhw#2', 300, 6000, 6000],
      ['tedeuxx/mhw#10', 200, 4000, 4000],
    ]);
    // Paid, reconciled from the parts: 6000 + 4000 + shared 0 + rounding 0 == 10000.
    expect(a.issues.reduce((n, i) => n + i.allocated_minor, 0) + a.shared_unallocated_minor + a.rounding_minor).toBe(
      s.providers[0].spend.amount_minor,
    );
    expect(serialize(build(covered, ATTESTED, [], ['tedeuxx/mhw#10=product']))).toBe(serialize(s));
  });

  it('carries one delivery row per period Issue, in the Issue list’s order, from the outcome events', () => {
    const events = [
      event({ run_id: 'a', issue: 'tedeuxx/mhw#10', event_type: 'implementation_start', timestamp: '2026-10-01T00:00:00Z', frozen_estimate: { points: 5, provenance: 'p', commitment_points: 5 } }),
      event({ run_id: 'a', issue: 'tedeuxx/mhw#10', event_type: 'outcome', outcome: 'accepted', timestamp: '2026-10-02T06:00:00Z' }),
      event({ run_id: 'b', issue: 'tedeuxx/mhw#2', event_type: 'outcome', outcome: 'reopened' }),
    ];
    const s = build(events, ATTESTED);
    expect(s.method_version).toBe('1.2.0');
    expect(() => validateSnapshot(s)).not.toThrow();
    expect(s.delivery).toEqual([
      { ref: 'tedeuxx/mhw#2', outcome: 'reopened', flow_hours: null, reopened: 1 },
      { ref: 'tedeuxx/mhw#10', outcome: 'accepted', flow_hours: 30, reopened: 0 },
    ]);
    // Only these four keys: no timestamp, run id or interval of any event reaches the artifact.
    expect(serialize(s)).not.toMatch(/2026-10-02T06|run-a|"a"|"b"/);
  });

  it('below the threshold the same Issues carry unit shares and no amount', () => {
    const s = build(EVENTS, ATTESTED);
    const a = s.providers[0].allocation;
    expect(a.state).toBe('not-estimable');
    expect(a.issues.map((i) => [i.ref, i.share_bp, i.allocated_minor])).toEqual([
      ['tedeuxx/mhw#1', 10000, null],
      ['tedeuxx/tadeumendonca-io#691', null, null],
    ]);
    expect(a.shared_unallocated_minor).toBe(10000);
  });

  it('refuses a period that has not closed, a bad cutoff, and an export with no or a foreign repository', () => {
    const run = (over) => {
      const data = exportOf(EVENTS, over);
      return () => buildSnapshot({ periodId: '2026-10', exportData: data, exportText: '', attestationCapture: NO_ATTESTATION });
    };
    expect(run({ cutoff: '2026-10-31T23:00:00Z' })).toThrow(/has not closed/);
    expect(run({ cutoff: 'soon' })).toThrow(/UTC timestamp/);
    expect(run({ repositories: [] })).toThrow(/declares no repository/);
    expect(run({ repositories: [{ repository: 'someone/private', pagination_complete: true }] })).toThrow(/not an allowlisted/);
  });
});

describe('confinedPath — the producer reads and writes only under its root', () => {
  const ROOT = realpathSync(dirname(fileURLToPath(import.meta.url)));

  it('returns the canonical path of a file under the root, relative or absolute', () => {
    expect(confinedPath('economics-source.mjs', ROOT, '--export')).toBe(join(ROOT, 'economics-source.mjs'));
    expect(confinedPath(join(ROOT, 'economics-source.mjs'), ROOT, '--export')).toBe(join(ROOT, 'economics-source.mjs'));
  });

  it('accepts a path under the root that does not exist yet, as the snapshot it is about to write', () => {
    expect(confinedPath('2099-01.json', ROOT, 'snapshot')).toBe(join(ROOT, '2099-01.json'));
  });

  it('refuses a path that climbs out of the root, an absolute path elsewhere, the root itself and an empty value', () => {
    expect(() => confinedPath('../package.json', ROOT, '--export')).toThrow(ProducerError);
    expect(() => confinedPath('../package.json', ROOT, '--export')).toThrow(/--export: ".*package\.json" is not under/);
    expect(() => confinedPath('/etc/hosts', ROOT, '--attestation')).toThrow(ProducerError);
    expect(() => confinedPath('.', ROOT, 'snapshot')).toThrow(ProducerError);
    expect(() => confinedPath(undefined, ROOT, '--export')).toThrow(ProducerError);
  });

  it('refuses a sibling whose name only starts with the root', () => {
    expect(() => confinedPath(`${ROOT}-evil/x.json`, ROOT, '--export')).toThrow(ProducerError);
  });
});
