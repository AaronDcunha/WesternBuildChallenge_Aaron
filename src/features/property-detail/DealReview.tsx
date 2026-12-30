import { Panel } from '@/components/ui/Panel';
import { SectionHeading, Text } from '@/components/ui/Text';
import { dealSummary, type evaluateDeal } from '@/domain/finance/evaluate-deal';
import type { Listing } from '@/domain/properties/listing';
import { scenarioLabels } from '@/features/assumptions/scenarios';
import { OutcomeValue } from '@/features/deals/OutcomeValue';
import {
  formatMetric,
  formatMetricChange,
  formatPercent,
  metricChange,
} from '@/lib/deal-display';

type Evaluation = ReturnType<typeof evaluateDeal>;

/** Explains the modeled downside and practical next checks below the primary dashboard. */
export function DealReview({
  listing,
  base,
  stress,
  rank,
}: {
  listing: Listing;
  base: Evaluation;
  stress: Evaluation;
  rank: number | null;
}) {
  const baseMetrics = dealSummary(base);
  const stressed = dealSummary(stress);

  return (
    <Panel as="section" aria-labelledby="deal-review">
      <SectionHeading id="deal-review">Verify next</SectionHeading>
      <Text size="small">
        {base.strategy === 'flip'
          ? 'Check comparable sales and confirm the repair scope.'
          : listing.propertyType === 'Duplex'
            ? 'Confirm rent covers both units and check operating expenses.'
            : 'Confirm expected rent and property operating expenses.'}
      </Text>
      <Text size="small">
        <strong>{scenarioLabels[stress.scenario]}</strong> ·{' '}
        {formatMetric(stressed.cost)} cost ·{' '}
        <OutcomeValue value={stressed.returnRate.value}>
          {formatMetric(stressed.returnRate, formatPercent)}
        </OutcomeValue>{' '}
        return
      </Text>
      <Text size="small" tone="muted">
        Change from Base · Cost{' '}
        {formatMetricChange(baseMetrics.cost, stressed.cost, 'usd')} · Return{' '}
        <OutcomeValue
          value={metricChange(baseMetrics.returnRate, stressed.returnRate)}
        >
          {formatMetricChange(
            baseMetrics.returnRate,
            stressed.returnRate,
            'points',
          )}
        </OutcomeValue>
      </Text>
      {rank !== null && (
        <Text size="small" tone="muted">
          Rank {rank} in your Browse results
        </Text>
      )}
      {listing.status?.label === 'Pending' && (
        <Text size="small" tone="muted">
          Pending listings are outside the recommended ranking.
        </Text>
      )}
    </Panel>
  );
}
