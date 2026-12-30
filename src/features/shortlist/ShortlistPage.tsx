import { Stack } from '@/components/layout/Stack';
import { PageIntro } from '@/components/ui/PageIntro';
import { Panel } from '@/components/ui/Panel';
import { Text } from '@/components/ui/Text';
import { TextLink } from '@/components/ui/TextLink';
import type { Listing } from '@/domain/properties/listing';
import { ListingSummary } from '@/features/deals/ListingSummary';
import { formatUsd } from '@/lib/deal-display';
import { useShortlist } from '@/state/shortlist-context';
import { ShortlistAction } from './ShortlistAction';

/** Resolves saved IDs against the current catalog while keeping missing properties removable. */
export function ShortlistPage({ listings }: { listings: readonly Listing[] }) {
  const savedIds = useShortlist((state) => state.savedIds);
  const listingsById = new Map(
    listings.map((listing) => [listing.id, listing]),
  );
  const count = savedIds.length;

  return (
    <Stack gap="page">
      <PageIntro
        title="Shortlist"
        description={`${count} saved ${count === 1 ? 'property' : 'properties'}`}
      />

      {count === 0 ? (
        <Panel>
          <Text>
            Your shortlist is empty. Save a property in Browse or Deal Detail to
            keep it here.
          </Text>
          <TextLink to="/">Browse properties</TextLink>
        </Panel>
      ) : (
        <Stack as="ul" aria-label="Saved properties">
          {savedIds.map((id) => (
            <SavedProperty key={id} id={id} listing={listingsById.get(id)} />
          ))}
        </Stack>
      )}
    </Stack>
  );
}

/** Renders current listing facts or a removable placeholder for an ID absent from the catalog. */
function SavedProperty({
  id,
  listing,
}: {
  id: string;
  listing: Listing | undefined;
}) {
  const price = listing?.askingPriceUsd.value;

  return (
    <Panel as="li" density="compact">
      {listing ? (
        <>
          <ListingSummary listing={listing} />
          <Text size="small">
            Asking price{' '}
            {price === null || price === undefined
              ? 'unavailable'
              : formatUsd(price)}
          </Text>
        </>
      ) : (
        <Text>Listing {id} is unavailable in the current catalog.</Text>
      )}
      <ShortlistAction id={id} label={listing?.address ?? id} />
    </Panel>
  );
}
