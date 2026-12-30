import { z } from 'zod';
import { catalogConfig } from '../marketplace-config';

const text = z.string().trim().min(1);
const money = z.number().positive().max(catalogConfig.maxListingAmountUsd);
const positiveInteger = z.int().positive();
const count = z.int().nonnegative().transform(canonicalizeZero);

/** Normalizes signed zero before comparing or storing inputs. */
function canonicalizeZero(value: number): number {
  return value === 0 ? 0 : value;
}

export const listingFields = {
  address: text,
  city: text,
  state: text.regex(/^[a-z]{2}$/i).toUpperCase(),
  zip: text.regex(/^\d{5}(?:-\d{4})?$/),
  property_type: text,
  beds: count,
  baths: z
    .number()
    .nonnegative()
    .max(catalogConfig.maxBathCount)
    .transform(canonicalizeZero),
  sqft: positiveInteger,
  year_built: z
    .int()
    .min(catalogConfig.yearBuilt.min)
    .max(catalogConfig.yearBuilt.max),
  lot_sqft: positiveInteger,
  list_price: money,
  arv_estimate: money,
  repair_estimate: z
    .number()
    .nonnegative()
    .max(catalogConfig.maxListingAmountUsd)
    .transform(canonicalizeZero),
  rent_estimate_monthly: money,
  days_listed: count,
  status: text,
  source: text,
} as const;

export const listingIdSchema = text;

/** Admin writes allow unavailable fields. Supplied values must meet the same bounds as the feed. */
export const listingDraftSchema = z.strictObject({
  address: listingFields.address.max(300),
  city: listingFields.city.max(120).nullish(),
  state: listingFields.state.nullish(),
  zip: listingFields.zip.nullish(),
  property_type: listingFields.property_type.max(120).nullish(),
  beds: listingFields.beds.nullish(),
  baths: listingFields.baths.nullish(),
  sqft: listingFields.sqft.nullish(),
  year_built: listingFields.year_built.nullish(),
  lot_sqft: listingFields.lot_sqft.nullish(),
  list_price: listingFields.list_price.nullish(),
  arv_estimate: listingFields.arv_estimate.nullish(),
  repair_estimate: listingFields.repair_estimate.nullish(),
  rent_estimate_monthly: listingFields.rent_estimate_monthly.nullish(),
  days_listed: listingFields.days_listed.nullish(),
  status: listingFields.status.max(80).nullish(),
  source: listingFields.source.max(120).nullish(),
});

export type ListingDraft = z.output<typeof listingDraftSchema>;
