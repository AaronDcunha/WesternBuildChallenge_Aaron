import { Stack } from '@/components/layout/Stack';
import { Text } from '@/components/ui/Text';
import { TextLink } from '@/components/ui/TextLink';
import type { Scenario, Strategy } from '@/domain/finance/evaluate-deal';
import type { Listing } from '@/domain/properties/listing';
import type { ScreeningSettings } from '@/domain/search/search-criteria';
import { listingLocation } from '@/lib/deal-display';
import { useScreening } from '@/state/screening-context';

interface ListingSummaryProps {
  listing: Listing;
  strategy?: Strategy;
  scenario?: Scenario;
  rank?: number | null;
  browseSearch?: string;
  catalogRevision?: number;
  searchScreening?: ScreeningSettings;
}

/** Shares listing identity and availability across result rows and saved-property cards. */
export function ListingSummary({
  listing,
  strategy = 'flip',
  scenario = 'base',
  rank = null,
  browseSearch,
  catalogRevision,
  searchScreening,
}: ListingSummaryProps) {
  const assumptions = useScreening((state) => state.assumptions);
  const location = listingLocation(listing);
  const verifyRent = strategy === 'hold' && listing.propertyType === 'Duplex';

  return (
    <Stack gap="tight">
      {rank !== null && <Text size="small">Rank {rank}</Text>}
      <TextLink
        emphasis="strong"
        to={{
          pathname: `/properties/${encodeURIComponent(listing.id)}`,
          search: `?strategy=${strategy}`,
        }}
        state={
          browseSearch === undefined
            ? undefined
            : {
                browseSearch,
                catalogRevision,
                rank,
                strategy,
                scenario,
                assumptionsKey: JSON.stringify(
                  searchScreening?.assumptions ?? assumptions,
                ),
                searchScreening,
              }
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
