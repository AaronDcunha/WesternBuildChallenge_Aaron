import { expect, it } from 'vitest';
import {
  buildListingPreview,
  parseForm,
  reconcileDraft,
  toFormDraft,
} from './listing-form';

// Zero repairs, fractional baths, and string ZIP codes survive conversion while clear fields stay null.
it('prepares a valid partial listing and normalizes the preview status', () => {
  const result = parseForm({
    address: '  40 Test St  ',
    city: 'Boston',
    state: 'ma',
    zip: '02108',
    status: ' active ',
    repair_estimate: '0',
    baths: '1.5',
    list_price: '',
  });

  expect(result.fields).toMatchObject({
    address: '40 Test St',
    state: 'MA',
    zip: '02108',
    repair_estimate: 0,
    baths: 1.5,
    list_price: null,
  });
  expect(
    buildListingPreview(result.fields!, [
      {
        id: 'original',
        revision: 1,
        fields: { address: '40 test st', city: 'Boston', state: 'MA' },
      },
    ]),
  ).toEqual({
    status: { kind: 'known', label: 'Active' },
    duplicate: 'original',
  });
});

// Meaningful numeric boundaries fail rather than turning into zero or allowing unsupported syntax.
it.each([
  ['address', '  '],
  ['list_price', '0'],
  ['list_price', '9,999'],
  ['arv_estimate', '-1'],
  ['repair_estimate', '-1'],
  ['baths', 'Infinity'],
  ['beds', '1.5'],
  ['year_built', '10000'],
  ['sqft', '0'],
  ['zip', '1234'],
  ['state', 'TEX'],
] as const)('flags %s with value %s', (key, value) => {
  const result = parseForm({ address: 'Test St', [key]: value });

  expect(result.fields).toBeNull();
  expect(result.errors[key]).toBeTruthy();
});

// Reconciliation keeps local edits (including clears), incorporates untouched remote edits, and flags overlaps.
it('rebases a draft against changed published fields without silently discarding either side', () => {
  const base = {
    id: 'test',
    revision: 1,
    fields: {
      address: 'Old address',
      city: 'Austin',
      repair_estimate: 100,
      list_price: 100_000,
    },
  };
  const remote = {
    ...base,
    revision: 2,
    fields: {
      ...base.fields,
      address: 'Remote address',
      city: 'Dallas',
      list_price: 150_000,
    },
  };
  const original = toFormDraft(base);
  const draft = {
    ...original,
    address: 'My address',
    repair_estimate: '',
    list_price: '150000',
  };
  const result = reconcileDraft(original, draft, remote);

  expect(result.merged).toMatchObject({
    address: 'My address',
    city: 'Dallas',
    repair_estimate: '',
    list_price: '150000',
  });
  expect(result.changes).toEqual([
    {
      label: 'Street address',
      local: 'My address',
      published: 'Remote address',
      overlap: true,
    },
    { label: 'City', local: 'Austin', published: 'Dallas', overlap: false },
    {
      label: 'Asking price (USD)',
      local: '150000',
      published: '150000',
      overlap: false,
    },
  ]);
});
