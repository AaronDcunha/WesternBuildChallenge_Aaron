import { z } from 'zod';
import { catalogConfig } from '../marketplace-config';
import type {
  CatalogDiagnostic,
  FieldIssue,
  Listing,
  ListingCatalog,
  ListingStatus,
} from './listing';

type ParsedField<T> =
  | { readonly value: T; readonly reason: null }
  | { readonly value: null; readonly reason: FieldIssue };

interface ParsedRow {
  readonly id: string | null;
  readonly row: number;
  readonly listing: Listing | null;
  readonly diagnostics: readonly CatalogDiagnostic[];
}

const nonemptyText = z.string().trim().min(1);
const stateCode = nonemptyText.regex(/^[a-z]{2}$/i).toUpperCase();
const zipCode = nonemptyText.regex(/^\d{5}(?:-\d{4})?$/);

const positiveAmountUsd = z
  .number()
  .positive()
  .max(catalogConfig.maxListingAmountUsd);
const repairAmountUsd = z
  .number()
  .nonnegative()
  .max(catalogConfig.maxListingAmountUsd)
  .transform(canonicalizeZero);

const bathCount = z
  .number()
  .nonnegative()
  .max(catalogConfig.maxBathCount)
  .transform(canonicalizeZero);
const positiveInteger = z.int().positive();
const nonnegativeInteger = z.int().nonnegative().transform(canonicalizeZero);
const year = z
  .int()
  .min(catalogConfig.yearBuilt.min)
  .max(catalogConfig.yearBuilt.max);

/** Normalizes signed zero for amounts and counts before duplicate checks and display. */
function canonicalizeZero(value: number): number {
  return value === 0 ? 0 : value;
}

/** Narrows raw input to a plain field object, including null-prototype objects. */
function isRecord(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false;
  }

  const prototype: unknown = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

/** Canonicalizes known feed labels case-insensitively and preserves unfamiliar labels as unknown. */
function listingStatus(label: string): ListingStatus {
  switch (label.toLowerCase()) {
    case 'active':
      return { kind: 'known', label: 'Active' };
    case 'new':
      return { kind: 'known', label: 'New' };
    case 'pending':
      return { kind: 'known', label: 'Pending' };
    default:
      return { kind: 'unknown', label };
  }
}

/**
 * Validates one raw record at the supplied one-based row number.
 * Returns the normalized listing or a null listing with diagnostics when the
 * record lacks usable identity. Retains any readable ID for conflict checks.
 */
function parseRow(input: unknown, row: number): ParsedRow {
  if (!isRecord(input)) {
    return {
      id: null,
      row,
      listing: null,
      diagnostics: [{ code: 'invalid-record', row, listingId: null }],
    };
  }

  const fields = input;
  let id: string | null = null;
  const diagnostics: CatalogDiagnostic[] = [];

  /**
   * Parses a source key with the supplied Zod schema. Returns a value or an
   * unavailable result and records a missing/invalid diagnostic so one bad
   * optional field leaves the rest of the row usable.
   */
  function read<T>(
    key: string,
    field: keyof Listing,
    schema: z.ZodType<T>,
  ): ParsedField<T> {
    const raw = fields[key];
    const result = schema.safeParse(raw);

    if (result.success) {
      return { value: result.data, reason: null };
    }

    const missing =
      raw === undefined ||
      raw === null ||
      (typeof raw === 'string' && raw.trim() === '');

    diagnostics.push({
      code: missing ? 'missing-field' : 'invalid-field',
      field,
      row,
      listingId: id,
    });

    return { value: null, reason: missing ? 'missing' : 'invalid' };
  }

  id = read('id', 'id', nonemptyText).value;
  const address = read('address', 'address', nonemptyText).value;

  if (id === null || address === null) {
    return { id, row, listing: null, diagnostics };
  }

  const statusLabel = read('status', 'status', nonemptyText).value;
  const status = statusLabel === null ? null : listingStatus(statusLabel);

  if (status?.kind === 'unknown') {
    diagnostics.push({
      code: 'unknown-status',
      label: status.label,
      row,
      listingId: id,
    });
  }

  const listing: Listing = {
    id,
    address,
    city: read('city', 'city', nonemptyText).value,
    state: read('state', 'state', stateCode).value,
    zip: read('zip', 'zip', zipCode).value,

    propertyType: read('property_type', 'propertyType', nonemptyText).value,
    beds: read('beds', 'beds', nonnegativeInteger).value,
    baths: read('baths', 'baths', bathCount).value,
    areaSqft: read('sqft', 'areaSqft', positiveInteger).value,
    yearBuilt: read('year_built', 'yearBuilt', year).value,
    lotAreaSqft: read('lot_sqft', 'lotAreaSqft', positiveInteger).value,

    askingPriceUsd: read('list_price', 'askingPriceUsd', positiveAmountUsd),
    arvEstimateUsd: read('arv_estimate', 'arvEstimateUsd', positiveAmountUsd),
    repairEstimateUsd: read(
      'repair_estimate',
      'repairEstimateUsd',
      repairAmountUsd,
    ),
    monthlyRentEstimateUsd: read(
      'rent_estimate_monthly',
      'monthlyRentEstimateUsd',
      positiveAmountUsd,
    ),

    daysListed: read('days_listed', 'daysListed', nonnegativeInteger).value,
    status,
    source: read('source', 'source', nonemptyText).value,
  };

  return { id, row, listing, diagnostics };
}

/**
 * Returns an advisory duplicate key using street, city, and state while
 * preserving unit text. Returns null if the listing has no usable market.
 */
function addressKey(listing: Listing): string | null {
  if (listing.city === null || listing.state === null) {
    return null;
  }

  return JSON.stringify(
    [listing.address, listing.city, listing.state].map((part) =>
      part.toLowerCase().replace(/\s+/g, ' '),
    ),
  );
}

/**
 * Serializes the normalized listing and its field issues for same-ID
 * comparison. Omits source row numbers so equivalent repeats compare equally.
 */
function rowSignature(parsed: ParsedRow): string {
  return JSON.stringify([
    parsed.listing,
    parsed.diagnostics.map((issue) => [
      issue.code,
      'field' in issue ? issue.field : null,
    ]),
  ]);
}

/**
 * Accepts a raw listing batch and returns accepted listings in source order
 * plus diagnostics. An empty or malformed batch returns no listings.
 * Duplicate IDs collapse only when normalized data and field issues agree.
 * Any conflict quarantines the ID, even if another row was usable on its own.
 */
export function normalizeCatalog(input: unknown): ListingCatalog {
  if (!Array.isArray(input)) {
    return { listings: [], diagnostics: [{ code: 'invalid-batch' }] };
  }
  if (input.length === 0) {
    return { listings: [], diagnostics: [{ code: 'empty-batch' }] };
  }

  const rows: readonly unknown[] = input;
  const diagnostics: CatalogDiagnostic[] = [];
  const rowsById = new Map<string, [ParsedRow, ...ParsedRow[]]>();

  for (const [index, item] of rows.entries()) {
    const parsed = parseRow(item, index + 1);
    diagnostics.push(...parsed.diagnostics);

    if (parsed.id === null) {
      continue;
    }

    const matches = rowsById.get(parsed.id);
    if (matches) {
      matches.push(parsed);
    } else {
      rowsById.set(parsed.id, [parsed]);
    }
  }

  const listings: Listing[] = [];
  const idsByAddress = new Map<string, string>();

  for (const [id, [first, ...others]] of rowsById) {
    const signature = rowSignature(first);
    const hasConflict = others.some(
      (other) =>
        first.listing === null ||
        other.listing === null ||
        rowSignature(other) !== signature,
    );

    if (hasConflict) {
      for (const { row } of [first, ...others]) {
        diagnostics.push({ code: 'conflicting-id', row, listingId: id });
      }

      continue;
    }

    if (first.listing === null) continue;

    for (const { row } of others) {
      diagnostics.push({ code: 'duplicate-id', row, listingId: id });
    }

    const key = addressKey(first.listing);

    if (key !== null) {
      const matchingListingId = idsByAddress.get(key);

      if (matchingListingId !== undefined) {
        diagnostics.push({
          code: 'possible-duplicate-address',
          row: first.row,
          listingId: id,
          matchingListingId,
        });
      } else {
        idsByAddress.set(key, id);
      }
    }

    listings.push(first.listing);
  }

  return { listings, diagnostics };
}
