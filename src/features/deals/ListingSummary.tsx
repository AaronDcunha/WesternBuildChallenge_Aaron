import { Stack } from '@/components/layout/Stack';
import { Text } from '@/components/ui/Text';
import type { Scenario, Strategy } from '@/domain/finance/evaluate-deal';
import type { Listing } from '@/domain/properties/listing';
import type { ScreeningSettings } from '@/domain/search/search-criteria';
import { listingLocation } from '@/lib/deal-display';
import { useScreening } from '@/state/screening-context';
import { PropertyLink } from './PropertyLink';

interface ListingSummaryProps {
  listing: Listing;
  strategy?: Strategy;
  scenario?: Scenario;
  rank?: number | null;
  showRank?: boolean;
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
  showRank = true,
  browseSearch,
  catalogRevision,
  searchScreening,
}: ListingSummaryProps) {
  const assumptions = useScreening((state) => state.assumptions);
  const location = listingLocation(listing);
  const verifyRent = strategy === 'hold' && listing.propertyType === 'Duplex';

  return (
    <Stack gap="tight">
      <PropertyLink
        emphasis="strong"
        id={listing.id}
        strategy={strategy}
        detailState={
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
      </PropertyLink>
      <div className="listing-summary-meta">
        {showRank && rank !== null && (
          <span className="listing-rank-badge">
            <span className="sr-only">Rank {rank}</span>
            <span aria-hidden="true">#{rank}</span>
          </span>
        )}
        {location && (
          <Text size="small" tone="muted">
            {location}
          </Text>
        )}
        <span
          className="listing-status-badge"
          data-status={
            listing.status?.kind === 'known' ? listing.status.label : undefined
          }
        >
          {listing.status?.label ?? 'Status unavailable'}
        </span>
        {verifyRent && (
          <Text size="small" tone="muted">
            Verify rent basis
          </Text>
        )}
      </div>
    </Stack>
  );
}
