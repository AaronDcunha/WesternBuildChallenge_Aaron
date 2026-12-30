import { financeConfig } from '../marketplace-config';
import type { Listing } from '../properties/listing';
import type { FinanceAssumptions } from './assumptions';
import {
  evaluateDeal,
  type SensitivityInput,
  type Strategy,
} from './evaluate-deal';

/** Samples a single USD input around Base and uses the evaluator for each chart point. */
export function buildSensitivitySeries(
  listing: Listing,
  strategy: Strategy,
  assumptions: FinanceAssumptions,
  input: SensitivityInput,
) {
  const base = evaluateDeal(listing, strategy, assumptions, 'base');
  const anchor =
    input === 'repairs'
      ? base.initialRepairsUsd.value
      : base.strategy === 'flip' && input === 'resale'
        ? base.resalePriceUsd.value
        : base.strategy === 'hold' && input === 'rent'
          ? base.monthlyRentUsd.value
          : null;

  if (anchor === null)
    return { points: [], anchor, stressed: null, breakEven: null };

  const samples = [0.8, 0.9, 1, 1.1, 1.2].map((factor) => anchor * factor);
  const min = anchor * 0.8;
  const max = anchor * 1.2;
  const threshold =
    base.strategy === 'flip' && input === 'resale'
      ? base.breakEvenResalePriceUsd.value
      : null;
  const breakEven =
    threshold !== null && threshold >= min && threshold <= max
      ? threshold
      : null;
  const stressed =
    input === 'repairs'
      ? anchor * financeConfig.scenarioMultipliers['repairs-plus-20'].repairs
      : null;

  if (breakEven !== null) samples.push(breakEven);
  if (stressed !== null) samples.push(stressed);

  const points = [...new Set(samples)]
    .sort((first, second) => first - second)
    .map((valueUsd) => {
      const result = evaluateDeal(listing, strategy, assumptions, 'base', {
        input,
        valueUsd,
      });

      return {
        valueUsd,
        outcome:
          result.strategy === 'flip'
            ? result.profitUsd
            : result.annualNetYieldOnCostPct,
      };
    });

  return { points, anchor, stressed, breakEven };
}
