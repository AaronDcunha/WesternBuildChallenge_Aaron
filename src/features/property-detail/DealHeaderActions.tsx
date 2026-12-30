import { useState } from 'react';
import { ShortlistAction } from '@/features/shortlist/ShortlistAction';
import type { Listing } from '@/domain/properties/listing';
import { formatUsd, listingLocation } from '@/lib/deal-display';
import type { Strategy } from '@/domain/finance/evaluate-deal';

export function DealHeaderMetadata({ listing }: { listing: Listing }) {
  return (
    <div className="deal-header-metadata">
      <span className="deal-header-status">
        {listing.status?.label ?? 'Status unavailable'}
      </span>
      <span className="deal-header-location">
        {listingLocation(listing) || 'Location unavailable'}
      </span>
    </div>
  );
}

/** Shows asking price and the existing shortlist action, with a shareable standalone property URL. */
export function DealHeaderActions({
  listing,
  strategy,
}: {
  listing: Listing;
  strategy: Strategy;
}) {
  const [notice, setNotice] = useState('');

  /** Copies only the standalone route and strategy, never the catalog or browser-local settings. */
  async function copyLink() {
    const link = new URL(window.location.href);
    link.search = '';
    link.hash = `/properties/${encodeURIComponent(listing.id)}?strategy=${strategy}`;
    try {
      await navigator.clipboard.writeText(link.href);
      setNotice('Listing link copied.');
    } catch {
      setNotice('Could not copy the listing link.');
    }
  }

  return (
    <div className="deal-header-actions">
      <strong className="deal-header-price">
        {listing.askingPriceUsd.value === null
          ? 'Unavailable'
          : formatUsd(listing.askingPriceUsd.value)}
      </strong>
      <ShortlistAction
        id={listing.id}
        label={listing.address}
        iconOnly
        primary
      />
      <button
        type="button"
        className="ui-icon-button"
        title="Copy listing link"
        aria-label="Copy listing link"
        onClick={() => void copyLink()}
      >
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          aria-hidden="true"
        >
          <path d="m10 13 4-4M8 16l-1 1a4 4 0 0 1-6-6l4-4a4 4 0 0 1 6 0m2 2 1-1a4 4 0 0 1 6 6l-4 4a4 4 0 0 1-6 0" />
        </svg>
      </button>
      {notice && (
        <span className="deal-header-notice" role="status">
          {notice}
        </span>
      )}
    </div>
  );
}
