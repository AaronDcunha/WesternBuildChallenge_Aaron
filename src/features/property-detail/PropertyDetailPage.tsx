import {
  useLocation,
  useNavigate,
  useParams,
  useSearchParams,
} from 'react-router';
import { z } from 'zod';
import { Stack } from '@/components/layout/Stack';
import { FactGrid } from '@/components/ui/FactGrid';
import { PageIntro } from '@/components/ui/PageIntro';
import { Panel } from '@/components/ui/Panel';
import { SectionHeading, Text } from '@/components/ui/Text';
import { TextLink } from '@/components/ui/TextLink';
import { defaultFinanceAssumptions } from '@/domain/finance/assumptions';
import { evaluateDeal } from '@/domain/finance/evaluate-deal';
import type { Listing } from '@/domain/properties/listing';
import { StrategySelect } from '@/features/deals/StrategySelect';
import { ShortlistAction } from '@/features/shortlist/ShortlistAction';
import {
  dealSummary,
  formatMetric,
  formatPercent,
  listingLocation,
} from '@/lib/deal-display';
import { DealBreakdown } from './DealBreakdown';

const browseContext = z.object({
  browseSearch: z
    .string()
    .refine((search) => search === '' || search.startsWith('?')),
  rank: z.int().positive().nullable(),
  strategy: z.enum(['flip', 'hold']),
});

/** Resolves direct links, evaluates the chosen strategy, and offers a return to Browse. */
export function PropertyDetailPage({
  listings,
}: {
  listings: readonly Listing[];
}) {
  const { id } = useParams();
  const [params, setParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const context = browseContext.safeParse(location.state).data;
  const strategy = params.get('strategy') === 'hold' ? 'hold' : 'flip';
  const listing = listings.find((item) => item.id === id);

  const backSearch =
    context?.browseSearch ?? (strategy === 'hold' ? '?strategy=hold' : '');
  const back = (
    <TextLink
      to={{ pathname: '/', search: backSearch }}
      onClick={(event) => {
        if (
          context &&
          event.button === 0 &&
          !event.metaKey &&
          !event.ctrlKey &&
          !event.shiftKey &&
          !event.altKey
        ) {
          event.preventDefault();
          void navigate(-1);
        }
      }}
    >
      Back to Browse
    </TextLink>
  );

  if (!listing) {
    return (
      <Stack>
        <PageIntro
          title="Property not found"
          description="This listing is unavailable in the current catalog."
        />
        {back}
      </Stack>
    );
  }

  const evaluation = evaluateDeal(
    listing,
    strategy,
    defaultFinanceAssumptions,
    'base',
  );
  const { cost, returnRate } = dealSummary(evaluation);
  const rank = context?.strategy === strategy ? context.rank : null;
  const flip = evaluation.strategy === 'flip';

  return (
    <Stack gap="page">
      {back}
      <PageIntro
        title={listing.address}
        description={listingLocation(listing) || 'Location unavailable'}
      />
      <ShortlistAction id={listing.id} label={listing.address} />

      <StrategySelect
        strategy={strategy}
        onChange={(next) =>
          setParams(next === 'hold' ? { strategy: 'hold' } : {}, {
            replace: true,
            state: location.state,
          })
        }
      />

      <Panel as="section" aria-labelledby="deal-summary">
        <SectionHeading id="deal-summary">Base estimate</SectionHeading>
        {rank !== null && <Text>Rank {rank} in your Browse results</Text>}
        {listing.status?.label === 'Pending' && (
          <Text>Pending · outside the recommended ranking.</Text>
        )}
        <FactGrid
          variant="summary"
          items={[
            {
              label: flip ? 'Flip return on cost' : 'Annual net yield on cost',
              value: formatMetric(returnRate, formatPercent),
            },
            {
              label: flip
                ? 'Estimated project cost'
                : 'Estimated initial investment',
              value: formatMetric(cost),
            },
          ]}
        />
        <Text size="small" tone="muted">
          {flip
            ? 'Estimated flip profit divided by modeled project cost.'
            : 'Annual net operating income divided by modeled initial investment.'}
        </Text>
      </Panel>

      <DealBreakdown evaluation={evaluation} />
      <PropertyFacts listing={listing} />

      {flip ? (
        <Text>
          Before pursuing this deal, verify the resale estimate against
          comparable sales and confirm the repair scope.
        </Text>
      ) : (
        <Text>
          {listing.propertyType === 'Duplex'
            ? 'Verify that the rent estimate covers the entire duplex. '
            : ''}
          Confirm expected rent and property operating expenses before pursuing
          this deal.
        </Text>
      )}
    </Stack>
  );
}

/** Presents available property and source facts from the normalized record. */
function PropertyFacts({ listing }: { listing: Listing }) {
  const facts = [
    ['Listing status', listing.status?.label ?? 'Unavailable'],
    ['Source', listing.source],
    ['Property type', listing.propertyType],
    ['Beds', listing.beds],
    ['Baths', listing.baths],
    ['Living area (sq ft)', listing.areaSqft],
    ['Lot area (sq ft)', listing.lotAreaSqft],
    ['Year built', listing.yearBuilt],
    ['Days listed (snapshot)', listing.daysListed],
  ] as const;

  return (
    <Stack as="section" aria-labelledby="property-facts" gap="compact">
      <SectionHeading id="property-facts">Property facts</SectionHeading>
      <FactGrid
        items={facts.map(([label, value]) => ({
          label,
          value: value ?? 'Unavailable',
        }))}
      />
    </Stack>
  );
}
