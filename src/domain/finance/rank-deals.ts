import type { Listing } from '../properties/listing';
import type { FinanceAssumptions } from './assumptions';
import { evaluateDeal, type Scenario, type Strategy } from './evaluate-deal';

interface RankedDeal {
  readonly listing: Listing;
  readonly evaluation: ReturnType<typeof evaluateDeal>;
  readonly rank: number | null;
}

/** Returns recommended order for a caller's filtered batch of unique listings.
 * Active and New deals with an available return rank first, followed by other
 * deals with a return, then deals without a return. Ranking uses unrounded
 * return, profit or NOI, and finally the case-sensitive listing ID.
 */
export function rankDeals(
  listings: readonly Listing[],
  strategy: Strategy,
  assumptions: FinanceAssumptions,
  scenario: Scenario,
): readonly RankedDeal[] {
  const scored = listings.map((listing) => {
    const evaluation = evaluateDeal(listing, strategy, assumptions, scenario);

    const [returnPct, gainUsd] =
      evaluation.strategy === 'flip'
        ? [evaluation.returnOnCostPct.value, evaluation.profitUsd.value]
        : [
            evaluation.annualNetYieldOnCostPct.value,
            evaluation.annualNoiUsd.value,
          ];

    const status = listing.status?.label;
    const eligible =
      listing.status?.kind === 'known' &&
      (status === 'Active' || status === 'New');
    const group = returnPct === null ? 2 : eligible ? 0 : 1;

    return { listing, evaluation, group, returnPct, gainUsd };
  });

  scored.sort((first, second) => {
    if (first.group !== second.group) {
      return first.group - second.group;
    }

    if (
      first.returnPct !== null &&
      second.returnPct !== null &&
      first.gainUsd !== null &&
      second.gainUsd !== null
    ) {
      const byReturn = second.returnPct - first.returnPct;
      if (byReturn !== 0) return byReturn;

      const byDollars = second.gainUsd - first.gainUsd;
      if (byDollars !== 0) return byDollars;
    }

    if (first.listing.id < second.listing.id) return -1;
    if (first.listing.id > second.listing.id) return 1;
    return 0;
  });

  return scored.map(({ listing, evaluation, group }, index) => ({
    listing,
    evaluation,
    rank: group === 0 ? index + 1 : null,
  }));
}
