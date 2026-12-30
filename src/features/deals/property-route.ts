import { z } from 'zod';

/** Validates that a property overlay has a supported in-app page to return to. */
export const propertyBackgroundSchema = z.object({
  pathname: z.enum(['/', '/shortlist', '/alerts', '/catalog']),
  search: z.string(),
  hash: z.string(),
  key: z.string(),
  state: z.unknown(),
});

export const propertyRouteStateSchema = z.object({
  propertyBackground: propertyBackgroundSchema,
});
