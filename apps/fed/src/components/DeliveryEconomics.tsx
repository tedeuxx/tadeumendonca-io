// The delivery-economics section on /architecture (#691, ADR-0055) — the ```delivery-economics fence.
//
// IT RENDERS ONE COMMITTED SNAPSHOT AND DECIDES NOTHING ABOUT IT. What the numbers are, and whether they are
// admissible, is settled before this file runs: by the producer offline and by `economicsSchema.ts` at module
// load. This component only chooses words for states, and it has one rule that every branch below serves:
//
//   UNKNOWN IS A LABELLED STATE, NEVER A ZERO. `null` renders "not measured", "not estimable" or "pending";
//   a provider absent from the worklog still gets its card; and no figure is ever summed across providers or
//   currencies — there is no total row because there is no honest total to put in it.
//
// COVERAGE LEADS. The section opens with how much of the period was observed and the command that measured
// it (standing rule 13: a measured number ships with its command), before any provider's spend, so a reader
// meets the size of the unknown before the size of the bill.
//
// EVERY DISPLAYED STRING IS IN THE CATALOG (`economics.*`, both locales). What is not translated is
// deliberate and is identifiers only: a model or effort id, a plan's product name, an Issue reference and
// the command, each rendered verbatim as code.
//
// LOCALE, NOT VISITOR. Dates and numbers are formatted in the route's locale with a fixed UTC zone, so the
// prerendered HTML is the same for every visitor and no `window.__PRERENDER__` exemption is needed.
import type { ReactNode } from 'react';
import { dateLocale, useLocale, type MessageKey } from '../i18n';
import { latestSnapshot, snapshots } from '../data/economics';
import {
  CURRENCY_MINOR_DIGITS,
  MOVEMENT_MIN_PERIODS,
  PROVIDER_METRICS,
  deriveDelivery,
  deriveDeliveryMix,
  deriveMovement,
  deriveScorecard,
  lowerMedian,
  type DeliverySummary,
  type IssueAllocation,
  type IssueEntry,
  type Axis,
  type AxisState,
  type Consumption,
  type ProviderCard,
  type Snapshot,
  type Spend,
} from '../data/economicsSchema';

const PROVIDER_KEY: Record<ProviderCard['provider'], MessageKey> = {
  anthropic: 'economics.providerAnthropic',
  openai: 'economics.providerOpenai',
  kiro: 'economics.providerKiro',
};

const METRIC_KEY = {
  tokens_input: 'economics.metricTokensInput',
  tokens_output: 'economics.metricTokensOutput',
  credits: 'economics.metricCredits',
} as const satisfies Record<string, MessageKey>;

const AXIS_KEY: Record<Axis, MessageKey> = {
  throughput: 'economics.axisThroughput',
  laborIntensity: 'economics.axisLaborIntensity',
  aiConsumption: 'economics.axisAiConsumption',
  allocatedCost: 'economics.axisAllocatedCost',
  aiConsumptionIntensity: 'economics.axisAiConsumptionIntensity',
  costIntensity: 'economics.axisCostIntensity',
  flowTime: 'economics.axisFlowTime',
  qualityYield: 'economics.axisQualityYield',
  baselineChange: 'economics.axisBaselineChange',
  deliveryMix: 'economics.axisDeliveryMix',
  regime: 'economics.axisRegime',
  coverage: 'economics.axisCoverage',
  sharedUnallocated: 'economics.axisSharedUnallocated',
  movement: 'economics.axisMovement',
};

const STATE_KEY: Record<AxisState, MessageKey> = {
  measured: 'economics.stateMeasured',
  partial: 'economics.statePartial',
  'not-measured': 'economics.stateNotMeasured',
  pending: 'economics.statePending',
  'not-estimable': 'economics.stateNotEstimable',
  'not-yet-instrumented': 'economics.stateNotYetInstrumented',
};

const fill = (template: string, values: Record<string, string>): string =>
  Object.entries(values).reduce((text, [key, value]) => text.replace(`{${key}}`, () => value), template);

function useFormat() {
  const { locale, t } = useLocale();
  const tag = dateLocale(locale);
  const integer = new Intl.NumberFormat(tag);
  return {
    t,
    int: (value: number) => integer.format(value),
    date: (iso: string) =>
      new Date(`${iso}T00:00:00Z`).toLocaleDateString(tag, { timeZone: 'UTC', year: 'numeric', month: 'short', day: 'numeric' }),
    month: (iso: string) =>
      new Date(`${iso}T00:00:00Z`).toLocaleDateString(tag, { timeZone: 'UTC', year: 'numeric', month: 'long' }),
    /** Basis points as a percentage in the route's locale: 8000 → "80%", 3333 → "33.33%". */
    pct: (bp: number) => new Intl.NumberFormat(tag, { style: 'percent', maximumFractionDigits: 2 }).format(bp / 10000),
    money: (minor: number, currency: keyof typeof CURRENCY_MINOR_DIGITS) =>
      new Intl.NumberFormat(tag, { style: 'currency', currency }).format(minor / 10 ** CURRENCY_MINOR_DIGITS[currency]),
  };
}

type Format = ReturnType<typeof useFormat>;

/** A value cell that is a STATE, not a number — tagged so the tests can tell the two apart. */
function State({ children, state }: Readonly<{ children: string; state: string }>) {
  return (
    <span data-economics-state={state} className="font-mono text-xs uppercase tracking-wider text-muted-foreground">
      {children}
    </span>
  );
}

function Row({ label, children }: Readonly<{ label: string; children: ReactNode }>) {
  return (
    <div className="border-b border-border p-3 last:border-b-0">
      <dt className="font-mono text-xs uppercase tracking-wider">{label}</dt>
      <dd className="mt-1">{children}</dd>
    </div>
  );
}

function SpendValue({ spend, f }: Readonly<{ spend: Spend; f: Format }>) {
  if (spend.state === 'pending-attestation') return <State state="pending">{f.t('economics.spendPending')}</State>;
  if (spend.state === 'no-subscription') {
    return (
      <>
        <State state="no-subscription">{f.t('economics.spendNone')}</State>{' '}
        <a href={spend.evidence_ref ?? undefined}>{f.t('economics.spendEvidence')}</a>
      </>
    );
  }
  // An attested spend: the validator guarantees every field below is present.
  const period = spend.billing_period as NonNullable<Spend['billing_period']>;
  return (
    <>
      <span data-economics-amount className="font-mono">
        {f.money(spend.amount_minor as number, spend.currency as keyof typeof CURRENCY_MINOR_DIGITS)}
      </span>{' '}
      <code>{spend.plan}</code>
      <br />
      <span className="text-sm text-muted-foreground">
        {fill(f.t('economics.billingPeriod'), { start: f.date(period.start), end: f.date(period.end) })}
      </span>{' '}
      <a href={spend.evidence_ref ?? undefined}>{f.t('economics.spendEvidence')}</a>
    </>
  );
}

function ConsumptionValue({ card, f }: Readonly<{ card: ProviderCard; f: Format }>) {
  const c: Consumption = card.consumption;
  const reported = PROVIDER_METRICS[card.provider].filter((metric) => c.metrics[metric].sum !== null);
  const coverage =
    c.runs === 0
      ? f.t('economics.coverageNoRuns')
      : fill(f.t('economics.coverageRuns'), { native: f.int(c.native_runs), runs: f.int(c.runs), issues: f.int(c.issues) });
  return (
    <>
      {reported.length === 0 ? (
        <State state="not-measured">{f.t('economics.stateNotMeasured')}</State>
      ) : (
        <ul className="list-none">
          {reported.map((metric) => (
            <li key={metric} className="font-mono">
              {fill(f.t(METRIC_KEY[metric]), {
                value: f.int(c.metrics[metric].sum as number),
                runs: f.int(c.metrics[metric].runs),
              })}
            </li>
          ))}
        </ul>
      )}
      <p className="text-sm text-muted-foreground">{coverage}</p>
    </>
  );
}

function RegimeValue({ card, f }: Readonly<{ card: ProviderCard; f: Format }>) {
  if (card.regime.length === 0) return <State state="not-measured">{f.t('economics.stateNotMeasured')}</State>;
  return (
    <ul className="list-none">
      {card.regime.map((entry) => (
        <li key={`${entry.model}|${entry.effort ?? ''}`}>
          <code>{entry.model}</code> · {entry.effort ? <code>{entry.effort}</code> : f.t('economics.effortUndeclared')} ·{' '}
          {fill(f.t('economics.regimeRuns'), { runs: f.int(entry.runs) })}
        </li>
      ))}
    </ul>
  );
}

/** While nothing is allocated to features, the whole attested amount is shared/unallocated (ADR-0055). */
function SharedValue({ card, f }: Readonly<{ card: ProviderCard; f: Format }>) {
  const { spend, allocation } = card;
  if (spend.state === 'pending-attestation') return <State state="pending">{f.t('economics.statePending')}</State>;
  if (spend.state === 'no-subscription') return <State state="no-subscription">{f.t('economics.spendNone')}</State>;
  return (
    <span className="font-mono">
      {f.money(allocation.shared_unallocated_minor as number, spend.currency as keyof typeof CURRENCY_MINOR_DIGITS)}
    </span>
  );
}

/** The coverage the allocation was decided on, beside the bar it had to clear (method 1.1.0). */
function ThresholdLine({ card, threshold, f }: Readonly<{ card: ProviderCard; threshold: number; f: Format }>) {
  const { runs, native_runs: native } = card.consumption;
  const text =
    runs === 0
      ? fill(f.t('economics.thresholdNoRuns'), { threshold: f.pct(threshold) })
      : fill(f.t('economics.thresholdLine'), {
          coverage: f.pct(Math.floor((native * 10000) / runs)),
          threshold: f.pct(threshold),
        });
  return (
    <p data-economics-threshold className="mt-1 text-sm text-muted-foreground">
      {text}
    </p>
  );
}

function ProviderSection({ card, threshold, f }: Readonly<{ card: ProviderCard; threshold?: number; f: Format }>) {
  const { spend, allocation } = card;
  return (
    <section data-economics-provider={card.provider} className="border border-border">
      <h3 className="border-b border-border p-3 font-mono text-sm uppercase tracking-wider">{f.t(PROVIDER_KEY[card.provider])}</h3>
      <dl>
        <Row label={f.t('economics.spendLabel')}>
          <SpendValue spend={spend} f={f} />
        </Row>
        <Row label={f.t('economics.consumptionLabel')}>
          <ConsumptionValue card={card} f={f} />
        </Row>
        <Row label={f.t('economics.regimeLabel')}>
          <RegimeValue card={card} f={f} />
        </Row>
        <Row label={f.t('economics.allocatedLabel')}>
          {allocation.allocated_minor === null || spend.currency === null ? (
            <State state="not-estimable">{f.t('economics.stateNotEstimable')}</State>
          ) : (
            <span className="font-mono">{f.money(allocation.allocated_minor, spend.currency)}</span>
          )}
          {threshold !== undefined && <ThresholdLine card={card} threshold={threshold} f={f} />}
        </Row>
        <Row label={f.t('economics.sharedLabel')}>
          <SharedValue card={card} f={f} />
        </Row>
        <Row label={f.t('economics.utilizationLabel')}>
          <State state="unavailable">{f.t('economics.utilizationUnavailable')}</State>
        </Row>
      </dl>
    </section>
  );
}

function CoverageSection({ snapshot, f }: Readonly<{ snapshot: Snapshot; f: Format }>) {
  const source = snapshot.coverage_source;
  return (
    <section data-economics-coverage className="border border-border">
      <h3 className="border-b border-border p-3 font-mono text-sm uppercase tracking-wider">{f.t('economics.coverageHeading')}</h3>
      <dl>
        {snapshot.providers.map((card) => (
          <Row key={card.provider} label={f.t(PROVIDER_KEY[card.provider])}>
            {card.consumption.runs === 0
              ? f.t('economics.coverageNoRuns')
              : fill(f.t('economics.coverageRuns'), {
                  native: f.int(card.consumption.native_runs),
                  runs: f.int(card.consumption.runs),
                  issues: f.int(card.consumption.issues),
                })}
          </Row>
        ))}
        <Row label={f.t('economics.sourceLabel')}>
          <code className="break-words">{source.command}</code>
          <p className="mt-1 text-sm text-muted-foreground">
            {fill(f.t('economics.sourceScope'), {
              repositories: source.repositories.map((r) => r.repository).join(', '),
              issues: f.int(source.issues_in_export),
              refused: f.int(source.issues_refused.length),
            })}
          </p>
          {source.issues_refused.length > 0 && (
            <p className="mt-1 text-sm text-muted-foreground">
              {f.t('economics.refusedLabel')} <code className="break-words">{source.issues_refused.join(', ')}</code>
            </p>
          )}
        </Row>
      </dl>
    </section>
  );
}

const TH = 'border-b border-border p-2 text-left font-mono text-xs uppercase tracking-wider';
const TD = 'border-b border-border p-2 align-top';

/** One provider's Issue table: type and frozen points from the period's list, units and amounts from the provider. */
function IssueTable({ card, issues, f }: Readonly<{ card: ProviderCard; issues: IssueEntry[]; f: Format }>) {
  const rows = card.allocation.issues as IssueAllocation[];
  const currency = card.spend.currency;
  const basis = card.provider === 'kiro' ? 'economics.basisCredits' : 'economics.basisTokens';
  return (
    <div data-economics-issue-table={card.provider} className="border-b border-border p-3 last:border-b-0">
      <h4 className="font-mono text-sm uppercase tracking-wider">{f.t(PROVIDER_KEY[card.provider])}</h4>
      <p className="mt-1 text-sm text-muted-foreground">{f.t(basis)}</p>
      <div className="mt-2 overflow-x-auto">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr>
              <th className={TH}>{f.t('economics.colIssue')}</th>
              <th className={TH}>{f.t('economics.colType')}</th>
              <th className={TH}>{f.t('economics.colPoints')}</th>
              <th className={TH}>{f.t('economics.colRuns')}</th>
              <th className={TH}>{f.t('economics.colUnits')}</th>
              <th className={TH}>{f.t('economics.colShare')}</th>
              <th className={TH}>{f.t('economics.allocatedLabel')}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const entry = issues.find((issue) => issue.ref === row.ref);
              return (
                <tr key={row.ref} data-economics-issue={row.ref}>
                  <td className={TD}>
                    <code>{row.ref}</code>
                  </td>
                  <td className={TD}>
                    {entry?.type ? <code>{entry.type}</code> : <State state="not-declared">{f.t('economics.typeUndeclared')}</State>}
                  </td>
                  <td className={TD}>
                    {entry?.sp == null ? (
                      <State state="no-estimate">{f.t('economics.pointsNone')}</State>
                    ) : (
                      <span className="font-mono">{f.int(entry.sp)}</span>
                    )}
                  </td>
                  <td className={TD}>
                    {fill(f.t('economics.runsCell'), { native: f.int(row.native_runs), runs: f.int(row.runs) })}
                  </td>
                  <td className={TD}>
                    {row.units === null ? (
                      <State state="not-measured">{f.t('economics.stateNotMeasured')}</State>
                    ) : (
                      <span className="font-mono">{f.int(row.units)}</span>
                    )}
                  </td>
                  <td className={TD}>
                    {row.share_bp === null ? (
                      <State state="not-measured">{f.t('economics.stateNotMeasured')}</State>
                    ) : (
                      <span data-economics-share className="font-mono">
                        {f.pct(row.share_bp)}
                      </span>
                    )}
                  </td>
                  <td className={TD}>
                    {row.allocated_minor === null || currency === null ? (
                      <State state="not-estimable">{f.t('economics.stateNotEstimable')}</State>
                    ) : (
                      <span data-economics-allocated className="font-mono">
                        {f.money(row.allocated_minor, currency)}
                      </span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/** The delivery mix: the period's Issues by declared type, with their frozen points. Derived, never stored. */
function MixTable({ snapshot, f }: Readonly<{ snapshot: Snapshot; f: Format }>) {
  const mix = deriveDeliveryMix(snapshot) ?? [];
  return (
    <div data-economics-mix className="border-t border-border p-3">
      <h4 className="font-mono text-sm uppercase tracking-wider">{f.t('economics.mixHeading')}</h4>
      <div className="mt-2 overflow-x-auto">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr>
              <th className={TH}>{f.t('economics.colType')}</th>
              <th className={TH}>{f.t('economics.mixIssues')}</th>
              <th className={TH}>{f.t('economics.mixPoints')}</th>
              <th className={TH}>{f.t('economics.mixUnestimated')}</th>
            </tr>
          </thead>
          <tbody>
            {mix.map((row) => (
              <tr key={row.type ?? 'undeclared'} data-economics-mix-row={row.type ?? 'not-declared'}>
                <td className={TD}>
                  {row.type ? <code>{row.type}</code> : <State state="not-declared">{f.t('economics.typeUndeclared')}</State>}
                </td>
                <td className={`${TD} font-mono`}>{f.int(row.issues)}</td>
                <td className={`${TD} font-mono`}>{f.int(row.points)}</td>
                <td className={`${TD} font-mono`}>{f.int(row.unestimated)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function IssuesSection({ snapshot, f }: Readonly<{ snapshot: Snapshot; f: Format }>) {
  const issues = snapshot.issues;
  let body: ReactNode;
  if (!issues) {
    body = (
      <p className="p-3 text-sm">
        <State state="not-yet-instrumented">{f.t('economics.stateNotYetInstrumented')}</State>{' '}
        {fill(f.t('economics.issuesLegacy'), { method: snapshot.method_version })}
      </p>
    );
  } else if (issues.length === 0) {
    body = <p className="p-3 text-sm">{f.t('economics.issuesNone')}</p>;
  } else {
    body = (
      <>
        {snapshot.providers
          .filter((card) => (card.allocation.issues ?? []).length > 0)
          .map((card) => (
            <IssueTable key={card.provider} card={card} issues={issues} f={f} />
          ))}
        <MixTable snapshot={snapshot} f={f} />
      </>
    );
  }
  return (
    <section data-economics-issues className="border border-border">
      <h3 className="border-b border-border p-3 font-mono text-sm uppercase tracking-wider">{f.t('economics.issuesHeading')}</h3>
      {body}
    </section>
  );
}

/** The measured figure behind a delivery axis (method 1.2.0), shown only beside a measured or partial state. */
function deliveryValue(axis: Axis, d: DeliverySummary, f: Format): string[] {
  if (axis === 'throughput') {
    const line = fill(f.t('economics.throughputValue'), { points: f.int(d.points), delivered: f.int(d.delivered) });
    return d.unestimated > 0 ? [line, fill(f.t('economics.throughputUnestimated'), { count: f.int(d.unestimated) })] : [line];
  }
  if (axis === 'flowTime') {
    return [
      fill(f.t('economics.flowValue'), {
        median: f.int(lowerMedian(d.flows) as number),
        min: f.int(d.flows[0]),
        max: f.int(d.flows.at(-1) as number),
        measured: f.int(d.flows.length),
        delivered: f.int(d.delivered),
      }),
    ];
  }
  const rework = fill(f.t('economics.reworkValue'), { reopens: f.int(d.reopens), issues: f.int(d.reopenedIssues) });
  if (d.delivered === 0) return [rework];
  return [fill(f.t('economics.yieldValue'), { firstPass: f.int(d.firstPass), delivered: f.int(d.delivered) }), rework];
}

/** What a scorecard row shows under its state: a figure for a measured delivery axis, the reason for movement. */
function axisDetail(axis: Axis, state: AxisState, snapshot: Snapshot, history: Snapshot[], f: Format): string[] {
  if (axis === 'movement') {
    const { comparable } = deriveMovement(snapshot, history);
    return [fill(f.t('economics.movementBaseline'), { comparable: f.int(comparable), needed: f.int(MOVEMENT_MIN_PERIODS) })];
  }
  const d = deriveDelivery(snapshot);
  const shown = state === 'measured' || state === 'partial';
  if (!d || !shown || !['throughput', 'flowTime', 'qualityYield'].includes(axis)) return [];
  return deliveryValue(axis, d, f);
}

export function DeliveryEconomics({
  snapshot = latestSnapshot(),
  history = snapshots,
}: Readonly<{ snapshot?: Snapshot; history?: Snapshot[] }>) {
  const f = useFormat();
  return (
    <div data-economics className="my-8 space-y-6">
      <p data-economics-period className="font-mono text-sm">
        {fill(f.t('economics.periodLine'), { period: f.month(snapshot.period.start), asOf: f.date(snapshot.as_of) })}
      </p>
      <CoverageSection snapshot={snapshot} f={f} />
      <div className="grid gap-6 md:grid-cols-3">
        {snapshot.providers.map((card) => (
          <ProviderSection key={card.provider} card={card} threshold={snapshot.coverage_threshold_bp} f={f} />
        ))}
      </div>
      <IssuesSection snapshot={snapshot} f={f} />
      <section data-economics-scorecard className="border border-border">
        <h3 className="border-b border-border p-3 font-mono text-sm uppercase tracking-wider">{f.t('economics.scorecardHeading')}</h3>
        <dl>
          {deriveScorecard(snapshot, history).map((entry) => (
            <Row key={entry.axis} label={f.t(AXIS_KEY[entry.axis])}>
              <State state={entry.state}>{f.t(STATE_KEY[entry.state])}</State>
              {axisDetail(entry.axis, entry.state, snapshot, history, f).map((line) => (
                <p key={line} data-economics-axis-value={entry.axis} className="mt-1 text-sm">
                  {line}
                </p>
              ))}
            </Row>
          ))}
        </dl>
      </section>
    </div>
  );
}
