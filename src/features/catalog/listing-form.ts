import type { CatalogEntry } from '@/domain/properties/catalog-contract';
import {
  listingDraftSchema,
  type ListingDraft,
} from '@/domain/properties/listing-fields';
import { normalizeCatalog } from '@/domain/properties/normalize-catalog';

export const fieldGroups = [
  {
    label: 'Listing details',
    fields: [
      { key: 'address', label: 'Street address' },
      { key: 'city', label: 'City' },
      { key: 'state', label: 'State' },
      { key: 'zip', label: 'ZIP code' },
      { key: 'status', label: 'Listing status' },
      { key: 'source', label: 'Source' },
      { key: 'days_listed', label: 'Days listed', numeric: true },
    ],
  },
  {
    label: 'Property facts',
    fields: [
      { key: 'property_type', label: 'Property type' },
      { key: 'beds', label: 'Beds', numeric: true },
      { key: 'baths', label: 'Baths', numeric: true },
      { key: 'sqft', label: 'Living area (sq ft)', numeric: true },
      { key: 'year_built', label: 'Year built', numeric: true },
      { key: 'lot_sqft', label: 'Lot area (sq ft)', numeric: true },
    ],
  },
  {
    label: 'Financial estimates',
    fields: [
      { key: 'list_price', label: 'Asking price (USD)', numeric: true },
      { key: 'arv_estimate', label: 'Resale estimate (USD)', numeric: true },
      { key: 'repair_estimate', label: 'Repair estimate (USD)', numeric: true },
      {
        key: 'rent_estimate_monthly',
        label: 'Monthly rent estimate (USD)',
        numeric: true,
      },
    ],
  },
] as const satisfies readonly {
  label: string;
  fields: readonly { key: keyof ListingDraft; label: string; numeric?: true }[];
}[];

export const listingFormFields = fieldGroups.flatMap((group) => [
  ...group.fields,
]);
export type FormFieldKey = (typeof listingFormFields)[number]['key'];
export type FormDraft = Partial<Record<FormFieldKey, string>>;

/** Converts source fields to editable text without losing leading zeroes, signed values, or blanks. */
export function toFormDraft(entry?: CatalogEntry): FormDraft {
  if (!entry) return { status: 'New' };

  return Object.fromEntries(
    listingFormFields.map(({ key }) => {
      const value = entry.fields[key];
      return [
        key,
        typeof value === 'string' || typeof value === 'number'
          ? String(value)
          : '',
      ];
    }),
  );
}

/** Converts decimal form text to numbers before Zod validation, keeping cleared fields unavailable. */
export function parseForm(draft: FormDraft): {
  fields: ListingDraft | null;
  errors: FormDraft;
} {
  const fields = Object.fromEntries(
    listingFormFields.map((field) => {
      const value = draft[field.key]?.trim() ?? '';
      if (value === '') return [field.key, field.key === 'address' ? '' : null];
      if (!('numeric' in field)) return [field.key, value];

      const number = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(value)
        ? Number(value)
        : NaN;
      return [field.key, number];
    }),
  );

  const result = listingDraftSchema.safeParse(fields);
  if (!result.success) {
    const errors: FormDraft = {};
    for (const issue of result.error.issues) {
      const field = listingFormFields.find(({ key }) => key === issue.path[0]);
      if (!field || errors[field.key]) continue;

      errors[field.key] =
        field.key === 'address' && !draft.address?.trim()
          ? 'Enter a street address.'
          : issue.code === 'invalid_type' && 'numeric' in field
            ? 'Enter a number.'
            : issue.message;
    }
    return { fields: null, errors } as const;
  }

  return { fields: result.data, errors: {} } as const;
}

/** Merges untouched form fields from the latest saved revision and identifies overlapping edits. */
export function reconcileDraft(
  original: FormDraft,
  draft: FormDraft,
  current: CatalogEntry,
) {
  const latest = toFormDraft(current);
  const merged: FormDraft = {};
  const changes = listingFormFields.flatMap(({ key, label }) => {
    const start = original[key] ?? '';
    const local = draft[key] ?? '';
    const published = latest[key] ?? '';
    const edited = local !== start;
    merged[key] = edited ? local : published;

    return published === start
      ? []
      : [{ label, local, published, overlap: edited && published !== local }];
  });
  return { latest, merged, changes };
}

/** Normalizes the preview with the local catalog to surface status and address issues. */
export function buildListingPreview(
  fields: ListingDraft,
  entries: readonly CatalogEntry[],
  id?: string,
) {
  const usedIds = new Set(entries.map((entry) => entry.id));
  let previewId = id ?? ':preview';
  while (id === undefined && usedIds.has(previewId)) previewId += ':draft';
  const otherRows = entries
    .filter((entry) => entry.id !== id)
    .map((entry) => ({
      ...entry.fields,
      id: entry.id,
    }));
  const result = normalizeCatalog([...otherRows, { ...fields, id: previewId }]);
  const preview = result.listings.find((listing) => listing.id === previewId);
  const duplicate = result.diagnostics.find(
    (issue) =>
      issue.code === 'possible-duplicate-address' &&
      issue.listingId === previewId,
  );

  return {
    status: preview?.status,
    duplicate:
      duplicate?.code === 'possible-duplicate-address'
        ? duplicate.matchingListingId
        : undefined,
  };
}
