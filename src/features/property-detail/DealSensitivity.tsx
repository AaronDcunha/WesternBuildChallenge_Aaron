import { lazy, Suspense, useState } from 'react';
import { Stack } from '@/components/layout/Stack';
import { FormField, FormSelect } from '@/components/ui/FormControl';
import { Panel } from '@/components/ui/Panel';
import { SectionHeading, Text } from '@/components/ui/Text';
import type { FinanceAssumptions } from '@/domain/finance/assumptions';
import type {
  SensitivityInput,
  Strategy,
} from '@/domain/finance/evaluate-deal';
import { buildSensitivitySeries } from '@/domain/finance/sensitivity';
import type { Listing } from '@/domain/properties/listing';
import { formatMetric, formatPercent, formatUsd } from '@/lib/deal-display';

const Chart = lazy(() =>
  import('@/features/deals/FinanceCharts').then(({ SensitivityChart }) => ({
    default: SensitivityChart,
  })),
);

const inputLabels = {
  repairs: 'Repair cost',
  resale: 'Resale price',
  rent: 'Monthly rent',
};

/** Lets Maya isolate a single input while keeping exact, keyboard-accessible values next to the chart. */
export function DealSensitivity({
  listing,
  strategy,
  assumptions,
}: {
  listing: Listing;
  strategy: Strategy;
  assumptions: FinanceAssumptions;
}) {
  const [choice, setChoice] = useState<SensitivityInput>('repairs');
  const alternative = strategy === 'flip' ? 'resale' : 'rent';
  const input = choice === 'repairs' ? choice : alternative;
  const series = buildSensitivitySeries(listing, strategy, assumptions, input);
  const format = strategy === 'flip' ? formatUsd : formatPercent;
  const outcomeLabel =
    strategy === 'flip' ? 'Estimated flip profit' : 'Annual net yield on cost';
  const hasOutcome = series.points.some(
    ({ outcome }) => outcome.value !== null,
  );

  return (
    <Panel as="section" aria-labelledby="sensitivity-heading">
      <SectionHeading id="sensitivity-heading">Sensitivity</SectionHeading>
      <FormField label="Vary one input" layout="inline">
        <FormSelect
          value={input}
          onChange={(event) =>
            setChoice(
              event.target.value === 'repairs' ? 'repairs' : alternative,
            )
          }
        >
          <option value="repairs">Repair cost</option>
          <option value={alternative}>{inputLabels[alternative]}</option>
        </FormSelect>
      </FormField>
      <Text size="small" tone="muted">
        Other inputs stay at Base.
        {input === 'rent' &&
          ' Operating expenses stay tied to the original rent estimate.'}
      </Text>

      {series.anchor !== null && hasOutcome ? (
        <Stack gap="compact">
          <Text size="small">
            Base {inputLabels[input].toLowerCase()} {formatUsd(series.anchor)}.
            {series.stressed !== null &&
              ` Repair stress estimate ${formatUsd(series.stressed)}.`}
            {series.breakEven !== null &&
              ` Break-even resale ${formatUsd(series.breakEven)}.`}
          </Text>
          {series.points.length > 1 && (
            <Suspense fallback={<Text>Loading sensitivity chart…</Text>}>
              <Chart
                points={series.points.map(({ valueUsd, outcome }) => ({
                  valueUsd,
                  outcome: outcome.value,
                }))}
                anchor={series.anchor}
                reference={series.stressed ?? series.breakEven}
                inputLabel={inputLabels[input]}
                outcomeLabel={outcomeLabel}
                format={format}
              />
            </Suspense>
          )}
          {series.points.length === 1 && (
            <Text size="small">
              A percentage change to a zero estimate leaves it at zero.
            </Text>
          )}
          <details>
            <summary>Exact sensitivity values</summary>
            <table className="finance-values-table">
              <caption className="sr-only">Sensitivity values</caption>
              <thead>
                <tr>
                  <th scope="col">{inputLabels[input]}</th>
                  <th scope="col">{outcomeLabel}</th>
                </tr>
              </thead>
              <tbody>
                {series.points.map(({ valueUsd, outcome }) => (
                  <tr key={valueUsd}>
                    <th scope="row">{formatUsd(valueUsd)}</th>
                    <td>{formatMetric(outcome, format)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
        </Stack>
      ) : (
        <Text size="small">
          Sensitivity is unavailable for this input with the current listing
          data.
        </Text>
      )}
    </Panel>
  );
}
