import { expect, it } from 'vitest';
import { workedListing } from '../../../tests/fixtures/finance-listing';
import { catalogConfig } from '../marketplace-config';
import { defaultFinanceAssumptions as assumptions } from './assumptions';
import { evaluateDeal } from './evaluate-deal';
import { buildSensitivitySeries } from './sensitivity';

// Extra repairs add $4,000 to cost and do not change proceeds or NOI in either strategy.
it('matches independently calculated Base and repair-only outcomes', () => {
  const flip = buildSensitivitySeries(
    workedListing,
    'flip',
    assumptions,
    'repairs',
  );
  const hold = buildSensitivitySeries(
    workedListing,
    'hold',
    assumptions,
    'repairs',
  );

  expect(flip.points.map(({ valueUsd }) => valueUsd)).toEqual([
    16000, 18000, 20000, 22000, 24000,
  ]);
  expect(flip.stressed).toBe(24_000);
  expect(flip.points[2]?.outcome.value).toBeCloseTo(41_700);
  expect(flip.points[4]?.outcome.value).toBeCloseTo(37_700);
  expect(hold.points[2]?.outcome.value).toBeCloseTo(8.7804878);
  expect(hold.points[4]?.outcome.value).toBeCloseTo(8.503937);
});

// Holding $6,300 of annual expenses fixed makes $1,350 rent yield ($15,390 − $6,300) ÷ $123,000.
it('anchors Hold expenses to the original rent estimate', () => {
  const series = buildSensitivitySeries(
    workedListing,
    'hold',
    assumptions,
    'rent',
  );
  expect(
    series.points.find(({ valueUsd }) => valueUsd === 1350)?.outcome.value,
  ).toBeCloseTo(7.3902439);
  expect(series.stressed).toBeNull();
});

// A resale range that crosses the threshold must include a zero point and show losses below it.
it('inserts Flip break-even when it falls within range', () => {
  const listing = {
    ...workedListing,
    arvEstimateUsd: { value: 150_000, reason: null },
  } as const;
  const series = buildSensitivitySeries(listing, 'flip', assumptions, 'resale');

  expect(series.breakEven).toBeCloseTo(135_638.297872);
  expect(series.points[0]?.outcome.value).toBeCloseTo(-14_700);
  expect(
    series.points.find(({ valueUsd }) => valueUsd === series.breakEven)?.outcome
      .value,
  ).toBeCloseTo(0);
  expect(
    buildSensitivitySeries(workedListing, 'flip', assumptions, 'resale')
      .breakEven,
  ).toBeNull();
});

// Zero is a valid repair estimate, while missing repairs and missing prerequisites have distinct outcomes.
it('preserves zero, missing inputs, and derived unavailability', () => {
  const missing = { value: null, reason: 'missing' } as const;
  const zero = {
    ...workedListing,
    repairEstimateUsd: { value: 0, reason: null },
  } as const;
  const zeroSeries = buildSensitivitySeries(
    zero,
    'flip',
    assumptions,
    'repairs',
  );
  const missingSeries = buildSensitivitySeries(
    { ...workedListing, repairEstimateUsd: missing },
    'flip',
    assumptions,
    'repairs',
  );
  const missingResale = buildSensitivitySeries(
    { ...workedListing, arvEstimateUsd: missing },
    'flip',
    assumptions,
    'repairs',
  );

  expect(zeroSeries.stressed).toBe(0);
  expect(zeroSeries.points).toHaveLength(1);
  expect(zeroSeries.points[0]?.outcome.value).toBeCloseTo(61_700);
  expect(missingSeries.points).toEqual([]);
  expect(missingSeries.anchor).toBeNull();
  expect(missingResale.points).toHaveLength(5);
  expect(
    missingResale.points.every(
      ({ outcome }) => outcome.issue?.kind === 'missing',
    ),
  ).toBe(true);
  expect(
    buildSensitivitySeries(workedListing, 'hold', assumptions, 'resale').points,
  ).toEqual([]);
});

// The source cap applies to ingestion. An extreme but finite derived repair amount still agrees with stress.
it('keeps a finite modeled repair amount above the source ceiling', () => {
  const listing = {
    ...workedListing,
    repairEstimateUsd: {
      value: catalogConfig.maxListingAmountUsd,
      reason: null,
    },
  } as const;
  const series = buildSensitivitySeries(
    listing,
    'flip',
    assumptions,
    'repairs',
  );
  const stress = evaluateDeal(listing, 'flip', assumptions, 'repairs-plus-20');

  expect(series.stressed).toBeGreaterThan(catalogConfig.maxListingAmountUsd);
  expect(series.points.at(-1)?.outcome).toEqual(stress.profitUsd);
});
