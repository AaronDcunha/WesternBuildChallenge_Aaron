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
import { dealSummary, type Scenario } from '@/domain/finance/evaluate-deal';
import { rankDeals } from '@/domain/finance/rank-deals';
import type { Listing } from '@/domain/properties/listing';
import { failedCriterion } from '@/domain/search/search-criteria';
import { formatPercent, formatUsd } from '@/lib/deal-display';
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
          failedCriterion(row.original, filter) === null,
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
            failedCriterion(row, withoutCap) === null &&
            dealSummary(row.evaluation).cost.value === null,
        ).length;

  return { fields, rows, missingCostCount };
}
