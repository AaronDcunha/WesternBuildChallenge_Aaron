// @vitest-environment node

import { describe, expect, it } from 'vitest';
import { catalogConfig } from '../marketplace-config';
import type { Listing } from './listing';
import { normalizeCatalog } from './normalize-catalog';

const sample = {
  id: 'test-1',
  address: '10 Oak St',
  city: 'Hartford',
  state: 'CT',
  zip: '06103',
  property_type: 'Duplex',
  beds: 2,
  baths: 1.5,
  sqft: 1200,
  year_built: 2001,
  lot_sqft: 5000,
  list_price: 150_000,
  arv_estimate: 210_000,
  repair_estimate: 20_000,
  rent_estimate_monthly: 1700,
  days_listed: 5,
  status: 'Active',
  source: 'Fixture',
};

function record(overrides: Record<string, unknown> = {}) {
  return { ...sample, ...overrides };
}

describe('normalizeCatalog', () => {
  // A JSON batch is an array. Other JSON root shapes are load errors, not empty catalogs.
  it.each([null, undefined, {}, { listings: [] }, '[{}]', 0, false])(
    'reports a non-array root: %j',
    (input) => {
      expect(normalizeCatalog(input)).toEqual({
        listings: [],
        diagnostics: [{ code: 'invalid-batch' }],
      });
    },
  );

  // A valid empty array has its own diagnostic so callers can distinguish it from bad input.
  it('reports an empty batch', () => {
    expect(normalizeCatalog([])).toEqual({
      listings: [],
      diagnostics: [{ code: 'empty-batch' }],
    });
  });

  // Invalid records, including a sparse array slot, must not shift row numbers or drop good neighbors.
  it('continues through malformed rows', () => {
    const rows: unknown[] = [null, [], 42, 'listing', new Date(0)];
    rows.length++;
    rows.push(record(), record({ id: 'test-2', address: '11 Oak St' }));

    const result = normalizeCatalog(rows);

    expect(result.listings.map((listing) => listing.id)).toEqual([
      'test-1',
      'test-2',
    ]);
    expect(result.diagnostics).toEqual(
      [1, 2, 3, 4, 5, 6].map((row) => ({
        code: 'invalid-record',
        row,
        listingId: null,
      })),
    );
  });

  // Identity fields are essential to open and save records; missing and invalid values are distinguishable.
  it.each([
    ['id', undefined, 'missing-field'],
    ['id', '   ', 'missing-field'],
    ['id', 42, 'invalid-field'],
    ['address', null, 'missing-field'],
    ['address', '', 'missing-field'],
    ['address', {}, 'invalid-field'],
  ] as const)('rejects a row with %s = %j', (field, value, code) => {
    expect(normalizeCatalog([record({ [field]: value })])).toEqual({
      listings: [],
      diagnostics: [
        { code, field, row: 1, listingId: field === 'id' ? null : 'test-1' },
      ],
    });
  });

  // Trim feed text without changing ID case or removing a ZIP's leading zero.
  it('maps every source field without mutating the input', () => {
    const raw = Object.freeze(
      record({
        id: '  Test-01 ',
        address: ' 10 Oak St ',
        city: ' Hartford ',
        state: ' ct ',
        zip: ' 06103-0071 ',
        status: ' aCtIvE ',
        extra_feed_field: 'ignored',
      }),
    );

    const expected: Listing = {
      id: 'Test-01',
      address: '10 Oak St',
      city: 'Hartford',
      state: 'CT',
      zip: '06103-0071',
      propertyType: 'Duplex',
      beds: 2,
      baths: 1.5,
      areaSqft: 1200,
      yearBuilt: 2001,
      lotAreaSqft: 5000,
      askingPriceUsd: { value: 150_000, reason: null },
      arvEstimateUsd: { value: 210_000, reason: null },
      repairEstimateUsd: { value: 20_000, reason: null },
      monthlyRentEstimateUsd: { value: 1700, reason: null },
      daysListed: 5,
      status: { kind: 'known', label: 'Active' },
      source: 'Fixture',
    };

    expect(normalizeCatalog(Object.freeze([raw]))).toEqual({
      listings: [expected],
      diagnostics: [],
    });
    expect(raw.id).toBe('  Test-01 ');
  });

  // Zero-cost repairs and days listed carry information. Fractional dollars and baths also survive.
  it('retains supported numeric and ZIP boundaries', () => {
    const result = normalizeCatalog([
      record({ repair_estimate: -0, days_listed: 0, beds: 0, baths: 0.5 }),
      record({
        id: 'second',
        address: '20 Oak St',
        list_price: 0.01,
        baths: 0,
      }),
    ]);

    expect(result.diagnostics).toEqual([]);
    expect(result.listings[0]).toMatchObject({
      repairEstimateUsd: { value: 0, reason: null },
      daysListed: 0,
      beds: 0,
      baths: 0.5,
      zip: '06103',
    });
    expect(result.listings[1]).toMatchObject({
      askingPriceUsd: { value: 0.01, reason: null },
      baths: 0,
    });
  });

  // Inclusive year and numeric limits must accept the endpoint values.
  it.each([catalogConfig.yearBuilt.min, catalogConfig.yearBuilt.max])(
    'accepts the configured year endpoint %s',
    (year) => {
      const result = normalizeCatalog([
        record({
          year_built: year,
          list_price: catalogConfig.maxListingAmountUsd,
          baths: catalogConfig.maxBathCount,
        }),
      ]);

      expect(result.diagnostics).toEqual([]);
      expect(result.listings[0]).toMatchObject({
        yearBuilt: year,
        askingPriceUsd: {
          value: catalogConfig.maxListingAmountUsd,
          reason: null,
        },
        baths: catalogConfig.maxBathCount,
      });
    },
  );

  // Missing or bad financial fields remain explicit nulls while the other strategy inputs survive.
  it.each([
    ['list_price', 'askingPriceUsd', undefined, 'missing'],
    ['list_price', 'askingPriceUsd', 0, 'invalid'],
    ['list_price', 'askingPriceUsd', -1, 'invalid'],
    [
      'list_price',
      'askingPriceUsd',
      catalogConfig.maxListingAmountUsd + 1,
      'invalid',
    ],
    ['list_price', 'askingPriceUsd', '150000', 'invalid'],
    ['list_price', 'askingPriceUsd', true, 'invalid'],
    ['list_price', 'askingPriceUsd', Number.NaN, 'invalid'],
    ['arv_estimate', 'arvEstimateUsd', '  ', 'missing'],
    ['arv_estimate', 'arvEstimateUsd', 0, 'invalid'],
    ['arv_estimate', 'arvEstimateUsd', -1, 'invalid'],
    ['arv_estimate', 'arvEstimateUsd', Infinity, 'invalid'],
    ['repair_estimate', 'repairEstimateUsd', null, 'missing'],
    ['repair_estimate', 'repairEstimateUsd', '   ', 'missing'],
    ['repair_estimate', 'repairEstimateUsd', false, 'invalid'],
    ['repair_estimate', 'repairEstimateUsd', -0.01, 'invalid'],
    ['repair_estimate', 'repairEstimateUsd', -Infinity, 'invalid'],
    ['rent_estimate_monthly', 'monthlyRentEstimateUsd', '', 'missing'],
    ['rent_estimate_monthly', 'monthlyRentEstimateUsd', 0, 'invalid'],
    ['rent_estimate_monthly', 'monthlyRentEstimateUsd', -1, 'invalid'],
    ['rent_estimate_monthly', 'monthlyRentEstimateUsd', {}, 'invalid'],
  ] as const)(
    'reports %s → %s with input %j as %s',
    (key, field, value, reason) => {
      const result = normalizeCatalog([record({ [key]: value })]);
      const independentField =
        field === 'askingPriceUsd' ? 'arvEstimateUsd' : 'askingPriceUsd';

      expect(result.listings).toHaveLength(1);
      expect(result.listings[0]?.[field]).toEqual({ value: null, reason });
      expect(result.listings[0]?.[independentField].reason).toBeNull();

      expect(result.diagnostics).toEqual([
        {
          code: reason === 'missing' ? 'missing-field' : 'invalid-field',
          field,
          row: 1,
          listingId: 'test-1',
        },
      ]);
    },
  );

  // Location and facts are optional; retain a property when one cannot be displayed safely.
  it.each([
    ['city', 'city', ' ', 'missing-field'],
    ['state', 'state', 'Connecticut', 'invalid-field'],
    ['zip', 'zip', 6103, 'invalid-field'],
    ['zip', 'zip', '0610', 'invalid-field'],
    ['zip', 'zip', '06103-123', 'invalid-field'],
    ['property_type', 'propertyType', null, 'missing-field'],
    ['beds', 'beds', 2.5, 'invalid-field'],
    ['baths', 'baths', -0.5, 'invalid-field'],
    ['baths', 'baths', catalogConfig.maxBathCount + 1, 'invalid-field'],
    ['sqft', 'areaSqft', 0, 'invalid-field'],
    [
      'year_built',
      'yearBuilt',
      catalogConfig.yearBuilt.min - 1,
      'invalid-field',
    ],
    [
      'year_built',
      'yearBuilt',
      catalogConfig.yearBuilt.max + 1,
      'invalid-field',
    ],
    ['lot_sqft', 'lotAreaSqft', 12.5, 'invalid-field'],
    ['days_listed', 'daysListed', -1, 'invalid-field'],
    ['days_listed', 'daysListed', 0.5, 'invalid-field'],
    ['source', 'source', [], 'invalid-field'],
    ['status', 'status', '', 'missing-field'],
    ['status', 'status', false, 'invalid-field'],
  ] as const)(
    'diagnoses %s → %s with input %j as %s',
    (key, field, value, code) => {
      const result = normalizeCatalog([record({ [key]: value })]);

      expect(result.listings[0]?.[field]).toBeNull();
      expect(result.diagnostics).toEqual([
        { code, field, row: 1, listingId: 'test-1' },
      ]);
    },
  );

  // A changed feed label must remain visible without becoming an eligible known status.
  it('preserves an unfamiliar status with a diagnostic', () => {
    const result = normalizeCatalog([record({ status: ' Coming Soon ' })]);

    expect(result.listings[0]?.status).toEqual({
      kind: 'unknown',
      label: 'Coming Soon',
    });
    expect(result.diagnostics).toEqual([
      {
        code: 'unknown-status',
        label: 'Coming Soon',
        row: 1,
        listingId: 'test-1',
      },
    ]);
  });

  // Independently missing and invalid amounts on the same row must keep separate reasons.
  it('keeps a partially populated listing with multiple unavailable estimates', () => {
    const result = normalizeCatalog([
      record({
        arv_estimate: undefined,
        repair_estimate: 0,
        rent_estimate_monthly: -1,
      }),
    ]);

    expect(result.listings[0]).toMatchObject({
      askingPriceUsd: { value: 150_000, reason: null },
      arvEstimateUsd: { value: null, reason: 'missing' },
      repairEstimateUsd: { value: 0, reason: null },
      monthlyRentEstimateUsd: { value: null, reason: 'invalid' },
    });
    expect(result.diagnostics).toEqual([
      {
        code: 'missing-field',
        field: 'arvEstimateUsd',
        row: 1,
        listingId: 'test-1',
      },
      {
        code: 'invalid-field',
        field: 'monthlyRentEstimateUsd',
        row: 1,
        listingId: 'test-1',
      },
    ]);
  });

  // Equivalent repeats collapse even when nonadjacent; the first occurrence determines ordering.
  it('keeps the first normalized record for matching duplicates', () => {
    const result = normalizeCatalog([
      record(),
      record({ id: 'other', address: '11 Oak St' }),
      record({ id: ' test-1 ', status: 'active', unused: 1 }),
    ]);

    expect(result.listings.map((listing) => listing.id)).toEqual([
      'test-1',
      'other',
    ]);
    expect(result.diagnostics).toEqual([
      { code: 'duplicate-id', row: 3, listingId: 'test-1' },
    ]);
  });

  // A differing price or a row without a usable address makes a shared ID unsafe to resolve.
  it.each([
    ['different price', record({ list_price: 150_001 })],
    ['unusable address', record({ address: null })],
    ['different address', record({ address: '20 Walnut St' })],
  ] as const)(
    'quarantines every row for an ID with a %s',
    (_label, conflict) => {
      const result = normalizeCatalog([
        record(),
        record({ id: 'safe', address: '11 Oak St' }),
        conflict,
        record(),
      ]);

      expect(result.listings.map((listing) => listing.id)).toEqual(['safe']);
      expect(
        result.diagnostics.filter((item) => item.code === 'conflicting-id'),
      ).toEqual(
        [1, 3, 4].map((row) => ({
          code: 'conflicting-id',
          row,
          listingId: 'test-1',
        })),
      );
    },
  );

  // Two null display values with different source issues are not equivalent.
  it('detects a conflict when a field is missing in one row and invalid in the other', () => {
    const result = normalizeCatalog([
      record({ beds: null }),
      record({ beds: 1.5 }),
    ]);

    expect(result.listings).toEqual([]);
    expect(result.diagnostics.map((item) => item.code)).toEqual([
      'missing-field',
      'invalid-field',
      'conflicting-id',
      'conflicting-id',
    ]);
  });

  // Address matches are advisory; different IDs, markets, and unit suffixes remain separate.
  it('reports probable address duplicates in the same market', () => {
    const result = normalizeCatalog([
      record(),
      record({ id: 'same-address', address: '10  OAK ST', city: 'HARTFORD' }),
      record({ id: 'another-city', city: 'New Haven' }),
      record({ id: 'unit-two', address: '10 Oak St Unit 2' }),
      record({ id: 'missing-city', city: null }),
    ]);

    expect(result.listings).toHaveLength(5);
    expect(
      result.diagnostics.filter(
        (item) => item.code === 'possible-duplicate-address',
      ),
    ).toEqual([
      {
        code: 'possible-duplicate-address',
        row: 2,
        listingId: 'same-address',
        matchingListingId: 'test-1',
      },
    ]);
  });
});
