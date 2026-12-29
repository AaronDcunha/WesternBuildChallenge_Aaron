// @vitest-environment node

import { describe, expect, it } from 'vitest';
import { workedListing } from '../../../tests/fixtures/finance-listing';
import { catalogConfig } from '../marketplace-config';
import {
  defaultFinanceAssumptions,
  financeAssumptionsSchema,
} from './assumptions';
import { evaluateDeal } from './evaluate-deal';
import { percentOf } from './metrics';

const assumptions = defaultFinanceAssumptions;

describe('deal evaluation', () => {
  // Reconcile the worked Flip fixture at Base, repair-only stress, and combined Downside.
  it.each([
    [
      'base',
      180_000,
      20_000,
      60_000,
      127_500,
      10_800,
      169_200,
      41_700,
      32.7058823529,
      135_638.297872,
    ],
    [
      'repairs-plus-20',
      180_000,
      24_000,
      56_000,
      131_500,
      10_800,
      169_200,
      37_700,
      28.6692015209,
      139_893.617021,
    ],
    [
      'downside',
      171_000,
      24_000,
      47_000,
      131_500,
      10_260,
      160_740,
      29_240,
      22.2357414449,
      139_893.617021,
    ],
  ] as const)(
    'reproduces the worked Flip calculations for %s',
    (
      scenario,
      resale,
      repairs,
      spread,
      projectCost,
      sellerCost,
      proceeds,
      profit,
      returnPct,
      breakEven,
    ) => {
      const result = evaluateDeal(workedListing, 'flip', assumptions, scenario);

      expect(result.purchasePriceUsd.value).toBe(100_000);
      expect(result.buyerClosingCostUsd.value).toBe(3000);
      expect(result.carryingCostUsd).toBe(4500);
      expect(result.resalePriceUsd.value).toBeCloseTo(resale, 8);
      expect(result.initialRepairsUsd.value).toBeCloseTo(repairs, 8);
      expect(result.renovationSpreadUsd.value).toBeCloseTo(spread, 8);
      expect(result.projectCostUsd.value).toBeCloseTo(projectCost, 8);
      expect(result.sellerTransactionCostUsd.value).toBeCloseTo(sellerCost, 8);
      expect(result.netSaleProceedsUsd.value).toBeCloseTo(proceeds, 8);
      expect(result.profitUsd.value).toBeCloseTo(profit, 8);
      expect(result.returnOnCostPct.value).toBeCloseTo(returnPct, 8);
      expect(result.breakEvenResalePriceUsd.value).toBeCloseTo(breakEven, 5);
    },
  );

  // Repairs affect invested capital. The rent shock changes collected income while the base expense dollars stay fixed.
  it.each([
    ['base', 1500, 20_000, 18_000, 17_100, 10_800, 123_000, 8.7804878049, 18],
    [
      'repairs-plus-20',
      1500,
      24_000,
      18_000,
      17_100,
      10_800,
      127_000,
      8.5039370079,
      18,
    ],
    [
      'downside',
      1350,
      24_000,
      16_200,
      15_390,
      9090,
      127_000,
      7.157480315,
      16.2,
    ],
  ] as const)(
    'reproduces the worked Hold calculations for %s',
    (
      scenario,
      monthlyRent,
      repairs,
      scheduled,
      collected,
      noi,
      investment,
      netYield,
      grossYield,
    ) => {
      const result = evaluateDeal(workedListing, 'hold', assumptions, scenario);

      expect(result.purchasePriceUsd.value).toBe(100_000);
      expect(result.buyerClosingCostUsd.value).toBe(3000);
      expect(result.monthlyRentUsd.value).toBeCloseTo(monthlyRent, 8);
      expect(result.initialRepairsUsd.value).toBeCloseTo(repairs, 8);
      expect(result.annualScheduledRentUsd.value).toBeCloseTo(scheduled, 8);
      expect(result.annualCollectedRentUsd.value).toBeCloseTo(collected, 8);
      expect(result.annualOperatingExpensesUsd.value).toBeCloseTo(6300, 8);
      expect(result.annualNoiUsd.value).toBeCloseTo(noi, 8);
      expect(result.initialInvestmentUsd.value).toBeCloseTo(investment, 8);
      expect(result.annualNetYieldOnCostPct.value).toBeCloseTo(netYield, 8);
      expect(result.grossYieldOnAskingPricePct.value).toBeCloseTo(
        grossYield,
        8,
      );
    },
  );

  // A missing resale value still allows a cost ceiling and break-even to be computed.
  it('preserves independent Flip figures when ARV is missing', () => {
    const result = evaluateDeal(
      { ...workedListing, arvEstimateUsd: { value: null, reason: 'missing' } },
      'flip',
      assumptions,
      'base',
    );

    const missingArv = {
      value: null,
      issue: { kind: 'missing', input: 'arvEstimateUsd' },
    };

    expect(result.projectCostUsd.value).toBe(127_500);
    expect(result.breakEvenResalePriceUsd.value).toBeCloseTo(135_638.297872, 5);

    expect(result.renovationSpreadUsd).toEqual(missingArv);
    expect(result.netSaleProceedsUsd).toEqual(missingArv);
    expect(result.profitUsd).toEqual(missingArv);
    expect(result.returnOnCostPct).toEqual(missingArv);
  });

  // Invalid rent leaves the Hold cost available, and its invalid reason reaches the rent-derived metrics.
  it('preserves Hold investment when rent is invalid', () => {
    const result = evaluateDeal(
      {
        ...workedListing,
        monthlyRentEstimateUsd: { value: null, reason: 'invalid' },
      },
      'hold',
      assumptions,
      'downside',
    );

    const invalidRent = {
      value: null,
      issue: { kind: 'invalid', input: 'monthlyRentEstimateUsd' },
    };

    expect(result.initialInvestmentUsd.value).toBe(127_000);

    expect(result.annualOperatingExpensesUsd).toEqual(invalidRent);
    expect(result.annualNoiUsd).toEqual(invalidRent);
    expect(result.annualNetYieldOnCostPct).toEqual(invalidRent);
    expect(result.grossYieldOnAskingPricePct).toEqual(invalidRent);
  });

  // Missing repairs affect project cost and return, while Hold NOI and gross yield remain available.
  it('retains independent income and sale metrics when repairs are missing', () => {
    const listing = {
      ...workedListing,
      repairEstimateUsd: { value: null, reason: 'missing' },
    } as const;
    const missingRepairs = {
      value: null,
      issue: { kind: 'missing', input: 'repairEstimateUsd' },
    };

    const flip = evaluateDeal(listing, 'flip', assumptions, 'repairs-plus-20');
    const hold = evaluateDeal(listing, 'hold', assumptions, 'repairs-plus-20');

    expect(flip.projectCostUsd).toEqual(missingRepairs);
    expect(flip.breakEvenResalePriceUsd).toEqual(missingRepairs);
    expect(flip.netSaleProceedsUsd.value).toBeCloseTo(169_200, 8);

    expect(hold.initialInvestmentUsd).toEqual(missingRepairs);
    expect(hold.annualNetYieldOnCostPct).toEqual(missingRepairs);
    expect(hold.annualNoiUsd.value).toBeCloseTo(10_800, 8);
    expect(hold.grossYieldOnAskingPricePct.value).toBeCloseTo(18, 8);
  });

  // A valid zero repair estimate stays zero under stress, and each evaluation starts from the listing.
  it('keeps zero repairs available and does not accumulate scenario shocks', () => {
    const listing = {
      ...workedListing,
      repairEstimateUsd: { value: 0, reason: null },
    } as const;

    expect(
      evaluateDeal(listing, 'flip', assumptions, 'downside').projectCostUsd
        .value,
    ).toBe(107_500);
    expect(
      evaluateDeal(listing, 'hold', assumptions, 'repairs-plus-20')
        .initialInvestmentUsd.value,
    ).toBe(103_000);

    expect(
      evaluateDeal(workedListing, 'flip', assumptions, 'downside')
        .initialRepairsUsd.value,
    ).toBe(24_000);
    expect(
      evaluateDeal(workedListing, 'flip', assumptions, 'base').initialRepairsUsd
        .value,
    ).toBe(20_000);
  });

  // Test the sign change immediately around an exact, hand-calculated break-even.
  it.each([
    [239_998, -1],
    [240_000, 0],
    [240_002, 1],
  ])('reports the Flip result at $%i resale', (arv, expectedProfit) => {
    const profile = financeAssumptionsSchema.parse({
      ...assumptions,
      buyerClosingRate: 0,
      sellerTransactionRate: 0.5,
      monthlyCarryingCostUsd: 0,
    });
    const listing = {
      ...workedListing,
      arvEstimateUsd: { value: arv, reason: null },
    } as const;

    const result = evaluateDeal(listing, 'flip', profile, 'base');

    expect(result.breakEvenResalePriceUsd.value).toBe(240_000);
    expect(result.profitUsd.value).toBe(expectedProfit);
    expect(Math.sign(result.returnOnCostPct.value ?? NaN)).toBe(
      Math.sign(expectedProfit),
    );
  });

  // Full vacancy produces no collected rent. Operating expenses can make NOI negative.
  it.each([
    [1, 0, 0],
    [1, 0.35, -6300],
    [0, 1, 0],
    [0, 1.25, -4500],
    [0, 0, 18_000],
  ])(
    'handles vacancy %s and expense rate %s',
    (vacancyRate, operatingExpenseRate, noi) => {
      const profile = financeAssumptionsSchema.parse({
        ...assumptions,
        vacancyRate,
        operatingExpenseRate,
      });

      const result = evaluateDeal(workedListing, 'hold', profile, 'base');

      expect(result.annualNoiUsd.value).toBe(noi);
      expect(Math.sign(result.annualNetYieldOnCostPct.value ?? NaN)).toBe(
        Math.sign(noi),
      );
    },
  );

  // Invalid principal is unsafe for cost and gross-yield denominators, even if a caller bypassed normalization.
  it.each([0, -1, Number.NaN, Infinity, catalogConfig.maxListingAmountUsd + 1])(
    'rejects invalid asking price %s without losing independent NOI',
    (price) => {
      const listing = {
        ...workedListing,
        askingPriceUsd: { value: price, reason: null },
      } as const;
      const badPrice = {
        value: null,
        issue: { kind: 'invalid', input: 'askingPriceUsd' },
      };

      const hold = evaluateDeal(listing, 'hold', assumptions, 'base');

      expect(hold.initialInvestmentUsd).toEqual(badPrice);
      expect(hold.annualNetYieldOnCostPct).toEqual(badPrice);
      expect(hold.grossYieldOnAskingPricePct).toEqual(badPrice);
      expect(hold.annualNoiUsd.value).toBe(10_800);

      expect(
        evaluateDeal(listing, 'flip', assumptions, 'base').returnOnCostPct,
      ).toEqual(badPrice);
    },
  );

  // A mathematically unrepresentable yield should not surface as Infinity in ranking or formatting.
  it('marks an overflowing ratio unavailable without dropping the cost', () => {
    const listing = {
      ...workedListing,
      askingPriceUsd: { value: Number.MIN_VALUE, reason: null },
      repairEstimateUsd: { value: 0, reason: null },
    } as const;

    const result = evaluateDeal(listing, 'hold', assumptions, 'base');

    expect(result.initialInvestmentUsd.value).toBe(Number.MIN_VALUE);
    expect(result.annualNetYieldOnCostPct).toEqual({
      value: null,
      issue: { kind: 'nonfinite-result' },
    });
  });

  // A zero or negative denominator is distinct from a zero numerator and an overflow.
  it.each([0, -1])(
    'reports an invalid calculated denominator %s',
    (denominator) => {
      expect(
        percentOf(
          { value: 10, issue: null },
          { value: denominator, issue: null },
        ),
      ).toEqual({
        value: null,
        issue: { kind: 'invalid-denominator' },
      });
    },
  );
});
