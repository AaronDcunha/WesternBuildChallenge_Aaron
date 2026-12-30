import { Stack } from '@/components/layout/Stack';
import { Text } from '@/components/ui/Text';
import { TextLink } from '@/components/ui/TextLink';
import type { Strategy } from '@/domain/finance/evaluate-deal';
import type { Listing } from '@/domain/properties/listing';
import { listingLocation } from '@/lib/deal-display';

interface ListingSummaryProps {
  listing: Listing;
  strategy?: Strategy;
  rank?: number | null;
  browseSearch?: string;
}

/** Shares listing identity and availability across result rows and saved-property cards. */
export function ListingSummary({
  listing,
  strategy = 'flip',
  rank = null,
  browseSearch,
}: ListingSummaryProps) {
  const location = listingLocation(listing);
  const verifyRent = strategy === 'hold' && listing.propertyType === 'Duplex';

  return (
    <Stack gap="tight">
      {rank !== null && <Text size="small">Rank {rank}</Text>}
      <TextLink
        emphasis="strong"
        to={{
          pathname: `/properties/${encodeURIComponent(listing.id)}`,
          search: strategy === 'hold' ? '?strategy=hold' : '',
        }}
        state={
          browseSearch === undefined
            ? undefined
            : { browseSearch, rank, strategy }
        }
      >
        {listing.address}
      </TextLink>
      {location && (
        <Text size="small" tone="muted">
          {location}
        </Text>
      )}
      <Text size="small">
        {listing.status?.label ?? 'Status unavailable'}
        {verifyRent && ' · Verify rent basis'}
      </Text>
    </Stack>
  );
}
