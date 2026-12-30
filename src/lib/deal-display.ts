import type { evaluateDeal } from '@/domain/finance/evaluate-deal';
import type { Metric } from '@/domain/finance/metrics';
import type { Listing } from '@/domain/properties/listing';

const currency = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 2,
  minimumFractionDigits: 0,
});

const decimal = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });

export function formatUsd(value: number) {
  return currency.format(value);
}

export function formatPercent(value: number) {
  return `${decimal.format(value)}%`;
}

export function listingLocation(listing: Listing) {
  return [listing.city, listing.state, listing.zip].filter(Boolean).join(' ');
}

/** Projects the shared browse and detail metrics from the selected strategy. */
export function dealSummary(evaluation: ReturnType<typeof evaluateDeal>) {
  return evaluation.strategy === 'flip'
    ? {
        cost: evaluation.projectCostUsd,
        returnRate: evaluation.returnOnCostPct,
        income: evaluation.profitUsd,
      }
    : {
        cost: evaluation.initialInvestmentUsd,
        returnRate: evaluation.annualNetYieldOnCostPct,
        income: evaluation.annualNoiUsd,
      };
}

const inputLabels = {
  askingPriceUsd: 'Asking price',
  arvEstimateUsd: 'Resale estimate',
  repairEstimateUsd: 'Repair estimate',
  monthlyRentEstimateUsd: 'Monthly rent estimate',
};

/** Formats a metric while preserving whether the amount is missing or invalid. */
export function formatMetric(
  metric: Metric,
  format: (value: number) => string = formatUsd,
) {
  if (metric.value !== null) return format(metric.value);

  const { issue } = metric;
  return 'input' in issue
    ? `${inputLabels[issue.input]} ${issue.kind === 'missing' ? 'unavailable' : 'invalid'}`
    : 'Calculation unavailable';
}
