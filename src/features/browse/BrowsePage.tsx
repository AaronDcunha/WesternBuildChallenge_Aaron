import { useMemo, useState } from 'react';
import { useLocation, useSearchParams } from 'react-router';
import { Stack } from '@/components/layout/Stack';
import { PageIntro } from '@/components/ui/PageIntro';
import { Text } from '@/components/ui/Text';
import type { ListingCatalog } from '@/domain/properties/listing';
import { useScreening } from '@/state/screening-context';
import { scenarioLabels } from '@/features/assumptions/scenarios';
import { BrowseFilters } from './BrowseFilters';
import { BrowseResults } from './BrowseResults';
import {
  readBrowseQuery,
  writeBrowseQuery,
  type BrowseQuery,
} from './browse-query';
import { useBrowseTable } from './browse-table';

/** Orchestrates the Browse URL, filters, and shared table/card row model. */
export function BrowsePage({
  catalog,
  catalogRevision,
}: {
  catalog: ListingCatalog;
  catalogRevision?: number;
}) {
  const [params, setParams] = useSearchParams();
  const { search } = useLocation();
  const [resetVersion, setResetVersion] = useState(0);
  const preferredStrategy = useScreening((state) => state.preferredStrategy);
  const preferStrategy = useScreening((state) => state.preferStrategy);
  const assumptions = useScreening((state) => state.assumptions);
  const scenario = useScreening((state) => state.scenario);

  const facets = useMemo(() => {
    const cities = catalog.listings.flatMap(({ city }) =>
      city === null ? [] : [city],
    );
    const propertyTypes = catalog.listings.flatMap(({ propertyType }) =>
      propertyType === null ? [] : [propertyType],
    );
    return {
      cities: [...new Set(cities)].sort(),
      propertyTypes: [...new Set(propertyTypes)].sort(),
    };
  }, [catalog.listings]);

  const query = useMemo(
    () => readBrowseQuery(params, facets, preferredStrategy),
    [params, facets, preferredStrategy],
  );
  const results = useBrowseTable(
    catalog.listings,
    query,
    assumptions,
    scenario,
  );
  const pendingCount = catalog.listings.filter(
    ({ status }) => status?.label === 'Pending',
  ).length;

  /** Replaces the applied Browse query and remembers an explicit strategy choice. */
  function updateQuery(change: Partial<BrowseQuery>) {
    setParams(writeBrowseQuery({ ...query, ...change }), { replace: true });
    if (change.strategy !== undefined) preferStrategy(change.strategy);
  }

  /** Clears filters and sort while preserving the chosen investment strategy. */
  function resetFilters() {
    setParams(
      { strategy: query.strategy },
      {
        replace: true,
      },
    );
    setResetVersion((version) => version + 1);
  }

  if (catalog.listings.length === 0) {
    return (
      <PageIntro
        title="Browse properties"
        description="Listing data is unavailable. Try again when a catalog is available."
      />
    );
  }

  return (
    <Stack gap="page">
      <PageIntro
        title="Browse properties"
        description={`Screen the supplied listings using ${scenarioLabels[scenario]} estimates.`}
      />

      {catalog.diagnostics.length > 0 && (
        <Text size="small">
          Some listing data is incomplete or invalid. Available records are
          shown.
        </Text>
      )}

      <BrowseFilters
        key={resetVersion}
        query={query}
        facets={facets}
        pendingCount={pendingCount}
        assumptions={assumptions}
        scenario={scenario}
        onChange={updateQuery}
        onReset={resetFilters}
      />

      <BrowseResults
        {...results}
        query={query}
        browseSearch={search}
        catalogRevision={catalogRevision}
        onSort={(sort) => updateQuery({ sort })}
      />
    </Stack>
  );
}
