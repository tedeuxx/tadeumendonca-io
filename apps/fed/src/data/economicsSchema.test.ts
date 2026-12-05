// The delivery-economics contract (#691, ADR-0055): what a snapshot must be to reach the page.
//
// EVERY REFUSAL IS PAIRED WITH THE FIXTURE PASSING, so a case cannot go red for a reason other than the one it
// names — the base fixture is asserted valid first, and each case changes exactly one thing in a fresh copy.
import { describe, it, expect } from 'vitest';
import {
  AXES,
  COVERAGE_THRESHOLD_BP,
  SnapshotError,
  MOVEMENT_MIN_PERIODS,
  deriveDelivery,
  deriveDeliveryMix,
  deriveMovement,
  deriveScorecard,
  lowerMedian,
  periodBounds,
  validateSnapshot,
  type Snapshot,
} from './economicsSchema';

const metrics = () => ({
  tokens_input: { sum: null, runs: 0 },
  tokens_output: { sum: null, runs: 0 },
  credits: { sum: null, runs: 0 },
});

const card = (provider: string) => ({
  provider,
  spend: {
    state: 'pending-attestation',
    plan: null,
    basis: null,
    billing_period: null,
    amount_minor: null,
    currency: null,
    evidence_ref: null,
  },
  consumption: {
    coverage: 'none',
    runs: 0,
    native_runs: 0,
    unavailable_runs: 0,
    unrecorded_runs: 0,
    issues: 0,
    metrics: metrics(),
  },
  regime: [] as unknown[],
  allocation: { state: 'not-estimable', allocated_minor: null, shared_unallocated_minor: null, rounding_minor: null },
});

const EVIDENCE = 'https://github.com/tedeuxx/tadeumendonca-io/issues/691#issuecomment-123';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const base = (): any => ({
  schema_version: 1,
  method_version: '1.0.0',
  period: { id: '2026-10', start: '2026-10-01', end: '2026-10-31' },
  as_of: '2026-11-21',
  coverage_source: {
    instrument: 'worklog-export-v1',
    command: 'npm --prefix apps/fed run gen-economics -- --period 2026-10',
    export_sha256: 'a'.repeat(64),
    cutoff: '2026-11-21T00:00:00Z',
    repositories: [{ repository: 'tedeuxx/mhw', pagination_complete: false }],
    issues_in_export: 10,
    issues_refused: ['tedeuxx/mhw#128'],
    unattributed_runs: 0,
  },
  providers: [card('anthropic'), card('openai'), card('kiro')],
});

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const attest = (s: any, amount = 10000): any => {
  s.providers[0].spend = {
    state: 'owner-attested',
    plan: 'Claude Max',
    basis: 'subscription',
    billing_period: { start: '2026-10-05', end: '2026-11-04' },
    amount_minor: amount,
    currency: 'USD',
    evidence_ref: EVIDENCE,
  };
  s.providers[0].allocation = { state: 'not-estimable', allocated_minor: null, shared_unallocated_minor: amount, rounding_minor: 0 };
  return s;
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const refuses = (mutate: (s: any) => void, why: RegExp) => {
  const s = base();
  mutate(s);
  expect(() => validateSnapshot(s)).toThrow(why);
};

describe('the base fixtures are admissible — every refusal below is measured against these', () => {
  it('a pending snapshot passes', () => {
    expect(validateSnapshot(base()).period.id).toBe('2026-10');
  });
  it('an attested snapshot passes', () => {
    expect(validateSnapshot(attest(base())).providers[0].spend.amount_minor).toBe(10000);
  });
  it('a no-subscription spend passes with its evidence', () => {
    const s = base();
    s.providers[2].spend = { ...s.providers[2].spend, state: 'no-subscription', evidence_ref: EVIDENCE };
    expect(validateSnapshot(s).providers[2].spend.state).toBe('no-subscription');
  });
  it('an estimable allocation that reconciles passes', () => {
    const s = attest(base());
    s.providers[0].allocation = { state: 'estimable', allocated_minor: 6000, shared_unallocated_minor: 3999, rounding_minor: 1 };
    expect(() => validateSnapshot(s)).not.toThrow();
  });
});

describe('the closed key set — the public boundary is an allowlist', () => {
  it('refuses an unknown top-level key', () => refuses((s) => (s.session_id = 'x'), /unknown key session_id/));
  it('refuses an unknown key inside a provider', () => refuses((s) => (s.providers[0].branch = 'b'), /unknown key branch/));
  it('refuses an unknown key inside spend', () => refuses((s) => (s.providers[0].spend.invoice = 'i'), /unknown key invoice/));
  it('refuses a missing key', () => refuses((s) => delete s.as_of, /missing as_of/));
  it('refuses a stored scorecard — the axis state is derived, never stored', () =>
    refuses((s) => (s.scorecard = []), /unknown key scorecard/));
  it('refuses a non-object', () => expect(() => validateSnapshot([])).toThrow(SnapshotError));
});

describe('privacy — nothing machine-local or outside the allowlist reaches the bundle', () => {
  it('refuses a local path in any string', () =>
    refuses((s) => (s.coverage_source.command = 'npm --prefix apps/fed run gen-economics -- /Users/x/e.json'), /private or machine-local/));
  it('refuses a private directory name', () =>
    refuses((s) => (s.coverage_source.command = 'npm --prefix apps/fed run gen-economics -- .brand/x'), /private or machine-local/));
  it('refuses a repository outside the allowlist', () =>
    refuses((s) => (s.coverage_source.repositories[0].repository = 'someone/private'), /must be one of/));
  it('refuses a refused-Issue reference outside the allowlist', () =>
    refuses((s) => (s.coverage_source.issues_refused = ['someone/private#1']), /must be one of/));
  it('refuses a malformed Issue reference', () => refuses((s) => (s.coverage_source.issues_refused = ['mhw 128']), /invalid value/));
  it('refuses evidence that is not a comment on #691', () =>
    refuses((s) => {
      attest(s);
      s.providers[0].spend.evidence_ref = 'https://example.com/receipt.pdf';
    }, /evidence_ref: has an invalid value/));
  it('refuses a model identifier with spaces or slashes', () =>
    refuses((s) => (s.providers[0].regime = [{ model: 'a/b c', effort: null, runs: 1 }]), /model: has an invalid value/));
  it('refuses a command that is not the producer', () => refuses((s) => (s.coverage_source.command = 'curl x'), /producer command/));
});

describe('unknown is null, never zero', () => {
  it('refuses a zero amount on a pending spend', () => refuses((s) => (s.providers[0].spend.amount_minor = 0), /amount_minor: must be null/));
  it('refuses evidence on a pending spend', () => refuses((s) => (s.providers[0].spend.evidence_ref = EVIDENCE), /must be null while attestation is pending/));
  it('refuses a no-subscription spend without its evidence', () =>
    refuses((s) => (s.providers[2].spend.state = 'no-subscription'), /evidence_ref: has an invalid value/));
  it('refuses a zero sum where no run reported the metric', () =>
    refuses((s) => (s.providers[0].consumption.metrics.tokens_input.sum = 0), /sum must be null exactly when/));
  it('refuses a null sum where a run reported the metric', () =>
    refuses((s) => {
      Object.assign(s.providers[0].consumption, { coverage: 'complete', runs: 1, native_runs: 1, issues: 1 });
      s.providers[0].consumption.metrics.tokens_input.runs = 1;
    }, /sum must be null exactly when/));
  it('refuses a metric that is not the provider’s native unit', () =>
    refuses((s) => {
      Object.assign(s.providers[0].consumption, { coverage: 'complete', runs: 1, native_runs: 1, issues: 1 });
      s.providers[0].consumption.metrics.credits = { sum: 5, runs: 1 };
    }, /not a native unit for anthropic/));
  it('refuses amounts on a pending allocation', () =>
    refuses((s) => (s.providers[0].allocation.shared_unallocated_minor = 0), /carries amounts without an attested spend/));
  it('refuses an estimable allocation without an attested amount', () =>
    refuses((s) => {
      s.providers[0].allocation = { state: 'estimable', allocated_minor: 0, shared_unallocated_minor: null, rounding_minor: null };
    }, /cannot be estimable/));
});

describe('the counts and the coverage label agree', () => {
  it('refuses run counts that do not add up', () => refuses((s) => (s.providers[0].consumption.runs = 1), /do not add up/));
  it('refuses a coverage label the counts do not support', () =>
    refuses((s) => {
      Object.assign(s.providers[0].consumption, { runs: 2, native_runs: 1, unrecorded_runs: 1, issues: 1, coverage: 'complete' });
      s.providers[0].consumption.metrics.tokens_input = { sum: 9, runs: 1 };
    }, /must be partial/));
  it('refuses more Issues than runs', () =>
    refuses((s) => Object.assign(s.providers[0].consumption, { runs: 1, unrecorded_runs: 1, issues: 2 }), /cannot exceed runs/));
  it('refuses runs with no Issue', () =>
    refuses((s) => Object.assign(s.providers[0].consumption, { runs: 1, unrecorded_runs: 1, issues: 0 }), /zero together/));
  it('refuses a negative or fractional count', () => refuses((s) => (s.providers[0].consumption.runs = 1.5), /non-negative integer/));
  it('refuses a metric reported by more runs than were native', () =>
    refuses((s) => (s.providers[0].consumption.metrics.tokens_input = { sum: 9, runs: 1 }), /cannot exceed native runs/));
  it('refuses a duplicated regime pair and a zero-run one', () => {
    refuses((s) => (s.providers[0].regime = [{ model: 'm', effort: null, runs: 1 }, { model: 'm', effort: null, runs: 2 }]), /duplicates/);
    refuses((s) => (s.providers[0].regime = [{ model: 'm', effort: 'high', runs: 0 }]), /must be positive/);
  });
});

describe('the reconciliation — paid equals allocated plus shared/unallocated plus rounding, in minor units', () => {
  it('refuses an attested amount the allocation does not account for', () =>
    refuses((s) => {
      attest(s);
      s.providers[0].allocation.shared_unallocated_minor = 9999;
    }, /does not reconcile/));
  it('refuses an estimable allocation that is off by one', () =>
    refuses((s) => {
      attest(s);
      s.providers[0].allocation = { state: 'estimable', allocated_minor: 6000, shared_unallocated_minor: 4000, rounding_minor: 1 };
    }, /does not reconcile/));
  it('refuses a not-estimable allocation that allocates anyway', () =>
    refuses((s) => {
      attest(s);
      s.providers[0].allocation.allocated_minor = 0;
    }, /must be null while not estimable/));
  it('refuses an estimable allocation with no allocated amount', () =>
    refuses((s) => {
      attest(s);
      s.providers[0].allocation.state = 'estimable';
    }, /must be a number when estimable/));
  it('refuses an attested spend whose allocation carries no shared amount', () =>
    refuses((s) => {
      attest(s);
      s.providers[0].allocation.shared_unallocated_minor = null;
    }, /must carry shared/));
  it('refuses a currency outside the set — there is no FX policy', () =>
    refuses((s) => {
      attest(s);
      s.providers[0].spend.currency = 'JPY';
    }, /currency: must be one of/));
  it('refuses a billing period that ends before it starts', () =>
    refuses((s) => {
      attest(s);
      s.providers[0].spend.billing_period = { start: '2026-10-05', end: '2026-10-01' };
    }, /ends before it starts/));
});

describe('the period and its order', () => {
  it('bounds a month, leap February included', () => {
    expect(periodBounds('2026-10')).toEqual({ start: '2026-10-01', end: '2026-10-31' });
    expect(periodBounds('2028-02')).toEqual({ start: '2028-02-01', end: '2028-02-29' });
    expect(() => periodBounds('2026-13')).toThrow(/YYYY-MM/);
  });
  it('refuses a period whose bounds are not its month', () => refuses((s) => (s.period.end = '2026-10-30'), /must bound its month/));
  it('refuses an as_of inside the period — it has not closed', () => refuses((s) => (s.as_of = '2026-10-31'), /after the period ends/));
  it('refuses providers out of order or missing one', () => {
    refuses((s) => s.providers.reverse(), /must be anthropic at this position/);
    refuses((s) => s.providers.pop(), /must list every provider/);
  });
  it('refuses another schema version', () => refuses((s) => (s.schema_version = 2), /must be 1/));
});

describe('deriveScorecard — each of the fourteen axes in its state, in the owner’s order', () => {
  const states = (s: Snapshot) => Object.fromEntries(deriveScorecard(s).map((e) => [e.axis, e.state]));

  it('lists every axis once, in order', () => {
    expect(deriveScorecard(validateSnapshot(base())).map((e) => e.axis)).toEqual([...AXES]);
  });

  it('a period with no recorded usage: consumption and regime not measured, shared pending, one period a baseline', () => {
    const s = states(validateSnapshot(base()));
    expect(s).toMatchObject({
      aiConsumption: 'not-measured',
      regime: 'not-measured',
      coverage: 'measured',
      allocatedCost: 'not-estimable',
      sharedUnallocated: 'pending',
      baselineChange: 'not-estimable',
      movement: 'not-estimable',
      throughput: 'not-yet-instrumented',
      laborIntensity: 'not-yet-instrumented',
      flowTime: 'not-yet-instrumented',
    });
  });

  it('partial native coverage reads partial; complete reads measured', () => {
    const partial = base();
    Object.assign(partial.providers[0].consumption, { coverage: 'partial', runs: 2, native_runs: 1, unrecorded_runs: 1, issues: 1 });
    partial.providers[0].consumption.metrics.tokens_input = { sum: 9, runs: 1 };
    partial.providers[0].regime = [{ model: 'm', effort: null, runs: 1 }];
    expect(states(validateSnapshot(partial))).toMatchObject({ aiConsumption: 'partial', regime: 'partial' });

    const complete = base();
    Object.assign(complete.providers[0].consumption, { coverage: 'complete', runs: 1, native_runs: 1, issues: 1 });
    complete.providers[0].consumption.metrics.tokens_input = { sum: 9, runs: 1 };
    complete.providers[0].regime = [{ model: 'm', effort: null, runs: 1 }];
    expect(states(validateSnapshot(complete))).toMatchObject({ aiConsumption: 'measured', regime: 'measured' });
  });

  it('shared/unallocated is measured only once no provider is pending', () => {
    const s = attest(base());
    expect(states(validateSnapshot(s)).sharedUnallocated).toBe('pending');
    for (const i of [1, 2]) s.providers[i].spend = { ...s.providers[i].spend, state: 'no-subscription', evidence_ref: EVIDENCE };
    expect(states(validateSnapshot(s)).sharedUnallocated).toBe('measured');
  });

  it('allocated cost reads measured only when an allocation is estimable', () => {
    const s = attest(base());
    s.providers[0].allocation = { state: 'estimable', allocated_minor: 10000, shared_unallocated_minor: 0, rounding_minor: 0 };
    expect(states(validateSnapshot(s)).allocatedCost).toBe('measured');
  });
});

// METHOD 1.1.0 (#823): the Issue table, the per-Issue allocation and the coverage threshold. The fixture sits
// EXACTLY on the threshold — five runs, four of them native, 8000 bp — so every refusal below that moves one run
// is measured against the boundary itself, not against a comfortable margin.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const v11 = (): any => {
  const s = attest(base());
  s.method_version = '1.1.0';
  s.coverage_threshold_bp = 8000;
  s.issues = [
    { ref: 'tedeuxx/mhw#1', type: 'product', sp: 3 },
    { ref: 'tedeuxx/mhw#2', type: 'loop', sp: null },
    { ref: 'tedeuxx/mhw#3', type: null, sp: 5 },
    { ref: 'tedeuxx/tadeumendonca-io#4', type: 'content', sp: 1 },
  ];
  Object.assign(s.providers[0].consumption, { coverage: 'partial', runs: 5, native_runs: 4, unrecorded_runs: 1, issues: 4 });
  s.providers[0].consumption.metrics.tokens_input = { sum: 3, runs: 4 };
  s.providers[0].allocation = {
    state: 'estimable',
    allocated_minor: 10000,
    shared_unallocated_minor: 0,
    rounding_minor: 0,
    issues: [
      { ref: 'tedeuxx/mhw#1', runs: 1, native_runs: 1, units: 1, share_bp: 3334, allocated_minor: 3334 },
      { ref: 'tedeuxx/mhw#2', runs: 1, native_runs: 1, units: 1, share_bp: 3333, allocated_minor: 3333 },
      { ref: 'tedeuxx/mhw#3', runs: 2, native_runs: 2, units: 1, share_bp: 3333, allocated_minor: 3333 },
      { ref: 'tedeuxx/tadeumendonca-io#4', runs: 1, native_runs: 0, units: null, share_bp: null, allocated_minor: null },
    ],
  };
  for (const i of [1, 2]) s.providers[i].allocation.issues = [];
  return s;
};

/** The fixture one run below the threshold: 4 of 6 runs native, so nothing may be allocated. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const belowThreshold = (): any => {
  const s = v11();
  Object.assign(s.providers[0].consumption, { runs: 6, unrecorded_runs: 2 });
  s.providers[0].allocation.issues[3].runs = 2;
  Object.assign(s.providers[0].allocation, { state: 'not-estimable', allocated_minor: null, shared_unallocated_minor: 10000 });
  for (const row of s.providers[0].allocation.issues) row.allocated_minor = null;
  return s;
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const refuses11 = (mutate: (s: any) => void, why: RegExp, make = v11) => {
  const s = make();
  mutate(s);
  expect(() => validateSnapshot(s)).toThrow(why);
};

describe('method 1.1.0 — the Issue table and the coverage threshold', () => {
  it('the fixture at the threshold passes, and so does the one just below it', () => {
    expect(COVERAGE_THRESHOLD_BP).toBe(8000);
    expect(validateSnapshot(v11()).providers[0].allocation.state).toBe('estimable');
    expect(validateSnapshot(belowThreshold()).providers[0].allocation.state).toBe('not-estimable');
  });

  it('keeps the two contracts apart: 1.0.0 carries no Issue table, 1.1.0 must, and no other method exists', () => {
    refuses((s) => (s.issues = []), /unknown key issues/);
    refuses11((s) => delete s.issues, /missing issues/);
    refuses11((s) => delete s.providers[0].allocation.issues, /missing issues/);
    refuses11((s) => (s.method_version = '1.3.0'), /method_version: must be one of 1\.0\.0, 1\.1\.0, 1\.2\.0/);
    // 1.1.0 carries no delivery rows; a 1.1.0 snapshot relabelled 1.2.0 must be refused for missing them.
    refuses11((s) => (s.method_version = '1.2.0'), /missing delivery/);
    refuses11((s) => (s.delivery = []), /unknown key delivery/);
  });

  it('pins the threshold to the method, so a snapshot cannot claim a lower bar', () =>
    refuses11((s) => (s.coverage_threshold_bp = 5000), /coverage_threshold_bp: must be 8000/));

  it('refuses an allocation below the threshold, and its absence at it', () => {
    // Every earlier guard is cleared — a number when estimable, and a reconciliation that holds — so only the
    // threshold can refuse it.
    refuses11(
      (s) => Object.assign(s.providers[0].allocation, { state: 'estimable', allocated_minor: 10000, shared_unallocated_minor: 0 }),
      /below the coverage threshold/,
      belowThreshold,
    );
    refuses11((s) => {
      Object.assign(s.providers[0].allocation, { state: 'not-estimable', allocated_minor: null, shared_unallocated_minor: 10000 });
      for (const row of s.providers[0].allocation.issues) row.allocated_minor = null;
    }, /reaches the coverage threshold/);
  });

  it('below the threshold an amount is null for every Issue, never 0', () =>
    refuses11((s) => (s.providers[0].allocation.issues[0].allocated_minor = 0), /allocated_minor: must be null/, belowThreshold));

  it('refuses an amount for an Issue whose runs reported nothing', () =>
    refuses11((s) => (s.providers[0].allocation.issues[3].allocated_minor = 0), /\[3\]\.allocated_minor: must be null/));

  it('refuses a split that is not the largest remainder, even when it sums', () =>
    refuses11((s) => {
      // 3332 + 3334 + 3334 still sums to 10000; the first part is below the floor of its proportion (3333).
      s.providers[0].allocation.issues[0].allocated_minor = 3332;
      s.providers[0].allocation.issues[2].allocated_minor = 3334;
    }, /\[0\]\.allocated_minor: is not the largest-remainder share/));

  it('refuses Issue amounts that do not add up to the allocated amount', () =>
    refuses11((s) => (s.providers[0].allocation.issues[2].allocated_minor = 3334), /do not add up to the allocated amount/));

  it('refuses unit shares that do not sum to 10000, or a share with nothing reported', () => {
    refuses11((s) => (s.providers[0].allocation.issues[2].share_bp = 3334), /unit shares must sum to 10000/);
    refuses11((s) => (s.providers[0].allocation.issues[3].share_bp = 0), /share_bp: must be null when nothing was reported/);
    refuses11((s) => (s.providers[0].allocation.issues[0].share_bp = null), /share_bp: must be a number/);
  });

  it('ties the table to the provider’s counts: runs, native runs, Issues and reported units', () => {
    refuses11((s) => (s.providers[0].allocation.issues[0].runs = 2), /runs do not add up/);
    refuses11((s) => (s.providers[0].allocation.issues[0].units = 2), /units do not add up/);
    // The provider claims five Issues over its five runs; the table holds four whose runs and native runs still add up.
    refuses11((s) => (s.providers[0].consumption.issues = 5), /must list every Issue/);
    refuses11((s) => (s.providers[0].allocation.issues[3].units = 0), /units: must be null exactly when/);
    refuses11((s) => (s.providers[0].allocation.issues[0].native_runs = 2), /native_runs: cannot exceed runs/);
  });

  it('refuses an Issue row outside the period’s list, out of order, or carrying a field nobody decided to publish', () => {
    refuses11((s) => (s.providers[0].allocation.issues[0].ref = 'tedeuxx/mhw#99'), /not in the period’s Issue list/);
    refuses11((s) => s.providers[0].allocation.issues.reverse(), /must follow the previous Issue/);
    refuses11((s) => (s.providers[0].allocation.issues[0].run_id = 'r'), /unknown key run_id/);
  });

  it('refuses a period Issue outside the allowlist, a type outside the routing labels, zero points, and disorder', () => {
    refuses11((s) => (s.issues[0].ref = 'someone/private#1'), /repository: must be one of/);
    refuses11((s) => (s.issues[0].type = 'feature'), /type: must be one of product, loop, content/);
    refuses11((s) => (s.issues[0].sp = 0), /sp: must be positive/);
    refuses11((s) => s.issues.reverse(), /must follow the previous Issue/);
  });

  it('delivery mix is derived from the declared types; allocated cost from which attested providers allocate', () => {
    const states = (x: Snapshot) => Object.fromEntries(deriveScorecard(x).map((e) => [e.axis, e.state]));
    expect(states(validateSnapshot(base())).deliveryMix).toBe('not-yet-instrumented');
    expect(states(validateSnapshot(v11()))).toMatchObject({ deliveryMix: 'partial', allocatedCost: 'measured' });
    const all = v11();
    all.issues[2].type = 'loop';
    expect(states(validateSnapshot(all)).deliveryMix).toBe('measured');
    const none = v11();
    for (const issue of none.issues) issue.type = null;
    expect(states(validateSnapshot(none)).deliveryMix).toBe('not-measured');
    expect(states(validateSnapshot(belowThreshold())).allocatedCost).toBe('not-estimable');
  });

  it('allocated cost is partial when only some attested providers allocate', () => {
    const s = v11();
    s.providers[1].spend = { ...s.providers[0].spend };
    s.providers[1].allocation = { state: 'not-estimable', allocated_minor: null, shared_unallocated_minor: 10000, rounding_minor: 0, issues: [] };
    const states = Object.fromEntries(deriveScorecard(validateSnapshot(s)).map((e) => [e.axis, e.state]));
    expect(states.allocatedCost).toBe('partial');
  });

  it('deriveDeliveryMix counts Issues and frozen points per type, the undeclared last, and nothing for 1.0.0', () => {
    expect(deriveDeliveryMix(validateSnapshot(v11()))).toEqual([
      { type: 'product', issues: 1, points: 3, unestimated: 0 },
      { type: 'loop', issues: 1, points: 0, unestimated: 1 },
      { type: 'content', issues: 1, points: 1, unestimated: 0 },
      { type: null, issues: 1, points: 5, unestimated: 0 },
    ]);
    expect(deriveDeliveryMix(validateSnapshot(base()))).toBeNull();
  });
});

// METHOD 1.2.0 (#824): the delivery rows. Built on the 1.1.0 fixture's four Issues, so every refusal is measured
// against a fixture asserted valid first. #1 delivered (5 h, no reopen), #2 delivered after a reopen (30 h),
// #3 reopened and not yet re-accepted, #4 with no outcome in the period. Frozen points come from v11(): #1 = 3,
// #2 = none, so the delivered sum is 3 with one delivered Issue unestimated.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const v12 = (): any => {
  const s = v11();
  s.method_version = '1.2.0';
  s.delivery = [
    { ref: 'tedeuxx/mhw#1', outcome: 'accepted', flow_hours: 5, reopened: 0 },
    { ref: 'tedeuxx/mhw#2', outcome: 'accepted', flow_hours: 30, reopened: 1 },
    { ref: 'tedeuxx/mhw#3', outcome: 'reopened', flow_hours: null, reopened: 1 },
    { ref: 'tedeuxx/tadeumendonca-io#4', outcome: null, flow_hours: null, reopened: 0 },
  ];
  return s;
};

const refuses12 = (mutate: (s: ReturnType<typeof v12>) => void, why: RegExp) => refuses11(mutate, why, v12);
const scorecard = (s: Snapshot, history?: Snapshot[]) =>
  Object.fromEntries(deriveScorecard(s, history).map((e) => [e.axis, e.state]));

describe('method 1.2.0 — the delivery rows', () => {
  it('the fixture passes', () => {
    expect(validateSnapshot(v12()).delivery).toHaveLength(4);
  });

  it('carries exactly one row per period Issue, in the Issue list’s order, and nothing else', () => {
    refuses12((s) => s.delivery.pop(), /one row per period Issue/);
    refuses12((s) => s.delivery.reverse(), /ref: must be tedeuxx\/mhw#1 at this position/);
    refuses12((s) => (s.delivery[0].started_at = '2026-10-01T00:00:00Z'), /unknown key started_at/);
    refuses12((s) => (s.delivery[0].session_id = 'abc'), /unknown key session_id/);
    refuses12((s) => (s.delivery = {}), /delivery: must be an array/);
  });

  it('refuses an outcome outside the worklog vocabulary, and a negative reopen count', () => {
    refuses12((s) => (s.delivery[0].outcome = 'merged'), /outcome: must be one of accepted/);
    refuses12((s) => (s.delivery[0].reopened = -1), /reopened: must be a non-negative integer/);
  });

  it('a flow time exists only for a delivered Issue, and never as zero', () => {
    refuses12((s) => (s.delivery[2].flow_hours = 4), /flow_hours: must be null unless the Issue was delivered/);
    refuses12((s) => (s.delivery[3].flow_hours = 4), /flow_hours: must be null unless the Issue was delivered/);
    refuses12((s) => (s.delivery[0].flow_hours = 0), /flow_hours: must be at least one whole hour/);
  });

  it('a reopen cannot be recorded without an outcome', () =>
    refuses12((s) => (s.delivery[3].reopened = 1), /outcome: cannot be null when a reopen was recorded/));

  it('its only string is a vocabulary word, so no free text can ride in a delivery row', () =>
    refuses12((s) => (s.delivery[0].outcome = '/Users/x'), /outcome: must be one of accepted/));
});

describe('deriveDelivery — throughput, flow and quality from the rows, never stored', () => {
  it('counts what was delivered, its frozen points, the unestimated, the flows, first pass and rework', () => {
    expect(deriveDelivery(validateSnapshot(v12()))).toEqual({
      delivered: 2,
      points: 3,
      unestimated: 1,
      flows: [5, 30],
      firstPass: 1,
      reopens: 2,
      reopenedIssues: 2,
      withOutcome: 3,
    });
  });

  it('is null before method 1.2.0', () => {
    expect(deriveDelivery(validateSnapshot(v11()))).toBeNull();
    expect(deriveDelivery(validateSnapshot(base()))).toBeNull();
  });

  it('the lower median is an observed value, never an average', () => {
    expect(lowerMedian([])).toBeNull();
    expect(lowerMedian([7])).toBe(7);
    expect(lowerMedian([2, 9])).toBe(2);
    expect(lowerMedian([1, 4, 9])).toBe(4);
    expect(lowerMedian([1, 4, 6, 9])).toBe(4);
  });
});

describe('the delivery axes in the scorecard (method 1.2.0)', () => {
  it('before 1.2.0 they are not yet instrumented; labour intensity is never anything else', () => {
    for (const s of [base(), v11(), v12()]) expect(scorecard(validateSnapshot(s)).laborIntensity).toBe('not-yet-instrumented');
    expect(scorecard(validateSnapshot(v11()))).toMatchObject({
      throughput: 'not-yet-instrumented',
      flowTime: 'not-yet-instrumented',
      qualityYield: 'not-yet-instrumented',
    });
  });

  it('partial when a delivered Issue lacks a frozen estimate or a recorded start; quality measured once any outcome exists', () => {
    const s = v12();
    s.delivery[1].flow_hours = null;
    expect(scorecard(validateSnapshot(s))).toMatchObject({ throughput: 'partial', flowTime: 'partial', qualityYield: 'measured' });
  });

  it('measured when every delivered Issue carries both', () => {
    const s = v12();
    s.issues[1].sp = 2;
    expect(scorecard(validateSnapshot(s))).toMatchObject({ throughput: 'measured', flowTime: 'measured' });
  });

  it('nothing delivered is not a zero: throughput and flow read not measured', () => {
    const s = v12();
    s.delivery[0] = { ...s.delivery[0], outcome: 'reopened', flow_hours: null, reopened: 1 };
    s.delivery[1] = { ...s.delivery[1], outcome: 'cancelled', flow_hours: null };
    expect(scorecard(validateSnapshot(s))).toMatchObject({ throughput: 'not-measured', flowTime: 'not-measured', qualityYield: 'measured' });
  });

  it('every delivered Issue unestimated or without a start reads not measured, not zero points or hours', () => {
    const s = v12();
    s.issues[0].sp = null;
    s.delivery[0].flow_hours = null;
    s.delivery[1].flow_hours = null;
    expect(scorecard(validateSnapshot(s))).toMatchObject({ throughput: 'not-measured', flowTime: 'not-measured' });
  });

  it('with no outcome recorded at all, quality yield reads not measured', () => {
    const s = v12();
    for (const row of s.delivery) Object.assign(row, { outcome: null, flow_hours: null, reopened: 0 });
    expect(scorecard(validateSnapshot(s))).toMatchObject({ throughput: 'not-measured', flowTime: 'not-measured', qualityYield: 'not-measured' });
  });
});

describe('movement — not estimable until comparable periods exist', () => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const final = (id: string, method = v12): any => {
    const s = method();
    const bounds = periodBounds(id);
    s.period = { id, start: bounds.start, end: bounds.end };
    s.as_of = new Date(Date.parse(`${bounds.end}T00:00:00Z`) + 86400000).toISOString().slice(0, 10);
    for (const i of [1, 2]) s.providers[i].spend = { ...s.providers[i].spend, state: 'no-subscription', evidence_ref: EVIDENCE };
    return validateSnapshot(s);
  };

  it('needs three', () => expect(MOVEMENT_MIN_PERIODS).toBe(3));

  it('counts only complete periods under the same method, up to this one', () => {
    const nov = final('2026-11');
    const dec = final('2026-12');
    const pending = validateSnapshot(v12());
    const older = final('2026-09', v11);
    expect(deriveMovement(dec, [older, nov, dec])).toEqual({ state: 'not-estimable', comparable: 2 });
    expect(deriveMovement(nov, [nov, dec])).toEqual({ state: 'not-estimable', comparable: 1 });
    expect(deriveMovement(pending, [pending])).toEqual({ state: 'not-estimable', comparable: 0 });
    expect(scorecard(dec, [older, nov, dec]).movement).toBe('not-estimable');
  });

  it('a third comparable period fails loudly until a movement rule is decided, instead of inventing one', () => {
    const periods = [final('2026-11'), final('2026-12'), final('2027-01')];
    expect(() => deriveMovement(periods[2], periods)).toThrow(/no movement rule is decided/);
    expect(() => deriveScorecard(periods[2], periods)).toThrow(SnapshotError);
  });
});
