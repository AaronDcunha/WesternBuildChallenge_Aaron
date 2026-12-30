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
import { dealSummary, evaluateDeal } from '@/domain/finance/evaluate-deal';
import type { Listing } from '@/domain/properties/listing';
import { screeningSettingsSchema } from '@/domain/search/search-criteria';
import { StrategySelect } from '@/features/deals/StrategySelect';
import { readStrategy } from '@/features/deals/strategy-query';
import { ScreeningControls } from '@/features/assumptions/ScreeningControls';
import {
  comparisonScenario,
  scenarioLabels,
} from '@/features/assumptions/scenarios';
import { ShortlistAction } from '@/features/shortlist/ShortlistAction';
import {
  formatMetric,
  formatMetricChange,
  formatPercent,
  listingLocation,
} from '@/lib/deal-display';
import { DealBreakdown } from './DealBreakdown';
import { DealSensitivity } from './DealSensitivity';
import { useScreening } from '@/state/screening-context';

const browseContext = z.object({
  browseSearch: z
    .string()
    .refine((search) => search === '' || search.startsWith('?')),
  rank: z.int().positive().nullable(),
  catalogRevision: z.int().nonnegative().optional(),
  strategy: z.enum(['flip', 'hold']),
  scenario: z.enum(['base', 'repairs-plus-20', 'downside']),
  assumptionsKey: z.string(),
});
const searchContext = z.object({
  searchScreening: screeningSettingsSchema,
  fromAlerts: z.boolean().optional(),
});

/** Resolves direct links, evaluates the chosen strategy, and offers a return to Browse. */
export function PropertyDetailPage({
  listings,
  catalogRevision,
}: {
  listings: readonly Listing[];
  catalogRevision?: number;
}) {
  const { id } = useParams();
  const [params, setParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const context = browseContext.safeParse(location.state).data;
  const saved = searchContext.safeParse(location.state).data;
  const preferredStrategy = useScreening((state) => state.preferredStrategy);
  const preferStrategy = useScreening((state) => state.preferStrategy);
  const liveAssumptions = useScreening((state) => state.assumptions);
  const liveScenario = useScreening((state) => state.scenario);
  const assumptions = saved?.searchScreening.assumptions ?? liveAssumptions;
  const scenario = saved?.searchScreening.scenario ?? liveScenario;
  const strategy = readStrategy(params, preferredStrategy);
  const listing = listings.find((item) => item.id === id);

  const backSearch = context?.browseSearch ?? `?strategy=${strategy}`;
  const back = saved?.fromAlerts ? (
    <TextLink to="/alerts">Back to alerts</TextLink>
  ) : (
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

  const stressScenario = comparisonScenario(scenario);
  const base = evaluateDeal(listing, strategy, assumptions, 'base');
  const stress = evaluateDeal(listing, strategy, assumptions, stressScenario);
  const evaluation = scenario === 'base' ? base : stress;
  const baseSummary = dealSummary(base);
  const stressSummary = dealSummary(stress);
  const rank =
    context?.strategy === strategy &&
    context.catalogRevision === catalogRevision &&
    context.scenario === scenario &&
    context.assumptionsKey === JSON.stringify(assumptions)
      ? context.rank
      : null;
  const flip = evaluation.strategy === 'flip';
  const returnLabel = flip ? 'Flip return on cost' : 'Annual net yield on cost';
  const costLabel = flip
    ? 'Estimated project cost'
    : 'Estimated initial investment';
  const costChange = formatMetricChange(
    baseSummary.cost,
    stressSummary.cost,
    'usd',
  );
  const returnChange = formatMetricChange(
    baseSummary.returnRate,
    stressSummary.returnRate,
    'points',
  );

  return (
    <Stack gap="page">
      {back}
      <PageIntro
        title={listing.address}
        description={listingLocation(listing) || 'Location unavailable'}
      />
      <ShortlistAction id={listing.id} label={listing.address} />

      {saved ? (
        <Text>
          Saved search settings · {strategy === 'flip' ? 'Flip' : 'Hold'} ·{' '}
          {scenarioLabels[scenario]}
        </Text>
      ) : (
        <>
          <StrategySelect
            strategy={strategy}
            onChange={(next) => {
              setParams(
                { strategy: next },
                {
                  replace: true,
                  state: location.state,
                },
              );
              preferStrategy(next);
            }}
          />
          <ScreeningControls strategy={strategy} />
        </>
      )}

      <Panel as="section" aria-labelledby="deal-summary">
        <SectionHeading id="deal-summary">
          {scenarioLabels[scenario]} estimate
        </SectionHeading>
        {rank !== null && <Text>Rank {rank} in your Browse results</Text>}
        {listing.status?.label === 'Pending' && (
          <Text>Pending · outside the recommended ranking.</Text>
        )}
        <FactGrid
          variant="summary"
          items={[
            {
              label: `Base ${returnLabel.toLowerCase()}`,
              value: formatMetric(baseSummary.returnRate, formatPercent),
            },
            {
              label: `${scenarioLabels[stressScenario]} ${returnLabel.toLowerCase()}`,
              value: formatMetric(stressSummary.returnRate, formatPercent),
            },
            {
              label: `Base ${costLabel.toLowerCase()}`,
              value: formatMetric(baseSummary.cost),
            },
            {
              label: `${scenarioLabels[stressScenario]} ${costLabel.toLowerCase()}`,
              value: formatMetric(stressSummary.cost),
            },
          ]}
        />
        <Text size="small" tone="muted">
          {flip
            ? 'Estimated flip profit divided by modeled project cost.'
            : 'Annual net operating income divided by modeled initial investment.'}
        </Text>
        <Text size="small">
          Change from Base · Cost {costChange} · Return {returnChange}
        </Text>
      </Panel>

      <DealBreakdown evaluation={evaluation} assumptions={assumptions} />
      <DealSensitivity
        listing={listing}
        strategy={strategy}
        assumptions={assumptions}
      />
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
