import { z } from 'zod';
import { savedSearchSchema, searchAlertSchema } from '../search/saved-search';

export const sampleWorkspaceId = 'sample';

const catalogEntrySchema = z.object({
  id: z.string().min(1),
  revision: z.int().nonnegative(),
  fields: z.record(z.string(), z.unknown()),
});

/** Upgrades pre-search workspaces on read while preserving all catalog IDs and revisions. */
export const workspaceSchema = z
  .object({
    id: z.string().min(1),
    revision: z.int().nonnegative(),
    version: z.int().nonnegative().optional(),
    entries: z.array(catalogEntrySchema),
    searches: z.array(savedSearchSchema).default([]),
    alerts: z.array(searchAlertSchema).default([]),
  })
  .transform((workspace) => ({
    ...workspace,
    version: workspace.version ?? workspace.revision,
  }));

export type CatalogEntry = z.infer<typeof catalogEntrySchema>;
export type Workspace = z.infer<typeof workspaceSchema>;
