import { useState } from 'react';
import { useLocation, useParams, useSearchParams } from 'react-router';
import { z } from 'zod';
import { Stack } from '@/components/layout/Stack';
import { FactGrid } from '@/components/ui/FactGrid';
import { Disclosure } from '@/components/ui/Disclosure';
import { Modal } from '@/components/ui/Modal';
import { PageIntro } from '@/components/ui/PageIntro';
import { SheetHeader } from '@/components/ui/SheetHeader';
import { SectionHeading, Text } from '@/components/ui/Text';
import { TextLink } from '@/components/ui/TextLink';
import { evaluateDeal } from '@/domain/finance/evaluate-deal';
import type { Listing } from '@/domain/properties/listing';
import {
  screeningSettingsSchema,
  type ScreeningSettings,
} from '@/domain/search/search-criteria';
import { StrategySelect } from '@/features/deals/StrategySelect';
import { readStrategy } from '@/features/deals/strategy-query';
import { ScreeningControls } from '@/features/assumptions/ScreeningControls';
import {
  comparisonScenario,
  scenarioLabels,
} from '@/features/assumptions/scenarios';
import { ShortlistFeedback } from '@/features/shortlist/ShortlistFeedback';
import { DealBreakdown } from './DealBreakdown';
import { DealDashboard } from './DealDashboard';
import { DealHeaderActions, DealHeaderMetadata } from './DealHeaderActions';
import { DealReview } from './DealReview';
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

/** Shares one deal view across the route-backed popup and standalone listing page. */
export function PropertyDetailPage({
  listings,
  catalogRevision,
  onClose,
}: {
  listings: readonly Listing[];
  catalogRevision?: number;
  onClose?: () => void;
}) {
  const { id } = useParams();
  const [params, setParams] = useSearchParams();
  const location = useLocation();
  const context = browseContext.safeParse(location.state).data;
  const saved = searchContext.safeParse(location.state).data;
  const preferredStrategy = useScreening((state) => state.preferredStrategy);
  const preferStrategy = useScreening((state) => state.preferStrategy);
  const liveAssumptions = useScreening((state) => state.assumptions);
  const liveScenario = useScreening((state) => state.scenario);
  const [draftSettings, setDraftSettings] = useState<ScreeningSettings>();
  const assumptions =
    saved?.searchScreening.assumptions ??
    draftSettings?.assumptions ??
    liveAssumptions;
  const scenario =
    saved?.searchScreening.scenario ?? draftSettings?.scenario ?? liveScenario;
  const strategy = readStrategy(params, preferredStrategy);
  const listing = listings.find((item) => item.id === id);

  const backSearch = context?.browseSearch ?? `?strategy=${strategy}`;
  const back = saved?.fromAlerts ? (
    <TextLink to="/alerts">Back to alerts</TextLink>
  ) : (
    <TextLink to={{ pathname: '/', search: backSearch }}>
      Back to Browse
    </TextLink>
  );

  if (!listing) {
    if (onClose)
      return (
        <Modal variant="sheet" title="Property not found" onDismiss={onClose}>
          <Text>This listing is unavailable in the current catalog.</Text>
        </Modal>
      );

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
  const repairs = evaluateDeal(
    listing,
    strategy,
    assumptions,
    'repairs-plus-20',
  );
  const downside = evaluateDeal(listing, strategy, assumptions, 'downside');
  const stress = stressScenario === 'repairs-plus-20' ? repairs : downside;
  const evaluation = scenario === 'base' ? base : stress;
  const rank =
    context?.strategy === strategy &&
    context.catalogRevision === catalogRevision &&
    context.scenario === scenario &&
    context.assumptionsKey === JSON.stringify(assumptions)
      ? context.rank
      : null;
  const metadata = <DealHeaderMetadata listing={listing} />;
  const actions = <DealHeaderActions listing={listing} strategy={strategy} />;

  const detail = (
    <Stack gap="roomy">
      <DealDashboard
        listing={listing}
        assumptions={assumptions}
        active={evaluation}
        evaluations={[base, repairs, downside]}
        strategyControl={
          saved ? (
            <Text size="small" tone="muted">
              Saved search settings · {strategy === 'flip' ? 'Flip' : 'Hold'} ·{' '}
              {scenarioLabels[scenario]}
            </Text>
          ) : (
            <StrategySelect
              compact
              strategy={strategy}
              onChange={(next) => {
                setParams(
                  { strategy: next },
                  { replace: true, state: location.state },
                );
                if (!onClose) preferStrategy(next);
              }}
            />
          )
        }
      />
      <DealReview listing={listing} base={base} stress={stress} rank={rank} />
      <Disclosure title="Cost and return breakdown">
        <DealBreakdown evaluation={evaluation} assumptions={assumptions} />
      </Disclosure>
      <Disclosure title="Property facts">
        <PropertyFacts listing={listing} />
      </Disclosure>
      {!saved && (
        <Disclosure title="Scenario and assumptions">
          <ScreeningControls
            strategy={strategy}
            draft={
              onClose
                ? {
                    settings: { assumptions, scenario },
                    onChange: setDraftSettings,
                    description: 'Changes apply to this listing popup.',
                  }
                : undefined
            }
          />
        </Disclosure>
      )}
    </Stack>
  );

  return onClose ? (
    <Modal
      variant="sheet"
      title={listing.address}
      metadata={metadata}
      actions={actions}
      onDismiss={onClose}
    >
      <ShortlistFeedback />
      {detail}
    </Modal>
  ) : (
    <Stack gap="roomy">
      <SheetHeader
        title={listing.address}
        metadata={metadata}
        actions={actions}
      />
      {detail}
      {back}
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
