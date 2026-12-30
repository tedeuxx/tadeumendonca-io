// The delivery-economics section (#691, ADR-0055): unknown is a labelled state, never a zero.
//
// TWO KINDS OF INPUT. The committed snapshot, because it is what ships; and variants of it built through the
// validator, because the first period is almost entirely unknown and the attested, measured and no-subscription
// branches would otherwise never render under test. A variant that the validator refuses cannot reach here.
import { describe, it, expect } from 'vitest';
import { DeliveryEconomics } from './DeliveryEconomics';
import { renderWithLocale } from '../test-utils';
import { strings } from '../i18n';
import { latestSnapshot } from '../data/economics';
import { AXES, validateSnapshot, type Snapshot } from '../data/economicsSchema';
import architectureEn from '../content/architecture.en.md?raw';
import architecturePt from '../content/architecture.pt.md?raw';

const EVIDENCE = 'https://github.com/tedeuxx/tadeumendonca-io/issues/691#issuecomment-77';

const variant = (mutate: (s: Snapshot) => void): Snapshot => {
  const s = structuredClone(latestSnapshot());
  mutate(s);
  return validateSnapshot(s);
};

const attested = () =>
  variant((s) => {
    s.providers[0].spend = {
      state: 'owner-attested',
      plan: 'Claude Max',
      basis: 'subscription',
      billing_period: { start: '2026-10-05', end: '2026-11-04' },
      amount_minor: 12345,
      currency: 'USD',
      evidence_ref: EVIDENCE,
    };
    s.providers[0].allocation = { state: 'not-estimable', allocated_minor: null, shared_unallocated_minor: 12345, rounding_minor: 0 };
    s.providers[2].spend = { ...s.providers[2].spend, state: 'no-subscription', evidence_ref: EVIDENCE };
    s.providers[0].regime = [
      { model: 'claude-opus-5-5', effort: 'high', runs: 1 },
      { model: 'claude-opus-5-5', effort: null, runs: 1 },
    ];
    s.providers[0].consumption = {
      ...s.providers[0].consumption,
      coverage: 'partial',
      native_runs: 1,
      unrecorded_runs: 3,
      metrics: { ...s.providers[0].consumption.metrics, tokens_input: { sum: 1234567, runs: 1 } },
    };
  });

const render = (locale: 'pt' | 'en', snapshot?: Snapshot) =>
  renderWithLocale(<DeliveryEconomics snapshot={snapshot} />, { locale }).container;

const provider = (root: HTMLElement, name: string) => root.querySelector(`[data-economics-provider="${name}"]`) as HTMLElement;

describe('the committed first period', () => {
  it.each(['pt', 'en'] as const)('shows the period and as_of first (%s)', (locale) => {
    const root = render(locale);
    const line = root.querySelector('[data-economics-period]')!;
    expect(line.textContent).toContain(locale === 'pt' ? 'outubro de 2026' : 'October 2026');
    expect(line.textContent).toContain(locale === 'pt' ? '5 de dez. de 2026' : 'Dec 5, 2026');
    // Coverage leads: it comes before the first provider card in document order.
    const coverage = root.querySelector('[data-economics-coverage]')!;
    const first = provider(root, 'anthropic');
    expect(coverage.compareDocumentPosition(first) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('renders every provider, Kiro included, and none of their unknowns as a number', () => {
    const root = render('en');
    for (const name of ['anthropic', 'openai', 'kiro']) {
      const card = provider(root, name);
      expect(card, name).not.toBeNull();
      // October is attested: no cell is pending, and the unmeasured axes stay STATES, never a figure.
      expect(card.querySelectorAll('[data-economics-state="pending"]').length, name).toBe(0);
      expect(card.querySelectorAll('[data-economics-state="not-measured"]').length, name).toBe(2);
      expect(card.querySelector('[data-economics-state="not-estimable"]'), name).not.toBeNull();
      expect(card.querySelector('[data-economics-state="unavailable"]'), name).not.toBeNull();
      // The one zero a card may show is a COUNT — "0 of 4 recorded runs reported native usage" — which is a
      // measurement, not an unknown. Everything else on the card must be free of a bare zero.
      const withoutCounts = card.textContent!.replace(/Native usage reported: \d+ of \d+ recorded runs/, '');
      expect(withoutCounts, name).not.toMatch(/\b0\b/);
    }
    // Kiro attested no subscription: a state with its evidence link, never an amount and never a zero.
    const kiro = provider(root, 'kiro');
    expect(kiro.querySelector('[data-economics-amount]')).toBeNull();
    expect(kiro.querySelectorAll('[data-economics-state="no-subscription"]').length).toBe(2);
    expect(kiro.textContent).toContain('Not measured');
  });

  // The owner's October attestation (#691, issuecomment-7441614393), in BRL. The figures are pinned as literals on
  // purpose: they are the published facts, so a formatter or a snapshot that drifts from them must go red.
  it.each([
    ['en', 'anthropic', 'R$677.85', 'Billing period: Sep 30, 2026 to Oct 30, 2026'],
    ['en', 'openai', 'R$999.90', 'Billing period: Sep 30, 2026 to Oct 30, 2026'],
    ['pt', 'anthropic', 'R$ 677,85', 'Período de cobrança: 30 de set. de 2026 a 30 de out. de 2026'],
    ['pt', 'openai', 'R$ 999,90', 'Período de cobrança: 30 de set. de 2026 a 30 de out. de 2026'],
  ] as const)('renders the attested %s amount for %s in BRL', (locale, name, amount, billing) => {
    const card = provider(render(locale), name);
    expect(card.querySelector('[data-economics-amount]')!.textContent).toBe(amount);
    expect(card.textContent).toContain(billing);
    // Nothing is allocated yet, so the shared/unallocated row carries the whole attested amount: it appears twice.
    expect(card.textContent!.split(amount).length - 1).toBe(2);
    expect(card.querySelector('a[href$="#issuecomment-7441614393"]')).not.toBeNull();
  });

  it('shows the measured coverage beside the command that measured it', () => {
    const root = render('en');
    const coverage = root.querySelector('[data-economics-coverage]')!;
    const s = latestSnapshot();
    expect(coverage.textContent).toContain(
      `Native usage reported: 0 of ${s.providers[0].consumption.runs} recorded runs · Issues: ${s.providers[0].consumption.issues}`,
    );
    expect(coverage.textContent).toContain('No worklog run recorded in this period');
    expect(coverage.querySelector('code')!.textContent).toBe(s.coverage_source.command);
    expect(coverage.textContent).toContain(s.coverage_source.issues_refused[0]);
  });

  it('lists all fourteen axes, each in its state, never a value', () => {
    const root = render('en');
    const rows = root.querySelectorAll('[data-economics-scorecard] dt');
    expect(rows).toHaveLength(AXES.length);
    const states = [...root.querySelectorAll('[data-economics-scorecard] [data-economics-state]')].map((el) =>
      el.getAttribute('data-economics-state'),
    );
    expect(states).toHaveLength(AXES.length);
    expect(states.filter((s) => s === 'not-yet-instrumented')).toHaveLength(7);
    expect(root.querySelector('[data-economics-scorecard]')!.textContent).toContain('Not yet instrumented');
  });

  it('renders the same facts in both locales with different words', () => {
    const facts = (root: HTMLElement) =>
      [...root.querySelectorAll('[data-economics-state]')].map((el) => el.getAttribute('data-economics-state'));
    const pt = render('pt');
    const ptFacts = facts(pt);
    const ptText = pt.textContent;
    const en = render('en');
    expect(facts(en)).toEqual(ptFacts);
    expect(en.textContent).not.toBe(ptText);
  });
});

describe('the branches the first period does not reach', () => {
  it('formats an attested amount in the route’s locale, with plan, billing period and evidence', () => {
    const en = provider(render('en', attested()), 'anthropic');
    expect(en.querySelector('[data-economics-amount]')!.textContent).toBe('$123.45');
    expect(en.textContent).toContain('Claude Max');
    expect(en.textContent).toContain('Billing period: Oct 5, 2026 to Nov 4, 2026');
    expect(en.querySelector(`a[href="${EVIDENCE}"]`)!.textContent).toBe('Attestation');
    // While nothing is allocated, the whole amount is shared/unallocated — the reconciliation, rendered.
    expect(en.textContent).toContain('Shared / unallocated$123.45');
    expect(en.querySelector('[data-economics-state="not-estimable"]')).not.toBeNull();

    const pt = provider(render('pt', attested()), 'anthropic');
    expect(pt.querySelector('[data-economics-amount]')!.textContent!.replace(/\s/g, ' ')).toBe('US$ 123,45');
  });

  it('a provider with no subscription says so, with its evidence, and still shows no zero', () => {
    const kiro = provider(render('en', attested()), 'kiro');
    expect(kiro.querySelectorAll('[data-economics-state="no-subscription"]')).toHaveLength(2);
    expect(kiro.querySelector(`a[href="${EVIDENCE}"]`)).not.toBeNull();
    expect(kiro.textContent).not.toMatch(/\b0\b/);
  });

  it('renders reported metrics, partial coverage and the regime verbatim', () => {
    const card = provider(render('en', attested()), 'anthropic');
    expect(card.textContent).toContain('input tokens: 1,234,567 (runs: 1)');
    // Output tokens were not reported, so they are absent rather than shown as zero.
    expect(card.textContent).not.toContain('output tokens');
    expect(card.textContent).toContain('Native usage reported: 1 of 4 recorded runs');
    const codes = [...card.querySelectorAll('li code')].map((c) => c.textContent);
    expect(codes).toEqual(['claude-opus-5-5', 'high', 'claude-opus-5-5']);
    expect(card.textContent).toContain('effort not declared');
  });

  // It renders inside a Markdown body, whose lists carry markers; these two opt out by class (#907).
  it('keeps its own lists out of the Markdown list markers', () => {
    const lists = [...provider(render('en', attested()), 'anthropic').querySelectorAll('ul')];
    expect(lists).toHaveLength(2);
    for (const list of lists) expect(list).toHaveClass('list-none');
  });

  it('renders an allocated amount once an allocation is estimable', () => {
    const s = variant((x) => {
      Object.assign(x, attested());
      x.providers[0].allocation = { state: 'estimable', allocated_minor: 10000, shared_unallocated_minor: 2345, rounding_minor: 0 };
    });
    const card = provider(render('en', s), 'anthropic');
    expect(card.textContent).toContain('Allocated subscription cost$100.00');
    expect(card.textContent).toContain('Shared / unallocated$23.45');
  });

  it('says nothing about refusals when the export refused none', () => {
    const root = render('en', variant((s) => (s.coverage_source.issues_refused = [])));
    expect(root.textContent).not.toContain('Refused, because');
  });
});

// METHOD 1.1.0 (#823): the Issue table. Built from the committed period through the validator, so a variant the
// contract refuses cannot reach here. Anthropic keeps October's attested amount; five runs, four native.
const v11 = (below = false): Snapshot =>
  variant((s) => {
    s.method_version = '1.1.0';
    s.coverage_threshold_bp = 8000;
    s.issues = [
      { ref: 'tedeuxx/mhw#1', type: 'product', sp: 5 },
      { ref: 'tedeuxx/mhw#2', type: 'loop', sp: null },
      { ref: 'tedeuxx/tadeumendonca-io#3', type: null, sp: 3 },
    ];
    const runs = below ? 6 : 5;
    s.providers[0].consumption = {
      ...s.providers[0].consumption,
      coverage: 'partial',
      runs,
      native_runs: 4,
      unavailable_runs: 0,
      unrecorded_runs: runs - 4,
      issues: 3,
      metrics: { ...s.providers[0].consumption.metrics, tokens_input: { sum: 1000, runs: 4 }, tokens_output: { sum: 500, runs: 4 } },
    };
    const paid = s.providers[0].spend.amount_minor as number;
    s.providers[0].allocation = {
      state: below ? 'not-estimable' : 'estimable',
      allocated_minor: below ? null : paid,
      shared_unallocated_minor: below ? paid : 0,
      rounding_minor: 0,
      issues: [
        { ref: 'tedeuxx/mhw#1', runs: 2, native_runs: 2, units: 900, share_bp: 6000, allocated_minor: below ? null : 40671 },
        { ref: 'tedeuxx/mhw#2', runs: 2, native_runs: 2, units: 600, share_bp: 4000, allocated_minor: below ? null : 27114 },
        { ref: 'tedeuxx/tadeumendonca-io#3', runs: runs - 4, native_runs: 0, units: null, share_bp: null, allocated_minor: null },
      ],
    };
    s.providers[1].allocation.issues = [];
    s.providers[2].allocation.issues = [];
  });

const row = (root: HTMLElement, ref: string) => root.querySelector(`[data-economics-issue="${ref}"]`) as HTMLElement;

describe('the Issue table and the delivery mix (method 1.1.0)', () => {
  it('above the threshold: each measured Issue carries its unit share and its allocated amount', () => {
    const root = render('en', v11());
    expect(root.querySelector('[data-economics-issue-table="anthropic"]')).not.toBeNull();
    // Only a provider whose runs touched an Issue gets a table.
    expect(root.querySelector('[data-economics-issue-table="openai"]')).toBeNull();
    const first = row(root, 'tedeuxx/mhw#1');
    expect(first.querySelector('[data-economics-share]')!.textContent).toBe('60%');
    expect(first.querySelector('[data-economics-allocated]')!.textContent).toBe('R$406.71');
    expect(first.textContent).toContain('product');
    expect(first.textContent).toContain('900');
    expect(row(root, 'tedeuxx/mhw#2').querySelector('[data-economics-allocated]')!.textContent).toBe('R$271.14');
    // The card: the whole amount allocated, nothing shared, and the coverage beside the bar it cleared.
    const card = provider(root, 'anthropic');
    expect(card.textContent).toContain('Allocated subscription costR$677.85');
    expect(card.querySelector('[data-economics-threshold]')!.textContent).toBe(
      'Runs with native usage reported: 80% · threshold to allocate: 80%',
    );
  });

  it('an Issue whose runs reported nothing reads as unknown in every cell, never as 0', () => {
    const unmeasured = row(render('en', v11()), 'tedeuxx/tadeumendonca-io#3');
    expect(unmeasured.querySelector('[data-economics-state="not-estimable"]')!.textContent).toBe('Not estimable');
    expect(unmeasured.querySelectorAll('[data-economics-state="not-measured"]')).toHaveLength(2);
    expect(unmeasured.querySelector('[data-economics-state="not-declared"]')!.textContent).toBe('Not declared');
    expect(unmeasured.querySelector('[data-economics-allocated]')).toBeNull();
    // "0 of 1" is a count of runs; strip it, and no other zero may remain.
    expect(unmeasured.textContent!.replace(/0 of 1/, '')).not.toMatch(/\b0\b/);
  });

  it.each(['en', 'pt'] as const)('below the threshold every amount renders "not estimable", never 0, and the shares still render (%s)', (locale) => {
    const root = render(locale, v11(true));
    const table = root.querySelector('[data-economics-issue-table="anthropic"]') as HTMLElement;
    const label = locale === 'en' ? 'Not estimable' : 'Não estimável';
    const cells = [...table.querySelectorAll('[data-economics-state="not-estimable"]')].map((el) => el.textContent);
    expect(cells).toEqual([label, label, label]);
    expect(table.querySelector('[data-economics-allocated]')).toBeNull();
    expect(table.textContent).not.toMatch(/R\$\s?0([.,]00)?\b/);
    expect([...table.querySelectorAll('[data-economics-share]')].map((el) => el.textContent)).toEqual(['60%', '40%']);
    const card = provider(root, 'anthropic');
    expect(card.querySelector('[data-economics-threshold]')!.textContent).toBe(
      locale === 'en'
        ? 'Runs with native usage reported: 66.66% · threshold to allocate: 80%'
        : 'Execuções com uso nativo informado: 66,66% · limiar para alocar: 80%',
    );
  });

  it('shows the frozen points as a planned-scope weight, and an Issue without one says so', () => {
    const root = render('en', v11());
    const table = root.querySelector('[data-economics-issue-table="anthropic"]')!;
    expect(table.querySelector('thead')!.textContent).toContain('Frozen story points (planned-scope weight)');
    expect(row(root, 'tedeuxx/mhw#1').textContent).toContain('5');
    expect(row(root, 'tedeuxx/mhw#2').querySelector('[data-economics-state="no-estimate"]')!.textContent).toBe('No frozen estimate');
  });

  it('the delivery mix counts Issues and frozen points per declared type, the undeclared ones by name', () => {
    const mix = render('en', v11()).querySelector('[data-economics-mix]') as HTMLElement;
    const rows = [...mix.querySelectorAll('[data-economics-mix-row]')].map((tr) =>
      [...tr.querySelectorAll('td')].map((td) => td.textContent),
    );
    expect(rows).toEqual([
      ['product', '1', '5', '0'],
      ['loop', '1', '0', '1'],
      ['Not declared', '1', '3', '0'],
    ]);
  });

  it('a 1.1.0 period with no Issue says so instead of an empty table', () => {
    const empty = variant((s) => {
      s.method_version = '1.1.0';
      s.coverage_threshold_bp = 8000;
      s.issues = [];
      for (const card of s.providers) card.allocation.issues = [];
      s.providers[0].consumption = { ...s.providers[0].consumption, runs: 0, unrecorded_runs: 0, issues: 0 };
    });
    const section = render('en', empty).querySelector('[data-economics-issues]')!;
    expect(section.textContent).toContain('No Issue recorded a worklog run in this period');
    expect(section.querySelector('table')).toBeNull();
  });

  it.each(['en', 'pt'] as const)('the committed October period, method 1.0.0, says it has no Issue table (%s)', (locale) => {
    const section = render(locale).querySelector('[data-economics-issues]')!;
    expect(section.querySelector('table')).toBeNull();
    expect(section.querySelector('[data-economics-state="not-yet-instrumented"]')).not.toBeNull();
    expect(section.textContent).toContain(locale === 'en' ? 'published under method 1.0.0' : 'publicado pelo método 1.0.0');
    expect(render(locale).querySelector('[data-economics-threshold]')).toBeNull();
  });
});

// METHOD 1.2.0 (#824): the delivery axes. Built on the 1.1.0 variant's three Issues through the validator: #1
// delivered in 5 h with no reopen (5 frozen points), #2 delivered in 30 h after one reopen (no frozen estimate),
// #3 with no outcome in the period.
const v12 = (rows?: Snapshot['delivery']): Snapshot =>
  validateSnapshot({
    ...structuredClone(v11()),
    method_version: '1.2.0',
    delivery: rows ?? [
      { ref: 'tedeuxx/mhw#1', outcome: 'accepted', flow_hours: 5, reopened: 0 },
      { ref: 'tedeuxx/mhw#2', outcome: 'accepted', flow_hours: 30, reopened: 1 },
      { ref: 'tedeuxx/tadeumendonca-io#3', outcome: null, flow_hours: null, reopened: 0 },
    ],
  });

const NOTHING_RECORDED: Snapshot['delivery'] = [
  { ref: 'tedeuxx/mhw#1', outcome: null, flow_hours: null, reopened: 0 },
  { ref: 'tedeuxx/mhw#2', outcome: null, flow_hours: null, reopened: 0 },
  { ref: 'tedeuxx/tadeumendonca-io#3', outcome: null, flow_hours: null, reopened: 0 },
];

const axisRow = (root: HTMLElement, label: string) =>
  [...root.querySelectorAll('[data-economics-scorecard] dt')].find((dt) => dt.textContent === label)!.parentElement as HTMLElement;
const values = (root: HTMLElement, axis: string) =>
  [...root.querySelectorAll(`[data-economics-axis-value="${axis}"]`)].map((el) => el.textContent);

describe('the delivery axes (method 1.2.0)', () => {
  it('throughput sums the frozen points of the Issues accepted in the period, and names the unestimated', () => {
    const root = render('en', v12());
    expect(axisRow(root, 'Human+AI delivery throughput').querySelector('[data-economics-state]')!.textContent).toBe('Partial');
    expect(values(root, 'throughput')).toEqual([
      'Frozen story points delivered (planned-scope weight): 5 · Issues accepted in the period: 2',
      'Accepted without a frozen estimate, left out of the sum: 1',
    ]);
  });

  it('flow time shows the lower median and the range, in elapsed hours, over the Issues with a start', () => {
    expect(values(render('en', v12()), 'flowTime')).toEqual([
      'Implementation start to acceptance, in elapsed hours: median 5 · minimum 5 · maximum 30 · Issues with a recorded start: 2 of 2',
    ]);
  });

  it('quality yield and rework count first-pass acceptances and the reopens recorded', () => {
    expect(values(render('en', v12()), 'qualityYield')).toEqual([
      'Accepted with no reopen in the period: 1 of 2',
      'Reopens recorded in the period: 1 · Issues reopened: 1',
    ]);
  });

  it('renders the same figures in Portuguese, from the catalog', () => {
    const root = render('pt', v12());
    expect(values(root, 'throughput')[0]).toBe(
      'Story points congelados entregues (peso de escopo planejado): 5 · issues aceitas no período: 2',
    );
    expect(values(root, 'qualityYield')[0]).toBe('Aceitas sem reabertura no período: 1 de 2');
  });

  it.each(['en', 'pt'] as const)('an axis without data renders its state label, never 0 (%s)', (locale) => {
    const root = render(locale, v12(NOTHING_RECORDED));
    const label = locale === 'en' ? 'Not measured' : 'Não medido';
    const axes = locale === 'en'
      ? ['Human+AI delivery throughput', 'Flow time', 'Quality yield and rework']
      : ['Vazão de entrega Humano+IA', 'Tempo de fluxo', 'Rendimento de qualidade e retrabalho'];
    for (const name of axes) {
      const r = axisRow(root, name);
      expect(r.querySelector('[data-economics-state]')!.textContent, name).toBe(label);
      expect(r.querySelector('[data-economics-axis-value]'), name).toBeNull();
      expect(r.textContent, name).not.toMatch(/\b0\b/);
    }
  });

  it('nothing delivered but a reopen recorded: rework shows, yield has no denominator to show', () => {
    const rows = structuredClone(NOTHING_RECORDED)!;
    rows[0] = { ...rows[0], outcome: 'reopened', reopened: 2 };
    const root = render('en', v12(rows));
    expect(axisRow(root, 'Human+AI delivery throughput').querySelector('[data-economics-state]')!.textContent).toBe('Not measured');
    expect(values(root, 'qualityYield')).toEqual(['Reopens recorded in the period: 2 · Issues reopened: 1']);
  });

  it('observed human labour intensity stays a state, with no figure, in every method', () => {
    for (const snapshot of [undefined, v11(), v12()]) {
      const r = axisRow(render('en', snapshot), 'Observed human labor intensity');
      expect(r.querySelector('[data-economics-state]')!.getAttribute('data-economics-state')).toBe('not-yet-instrumented');
      expect(r.querySelector('[data-economics-axis-value]')).toBeNull();
    }
  });

  it('movement is not estimable and says how many comparable periods exist against the three it needs', () => {
    const root = render('en');
    expect(axisRow(root, 'System movement').querySelector('[data-economics-state]')!.textContent).toBe('Not estimable');
    expect(values(root, 'movement')).toEqual([
      'Movement needs comparable complete periods under the same method: 1 of 3',
    ]);
  });

  it.each(['en', 'pt'] as const)('the committed October period, method 1.0.0, shows no delivery figure (%s)', (locale) => {
    const root = render(locale);
    for (const axis of ['throughput', 'flowTime', 'qualityYield']) expect(values(root, axis)).toEqual([]);
  });
});

// THE REJECTED READINGS STAY OUT OF BOTH EDITIONS (ADR-0055, options 6 and 7). Checked over every word the
// section can show — the catalog group — and over the section's own prose in each markdown edition.
describe('the vocabulary the method refuses', () => {
  const FORBIDDEN = [
    /cost per token/i,
    /custo por token/i,
    /\bROI\b/,
    /productivity/i,
    /produtividade/i,
    /efficiency/i,
    /efici[eê]ncia/i,
    /model winner/i,
    /melhor modelo/i,
    /(?<!allocated )(?<!subscription )feature cost/i,
  ];
  const catalog = Object.values(strings.economics).flatMap((entry) => [entry.pt, entry.en]);
  const section = (md: string, heading: string) => md.slice(md.indexOf(heading), md.indexOf('\n## ', md.indexOf(heading) + 1));
  const prose = [
    section(architectureEn, '## What the harness costs to run'),
    section(architecturePt, '## Quanto custa rodar o harness'),
  ];

  it('finds the section in each edition, so the scan below is not vacuous', () => {
    for (const text of prose) expect(text).toContain('```delivery-economics');
    expect(catalog.length).toBeGreaterThan(40);
  });

  it.each(FORBIDDEN.map((pattern) => [String(pattern), pattern] as const))('%s appears nowhere', (_name, pattern) => {
    for (const text of [...catalog, ...prose]) expect(text).not.toMatch(pattern);
  });
});
