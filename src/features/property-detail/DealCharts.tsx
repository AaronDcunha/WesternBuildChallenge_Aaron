import { lazy, Suspense, useState } from 'react';
import { Stack } from '@/components/layout/Stack';
import { FormField, FormSelect } from '@/components/ui/FormControl';
import { Panel } from '@/components/ui/Panel';
import { SectionHeading, Text } from '@/components/ui/Text';
import type { FinanceAssumptions } from '@/domain/finance/assumptions';
import { dealSummary, type evaluateDeal } from '@/domain/finance/evaluate-deal';
import { buildSensitivitySeries } from '@/domain/finance/sensitivity';
import type { Listing } from '@/domain/properties/listing';
import { formatMetric, formatPercent, formatUsd } from '@/lib/deal-display';

const SensitivityChart = lazy(() =>
  import('@/features/deals/FinanceCharts').then(({ SensitivityChart }) => ({
    default: SensitivityChart,
  })),
);
const ScenarioChart = lazy(() =>
  import('@/features/deals/FinanceCharts').then(({ ScenarioChart }) => ({
    default: ScenarioChart,
  })),
);
const inputs = {
  repairs: 'Repair cost',
  resale: 'Resale price',
  rent: 'Monthly rent',
};
const scenarioNames = {
  base: 'Base',
  'repairs-plus-20': 'Repairs +20%',
  downside: 'Downside',
};
type Evaluation = ReturnType<typeof evaluateDeal>;
type ScenarioMetric = 'returnRate' | 'income' | 'cost';

/** Presents snapshot-based valuation sensitivity and three scenario metrics in the primary dashboard slot. */
export function DealCharts({
  listing,
  assumptions,
  evaluations,
}: {
  listing: Listing;
  assumptions: FinanceAssumptions;
  evaluations: readonly [Evaluation, Evaluation, Evaluation];
}) {
  const strategy = evaluations[0].strategy;
  const [view, setView] = useState<'sensitivity' | 'scenarios'>('sensitivity');
  const [varyRepairs, setVaryRepairs] = useState(false);
  const [metric, setMetric] = useState<ScenarioMetric>('returnRate');
  const flip = strategy === 'flip';
  const alternative = flip ? 'resale' : 'rent';
  const input = varyRepairs ? 'repairs' : alternative;
  const inputLabel = inputs[input];
  const returnLabel = flip ? 'Return on cost' : 'Annual net yield';
  const incomeLabel = flip ? 'Estimated profit' : 'Annual NOI';
  const costLabel = flip ? 'Project cost' : 'Initial investment';
  const sensitivity = view === 'sensitivity';
  const series = sensitivity
    ? buildSensitivitySeries(listing, strategy, assumptions, input)
    : undefined;
  const scenarioRows = !sensitivity
    ? evaluations.map((item) => ({
        label: scenarioNames[item.scenario],
        value: dealSummary(item)[metric],
      }))
    : [];
  const scenarioMetric = {
    returnRate: returnLabel,
    income: incomeLabel,
    cost: costLabel,
  }[metric];
  const scenarioFormat = metric === 'returnRate' ? formatPercent : formatUsd;
  const outcomeLabel = flip ? incomeLabel : returnLabel;
  const outcomeFormat = flip ? formatUsd : formatPercent;
  const hasOutcomes = !!series?.points.some(
    ({ outcome }) => outcome.value !== null,
  );
  const hasScenarios = scenarioRows.some(({ value }) => value.value !== null);

  return (
    <Panel as="section" aria-labelledby="deal-chart-heading">
      <div className="deal-chart-heading">
        <Stack gap="tight">
          <SectionHeading id="deal-chart-heading">
            {sensitivity ? 'Valuation sensitivity' : 'Scenario comparison'}
          </SectionHeading>
          <Text size="small" tone="muted">
            {sensitivity
              ? 'Modeled range around the listing estimate'
              : 'Base, Repairs +20%, and Combined Downside'}
          </Text>
        </Stack>
        <div className="deal-chart-controls">
          <FormField label="Chart view">
            <FormSelect
              value={view}
              onChange={(event) =>
                setView(
                  event.target.value === 'scenarios'
                    ? 'scenarios'
                    : 'sensitivity',
                )
              }
            >
              <option value="sensitivity">Sensitivity</option>
              <option value="scenarios">Scenarios</option>
            </FormSelect>
          </FormField>
          {sensitivity ? (
            <FormField label="Vary one input">
              <FormSelect
                value={input}
                onChange={(event) =>
                  setVaryRepairs(event.target.value === 'repairs')
                }
              >
                <option value={alternative}>{inputs[alternative]}</option>
                <option value="repairs">{inputs.repairs}</option>
              </FormSelect>
            </FormField>
          ) : (
            <FormField label="Chart metric">
              <FormSelect
                value={metric}
                onChange={(event) => {
                  const value = event.target.value;
                  if (
                    value === 'income' ||
                    value === 'cost' ||
                    value === 'returnRate'
                  )
                    setMetric(value);
                }}
              >
                <option value="returnRate">{returnLabel}</option>
                <option value="income">{incomeLabel}</option>
                <option value="cost">{costLabel}</option>
              </FormSelect>
            </FormField>
          )}
        </div>
      </div>

      <div className="deal-chart-plot">
        <Suspense fallback={<Text>Loading chart…</Text>}>
          {series?.anchor != null && hasOutcomes ? (
            series.points.length > 1 ? (
              <SensitivityChart
                points={series.points.map(({ valueUsd, outcome }) => ({
                  valueUsd,
                  outcome: outcome.value,
                }))}
                anchor={series.anchor}
                reference={series.stressed ?? series.breakEven}
                inputLabel={inputLabel}
                outcomeLabel={outcomeLabel}
                format={outcomeFormat}
              />
            ) : (
              <Text>
                A percentage change to a zero estimate leaves it at zero.
              </Text>
            )
          ) : hasScenarios ? (
            <ScenarioChart
              data={scenarioRows.map(({ label, value }) => ({
                label,
                value: value.value,
              }))}
              metric={scenarioMetric}
              format={scenarioFormat}
            />
          ) : (
            <Text>
              Chart unavailable with the current listing data. Try another input
              or metric.
            </Text>
          )}
        </Suspense>
      </div>

      {series && hasOutcomes && (
        <>
          <Text size="small" tone="muted">
            {outcomeLabel} vs. {inputLabel.toLowerCase()}. Other inputs stay at
            Base.
            {input === 'rent' &&
              ' Operating expenses stay tied to the original rent estimate.'}
            {series.breakEven !== null &&
              ` Break-even resale ${formatUsd(series.breakEven)}.`}
          </Text>
          <ExactChartValues
            title="Exact sensitivity values"
            input={inputLabel}
            outcome={outcomeLabel}
            rows={series.points.map(({ valueUsd, outcome }) => [
              formatUsd(valueUsd),
              formatMetric(outcome, outcomeFormat),
            ])}
          />
        </>
      )}
      {!sensitivity && hasScenarios && (
        <ExactChartValues
          title="Exact scenario values"
          input="Scenario"
          outcome={scenarioMetric}
          rows={scenarioRows.map(({ label, value }) => [
            label,
            formatMetric(value, scenarioFormat),
          ])}
        />
      )}
    </Panel>
  );
}

/** Provides the plotted values and missing-input reasons without relying on hover. */
function ExactChartValues({
  title,
  input,
  outcome,
  rows,
}: {
  title: string;
  input: string;
  outcome: string;
  rows: readonly (readonly [string, string])[];
}) {
  return (
    <details>
      <summary>{title}</summary>
      <table className="finance-values-table">
        <caption className="sr-only">{title}</caption>
        <thead>
          <tr>
            <th scope="col">{input}</th>
            <th scope="col">{outcome}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([label, value], index) => (
            <tr key={index}>
              <th scope="row">{label}</th>
              <td>{value}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  );
}
