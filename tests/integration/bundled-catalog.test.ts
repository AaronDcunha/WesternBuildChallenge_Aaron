// @vitest-environment node

import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { loadBundledCatalog } from '@/data/bundled-catalog';

// Reconcile the real JSON adapter with every field in the original CSV snapshot.
// This fixture contains no quoted fields; a format change should fail this audit explicitly.
it('loads the 30 supplied listings and agrees with all 540 CSV values', () => {
  const csv = readFileSync(
    new URL('../../data/properties.csv', import.meta.url),
    'utf8',
  );
  const [header, ...rows] = csv.trimEnd().split(/\r?\n/);
  const columns = [
    'id',
    'address',
    'city',
    'state',
    'zip',
    'property_type',
    'beds',
    'baths',
    'sqft',
    'year_built',
    'lot_sqft',
    'list_price',
    'arv_estimate',
    'repair_estimate',
    'rent_estimate_monthly',
    'days_listed',
    'status',
    'source',
  ];

  expect(csv).not.toContain('"');
  expect(header?.split(',')).toEqual(columns);
  expect(rows).toHaveLength(30);

  const expected = rows.map((row) => {
    const cells = row.split(',');

    expect(cells).toHaveLength(columns.length);
    expect(cells.every((cell) => cell.trim() !== '')).toBe(true);

    // The CSV provides an independent expected value, with ZIP and ID kept as text.
    return cells.map((cell, index) =>
      index >= 6 && index <= 15 ? Number(cell) : cell,
    );
  });

  const { listings, diagnostics } = loadBundledCatalog();
  const actual = listings.map((listing) => [
    listing.id,
    listing.address,
    listing.city,
    listing.state,
    listing.zip,
    listing.propertyType,
    listing.beds,
    listing.baths,
    listing.areaSqft,
    listing.yearBuilt,
    listing.lotAreaSqft,
    listing.askingPriceUsd.value,
    listing.arvEstimateUsd.value,
    listing.repairEstimateUsd.value,
    listing.monthlyRentEstimateUsd.value,
    listing.daysListed,
    listing.status?.label,
    listing.source,
  ]);

  expect(actual).toEqual(expected);
  expect(new Set(listings.map((listing) => listing.id)).size).toBe(30);
  expect(diagnostics).toEqual([]);

  expect(listings.every((listing) => listing.status?.kind === 'known')).toBe(
    true,
  );
  expect(
    listings.filter((listing) => listing.status?.label === 'Active'),
  ).toHaveLength(17);
  expect(
    listings.filter((listing) => listing.status?.label === 'New'),
  ).toHaveLength(8);
  expect(
    listings.filter((listing) => listing.status?.label === 'Pending'),
  ).toHaveLength(5);
});
