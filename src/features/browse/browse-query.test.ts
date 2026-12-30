// @vitest-environment node

import { describe, expect, it } from 'vitest';
import {
  parseNumericFilter,
  readBrowseQuery,
  writeBrowseQuery,
} from './browse-query';

const facets = {
  cities: ['Austin', 'Dallas'],
  propertyTypes: ['Duplex', 'Condo'],
};

describe('Browse URL controls', () => {
  // Bad parameters and sort columns from the other strategy must leave a usable default.
  it('ignores unknown values and deduplicates recognized facets', () => {
    const params = new URLSearchParams(
      'strategy=other&city=Dallas&city=Dallas&city=unknown&type=Condo&type=unknown&status=unknown&maxModeledCost=-1&minReturn=NaN&sort=rent&direction=asc',
    );

    expect(readBrowseQuery(params, facets)).toEqual({
      strategy: 'flip',
      search: '',
      cities: ['Dallas'],
      propertyTypes: ['Condo'],
      status: 'eligible',
      maxModeledCost: null,
      minReturn: null,
      sort: null,
    });
  });

  // Shared links preserve multi-facet choices and a zero cap, not just truthy values.
  it('round-trips a combination of valid controls', () => {
    const params = new URLSearchParams(
      'strategy=hold&city=Dallas&city=Austin&type=Duplex&q=main+st&status=pending&maxModeledCost=0&minReturn=-1.5&sort=rent&direction=desc',
    );
    const query = readBrowseQuery(params, facets);

    expect(readBrowseQuery(writeBrowseQuery(query), facets)).toEqual(query);
    expect(query.maxModeledCost).toBe(0);
    expect(query.minReturn).toBe(-1.5);
    expect(query.sort).toEqual({ column: 'rent', direction: 'desc' });
  });

  // URL serialization can format large or small numbers using exponent notation.
  it('keeps finite numeric filters round-trippable', () => {
    const query = readBrowseQuery(
      new URLSearchParams(
        'maxModeledCost=1000000000000000000000&minReturn=-0.0000001',
      ),
      facets,
    );

    expect(query.maxModeledCost).toBe(1e21);
    expect(query.minReturn).toBe(-1e-7);
    expect(readBrowseQuery(writeBrowseQuery(query), facets)).toEqual(query);
  });

  // Blank inputs clear filters, while partial or non-finite strings are invalid.
  it.each(['', '  '])('treats %j as unset', (input) => {
    expect(parseNumericFilter('maxModeledCost', input)).toEqual({
      valid: true,
      value: null,
    });
  });

  it.each(['-', '.', '12abc', 'Infinity', '0x10', '9'.repeat(400)])(
    'rejects malformed or out-of-range decimal input %j',
    (input) => {
      expect(parseNumericFilter('minReturn', input)).toEqual({ valid: false });
    },
  );
});
