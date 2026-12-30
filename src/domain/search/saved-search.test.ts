import { describe, expect, it } from 'vitest';
import { workedListing } from '../../../tests/fixtures/finance-listing';
import { defaultFinanceAssumptions as assumptions } from '../finance/assumptions';
import { evaluateDeal } from '../finance/evaluate-deal';
import type { Listing } from '../properties/listing';
import { detectSearchAlerts, type SavedSearch } from './saved-search';
import {
  failedCriterion,
  normalizeSearch,
  type BrowseQuery,
} from './search-criteria';

const query: BrowseQuery = {
  strategy: 'flip',
  search: '',
  cities: [],
  propertyTypes: [],
  status: 'eligible',
  maxModeledCost: 130_000,
  minReturn: null,
  sort: null,
};
const search: SavedSearch = {
  id: 'b5bafda9-2582-4be2-a098-c87554722aca',
  revision: 1,
  name: 'Affordable flips',
  alertsEnabled: true,
  snapshot: { query, assumptions, scenario: 'repairs-plus-20' },
};
const cheaper: Listing = {
  ...workedListing,
  repairEstimateUsd: { value: 18_000, reason: null },
};

/** Evaluates one listing with the profile used by the match predicate tests. */
function evaluate(listing: Listing) {
  return {
    listing,
    evaluation: evaluateDeal(listing, 'flip', assumptions, 'repairs-plus-20'),
  };
}

describe('catalog search matching', () => {
  // Base and stress include different costs. At stress, $100k + $3k + $24k + $4.5k equals the inclusive ceiling.
  it('uses an inclusive estimated cost cap and requires a usable cost when a cap exists', () => {
    const row = evaluate(workedListing);
    const missing = evaluate({
      ...workedListing,
      repairEstimateUsd: { value: null, reason: 'missing' },
    });

    expect(
      failedCriterion(row, { ...query, maxModeledCost: 131_500 }),
    ).toBeNull();
    expect(failedCriterion(row, { ...query, maxModeledCost: 131_499 })).toBe(
      'cost',
    );
    expect(failedCriterion(missing, query)).toBe('cost');
    expect(
      failedCriterion(missing, { ...query, maxModeledCost: null }),
    ).toBeNull();
  });

  // Every location and type filter has the same meaning for Browse rows and alerts.
  it('combines status, selected facets, and case-insensitive search terms', () => {
    const listing = {
      ...cheaper,
      city: 'Dallas',
      state: 'TX',
      zip: '01234',
      propertyType: 'Duplex',
      status: { kind: 'known', label: 'Pending' },
    } as const;
    const row = evaluate(listing);
    const filters = {
      ...query,
      status: 'pending',
      cities: ['Austin', 'Dallas'],
      propertyTypes: ['Duplex'],
      search: '  eXample  01234 TX',
    } as const;
    const applied: BrowseQuery = {
      ...filters,
      cities: [...filters.cities],
      propertyTypes: [...filters.propertyTypes],
    };

    expect(failedCriterion(row, applied)).toBeNull();
    expect(failedCriterion(row, { ...applied, status: 'eligible' })).toBe(
      'status',
    );
    expect(failedCriterion(row, { ...applied, status: 'all' })).toBeNull();
    expect(failedCriterion(row, { ...applied, cities: ['Austin'] })).toBe(
      'city',
    );
    expect(failedCriterion(row, { ...applied, propertyTypes: ['House'] })).toBe(
      'propertyType',
    );
    expect(failedCriterion(row, { ...applied, search: 'Example Austin' })).toBe(
      'search',
    );
  });

  // An unavailable return and a low return fail a minimum. The actual threshold is inclusive.
  it('compares the computed return and handles missing resale', () => {
    const row = evaluate(cheaper);
    const missing = evaluate({
      ...cheaper,
      arvEstimateUsd: { value: null, reason: 'missing' },
    });
    if (row.evaluation.returnOnCostPct.value === null)
      throw new Error('Expected a worked return.');
    const minReturn = row.evaluation.returnOnCostPct.value;

    expect(failedCriterion(row, { ...query, minReturn })).toBeNull();
    expect(
      failedCriterion(row, { ...query, minReturn: minReturn + 0.01 }),
    ).toBe('return');
    expect(failedCriterion(missing, { ...query, minReturn })).toBe('return');
  });

  // Duplicate choices and whitespace do not create distinct saved criteria.
  it('normalizes saved search text and facets without modifying the input', () => {
    const snapshot = {
      ...search.snapshot,
      query: {
        ...query,
        search: '  Dallas   Duplex ',
        cities: ['Dallas', 'Austin', 'Dallas'],
      },
    };

    expect(normalizeSearch(snapshot).query).toMatchObject({
      search: 'Dallas Duplex',
      cities: ['Austin', 'Dallas'],
    });
    expect(snapshot.query.cities).toHaveLength(3);
  });
});

describe('saved search alerts', () => {
  // A $2,000 reduction in repairs changes the stressed cost from $131,500 to $129,100.
  it('alerts once for a false-to-true threshold crossing and retains the saved settings', () => {
    const change = { before: workedListing, after: cheaper, revision: 3 };
    const alerts = detectSearchAlerts([search], [change, change], [], 10);

    expect(alerts).toHaveLength(1);
    expect(alerts[0]).toMatchObject({
      reason: 'cost',
      listingRevision: 3,
      snapshot: search.snapshot,
      createdAt: 10,
      read: false,
    });
    expect(detectSearchAlerts([search], [change], alerts, 11)).toEqual([]);
  });

  // A matching listing stays quiet on unrelated changes, can leave the set, and can re-enter later.
  it('ignores changes that stay matching or leave and alerts on a later re-entry', () => {
    const previous = detectSearchAlerts(
      [search],
      [{ before: workedListing, after: cheaper, revision: 3 }],
      [],
      10,
    );

    expect(
      detectSearchAlerts(
        [search],
        [{ before: cheaper, after: { ...cheaper, beds: 3 }, revision: 4 }],
        previous,
        11,
      ),
    ).toEqual([]);
    expect(
      detectSearchAlerts(
        [search],
        [{ before: cheaper, after: workedListing, revision: 5 }],
        previous,
        12,
      ),
    ).toEqual([]);
    expect(
      detectSearchAlerts(
        [search],
        [{ before: workedListing, after: cheaper, revision: 6 }],
        previous,
        13,
      ),
    ).toMatchObject([{ listingRevision: 6 }]);
  });

  // A paused search misses updates intentionally. Re-enabling does not backfill an already matching listing.
  it('pauses alerts and uses current matches as the baseline when re-enabled', () => {
    expect(
      detectSearchAlerts(
        [{ ...search, alertsEnabled: false }],
        [{ after: cheaper, revision: 1 }],
        [],
        10,
      ),
    ).toEqual([]);
    expect(
      detectSearchAlerts(
        [search],
        [{ before: cheaper, after: cheaper, revision: 2 }],
        [],
        11,
      ),
    ).toEqual([]);
    expect(
      detectSearchAlerts([search], [{ after: cheaper, revision: 3 }], [], 12),
    ).toMatchObject([{ reason: 'new' }]);
  });

  // Identical listings can cross different thresholds under independent assumptions and strategies.
  it('evaluates each search independently, including Hold and persisted scenario choices', () => {
    const hold: SavedSearch = {
      ...search,
      id: '6438f424-e227-4cc9-bb8d-e61c11528299',
      name: 'Hold leads',
      snapshot: {
        scenario: 'base',
        assumptions,
        query: { ...query, strategy: 'hold', minReturn: 8.9 },
      },
    };

    const alerts = detectSearchAlerts(
      [search, hold],
      [{ before: workedListing, after: cheaper, revision: 3 }],
      [],
      11,
    );
    expect(
      alerts.map(({ searchName, reason }) => [searchName, reason]),
    ).toEqual([
      ['Affordable flips', 'cost'],
      ['Hold leads', 'return'],
    ]);
  });
});
