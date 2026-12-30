import { useMemo, useState } from 'react';
import { useLocation, useSearchParams } from 'react-router';
import { z } from 'zod';
import { ActionRow } from '@/components/layout/ActionRow';
import { Stack } from '@/components/layout/Stack';
import { PageIntro } from '@/components/ui/PageIntro';
import { Text } from '@/components/ui/Text';
import { TextButton } from '@/components/ui/TextButton';
import { TextLink } from '@/components/ui/TextLink';
import type { ListingCatalog } from '@/domain/properties/listing';
import type { SavedSearch } from '@/domain/search/saved-search';
import {
  normalizeSearch,
  searchSnapshotSchema,
  type SearchSnapshot,
} from '@/domain/search/search-criteria';
import { useScreening } from '@/state/screening-context';
import { scenarioLabels } from '@/features/assumptions/scenarios';
import { SaveSearchDialog } from '@/features/saved-searches/SaveSearchDialog';
import type { SaveSearch } from '@/features/saved-searches/SavedSearchesPage';
import { BrowseFilters } from './BrowseFilters';
import { BrowseResults } from './BrowseResults';
import {
  readBrowseQuery,
  writeBrowseQuery,
  type BrowseQuery,
} from './browse-query';
import { useBrowseTable } from './browse-table';

const draftState = z.object({
  searchId: z.uuid(),
  revision: z.int().positive(),
  snapshot: searchSnapshotSchema,
});

/** Orchestrates the Browse URL, filters, and shared table/card row model. */
export function BrowsePage({
  catalog,
  catalogRevision,
  savedSearches,
  onSaveSearch,
}: {
  catalog: ListingCatalog;
  catalogRevision?: number;
  savedSearches?: readonly SavedSearch[];
  onSaveSearch?: SaveSearch;
}) {
  const [params, setParams] = useSearchParams();
  const { search, state } = useLocation();
  const [resetVersion, setResetVersion] = useState(0);
  const [toSave, setToSave] = useState<SearchSnapshot>();
  const [saveNotice, setSaveNotice] = useState('');
  const [saveProblem, setSaveProblem] = useState('');
  const [savingDraft, setSavingDraft] = useState(false);
  const preferredStrategy = useScreening((state) => state.preferredStrategy);
  const preferStrategy = useScreening((state) => state.preferStrategy);
  const liveAssumptions = useScreening((state) => state.assumptions);
  const liveScenario = useScreening((state) => state.scenario);
  const savedId = params.get('savedSearch');
  const saved = savedSearches?.find(({ id }) => id === savedId);
  const candidate = useMemo(() => draftState.safeParse(state).data, [state]);
  const draft =
    saved && candidate?.searchId === saved.id ? candidate : undefined;
  const savedSnapshot = draft?.snapshot ?? saved?.snapshot;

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

  const liveQuery = useMemo(
    () => readBrowseQuery(params, facets, preferredStrategy),
    [params, facets, preferredStrategy],
  );
  const query = savedSnapshot?.query ?? liveQuery;
  const assumptions = savedSnapshot?.assumptions ?? liveAssumptions;
  const scenario = savedSnapshot?.scenario ?? liveScenario;
  const snapshot = { query, assumptions, scenario };
  const results = useBrowseTable(
    catalog.listings,
    query,
    assumptions,
    scenario,
  );
  const pendingCount = catalog.listings.filter(
    ({ status }) => status?.label === 'Pending',
  ).length;

  /** Keeps unsaved search settings on this history entry, separate from live preferences. */
  function updateDraft(next: SearchSnapshot) {
    if (!saved || savingDraft) return;
    setSaveNotice('');
    setSaveProblem('');
    setParams(params, {
      replace: true,
      state: {
        searchId: saved.id,
        revision: draft?.revision ?? saved.revision,
        snapshot: next,
      },
    });
  }

  /** Replaces the applied Browse query and remembers an explicit strategy choice. */
  function updateQuery(change: Partial<BrowseQuery>) {
    const next = { ...query, ...change };
    if (saved) {
      updateDraft({ ...snapshot, query: next });
      return;
    }

    setParams(writeBrowseQuery(next), { replace: true });
    if (change.strategy !== undefined) preferStrategy(change.strategy);
  }

  /** Clears filters and sort while preserving the chosen investment strategy. */
  function resetFilters() {
    const next = new URLSearchParams({ strategy: query.strategy });
    if (saved)
      updateDraft({ ...snapshot, query: readBrowseQuery(next, facets) });
    else setParams(next, { replace: true });
    setResetVersion((version) => version + 1);
  }

  /** Commits explicitly edited criteria and keeps a stale or failed draft available for review. */
  async function saveDraft() {
    if (!saved || !draft || !onSaveSearch || savingDraft) return;

    setSavingDraft(true);
    setSaveProblem('');
    try {
      const changed = await onSaveSearch(
        { name: saved.name, alertsEnabled: saved.alertsEnabled, snapshot },
        { ...saved, revision: draft.revision },
      );
      if (changed) {
        setParams(params, { replace: true, state: null });
        setSaveNotice('Saved search updated.');
      } else {
        setSaveProblem(
          'This search changed in another tab. Keep reviewing this draft or run the latest saved version.',
        );
      }
    } catch {
      setSaveProblem(
        'Could not save these changes in the browser. Your draft is still available.',
      );
    } finally {
      setSavingDraft(false);
    }
  }

  if (savedId !== null && !saved) {
    return (
      <Stack>
        <PageIntro
          title="Saved search unavailable"
          description="Choose a search from the active catalog."
        />
        <TextLink to="/saved-searches">Go to saved searches</TextLink>
      </Stack>
    );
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
    <Stack gap="roomy">
      <PageIntro
        title={saved?.name ?? 'Browse properties'}
        description={
          saved
            ? `Saved search · ${scenarioLabels[scenario]} scenario. Adjust the criteria and save to update future alerts.`
            : undefined
        }
        action={
          !saved && onSaveSearch ? (
            <TextButton
              variant="secondary"
              onClick={() => {
                setSaveNotice('');
                setToSave(normalizeSearch(snapshot));
              }}
            >
              Save search
            </TextButton>
          ) : undefined
        }
      />

      {saved ? (
        <ActionRow>
          <TextLink to="/saved-searches">Back to saved searches</TextLink>
          {draft && onSaveSearch && (
            <TextButton disabled={savingDraft} onClick={() => void saveDraft()}>
              {savingDraft ? 'Saving…' : 'Save search changes'}
            </TextButton>
          )}
          {draft && (
            <TextButton
              disabled={savingDraft}
              onClick={() => {
                setParams(params, { replace: true, state: null });
                setSaveProblem('');
                setResetVersion((version) => version + 1);
              }}
            >
              Run latest saved version
            </TextButton>
          )}
        </ActionRow>
      ) : null}
      {saveNotice && <Text role="status">{saveNotice}</Text>}
      {saveProblem && (
        <Text role="alert" tone="negative">
          {saveProblem}
        </Text>
      )}
      {toSave && onSaveSearch && (
        <SaveSearchDialog
          title="Save search"
          onDismiss={() => setToSave(undefined)}
          onSave={async (name, alertsEnabled) => {
            const search = await onSaveSearch({
              name,
              alertsEnabled,
              snapshot: toSave,
            });
            if (search) setSaveNotice(`Saved search “${search.name}”.`);
            return !!search;
          }}
        />
      )}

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
        onChangeSettings={
          saved ? (settings) => updateDraft({ query, ...settings }) : undefined
        }
      />

      <BrowseResults
        {...results}
        query={query}
        browseSearch={search}
        catalogRevision={catalogRevision}
        searchScreening={saved ? { assumptions, scenario } : undefined}
        onSort={(sort) => updateQuery({ sort })}
      />
    </Stack>
  );
}
