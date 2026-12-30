import { Stack } from '@/components/layout/Stack';
import { FormField, FormSelect } from '@/components/ui/FormControl';
import { Panel } from '@/components/ui/Panel';
import { SectionHeading, Text } from '@/components/ui/Text';
import { TextButton } from '@/components/ui/TextButton';
import type { ScreeningSettings } from '@/domain/search/search-criteria';
import { ListingSummary } from '@/features/deals/ListingSummary';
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

function displayValue(
  field: ListingResultsProps['fields'][number],
  row: BrowseRow,
) {
  const value = field.select(row);
  return value === null ? 'Unavailable' : field.format(value);
}

/** Composes listing identity and its save action for either Browse layout. */
function BrowseListing({
  row,
  browseSearch,
  catalogRevision,
  searchScreening,
}: {
  row: BrowseRow;
  browseSearch: string;
  catalogRevision?: number;
  searchScreening?: ScreeningSettings;
}) {
  const { listing, evaluation, rank } = row;

  return (
    <Stack gap="compact">
      <ListingSummary
        listing={listing}
        strategy={evaluation.strategy}
        scenario={evaluation.scenario}
        rank={rank}
        browseSearch={browseSearch}
        catalogRevision={catalogRevision}
        searchScreening={searchScreening}
      />
      <ShortlistAction id={listing.id} label={listing.address} />
    </Stack>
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
  return (
    <div className="browse-table-frame">
      <table className="browse-table">
        <caption className="sr-only">Matching properties</caption>
        <thead>
          <tr>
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
                <th key={id} scope="col" aria-sort={ariaSort}>
                  <TextButton onClick={() => onSort(nextColumnSort(id, sort))}>
                    {label}
                  </TextButton>
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.listing.id}>
              <th scope="row">
                <BrowseListing
                  row={row}
                  browseSearch={browseSearch}
                  catalogRevision={catalogRevision}
                  searchScreening={searchScreening}
                />
              </th>
              {fields.map((field) => (
                <td key={field.id}>{displayValue(field, row)}</td>
              ))}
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
          <BrowseListing
            row={row}
            browseSearch={browseSearch}
            catalogRevision={catalogRevision}
            searchScreening={searchScreening}
          />
          <dl className="browse-card-fields">
            {fields.map((field) => (
              <div key={field.id}>
                <dt>{field.label}</dt>
                <dd>{displayValue(field, row)}</dd>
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
      ? 'Active and New deals ranked by flip return on modeled cost.'
      : 'Active and New deals ranked by annual net rental yield on cost.';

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
            rows={rows}
            fields={fields}
            browseSearch={browseSearch}
            catalogRevision={catalogRevision}
            searchScreening={searchScreening}
            sort={query.sort}
            onSort={onSort}
          />
          <MobileResults
            rows={rows}
            fields={fields}
            browseSearch={browseSearch}
            catalogRevision={catalogRevision}
            searchScreening={searchScreening}
          />
        </>
      )}
    </Stack>
  );
}
