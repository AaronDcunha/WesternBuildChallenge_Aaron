import { lazy, Suspense } from 'react';
import { Stack } from '@/components/layout/Stack';
import { FactGrid } from '@/components/ui/FactGrid';
import { Panel } from '@/components/ui/Panel';
import { SectionHeading, Text } from '@/components/ui/Text';
import type { Strategy } from '@/domain/finance/evaluate-deal';
import type { Listing } from '@/domain/properties/listing';
import { ScreeningControls } from '@/features/assumptions/ScreeningControls';
import { comparisonScenario } from '@/features/assumptions/scenarios';
import { OutcomeValue } from '@/features/deals/OutcomeValue';
import { StrategySelect } from '@/features/deals/StrategySelect';
import { useScreening } from '@/state/screening-context';
import { buildComparison } from './comparison-model';

const Chart = lazy(() =>
  import('@/features/deals/FinanceCharts').then(({ ComparisonChart }) => ({
    default: ComparisonChart,
  })),
);

/** Compares the chosen properties under one applied strategy and stress scenario. */
export function ShortlistComparison({
  listings,
  strategy,
  onStrategy,
}: {
  listings: readonly Listing[];
  strategy: Strategy;
  onStrategy: (strategy: Strategy) => void;
}) {
  const assumptions = useScreening((state) => state.assumptions);
  const scenario = useScreening((state) => state.scenario);
  const comparison = buildComparison(
    listings,
    strategy,
    assumptions,
    comparisonScenario(scenario),
  );
  const { metrics, properties } = comparison;
  const hasOutcome = comparison.chart.some(
    ({ base, stress }) => base !== null || stress !== null,
  );

  return (
    <Panel as="section" aria-labelledby="comparison-heading" gap="roomy">
      <SectionHeading id="comparison-heading">
        Compare shortlisted deals
      </SectionHeading>
      <StrategySelect strategy={strategy} onChange={onStrategy} />
      <ScreeningControls strategy={strategy} />
      <Text size="small" tone="muted">
        Comparing Base with {comparison.stressLabel} under the same assumptions.
      </Text>

      <table className="finance-values-table shortlist-comparison-table">
        <caption className="sr-only">Property comparison</caption>
        <thead>
          <tr>
            <th scope="col">Measure</th>
            {properties.map(({ id, address }) => (
              <th scope="col" key={id}>
                {address} ({id})
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {metrics.map(({ label, values, outcomes }) => (
            <tr key={label}>
              <th scope="row">{label}</th>
              {properties.map(({ id }, index) => (
                <td key={id}>
                  <OutcomeValue value={outcomes?.[index] ?? null}>
                    {values[index]}
                  </OutcomeValue>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>

      <div className="shortlist-comparison-mobile">
        <Stack as="section" aria-label="Property comparison">
          {metrics.map(({ label, values, outcomes }) => (
            <Panel key={label} density="compact" tone="plain">
              <Text>{label}</Text>
              <FactGrid
                items={properties.map(({ address, id }, index) => ({
                  label: `${address} (${id})`,
                  value: (
                    <OutcomeValue value={outcomes?.[index] ?? null}>
                      {values[index]}
                    </OutcomeValue>
                  ),
                }))}
              />
            </Panel>
          ))}
        </Stack>
      </div>

      <Text size="small">{comparison.chartLabel} by property</Text>
      {hasOutcome ? (
        <Suspense fallback={<Text>Loading comparison chart…</Text>}>
          <Chart
            data={comparison.chart}
            stressLabel={comparison.stressLabel}
            format={comparison.formatChart}
          />
        </Suspense>
      ) : (
        <Text size="small">
          Chart values are unavailable for these properties.
        </Text>
      )}
    </Panel>
  );
}
