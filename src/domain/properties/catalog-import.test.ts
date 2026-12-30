import { expect, it } from 'vitest';
import json from '../../../data/properties.json';
import csv from '../../../data/properties.csv?raw';
import {
  planCatalogImport,
  prepareCatalog,
  readCatalogFile,
} from './catalog-import';
import { normalizeCatalog } from './normalize-catalog';

/** Runs the same full-file pipeline used by a replacement preview. */
function parseCatalog(name: string, input: string) {
  return prepareCatalog(readCatalogFile(name, input));
}

// Both supplied formats must reach the same financial and property values through B1 validation.
it('accepts the bundled CSV and JSON as equivalent catalogs', () => {
  const normalize = (name: string, input: string) =>
    normalizeCatalog(
      parseCatalog(name, input).entries.map(({ id, fields }) => ({
        ...fields,
        id,
      })),
    ).listings;

  expect(normalize('catalog.CSV', csv)).toEqual(
    normalize('catalog.json', JSON.stringify(json)),
  );
  expect(normalize('catalog.CSV', csv)).toHaveLength(30);
});

// Typical CSV quoting and missing fields must not affect ID, ZIP, or valid zero repairs.
it('reads a BOM, quoted commas, escaped quotes, multiline text and valid zero', () => {
  const result = parseCatalog(
    'private.csv',
    '\uFEFFid,address,zip,repair_estimate,list_price\r\nA,"14 ""Main"", Apt\n2",01234,0,\r\n',
  );
  expect(result.entries[0]?.fields).toEqual({
    address: '14 "Main", Apt\n2',
    zip: '01234',
    repair_estimate: 0,
    list_price: '',
  });
});

// Whitelist product fields and quarantine conflicting identities before browser persistence.
it('retains optional invalid values and drops unknown fields and conflicting IDs', () => {
  const result = parseCatalog(
    'private.json',
    JSON.stringify([
      { id: 'A', address: 'Home', list_price: 'bad', unused: 'private note' },
      { id: 'B', address: 'First' },
      { id: 'B', address: 'Second' },
      { id: 'C' },
    ]),
  );
  expect(result.entries).toEqual([
    { id: 'A', revision: 0, fields: { address: 'Home', list_price: 'bad' } },
  ]);
  expect(result.skipped).toBe(3);
});

// A malformed batch or file format never qualifies for replacing the saved catalog.
it.each([
  ['data.xlsx', 'anything', /Choose a JSON or CSV/],
  ['data.json', '{', /invalid JSON/],
  ['data.json', '{}', /must contain an array/],
  ['data.csv', 'id,id,address\n1,2,Main', /unique column names/],
  ['data.csv', 'id,address\n1', /wrong number/],
  ['data.csv', 'id,address\n1,"Main', /unclosed/],
  ['data.csv', 'id,address\n1,"Main"x', /invalid quoted/],
] as const)('rejects %s with %s', (name, content, message) => {
  expect(() => readCatalogFile(name, content)).toThrow(message);
});

const current = [
  {
    id: 'A',
    revision: 7,
    fields: {
      address: '1 Main St',
      city: 'Austin',
      repair_estimate: 15000,
      list_price: 120000,
    },
  },
];

// A matching ID is skipped on request, even if its address changed. Same-address rows with distinct IDs stay separate.
it('plans additions without overwriting matching listings', () => {
  const plan = planCatalogImport(
    [
      { id: ' A ', address: '2 Main St' },
      { id: 'B', address: '1 Main St' },
      { id: 'C' },
    ],
    current,
    'skip',
  );

  expect(plan).toMatchObject({
    added: 1,
    updated: 0,
    skippedMatches: 1,
    skipped: 1,
  });
  expect(plan.entries.map(({ id }) => id)).toEqual(['B']);
});

// A partial update needs only a matching ID. Valid zero updates while invalid and blank values preserve existing fields.
it('updates valid supplied fields without clearing existing values', () => {
  const plan = planCatalogImport(
    [
      {
        id: 'A',
        address: '  ',
        city: null,
        repair_estimate: 0,
        list_price: -1,
      },
      { id: 'B', address: '3 Main St' },
    ],
    current,
    'update',
  );

  expect(plan).toMatchObject({
    added: 1,
    updated: 1,
    skippedMatches: 0,
    skipped: 0,
  });
  expect(plan.entries[0]).toEqual({
    id: 'A',
    revision: 7,
    fields: {
      address: '1 Main St',
      city: 'Austin',
      repair_estimate: 0,
      list_price: 120000,
    },
  });
  expect(current[0]?.fields.repair_estimate).toBe(15000);
});

// Canonically equal values are a no-op, so reimports do not generate new revisions for unchanged listings.
it('skips unchanged updates and duplicate repeats in one file', () => {
  const row = {
    id: 'A',
    address: ' 1 Main St ',
    city: ' Austin ',
    repair_estimate: 15000,
  };
  const plan = planCatalogImport([row, row], current, 'update');

  expect(plan).toMatchObject({
    added: 0,
    updated: 0,
    skippedMatches: 1,
    skipped: 1,
    entries: [],
  });
});

// Conflicting updates within one file cannot choose an arbitrary winner. Invalid new identities stay out.
it('quarantines conflicting rows and rejects batches with no usable listing', () => {
  const plan = planCatalogImport(
    [
      { id: 'A', repair_estimate: 3000 },
      { id: 'A', repair_estimate: 4000 },
      {},
    ],
    current,
    'update',
  );

  expect(plan).toMatchObject({ usable: 0, skipped: 3, entries: [] });
});

// Replacement does not borrow the current address and takes the incoming row as a complete source record.
it('requires complete identities for replacement and permits optional fields to be absent', () => {
  const incomplete = planCatalogImport(
    [{ id: 'A', repair_estimate: 5000 }],
    current,
    'replace',
  );
  const complete = planCatalogImport(
    [{ id: 'A', address: '2 Main St' }],
    current,
    'replace',
  );

  expect(incomplete).toMatchObject({ usable: 0, skipped: 1, entries: [] });
  expect(complete.entries).toEqual([
    { id: 'A', revision: 0, fields: { address: '2 Main St' } },
  ]);
});
