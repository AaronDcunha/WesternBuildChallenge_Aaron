import { useMemo } from 'react';
import {
  getCoreRowModel,
  getFilteredRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type SortingState,
} from '@tanstack/react-table';
import type { FinanceAssumptions } from '@/domain/finance/assumptions';
import type { Scenario } from '@/domain/finance/evaluate-deal';
import { rankDeals } from '@/domain/finance/rank-deals';
import type { Listing } from '@/domain/properties/listing';
import { dealSummary, formatPercent, formatUsd } from '@/lib/deal-display';
import type { BrowseColumn, BrowseQuery } from './browse-query';

export type BrowseRow = ReturnType<typeof rankDeals>[number];

interface BrowseField {
  id: BrowseColumn;
  label: string;
  select: (row: BrowseRow) => number | null;
  format: (value: number) => string;
}

/** Describes the same numbers and formatting for desktop rows and mobile cards. */
export function getBrowseFields(
  strategy: BrowseQuery['strategy'],
): BrowseField[] {
  const fields: BrowseField[] = [
    {
      id: 'askingPrice',
      label: 'Asking price',
      select: ({ listing }) => listing.askingPriceUsd.value,
      format: formatUsd,
    },
    {
      id: 'modeledCost',
      label: 'Modeled cost',
      select: ({ evaluation }) => dealSummary(evaluation).cost.value,
      format: formatUsd,
    },
  ];

  if (strategy === 'hold') {
    fields.push({
      id: 'rent',
      label: 'Monthly rent',
      select: ({ evaluation }) =>
        evaluation.strategy === 'hold' ? evaluation.monthlyRentUsd.value : null,
      format: formatUsd,
    });
  }

  return [
    ...fields,
    {
      id: 'income',
      label: strategy === 'flip' ? 'Estimated profit' : 'Annual NOI',
      select: ({ evaluation }) => dealSummary(evaluation).income.value,
      format: formatUsd,
    },
    {
      id: 'return',
      label:
        strategy === 'flip'
          ? 'Flip return on cost'
          : 'Annual net yield on cost',
      select: ({ evaluation }) => dealSummary(evaluation).returnRate.value,
      format: formatPercent,
    },
  ];
}

/** Applies every selected filter. A ceiling includes an exact match and excludes unknown costs. */
function matchesBrowse(row: BrowseRow, query: BrowseQuery) {
  const { listing, evaluation } = row;
  const status = listing.status?.label;

  if (query.status === 'eligible' && status !== 'Active' && status !== 'New')
    return false;
  if (query.status === 'pending' && status !== 'Pending') return false;
  if (query.cities.length && !query.cities.includes(listing.city ?? ''))
    return false;
  if (
    query.propertyTypes.length &&
    !query.propertyTypes.includes(listing.propertyType ?? '')
  )
    return false;

  const search = [listing.address, listing.city, listing.state, listing.zip]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
  const terms = query.search.trim().toLowerCase().split(/\s+/);

  if (!terms.every((term) => search.includes(term))) return false;

  const { cost, returnRate } = dealSummary(evaluation);
  if (
    query.maxModeledCost !== null &&
    (cost.value === null || cost.value > query.maxModeledCost)
  )
    return false;

  return (
    query.minReturn === null ||
    (returnRate.value !== null && returnRate.value >= query.minReturn)
  );
}

/** Keeps null values last in both directions while letting the stable ID break ties. */
function compareMetric(
  a: number | null,
  b: number | null,
  descending: boolean,
) {
  if (a === b) return 0;
  if (a === null) return descending ? -1 : 1;
  if (b === null) return descending ? 1 : -1;
  return a - b;
}

/** Combines the domain's recommended order with URL-controlled TanStack filters and column sorts. */
export function useBrowseTable(
  listings: readonly Listing[],
  query: BrowseQuery,
  assumptions: FinanceAssumptions,
  scenario: Scenario,
) {
  const data = useMemo(
    () => [...rankDeals(listings, query.strategy, assumptions, scenario)],
    [listings, query.strategy, assumptions, scenario],
  );
  const fields = useMemo(
    () => getBrowseFields(query.strategy),
    [query.strategy],
  );
  const descending = query.sort?.direction === 'desc';
  const columnFilters = useMemo(
    () => [{ id: 'listing', value: query }],
    [query],
  );
  const sort = query.sort;
  const sorting = useMemo<SortingState>(
    () =>
      sort
        ? [
            { id: sort.column, desc: descending },
            { id: 'listingId', desc: false },
          ]
        : [],
    [sort, descending],
  );

  const columns = useMemo<ColumnDef<BrowseRow>[]>(
    () => [
      {
        id: 'listing',
        accessorFn: ({ listing }) => listing.address,
        filterFn: (row, _, filter: BrowseQuery) =>
          matchesBrowse(row.original, filter),
      },
      {
        id: 'listingId',
        accessorFn: ({ listing }) => listing.id,
        sortingFn: 'basic',
      },
      ...fields.map((field): ColumnDef<BrowseRow> => ({
        id: field.id,
        accessorFn: field.select,
        sortUndefined: false,
        sortingFn: (a, b, id) =>
          compareMetric(
            a.getValue<number | null>(id),
            b.getValue<number | null>(id),
            descending,
          ),
      })),
    ],
    [fields, descending],
  );

  // TanStack owns the mutable row-model cache used by this hook.
  // eslint-disable-next-line react-hooks/incompatible-library
  const table = useReactTable({
    data,
    columns,
    getRowId: ({ listing }) => listing.id,
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getSortedRowModel: getSortedRowModel(),
    autoResetPageIndex: false,
    state: { columnFilters, sorting },
  });

  const rows = table.getRowModel().rows.map(({ original }, index) => ({
    ...original,
    rank: query.sort === null && original.rank !== null ? index + 1 : null,
  }));

  // Apply the other filters before reporting how many rows have no cost for this cap.
  const withoutCap = { ...query, maxModeledCost: null };
  const missingCostCount =
    query.maxModeledCost === null
      ? 0
      : data.filter(
          (row) =>
            matchesBrowse(row, withoutCap) &&
            dealSummary(row.evaluation).cost.value === null,
        ).length;

  return { fields, rows, missingCostCount };
}
