import { useState } from 'react';
import { Stack } from '@/components/layout/Stack';
import { FormField, FormInput } from '@/components/ui/FormControl';
import { Panel } from '@/components/ui/Panel';
import { Text } from '@/components/ui/Text';
import { TextButton } from '@/components/ui/TextButton';
import { TextLink } from '@/components/ui/TextLink';
import type { CatalogEntry } from '@/domain/properties/catalog-contract';
import type { useBrowserWorkspace } from '@/data/use-browser-workspace';
import { ListingEditor } from './ListingEditor';

/** Formats the feed address with a stable fallback for unexpected response data. */
function address(entry: CatalogEntry) {
  return typeof entry.fields.address === 'string'
    ? entry.fields.address
    : entry.id;
}

/** Searches the local catalog and switches between the inventory and a single draft. */
export function ListingWorkspace({
  entries,
  save,
}: {
  entries: readonly CatalogEntry[];
  save: ReturnType<typeof useBrowserWorkspace>['save'];
}) {
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState<{ id?: string }>();
  const [saved, setSaved] = useState<CatalogEntry>();
  const selected = entries.find(({ id }) => id === editing?.id);
  const terms = query.trim().toLowerCase().split(/\s+/);
  const matching = entries.filter((entry) => {
    const text = [
      entry.id,
      address(entry),
      entry.fields.city,
      entry.fields.state,
      entry.fields.zip,
    ]
      .filter((value): value is string => typeof value === 'string')
      .join(' ')
      .toLowerCase();
    return terms.every((term) => text.includes(term));
  });

  if (editing) {
    if (editing.id && !selected) {
      return (
        <Stack>
          <Text role="alert">
            This listing is unavailable in the latest catalog.
          </Text>
          <TextButton onClick={() => setEditing(undefined)}>
            Back to listings
          </TextButton>
        </Stack>
      );
    }

    return (
      <ListingEditor
        entry={selected}
        entries={entries}
        save={save}
        onClose={() => setEditing(undefined)}
        onSaved={(entry) => {
          setSaved(entry);
          setEditing(undefined);
        }}
      />
    );
  }

  return (
    <Stack gap="roomy">
      {saved && (
        <Panel density="compact">
          <Text role="status">
            Saved {address(saved)} · revision {saved.revision}
          </Text>
          <TextLink to={`/properties/${encodeURIComponent(saved.id)}`}>
            View saved listing
          </TextLink>
        </Panel>
      )}
      <TextButton onClick={() => setEditing({})}>Add listing</TextButton>
      <FormField label="Search catalog">
        <FormInput
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      </FormField>
      {!matching.length && <Text>No listings match this search.</Text>}
      <Stack as="ul" aria-label="Catalog listings" gap="compact">
        {matching.map((entry) => (
          <Panel as="li" key={entry.id} density="compact" gap="tight">
            <Text>{address(entry)}</Text>
            <Text size="small" tone="muted">
              {entry.id} · revision {entry.revision}
            </Text>
            <TextButton
              onClick={() => setEditing({ id: entry.id })}
              aria-label={`Edit ${address(entry)} (${entry.id})`}
            >
              Edit listing
            </TextButton>
          </Panel>
        ))}
      </Stack>
    </Stack>
  );
}
