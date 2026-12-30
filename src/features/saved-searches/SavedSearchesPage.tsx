import { useState } from 'react';
import { ActionRow } from '@/components/layout/ActionRow';
import { Stack } from '@/components/layout/Stack';
import { FactGrid } from '@/components/ui/FactGrid';
import { PageIntro } from '@/components/ui/PageIntro';
import { Panel } from '@/components/ui/Panel';
import { SectionHeading, Text } from '@/components/ui/Text';
import { TextButton } from '@/components/ui/TextButton';
import { TextLink } from '@/components/ui/TextLink';
import type { SearchDetails } from '@/data/browser-workspace';
import type { SavedSearch } from '@/domain/search/saved-search';
import { scenarioLabels } from '@/features/assumptions/scenarios';
import { formatPercent, formatUsd } from '@/lib/deal-display';
import { SaveSearchDialog } from './SaveSearchDialog';
import { savedSearchLink } from './saved-search-link';

export type SaveSearch = (
  details: SearchDetails,
  previous?: SavedSearch,
) => Promise<SavedSearch | null>;

/** Lists searches in this workspace and offers reruns and explicit edits. */
export function SavedSearchesPage({
  searches,
  onSave,
  onDelete,
}: {
  searches: readonly SavedSearch[];
  onSave?: SaveSearch;
  onDelete?: (search: SavedSearch) => Promise<boolean>;
}) {
  const [editing, setEditing] = useState<SavedSearch>();
  const [deleting, setDeleting] = useState<string>();
  const [deleteError, setDeleteError] = useState('');

  /** Confirms removal before deleting the search and its local alert history. */
  async function confirmDelete(search: SavedSearch) {
    if (!onDelete || deleting) return;
    if (
      !window.confirm(
        `Delete “${search.name}” and its alerts from this browser?`,
      )
    )
      return;

    setDeleting(search.id);
    setDeleteError('');
    try {
      if (!(await onDelete(search))) {
        setDeleteError(
          'This search changed in another tab. Review the updated list and try again.',
        );
      }
    } catch {
      setDeleteError('Could not delete the search. Try again.');
    } finally {
      setDeleting(undefined);
    }
  }

  return (
    <Stack gap="page">
      <PageIntro
        title="Saved searches"
        description="Rerun a search with its saved filters, scenario, and investment assumptions."
      />
      {deleteError && (
        <Text role="alert" tone="negative">
          {deleteError}
        </Text>
      )}
      {searches.length === 0 ? (
        <Panel>
          <Text>
            No saved searches yet. Set your filters in Browse, then choose Save
            search.
          </Text>
          <TextLink to="/">Go to Browse</TextLink>
        </Panel>
      ) : (
        <Stack as="ul" aria-label="Saved searches">
          {searches.map((search) => (
            <Panel as="li" key={search.id}>
              <SectionHeading>{search.name}</SectionHeading>
              <SearchCriteria search={search} />
              <ActionRow>
                <TextLink
                  to={savedSearchLink(search.id)}
                  aria-label={`Run search ${search.name}`}
                >
                  Run search
                </TextLink>
                {onSave && (
                  <TextButton
                    onClick={() => setEditing(search)}
                    aria-label={`Edit details for ${search.name}`}
                  >
                    Edit details
                  </TextButton>
                )}
                {onDelete && (
                  <TextButton
                    disabled={!!deleting}
                    onClick={() => void confirmDelete(search)}
                    aria-label={`Delete search ${search.name}`}
                  >
                    Delete
                  </TextButton>
                )}
              </ActionRow>
            </Panel>
          ))}
        </Stack>
      )}
      {editing && onSave && (
        <SaveSearchDialog
          title="Edit search details"
          name={editing.name}
          alertsEnabled={editing.alertsEnabled}
          onDismiss={() => setEditing(undefined)}
          onSave={async (name, alertsEnabled) =>
            !!(await onSave(
              { name, alertsEnabled, snapshot: editing.snapshot },
              editing,
            ))
          }
        />
      )}
    </Stack>
  );
}

/** Makes the saved filters and assumptions inspectable without running the search. */
function SearchCriteria({ search }: { search: SavedSearch }) {
  const { query, scenario, assumptions } = search.snapshot;
  const items = [
    { label: 'Strategy', value: query.strategy === 'flip' ? 'Flip' : 'Hold' },
    { label: 'Scenario', value: scenarioLabels[scenario] },
    {
      label: 'Listing status',
      value: {
        all: 'All statuses',
        eligible: 'Active and New',
        pending: 'Pending only',
      }[query.status],
    },
    { label: 'Alerts', value: search.alertsEnabled ? 'On' : 'Paused' },
    ...(query.search
      ? [{ label: 'Search properties', value: query.search }]
      : []),
    ...(query.cities.length
      ? [{ label: 'Cities', value: query.cities.join(', ') }]
      : []),
    ...(query.propertyTypes.length
      ? [{ label: 'Property types', value: query.propertyTypes.join(', ') }]
      : []),
    ...(query.maxModeledCost !== null
      ? [
          {
            label: 'Max estimated cost',
            value: formatUsd(query.maxModeledCost),
          },
        ]
      : []),
    ...(query.minReturn !== null
      ? [{ label: 'Minimum return', value: formatPercent(query.minReturn) }]
      : []),
  ];
  const rates = [
    {
      label: 'Buyer closing costs',
      value: formatPercent(assumptions.buyerClosingRate * 100),
    },
    ...(query.strategy === 'flip'
      ? [
          {
            label: 'Seller transaction costs',
            value: formatPercent(assumptions.sellerTransactionRate * 100),
          },
          {
            label: 'Monthly carrying cost',
            value: formatUsd(assumptions.monthlyCarryingCostUsd),
          },
          {
            label: 'Flip duration',
            value: `${assumptions.flipDurationMonths} months`,
          },
        ]
      : [
          {
            label: 'Vacancy',
            value: formatPercent(assumptions.vacancyRate * 100),
          },
          {
            label: 'Operating expenses',
            value: formatPercent(assumptions.operatingExpenseRate * 100),
          },
        ]),
  ];

  return (
    <Stack gap="compact">
      <FactGrid items={items} />
      <details>
        <summary>Saved assumptions</summary>
        <FactGrid items={rates} />
      </details>
    </Stack>
  );
}
