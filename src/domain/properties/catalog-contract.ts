import { z } from 'zod';

export const sampleWorkspaceId = 'sample';

const catalogEntrySchema = z.object({
  id: z.string().min(1),
  revision: z.int().nonnegative(),
  fields: z.record(z.string(), z.unknown()),
});

export const workspaceSchema = z.object({
  id: z.string().min(1),
  revision: z.int().nonnegative(),
  entries: z.array(catalogEntrySchema),
});

export type CatalogEntry = z.infer<typeof catalogEntrySchema>;
export type Workspace = z.infer<typeof workspaceSchema>;
