import type { FinanceAssumptions } from '@/domain/finance/assumptions';
import {
  dealSummary,
  evaluateDeal,
  type Scenario,
  type Strategy,
} from '@/domain/finance/evaluate-deal';
import type { Listing } from '@/domain/properties/listing';
import { scenarioLabels } from '@/features/assumptions/scenarios';
import {
  formatMetric,
  formatMetricChange,
  formatPercent,
  formatUsd,
  metricChange,
} from '@/lib/deal-display';

/** Projects a single set of Base and stress evaluations into aligned table rows and chart series. */
export function buildComparison(
  listings: readonly Listing[],
  strategy: Strategy,
  assumptions: FinanceAssumptions,
  scenario: Exclude<Scenario, 'base'>,
) {
  const scored = listings.map((listing) => {
    const base = evaluateDeal(listing, strategy, assumptions, 'base');
    const stress = evaluateDeal(listing, strategy, assumptions, scenario);

    return {
      listing,
      base,
      stress,
      baseline: dealSummary(base),
      stressed: dealSummary(stress),
    };
  });

  const stressLabel = scenarioLabels[scenario];
  const incomeLabel =
    strategy === 'flip' ? 'Estimated flip profit' : 'Annual NOI';
  const returnLabel =
    strategy === 'flip' ? 'Flip return on cost' : 'Annual net yield on cost';
  const row = (
    label: string,
    display: (deal: (typeof scored)[number]) => string,
    result?: (deal: (typeof scored)[number]) => number | null,
  ) => ({
    label,
    values: scored.map(display),
    outcomes: result && scored.map(result),
  });

  return {
    properties: listings.map(({ id, address }) => ({ id, address })),
    stressLabel,
    chartLabel: strategy === 'flip' ? incomeLabel : returnLabel,
    formatChart: strategy === 'flip' ? formatUsd : formatPercent,
    chart: scored.map(({ listing, baseline, stressed }) => ({
      label: listing.id,
      base:
        strategy === 'flip' ? baseline.income.value : baseline.returnRate.value,
      stress:
        strategy === 'flip' ? stressed.income.value : stressed.returnRate.value,
    })),
    metrics: [
      row('Base estimated cost', ({ baseline }) => formatMetric(baseline.cost)),
      row(`${stressLabel} estimated cost`, ({ stressed }) =>
        formatMetric(stressed.cost),
      ),
      row('Cost change from Base', ({ baseline, stressed }) =>
        formatMetricChange(baseline.cost, stressed.cost, 'usd'),
      ),
      row(
        `Base ${returnLabel.toLowerCase()}`,
        ({ baseline }) => formatMetric(baseline.returnRate, formatPercent),
        ({ baseline }) => baseline.returnRate.value,
      ),
      row(
        `${stressLabel} ${returnLabel.toLowerCase()}`,
        ({ stressed }) => formatMetric(stressed.returnRate, formatPercent),
        ({ stressed }) => stressed.returnRate.value,
      ),
      row(
        'Return change from Base',
        ({ baseline, stressed }) =>
          formatMetricChange(
            baseline.returnRate,
            stressed.returnRate,
            'points',
          ),
        ({ baseline, stressed }) =>
          metricChange(baseline.returnRate, stressed.returnRate),
      ),
      row(
        `Base ${incomeLabel}`,
        ({ baseline }) => formatMetric(baseline.income),
        ({ baseline }) => baseline.income.value,
      ),
      row(
        `${stressLabel} ${incomeLabel}`,
        ({ stressed }) => formatMetric(stressed.income),
        ({ stressed }) => stressed.income.value,
      ),
      row('Asking price', ({ base }) => formatMetric(base.purchasePriceUsd)),
      row('Base repairs', ({ base }) => formatMetric(base.initialRepairsUsd)),
      row(`${stressLabel} repairs`, ({ stress }) =>
        formatMetric(stress.initialRepairsUsd),
      ),
      row(
        strategy === 'flip'
          ? 'Base resale estimate'
          : 'Base monthly rent estimate',
        ({ base }) =>
          formatMetric(
            base.strategy === 'flip'
              ? base.resalePriceUsd
              : base.monthlyRentUsd,
          ),
      ),
      row('Availability and checks', ({ listing, stressed }) =>
        [
          listing.status?.label ?? 'Status unavailable',
          strategy === 'hold' && listing.propertyType === 'Duplex'
            ? 'Verify whole-property rent'
            : null,
          stressed.income.value !== null && stressed.income.value < 0
            ? 'Modeled loss'
            : null,
        ]
          .filter(Boolean)
          .join(' · '),
      ),
    ],
  };
}
