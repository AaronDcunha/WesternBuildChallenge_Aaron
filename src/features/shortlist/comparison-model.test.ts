import { expect, it } from 'vitest';
import { defaultFinanceAssumptions as assumptions } from '@/domain/finance/assumptions';
import { workedListing } from '../../../tests/fixtures/finance-listing';
import { buildComparison } from './comparison-model';

// Combined downside applies repair stress once and keeps a negative Flip outcome on the shared axis.
it('uses one evaluation for both a loss in the chart and its exact row', () => {
  const loss = {
    ...workedListing,
    id: 'loss',
    arvEstimateUsd: { value: 120_000, reason: null },
  } as const;
  const missing = {
    ...workedListing,
    id: 'missing',
    arvEstimateUsd: { value: null, reason: 'missing' },
  } as const;
  const result = buildComparison(
    [workedListing, loss, missing],
    'flip',
    assumptions,
    'downside',
  );

  expect(
    result.chart.map(({ stress }) =>
      stress === null ? null : Math.round(stress),
    ),
  ).toEqual([29_240, -24_340, null]);
  expect(
    result.metrics.find(
      ({ label }) => label === 'Combined Downside Estimated flip profit',
    )?.values,
  ).toEqual(['$29,240', '-$24,340', 'Resale estimate unavailable']);
  expect(
    result.metrics.find(({ label }) => label === 'Combined Downside repairs')
      ?.values,
  ).toEqual(['$24,000', '$24,000', '$24,000']);
  expect(
    result.metrics.find(({ label }) => label === 'Availability and checks')
      ?.values[1],
  ).toContain('Modeled loss');
});

// Hold plots yield with fixed base expenses. A missing rent estimate must remain an unplotted value.
it('aligns Hold yield points and flags a duplex for rent verification', () => {
  const duplex = { ...workedListing, propertyType: 'Duplex' } as const;
  const missing = {
    ...workedListing,
    id: 'missing',
    monthlyRentEstimateUsd: { value: null, reason: 'invalid' },
  } as const;
  const result = buildComparison(
    [duplex, missing],
    'hold',
    assumptions,
    'downside',
  );

  expect(result.chart[0]?.stress).toBeCloseTo(7.1574803);
  expect(result.chart[1]).toEqual({
    label: 'missing',
    base: null,
    stress: null,
  });
  expect(
    result.metrics.find(
      ({ label }) => label === 'Combined Downside annual net yield on cost',
    )?.values,
  ).toEqual(['7.16%', 'Monthly rent estimate invalid']);
  expect(
    result.metrics.find(({ label }) => label === 'Availability and checks')
      ?.values[0],
  ).toContain('Verify whole-property rent');
});
