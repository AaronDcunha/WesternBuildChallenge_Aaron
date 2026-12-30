import type { ReactNode } from 'react';
import { FactGrid } from '@/components/ui/FactGrid';
import { Panel } from '@/components/ui/Panel';
import { SectionHeading } from '@/components/ui/Text';
import { dealSummary, type evaluateDeal } from '@/domain/finance/evaluate-deal';
import type { FinanceAssumptions } from '@/domain/finance/assumptions';
import type { Listing } from '@/domain/properties/listing';
import { scenarioLabels } from '@/features/assumptions/scenarios';
import { OutcomeValue } from '@/features/deals/OutcomeValue';
import { formatMetric, formatPercent, formatUsd } from '@/lib/deal-display';
import { DealCharts } from './DealCharts';

type Evaluation = ReturnType<typeof evaluateDeal>;

/** Places the chart and six decision metrics together using the active strategy and scenario. */
export function DealDashboard({
  listing,
  assumptions,
  active,
  evaluations,
  strategyControl,
}: {
  listing: Listing;
  assumptions: FinanceAssumptions;
  active: Evaluation;
  evaluations: readonly [Evaluation, Evaluation, Evaluation];
  strategyControl: ReactNode;
}) {
  const flip = active.strategy === 'flip';
  const figures = dealSummary(active);
  const price = active.purchasePriceUsd.value;
  const area = listing.areaSqft;
  const pricePerFoot =
    price !== null && area !== null && area > 0
      ? formatUsd(price / area)
      : 'Unavailable';
  const bedsBaths =
    listing.beds === null && listing.baths === null
      ? 'Unavailable'
      : `${listing.beds ?? '—'} / ${listing.baths ?? '—'}`;

  return (
    <div className="deal-dashboard">
      <Panel as="section" aria-labelledby="deal-summary">
        <SectionHeading id="deal-summary">
          {scenarioLabels[active.scenario]} estimate
        </SectionHeading>
        <FactGrid
          variant="metrics"
          items={[
            {
              label: 'Asking price',
              value: formatMetric(active.purchasePriceUsd),
            },
            {
              label: flip ? 'Project cost' : 'Initial investment',
              value: formatMetric(figures.cost),
            },
            {
              label: flip ? 'Estimated profit' : 'Annual NOI',
              value: (
                <OutcomeValue value={figures.income.value}>
                  {formatMetric(figures.income)}
                </OutcomeValue>
              ),
            },
            {
              label: flip ? 'Return on cost' : 'Net yield on cost',
              value: (
                <OutcomeValue value={figures.returnRate.value}>
                  {formatMetric(figures.returnRate, formatPercent)}
                </OutcomeValue>
              ),
            },
            { label: 'Price / sq ft', value: pricePerFoot },
            { label: 'Beds / baths', value: bedsBaths },
          ]}
        />
        {strategyControl}
      </Panel>
      <DealCharts
        listing={listing}
        assumptions={assumptions}
        evaluations={evaluations}
      />
    </div>
  );
}
