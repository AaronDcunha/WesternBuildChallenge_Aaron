import { useState } from 'react';
import { ActionRow } from '@/components/layout/ActionRow';
import { Stack } from '@/components/layout/Stack';
import { PageIntro } from '@/components/ui/PageIntro';
import { Panel } from '@/components/ui/Panel';
import { SectionHeading, Text } from '@/components/ui/Text';
import { TextButton } from '@/components/ui/TextButton';
import { TextLink } from '@/components/ui/TextLink';
import type { SearchAlert } from '@/domain/search/saved-search';
import { formatPercent, formatUsd } from '@/lib/deal-display';
import { savedSearchLink } from './saved-search-link';

const dateFormat = new Intl.DateTimeFormat(undefined, {
  dateStyle: 'medium',
  timeStyle: 'short',
});

/** Describes the criterion that made a listing newly eligible under the saved settings. */
function alertReason({ reason, snapshot: { query } }: SearchAlert) {
  switch (reason) {
    case 'new':
      return 'A new listing matched this search.';
    case 'cost':
      return query.maxModeledCost === null
        ? 'The listing now meets your estimated cost filter.'
        : `The listing now meets your ${formatUsd(query.maxModeledCost)} estimated cost limit.`;
    case 'return':
      return query.minReturn === null
        ? 'The listing now meets your return filter.'
        : `The listing now meets your ${formatPercent(query.minReturn)} minimum return.`;
    case 'status':
      return 'The listing now matches your status filter.';
    case 'city':
      return 'The listing now matches your city filter.';
    case 'propertyType':
      return 'The listing now matches your property type filter.';
    case 'search':
      return 'The listing now matches your search terms.';
  }
}

/** Shows saved workspace alerts and lets Maya open the deal or run the associated search. */
export function AlertsPage({
  alerts,
  onRead,
}: {
  alerts: readonly SearchAlert[];
  onRead?: (id: string) => Promise<boolean>;
}) {
  return (
    <Stack gap="page">
      <PageIntro
        title="Alerts"
        description="Listings that newly matched your saved searches after a change in this catalog."
      />
      {alerts.length === 0 ? (
        <Panel>
          <Text>
            No alerts yet. Enable alerts on a saved search to see new matches
            when this catalog changes.
          </Text>
          <TextLink to="/saved-searches">Go to saved searches</TextLink>
        </Panel>
      ) : (
        <Stack as="ul" aria-label="Search alerts">
          {alerts.map((alert) => (
            <AlertCard key={alert.id} alert={alert} onRead={onRead} />
          ))}
        </Stack>
      )}
    </Stack>
  );
}

/** Displays the recorded match reason and persists the read marker on request. */
function AlertCard({
  alert,
  onRead,
}: {
  alert: SearchAlert;
  onRead?: (id: string) => Promise<boolean>;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const { snapshot, listingId, listingAddress } = alert;

  /** Keeps the alert visible and reports a local write failure without changing its read state. */
  async function markRead() {
    if (!onRead || busy) return;

    setBusy(true);
    setError('');
    try {
      if (!(await onRead(alert.id)))
        setError('This alert is no longer in the active catalog.');
    } catch {
      setError('Could not mark this alert as read. Try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Panel as="li">
      <SectionHeading>{listingAddress}</SectionHeading>
      <Text>
        {alert.searchName} · {alert.read ? 'Read' : 'Unread'}
      </Text>
      <Text size="small" tone="muted">
        <time dateTime={new Date(alert.createdAt).toISOString()}>
          {dateFormat.format(alert.createdAt)}
        </time>
      </Text>
      <Text>{alertReason(alert)}</Text>
      {error && (
        <Text role="alert" tone="negative">
          {error}
        </Text>
      )}
      <ActionRow>
        <TextLink
          to={{
            pathname: `/properties/${encodeURIComponent(listingId)}`,
            search: `?strategy=${snapshot.query.strategy}`,
          }}
          state={{
            searchScreening: {
              assumptions: snapshot.assumptions,
              scenario: snapshot.scenario,
            },
            fromAlerts: true,
          }}
          aria-label={`Open listing ${listingAddress}`}
        >
          Open listing
        </TextLink>
        <TextLink
          to={savedSearchLink(alert.searchId)}
          aria-label={`Run search ${alert.searchName}`}
        >
          Run search
        </TextLink>
        {onRead && !alert.read && (
          <TextButton
            disabled={busy}
            onClick={() => void markRead()}
            aria-label={`Mark alert for ${listingAddress} as read`}
          >
            {busy ? 'Saving…' : 'Mark as read'}
          </TextButton>
        )}
      </ActionRow>
    </Panel>
  );
}
