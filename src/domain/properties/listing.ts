export type FieldIssue = 'missing' | 'invalid';

/** A USD input and its availability. A present repair estimate can be zero. */
export type ListingAmount =
  | { readonly value: number; readonly reason: null }
  | { readonly value: null; readonly reason: FieldIssue };

export type ListingStatus =
  | { readonly kind: 'known'; readonly label: 'Active' | 'New' | 'Pending' }
  | { readonly kind: 'unknown'; readonly label: string };

export interface Listing {
  readonly id: string;
  readonly address: string;
  readonly city: string | null;
  readonly state: string | null;
  readonly zip: string | null;

  readonly propertyType: string | null;
  readonly beds: number | null;
  readonly baths: number | null;
  readonly areaSqft: number | null;
  readonly yearBuilt: number | null;
  readonly lotAreaSqft: number | null;

  readonly askingPriceUsd: ListingAmount;
  readonly arvEstimateUsd: ListingAmount;
  readonly repairEstimateUsd: ListingAmount;
  readonly monthlyRentEstimateUsd: ListingAmount;

  readonly daysListed: number | null;
  readonly status: ListingStatus | null;
  readonly source: string | null;
}

interface RowLocation {
  /** One-based position in the submitted batch. */
  readonly row: number;
  readonly listingId: string | null;
}

export type CatalogDiagnostic =
  | { readonly code: 'invalid-batch' | 'empty-batch' }
  | ({
      readonly code: 'invalid-record' | 'duplicate-id' | 'conflicting-id';
    } & RowLocation)
  | ({
      readonly code: 'missing-field' | 'invalid-field';
      readonly field: keyof Listing;
    } & RowLocation)
  | ({ readonly code: 'unknown-status'; readonly label: string } & RowLocation)
  | ({
      readonly code: 'possible-duplicate-address';
      readonly matchingListingId: string;
    } & RowLocation);

export interface ListingCatalog {
  readonly listings: readonly Listing[];
  readonly diagnostics: readonly CatalogDiagnostic[];
}
