// @vitest-environment node

import { expect, it } from 'vitest';
import { loadBundledCatalog } from '@/data/bundled-catalog';
import { defaultFinanceAssumptions } from '@/domain/finance/assumptions';
import { evaluateDeal } from '@/domain/finance/evaluate-deal';
import { rankDeals } from '@/domain/finance/rank-deals';
import { catalogConfig } from '@/domain/marketplace-config';
import { normalizeCatalog } from '@/domain/properties/normalize-catalog';

// Catalog ingestion and the financial engine must accept the same cap and preserve an invalid amount above it.
it('shares the configured listing amount limit between validation and evaluation', () => {
  const ceiling = catalogConfig.maxListingAmountUsd;
  const { listings, diagnostics } = normalizeCatalog([
    { id: 'at-limit', address: '1 Example St', list_price: ceiling },
    { id: 'over-limit', address: '2 Example St', list_price: ceiling + 1 },
  ]);
  const [atLimit, overLimit] = listings;

  if (!atLimit || !overLimit)
    throw new Error('Expected both fixture listings.');

  expect(atLimit.askingPriceUsd).toEqual({ value: ceiling, reason: null });
  expect(
    evaluateDeal(atLimit, 'flip', defaultFinanceAssumptions, 'base')
      .purchasePriceUsd,
  ).toEqual({ value: ceiling, issue: null });

  expect(diagnostics).toContainEqual({
    code: 'invalid-field',
    field: 'askingPriceUsd',
    row: 2,
    listingId: 'over-limit',
  });
  expect(
    evaluateDeal(overLimit, 'flip', defaultFinanceAssumptions, 'base')
      .purchasePriceUsd,
  ).toEqual({
    value: null,
    issue: { kind: 'invalid', input: 'askingPriceUsd' },
  });
});

// The real adapter must reproduce the independently audited strategy leaders and leave Pending unranked.
it.each([
  ['flip', ['P023', 'P021', 'P004']],
  ['hold', ['P021', 'P004', 'P024']],
] as const)('reproduces the supplied %s ranking', (strategy, leaders) => {
  const { listings, diagnostics } = loadBundledCatalog();
  expect(diagnostics).toEqual([]);

  const rows = rankDeals(listings, strategy, defaultFinanceAssumptions, 'base');

  expect(rows).toHaveLength(30);
  expect(rows.slice(0, 3).map(({ listing }) => listing.id)).toEqual(leaders);
  expect(rows.slice(0, 25).map(({ rank }) => rank)).toEqual(
    Array.from({ length: 25 }, (_, index) => index + 1),
  );
  expect(
    rows.slice(25).map(({ listing, rank }) => [listing.status?.label, rank]),
  ).toEqual(Array.from({ length: 5 }, () => ['Pending', null]));
});

// P022 has a stronger Hold yield than the third eligible lead. Its status alone keeps it unranked.
it('retains the P022 Hold evaluation without giving it a rank while Pending', () => {
  const { listings } = loadBundledCatalog();
  const ranked = rankDeals(listings, 'hold', defaultFinanceAssumptions, 'base');

  expect(ranked[2]).toMatchObject({ listing: { id: 'P024' }, rank: 3 });

  const pending = ranked.find(({ listing }) => listing.id === 'P022');

  if (pending?.evaluation.strategy !== 'hold') {
    throw new Error('Fixture P022 is missing its Hold evaluation.');
  }

  expect(pending.listing.status).toEqual({ kind: 'known', label: 'Pending' });
  expect(pending.rank).toBeNull();
  expect(pending.evaluation.annualNetYieldOnCostPct.value).toBeCloseTo(
    10.82,
    2,
  );

  const withP022Active = listings.map((listing) =>
    listing.id === 'P022'
      ? ({ ...listing, status: { kind: 'known', label: 'Active' } } as const)
      : listing,
  );

  expect(
    rankDeals(withP022Active, 'hold', defaultFinanceAssumptions, 'base')[2],
  ).toMatchObject({ listing: { id: 'P022' }, rank: 3 });
});

// This audited Atlanta listing turns negative only in the combined downside scenario.
it('reproduces the P002 Flip stress example from the source batch', () => {
  const { listings } = loadBundledCatalog();
  const listing = listings.find(({ id }) => id === 'P002');

  expect(listing).toBeDefined();
  if (!listing) throw new Error('Fixture P002 is missing.');

  expect(
    evaluateDeal(listing, 'flip', defaultFinanceAssumptions, 'base').profitUsd
      .value,
  ).toBeCloseTo(9860, 8);
  expect(
    evaluateDeal(listing, 'flip', defaultFinanceAssumptions, 'repairs-plus-20')
      .profitUsd.value,
  ).toBeCloseTo(3260, 8);
  expect(
    evaluateDeal(listing, 'flip', defaultFinanceAssumptions, 'downside')
      .profitUsd.value,
  ).toBeCloseTo(-8584, 8);
});
