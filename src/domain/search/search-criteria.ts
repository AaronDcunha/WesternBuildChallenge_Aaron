import { z } from 'zod';
import { financeAssumptionsSchema } from '../finance/assumptions';
import { dealSummary, type evaluateDeal } from '../finance/evaluate-deal';
import type { Listing } from '../properties/listing';

export const browseColumns = z.enum([
  'askingPrice',
  'modeledCost',
  'income',
  'rent',
  'return',
]);
export const statusModes = z.enum(['eligible', 'all', 'pending']);
export const scenarioSchema = z.enum(['base', 'repairs-plus-20', 'downside']);

const sortSchema = z.object({
  column: browseColumns,
  direction: z.enum(['asc', 'desc']),
});

const browseQuerySchema = z
  .object({
    strategy: z.enum(['flip', 'hold']),
    search: z.string(),
    cities: z.array(z.string()),
    propertyTypes: z.array(z.string()),
    status: statusModes,
    maxModeledCost: z.number().nonnegative().nullable(),
    minReturn: z.number().nullable(),
    sort: sortSchema.nullable(),
  })
  .refine(
    ({ strategy, sort }) => strategy === 'hold' || sort?.column !== 'rent',
  );

export const screeningSettingsSchema = z.object({
  scenario: scenarioSchema,
  assumptions: financeAssumptionsSchema,
});

export const searchSnapshotSchema = screeningSettingsSchema.extend({
  query: browseQuerySchema,
});

export type BrowseQuery = z.infer<typeof browseQuerySchema>;
export type BrowseColumn = z.infer<typeof browseColumns>;
export type BrowseSort = z.infer<typeof sortSchema>;
export type SearchSnapshot = z.infer<typeof searchSnapshotSchema>;
export type ScreeningSettings = z.infer<typeof screeningSettingsSchema>;

export const matchFailureSchema = z.enum([
  'status',
  'city',
  'propertyType',
  'search',
  'cost',
  'return',
]);

/** Returns the first failed criterion in Browse order, or null when the listing matches. */
export function failedCriterion(
  {
    listing,
    evaluation,
  }: { listing: Listing; evaluation: ReturnType<typeof evaluateDeal> },
  query: BrowseQuery,
): z.infer<typeof matchFailureSchema> | null {
  const status = listing.status?.label;
  if (
    (query.status === 'eligible' && status !== 'Active' && status !== 'New') ||
    (query.status === 'pending' && status !== 'Pending')
  )
    return 'status';
  if (query.cities.length && !query.cities.includes(listing.city ?? ''))
    return 'city';
  if (
    query.propertyTypes.length &&
    !query.propertyTypes.includes(listing.propertyType ?? '')
  )
    return 'propertyType';

  const searchable = [listing.address, listing.city, listing.state, listing.zip]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
  const terms = query.search.trim().toLowerCase().split(/\s+/);
  if (!terms.every((term) => searchable.includes(term))) return 'search';

  const { cost, returnRate } = dealSummary(evaluation);
  if (
    query.maxModeledCost !== null &&
    (cost.value === null || cost.value > query.maxModeledCost)
  )
    return 'cost';
  if (
    query.minReturn !== null &&
    (returnRate.value === null || returnRate.value < query.minReturn)
  )
    return 'return';

  return null;
}

/** Normalizes cosmetic differences before saving or comparing a snapshot. */
export function normalizeSearch(snapshot: SearchSnapshot): SearchSnapshot {
  const { query } = snapshot;
  return {
    ...snapshot,
    query: {
      ...query,
      search: query.search.trim().replace(/\s+/g, ' '),
      cities: [...new Set(query.cities)].sort(),
      propertyTypes: [...new Set(query.propertyTypes)].sort(),
    },
  };
}
