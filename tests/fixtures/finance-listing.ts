import type { Listing } from '@/domain/properties/listing';

export const workedListing: Listing = {
  id: 'worked',
  address: '1 Example St',
  city: null,
  state: null,
  zip: null,

  propertyType: null,
  beds: null,
  baths: null,
  areaSqft: null,
  yearBuilt: null,
  lotAreaSqft: null,

  askingPriceUsd: { value: 100_000, reason: null },
  arvEstimateUsd: { value: 180_000, reason: null },
  repairEstimateUsd: { value: 20_000, reason: null },
  monthlyRentEstimateUsd: { value: 1_500, reason: null },

  daysListed: null,
  status: { kind: 'known', label: 'Active' },
  source: 'Worked example',
};
