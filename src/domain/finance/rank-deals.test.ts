// @vitest-environment node

import { describe, expect, it } from 'vitest';
import { workedListing } from '../../../tests/fixtures/finance-listing';
import type { Listing } from '../properties/listing';
import { financeAssumptionsSchema } from './assumptions';
import { rankDeals } from './rank-deals';

const noFrictions = financeAssumptionsSchema.parse({
  buyerClosingRate: 0,
  sellerTransactionRate: 0,
  monthlyCarryingCostUsd: 0,
  flipDurationMonths: 1,
  vacancyRate: 0,
  operatingExpenseRate: 0,
});

/** Builds a compact fixture so each ranking expectation can be read from its four source amounts. */
function listing(
  id: string,
  { price = 100_000, arv = 120_000, repairs = 0, rent = 1000 } = {},
): Listing {
  return {
    ...workedListing,
    id,
    askingPriceUsd: { value: price, reason: null },
    arvEstimateUsd: { value: arv, reason: null },
    repairEstimateUsd: { value: repairs, reason: null },
    monthlyRentEstimateUsd: { value: rent, reason: null },
  };
}

describe('recommended deal ranking', () => {
  // Sort on unrounded rates even when two returns display the same percentage.
  it('prioritizes the higher exact Flip rate despite smaller profit', () => {
    const smallerRate = listing('first-by-dollars', {
      price: 200_000,
      arv: 220_006,
    });
    const largerRate = listing('first-by-rate', {
      price: 100_000,
      arv: 110_004,
    });

    const rows = rankDeals(
      [smallerRate, largerRate],
      'flip',
      noFrictions,
      'base',
    );

    expect(rows.map(({ listing, rank }) => [listing.id, rank])).toEqual([
      ['first-by-rate', 1],
      ['first-by-dollars', 2],
    ]);
  });

  // Equal rates fall back to profit or NOI. Identical scores fall back to ID.
  it.each(['flip', 'hold'] as const)(
    'breaks %s ties by dollars, then ID',
    (strategy) => {
      const smaller = listing('a-small', {
        price: 12_000,
        arv: 13_200,
        rent: 100,
      });
      const larger = listing('c-large', {
        price: 24_000,
        arv: 26_400,
        rent: 200,
      });
      const sameLarger = { ...larger, id: 'b-large' };
      const input = Object.freeze([larger, smaller, sameLarger]);

      const rows = rankDeals(input, strategy, noFrictions, 'base');

      expect(rows.map(({ listing, rank }) => [listing.id, rank])).toEqual([
        ['b-large', 1],
        ['c-large', 2],
        ['a-small', 3],
      ]);
      expect(input.map((item) => item.id)).toEqual([
        'c-large',
        'a-small',
        'b-large',
      ]);
    },
  );

  // Available losses rank ahead of even high-return Pending/unknown deals; missing returns come last.
  it('groups actionable, ineligible, and unavailable Flip deals without ranking the latter two groups', () => {
    const loss = listing('active-loss', { arv: 90_000 });
    const zero = {
      ...listing('new-zero', { arv: 100_000 }),
      status: { kind: 'known', label: 'New' },
    } as const;

    const pending = {
      ...listing('pending', { arv: 250_000 }),
      status: { kind: 'known', label: 'Pending' },
    } as const;
    const unknown = {
      ...listing('other-status', { arv: 220_000 }),
      status: { kind: 'unknown', label: 'Coming Soon' },
    } as const;
    const noStatus = {
      ...listing('no-status', { arv: 200_000 }),
      status: null,
    };

    const noArv = {
      ...listing('incomplete'),
      arvEstimateUsd: { value: null, reason: 'missing' },
    } as const;
    const noCost = {
      ...listing('incomplete-cost'),
      repairEstimateUsd: { value: null, reason: 'invalid' },
    } as const;

    const rows = rankDeals(
      [noCost, pending, loss, noArv, noStatus, zero, unknown],
      'flip',
      noFrictions,
      'base',
    );

    expect(rows.map(({ listing, rank }) => [listing.id, rank])).toEqual([
      ['new-zero', 1],
      ['active-loss', 2],
      ['pending', null],
      ['other-status', null],
      ['no-status', null],
      ['incomplete', null],
      ['incomplete-cost', null],
    ]);
  });

  // The repair-heavy listing loses its lead once the repair-only scenario increases invested capital.
  it.each(['flip', 'hold'] as const)(
    'reranks %s deals when repairs rise',
    (strategy) => {
      const repairHeavy = listing('repair-heavy', {
        repairs: 50_000,
        arv: 180_000,
        rent: 1500,
      });
      const lowerCost = listing('lower-cost', { arv: 119_000, rent: 950 });
      const input = [lowerCost, repairHeavy];

      expect(
        rankDeals(input, strategy, noFrictions, 'base').map(
          ({ listing }) => listing.id,
        ),
      ).toEqual(['repair-heavy', 'lower-cost']);
      expect(
        rankDeals(input, strategy, noFrictions, 'repairs-plus-20').map(
          ({ listing }) => listing.id,
        ),
      ).toEqual(['lower-cost', 'repair-heavy']);
    },
  );

  // A batch can be empty after filtering or contain no eligible records.
  it('returns no rank numbers when there are no eligible returns', () => {
    const pending = {
      ...listing('pending'),
      status: { kind: 'known', label: 'Pending' },
    } as const;

    expect(rankDeals([], 'hold', noFrictions, 'base')).toEqual([]);
    expect(
      rankDeals([pending], 'hold', noFrictions, 'base')[0]?.rank,
    ).toBeNull();
  });
});
