import type { FinanceAssumptions } from '@/domain/finance/assumptions';
import {
  evaluateDeal,
  type Scenario,
  type Strategy,
} from '@/domain/finance/evaluate-deal';
import type { Listing } from '@/domain/properties/listing';
import { scenarioLabels } from '@/features/assumptions/scenarios';
import {
  dealSummary,
  formatMetric,
  formatMetricChange,
  formatPercent,
  formatUsd,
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
  ) => ({
    label,
    values: scored.map(display),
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
      row(`Base ${returnLabel.toLowerCase()}`, ({ baseline }) =>
        formatMetric(baseline.returnRate, formatPercent),
      ),
      row(`${stressLabel} ${returnLabel.toLowerCase()}`, ({ stressed }) =>
        formatMetric(stressed.returnRate, formatPercent),
      ),
      row('Return change from Base', ({ baseline, stressed }) =>
        formatMetricChange(baseline.returnRate, stressed.returnRate, 'points'),
      ),
      row(`Base ${incomeLabel}`, ({ baseline }) =>
        formatMetric(baseline.income),
      ),
      row(`${stressLabel} ${incomeLabel}`, ({ stressed }) =>
        formatMetric(stressed.income),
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
