import { catalogConfig } from '../marketplace-config';
import type { FieldIssue, Listing, ListingAmount } from '../properties/listing';

type FinancialInput = keyof Pick<
  Listing,
  | 'askingPriceUsd'
  | 'arvEstimateUsd'
  | 'repairEstimateUsd'
  | 'monthlyRentEstimateUsd'
>;

type MetricIssue =
  | { readonly kind: FieldIssue; readonly input: FinancialInput }
  | { readonly kind: 'invalid-denominator' | 'nonfinite-result' };

/** An unrounded, finite metric or an explicit reason it could not be computed. */
export type Metric =
  | { readonly value: number; readonly issue: null }
  | { readonly value: null; readonly issue: MetricIssue };

/** Reads a normalized USD input, preserving its source issue and guarding the model's numeric limits. */
export function readAmount(
  amount: ListingAmount,
  input: FinancialInput,
): Metric {
  if (amount.value === null) {
    return { value: null, issue: { kind: amount.reason, input } };
  }

  if (
    !Number.isFinite(amount.value) ||
    amount.value > catalogConfig.maxListingAmountUsd ||
    amount.value < 0 ||
    (amount.value === 0 && input !== 'repairEstimateUsd')
  ) {
    return { value: null, issue: { kind: 'invalid', input } };
  }

  return { value: amount.value === 0 ? 0 : amount.value, issue: null };
}

/** Keeps calculated values unrounded and marks overflow as unavailable. */
function finiteResult(value: number): Metric {
  return Number.isFinite(value)
    ? { value: value === 0 ? 0 : value, issue: null }
    : { value: null, issue: { kind: 'nonfinite-result' } };
}

/** Computes a derived metric only when its input is available. */
export function mapMetric(
  input: Metric,
  calculate: (value: number) => number,
): Metric {
  return input.value === null ? input : finiteResult(calculate(input.value));
}

/** Computes a derived metric from two available inputs, reporting the first dependency issue. */
export function combineMetrics(
  first: Metric,
  second: Metric,
  calculate: (first: number, second: number) => number,
): Metric {
  if (first.value === null) return first;
  if (second.value === null) return second;

  return finiteResult(calculate(first.value, second.value));
}

/** Returns numerator ÷ denominator × 100 for a strictly positive denominator. */
export function percentOf(numerator: Metric, denominator: Metric): Metric {
  if (denominator.value !== null && denominator.value <= 0) {
    return { value: null, issue: { kind: 'invalid-denominator' } };
  }

  return combineMetrics(
    numerator,
    denominator,
    (value, cost) => 100 * (value / cost),
  );
}
