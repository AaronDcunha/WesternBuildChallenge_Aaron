import { z } from 'zod';
import { evaluateDeal } from '../finance/evaluate-deal';
import type { Listing } from '../properties/listing';
import {
  failedCriterion,
  matchFailureSchema,
  searchSnapshotSchema,
} from './search-criteria';

export const searchNameLimit = 80;
export const searchNameSchema = z
  .string()
  .trim()
  .min(1, 'Enter a name for this search.')
  .max(searchNameLimit);

export const savedSearchSchema = z.object({
  id: z.uuid(),
  revision: z.int().positive(),
  name: searchNameSchema,
  alertsEnabled: z.boolean(),
  snapshot: searchSnapshotSchema,
});

export const searchAlertSchema = z.object({
  id: z.string(),
  listingId: z.string(),
  listingAddress: z.string(),
  listingRevision: z.int().positive(),
  searchId: z.uuid(),
  searchName: searchNameSchema,
  snapshot: searchSnapshotSchema,
  reason: z.union([matchFailureSchema, z.literal('new')]),
  createdAt: z.int().nonnegative().max(8_640_000_000_000_000),
  read: z.boolean(),
});

export type SavedSearch = z.infer<typeof savedSearchSchema>;
export type SearchAlert = z.infer<typeof searchAlertSchema>;

interface ListingChange {
  before?: Listing;
  after: Listing;
  revision: number;
}

/** Finds newly matching listings using each enabled search's saved settings and deduplicates revision replays. */
export function detectSearchAlerts(
  searches: readonly SavedSearch[],
  changes: readonly ListingChange[],
  existing: readonly SearchAlert[],
  createdAt: number,
): SearchAlert[] {
  const seen = new Set(existing.map(({ id }) => id));
  const alerts: SearchAlert[] = [];

  for (const search of searches) {
    if (!search.alertsEnabled) continue;

    const { query, scenario, assumptions } = search.snapshot;
    const check = (listing: Listing) =>
      failedCriterion(
        {
          listing,
          evaluation: evaluateDeal(
            listing,
            query.strategy,
            assumptions,
            scenario,
          ),
        },
        query,
      );

    for (const { before, after, revision } of changes) {
      const id = JSON.stringify([search.id, after.id, revision]);
      if (seen.has(id) || check(after) !== null) continue;

      const reason = before ? check(before) : 'new';
      if (reason === null) continue;

      seen.add(id);
      alerts.push({
        id,
        listingId: after.id,
        listingAddress: after.address,
        listingRevision: revision,
        searchId: search.id,
        searchName: search.name,
        snapshot: search.snapshot,
        reason,
        createdAt,
        read: false,
      });
    }
  }

  return alerts;
}
