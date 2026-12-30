import { useSearchParams } from 'react-router';
import { Stack } from '@/components/layout/Stack';
import { ChoiceLabel } from '@/components/ui/FormControl';
import { PageIntro } from '@/components/ui/PageIntro';
import { Panel } from '@/components/ui/Panel';
import { Text } from '@/components/ui/Text';
import { TextLink } from '@/components/ui/TextLink';
import type { Strategy } from '@/domain/finance/evaluate-deal';
import type { Listing } from '@/domain/properties/listing';
import { shortlistConfig } from '@/domain/marketplace-config';
import { ListingSummary } from '@/features/deals/ListingSummary';
import { readStrategy } from '@/features/deals/strategy-query';
import { formatUsd } from '@/lib/deal-display';
import { useShortlist } from '@/state/shortlist-context';
import { useScreening } from '@/state/screening-context';
import { ShortlistAction } from './ShortlistAction';
import { ShortlistComparison } from './ShortlistComparison';

/** Resolves saved IDs against the current catalog while keeping missing properties removable. */
export function ShortlistPage({ listings }: { listings: readonly Listing[] }) {
  const savedIds = useShortlist((state) => state.savedIds);
  const selection = useShortlist((state) => state.comparedIds);
  const setComparedIds = useShortlist((state) => state.setComparedIds);
  const preferredStrategy = useScreening((state) => state.preferredStrategy);
  const preferStrategy = useScreening((state) => state.preferStrategy);
  const [params, setParams] = useSearchParams();
  const strategy = readStrategy(params, preferredStrategy);
  const listingsById = new Map(
    listings.map((listing) => [listing.id, listing]),
  );
  const count = savedIds.length;
  const comparedListings = selection.flatMap((id) => {
    const listing = listingsById.get(id);
    return listing ? [listing] : [];
  });
  const comparedIds = comparedListings.map(({ id }) => id);
  const atLimit = comparedIds.length >= shortlistConfig.maxCompared;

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
        <Stack>
          <Text size="small" aria-live="polite">
            Select {shortlistConfig.minCompared} or{' '}
            {shortlistConfig.maxCompared} properties to compare.{' '}
            {comparedIds.length} of {shortlistConfig.maxCompared} selected.
          </Text>
          <Stack as="ul" aria-label="Saved properties">
            {savedIds.map((id) => (
              <SavedProperty
                key={id}
                id={id}
                listing={listingsById.get(id)}
                strategy={strategy}
                selected={comparedIds.includes(id)}
                atLimit={atLimit}
                onSelect={(selected) =>
                  setComparedIds(
                    selected
                      ? [...comparedIds, id]
                      : comparedIds.filter((compared) => compared !== id),
                  )
                }
              />
            ))}
          </Stack>
          {comparedListings.length >= shortlistConfig.minCompared && (
            <ShortlistComparison
              listings={comparedListings}
              strategy={strategy}
              onStrategy={(next) => {
                setParams({ strategy: next }, { replace: true });
                preferStrategy(next);
              }}
            />
          )}
        </Stack>
      )}
    </Stack>
  );
}

/** Renders current listing facts or a removable placeholder for an ID absent from the catalog. */
function SavedProperty({
  id,
  listing,
  strategy,
  selected,
  atLimit,
  onSelect,
}: {
  id: string;
  listing: Listing | undefined;
  strategy: Strategy;
  selected: boolean;
  atLimit: boolean;
  onSelect: (selected: boolean) => void;
}) {
  const price = listing?.askingPriceUsd.value;

  return (
    <Panel as="li" density="compact">
      {listing ? (
        <>
          <ListingSummary listing={listing} strategy={strategy} />
          <Text size="small">
            Asking price{' '}
            {price === null || price === undefined
              ? 'unavailable'
              : formatUsd(price)}
          </Text>
          <ChoiceLabel>
            <input
              type="checkbox"
              aria-label={`Compare ${listing.address}`}
              checked={selected}
              disabled={atLimit && !selected}
              onChange={(event) => onSelect(event.target.checked)}
            />
            Compare
          </ChoiceLabel>
        </>
      ) : (
        <Text>Listing {id} is unavailable in the current catalog.</Text>
      )}
      <ShortlistAction id={id} label={listing?.address ?? id} />
    </Panel>
  );
}
