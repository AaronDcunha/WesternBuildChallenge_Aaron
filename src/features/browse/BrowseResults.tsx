import { useState } from 'react';
import { ActionRow } from '@/components/layout/ActionRow';
import { Stack } from '@/components/layout/Stack';
import { FormField, FormSelect } from '@/components/ui/FormControl';
import { Panel } from '@/components/ui/Panel';
import { SectionHeading, Text } from '@/components/ui/Text';
import { TextButton } from '@/components/ui/TextButton';
import { browseConfig } from '@/domain/marketplace-config';
import type { ScreeningSettings } from '@/domain/search/search-criteria';
import { ListingSummary } from '@/features/deals/ListingSummary';
import { OutcomeValue } from '@/features/deals/OutcomeValue';
import { ShortlistAction } from '@/features/shortlist/ShortlistAction';
import type { BrowseColumn, BrowseQuery, BrowseSort } from './browse-query';
import { getBrowseFields, type BrowseRow } from './browse-table';

interface BrowseResultsProps {
  rows: readonly BrowseRow[];
  fields: ReturnType<typeof getBrowseFields>;
  query: BrowseQuery;
  browseSearch: string;
  catalogRevision?: number;
  searchScreening?: ScreeningSettings;
  missingCostCount: number;
  onSort: (sort: BrowseSort | null) => void;
}

type ListingResultsProps = Pick<
  BrowseResultsProps,
  'rows' | 'fields' | 'browseSearch' | 'catalogRevision' | 'searchScreening'
>;

/** Formats the shared cell value and uses gain/loss colors only for financial outcomes. */
function BrowseValue({
  field,
  row,
}: {
  field: ListingResultsProps['fields'][number];
  row: BrowseRow;
}) {
  const value = field.select(row);
  if (value === null) return 'Unavailable';

  const text = field.format(value);
  return field.id === 'income' || field.id === 'return' ? (
    <OutcomeValue value={value}>{text}</OutcomeValue>
  ) : (
    text
  );
}

/** Shares listing identity and route context between the desktop rows and mobile cards. */
function BrowseListing({
  row,
  browseSearch,
  catalogRevision,
  searchScreening,
  showRank = true,
}: {
  row: BrowseRow;
  browseSearch: string;
  catalogRevision?: number;
  searchScreening?: ScreeningSettings;
  showRank?: boolean;
}) {
  const { listing, evaluation, rank } = row;

  return (
    <ListingSummary
      listing={listing}
      strategy={evaluation.strategy}
      scenario={evaluation.scenario}
      rank={rank}
      showRank={showRank}
      browseSearch={browseSearch}
      catalogRevision={catalogRevision}
      searchScreening={searchScreening}
    />
  );
}

/** Uses the selected direction on repeat clicks and a useful first direction for each metric. */
function nextColumnSort(
  column: BrowseColumn,
  current: BrowseSort | null,
): BrowseSort {
  if (current?.column === column) {
    return { column, direction: current.direction === 'asc' ? 'desc' : 'asc' };
  }

  return {
    column,
    direction:
      column === 'askingPrice' || column === 'modeledCost' ? 'asc' : 'desc',
  };
}

/** Renders the desktop row model with sortable semantic column headers. */
function DesktopResults({
  rows,
  fields,
  browseSearch,
  catalogRevision,
  searchScreening,
  sort,
  onSort,
}: ListingResultsProps & {
  sort: BrowseSort | null;
  onSort: BrowseResultsProps['onSort'];
}) {
  const showRankColumn = !sort && rows.some(({ rank }) => rank !== null);

  return (
    <div className="browse-table-frame">
      <table className="browse-table">
        <caption className="sr-only">Matching properties</caption>
        <thead>
          <tr>
            {showRankColumn && (
              <th className="browse-rank-column" scope="col">
                Rank
              </th>
            )}
            <th scope="col">Listing</th>
            {fields.map(({ id, label }) => {
              const direction =
                sort?.column === id ? sort.direction : undefined;
              const ariaSort =
                direction === 'asc'
                  ? 'ascending'
                  : direction === 'desc'
                    ? 'descending'
                    : undefined;

              return (
                <th
                  key={id}
                  className="browse-metric-column"
                  scope="col"
                  aria-sort={ariaSort}
                >
                  <TextButton onClick={() => onSort(nextColumnSort(id, sort))}>
                    {label}
                    {direction && (
                      <span
                        className="browse-sort-direction"
                        aria-hidden="true"
                      >
                        {direction === 'asc' ? '↑' : '↓'}
                      </span>
                    )}
                  </TextButton>
                </th>
              );
            })}
            <th scope="col">
              <span className="sr-only">Shortlist</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.listing.id}>
              {showRankColumn && (
                <td className="browse-rank-column">
                  {row.rank === null ? (
                    <span aria-label="Unranked">—</span>
                  ) : (
                    row.rank
                  )}
                </td>
              )}
              <th scope="row">
                <BrowseListing
                  row={row}
                  browseSearch={browseSearch}
                  catalogRevision={catalogRevision}
                  searchScreening={searchScreening}
                  showRank={false}
                />
              </th>
              {fields.map((field) => (
                <td key={field.id}>
                  <BrowseValue field={field} row={row} />
                </td>
              ))}
              <td className="browse-save-cell">
                <ShortlistAction
                  id={row.listing.id}
                  label={row.listing.address}
                  iconOnly
                />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Presents the same ordered listing fields as mobile-friendly cards. */
function MobileResults({
  rows,
  fields,
  browseSearch,
  catalogRevision,
  searchScreening,
}: ListingResultsProps) {
  return (
    <ul aria-label="Matching properties" className="browse-cards">
      {rows.map((row) => (
        <Panel as="li" key={row.listing.id} density="compact">
          <div className="browse-card-header">
            <BrowseListing
              row={row}
              browseSearch={browseSearch}
              catalogRevision={catalogRevision}
              searchScreening={searchScreening}
            />
            <ShortlistAction
              id={row.listing.id}
              label={row.listing.address}
              iconOnly
            />
          </div>
          <dl className="browse-card-fields">
            {fields.map((field) => (
              <div key={field.id}>
                <dt>{field.label}</dt>
                <dd>
                  <BrowseValue field={field} row={row} />
                </dd>
              </div>
            ))}
          </dl>
        </Panel>
      ))}
    </ul>
  );
}

/** Renders a single ordered row model as a sortable table or compact cards. */
export function BrowseResults({
  rows,
  fields,
  query,
  browseSearch,
  catalogRevision,
  searchScreening,
  missingCostCount,
  onSort,
}: BrowseResultsProps) {
  const [selection, setSelection] = useState({ browseSearch, page: 1 });
  const { pageSize } = browseConfig;
  const lastPage = Math.max(1, Math.ceil(rows.length / pageSize));
  const page =
    selection.browseSearch === browseSearch
      ? Math.min(selection.page, lastPage)
      : 1;
  const start = (page - 1) * pageSize;
  const visibleRows = rows.slice(start, start + pageSize);

  const sortOptions = fields.flatMap(({ id, label }) => [
    {
      value: `${id}:asc`,
      label: `${label} · low to high`,
      sort: { column: id, direction: 'asc' } as const,
    },
    {
      value: `${id}:desc`,
      label: `${label} · high to low`,
      sort: { column: id, direction: 'desc' } as const,
    },
  ]);
  const sortValue = query.sort
    ? `${query.sort.column}:${query.sort.direction}`
    : 'recommended';
  const rankingText =
    query.strategy === 'flip'
      ? 'Ranked by flip return on cost.'
      : 'Ranked by annual net rental yield on cost.';

  return (
    <Stack as="section" aria-labelledby="browse-results">
      <div className="browse-results-toolbar">
        <div>
          <SectionHeading id="browse-results">Results</SectionHeading>
          <Text size="small" aria-live="polite">
            {rows.length} {rows.length === 1 ? 'listing' : 'listings'}
          </Text>
        </div>

        <FormField label="Sort by" layout="inline">
          <FormSelect
            value={sortValue}
            onChange={(event) =>
              onSort(
                sortOptions.find(({ value }) => value === event.target.value)
                  ?.sort ?? null,
              )
            }
          >
            <option value="recommended">Recommended</option>
            {sortOptions.map(({ value, label }) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </FormSelect>
        </FormField>
      </div>

      <Text size="small" tone="muted">
        {query.sort
          ? 'Rank numbers are shown in Recommended order.'
          : rankingText}
      </Text>
      {missingCostCount > 0 && (
        <Text size="small">
          Excluded {missingCostCount} with unavailable modeled cost under this
          cap.
        </Text>
      )}

      {rows.length === 0 ? (
        <Panel tone="plain">
          <Text>
            No listings match these filters. Clear or adjust the filters to
            broaden your search.
          </Text>
        </Panel>
      ) : (
        <>
          <DesktopResults
            rows={visibleRows}
            fields={fields}
            browseSearch={browseSearch}
            catalogRevision={catalogRevision}
            searchScreening={searchScreening}
            sort={query.sort}
            onSort={onSort}
          />
          <MobileResults
            rows={visibleRows}
            fields={fields}
            browseSearch={browseSearch}
            catalogRevision={catalogRevision}
            searchScreening={searchScreening}
          />
        </>
      )}
      <nav aria-label="Listing pages">
        <ActionRow>
          <TextButton
            variant="secondary"
            disabled={page === 1}
            onClick={() => setSelection({ browseSearch, page: page - 1 })}
          >
            Previous
          </TextButton>
          <Text size="small" aria-live="polite">
            {rows.length === 0
              ? '0 results'
              : `${start + 1}–${start + visibleRows.length} of ${rows.length}`}{' '}
            · Page {page} of {lastPage}
          </Text>
          <TextButton
            variant="secondary"
            disabled={page === lastPage}
            onClick={() => setSelection({ browseSearch, page: page + 1 })}
          >
            Next
          </TextButton>
        </ActionRow>
      </nav>
    </Stack>
  );
}
