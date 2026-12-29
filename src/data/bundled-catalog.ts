import listings from '../../data/properties.json';
import type { ListingCatalog } from '@/domain/properties/listing';
import { normalizeCatalog } from '@/domain/properties/normalize-catalog';

/** Validates the bundled JSON and returns its normalized listings and source-row diagnostics. */
export function loadBundledCatalog(): ListingCatalog {
  return normalizeCatalog(listings);
}
