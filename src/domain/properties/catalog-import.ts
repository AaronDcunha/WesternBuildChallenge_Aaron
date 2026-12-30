import { z } from 'zod';
import type { CatalogEntry } from './catalog-contract';
import { listingFields } from './listing-fields';
import { normalizeCatalog } from './normalize-catalog';

const sourceRow = z.record(z.string(), z.unknown());
const fields = Object.keys(listingFields);
const numericFields = new Set([
  'beds',
  'baths',
  'sqft',
  'year_built',
  'lot_sqft',
  'list_price',
  'arv_estimate',
  'repair_estimate',
  'rent_estimate_monthly',
  'days_listed',
]);
export const maxCatalogFileBytes = 5 * 1024 * 1024;

export type CatalogImportMode = 'replace' | 'skip' | 'update';

export interface CatalogImportPlan {
  mode: CatalogImportMode;
  entries: CatalogEntry[];
  usable: number;
  skipped: number;
  skippedMatches: number;
  added: number;
  updated: number;
}

/** Parses CSV rows with quoted commas, escaped quotes, and multiline cells. */
function csvRows(input: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let state: 'start' | 'text' | 'quoted' | 'closed' = 'start';

  function endCell() {
    row.push(cell);
    cell = '';
    state = 'start';
  }

  for (let index = 0; index < input.length; index += 1) {
    const character = input.charAt(index);
    if (state === 'quoted') {
      if (character === '"' && input[index + 1] === '"') {
        cell += '"';
        index += 1;
      } else if (character === '"') {
        state = 'closed';
      } else {
        cell += character;
      }
      continue;
    }

    if (character === ',') {
      endCell();
    } else if (character === '\n' || character === '\r') {
      endCell();
      rows.push(row);
      row = [];
      if (character === '\r' && input[index + 1] === '\n') index += 1;
    } else if (character === '"' && state === 'start') {
      state = 'quoted';
    } else if (character === '"' || state === 'closed') {
      throw new Error('The CSV contains an invalid quoted field.');
    } else {
      cell += character;
      state = 'text';
    }
  }

  if (state === 'quoted')
    throw new Error('The CSV contains an unclosed quoted field.');
  endCell();
  rows.push(row);
  return rows.filter((cells) => cells.some((value) => value.trim() !== ''));
}

/** Maps feed columns to source fields, converting numeric cells without coercing ZIP codes or blanks. */
function readCsv(input: string) {
  const [header, ...rows] = csvRows(input);
  const keys = header?.map((key) => key.trim().toLowerCase());
  if (
    !keys?.includes('id') ||
    !keys.includes('address') ||
    keys.includes('') ||
    new Set(keys).size !== keys.length
  ) {
    throw new Error(
      'The CSV needs unique column names, including id and address.',
    );
  }

  return rows.map((row, index) => {
    if (row.length !== keys.length)
      throw new Error(
        `CSV record ${index + 2} has the wrong number of fields.`,
      );

    return Object.fromEntries(
      keys.map((key, position) => {
        const cell = row[position]?.trim() ?? '';
        const decimal = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i;
        const number = Number(cell);
        return [
          key,
          numericFields.has(key) &&
          decimal.test(cell) &&
          Number.isFinite(number)
            ? number
            : cell,
        ];
      }),
    );
  });
}

/** Retains only accepted identities and recognized fields, preserving unavailable-input reasons. */
export function prepareCatalog(input: unknown) {
  const catalog = normalizeCatalog(input);
  const accepted = new Set(catalog.listings.map(({ id }) => id));
  const entries: CatalogEntry[] = [];
  const rows: readonly unknown[] = Array.isArray(input) ? input : [];

  for (const row of rows) {
    const parsed = sourceRow.safeParse(row);
    if (!parsed.success || typeof parsed.data.id !== 'string') continue;

    const id = parsed.data.id.trim();
    if (!accepted.delete(id)) continue;
    const values = Object.fromEntries(
      fields
        .filter((key) => Object.hasOwn(parsed.data, key))
        .map((key) => [key, parsed.data[key]]),
    );
    entries.push({ id, revision: 0, fields: values });
  }

  return {
    entries,
    diagnostics: catalog.diagnostics,
    skipped: rows.length - entries.length,
  };
}

/** Reads a selected JSON or CSV file into raw rows for the chosen import mode. */
export function readCatalogFile(
  name: string,
  text: string,
): readonly unknown[] {
  const input = text.replace(/^\uFEFF/, '');
  if (/\.csv$/i.test(name)) return readCsv(input);
  if (!/\.json$/i.test(name))
    throw new Error('Choose a JSON or CSV catalog file.');

  let records: unknown;
  try {
    records = JSON.parse(input);
  } catch {
    throw new Error('This file contains invalid JSON.');
  }
  if (!Array.isArray(records))
    throw new Error('The JSON file must contain an array of listings.');

  return records;
}

/** Gives matching add-on rows a usable address for B1 validation, even when the row is a partial update. */
function withExistingAddress(
  row: unknown,
  existing: ReadonlyMap<string, CatalogEntry>,
) {
  const parsed = sourceRow.safeParse(row);
  if (!parsed.success || typeof parsed.data.id !== 'string') return row;

  const address = existing.get(parsed.data.id.trim())?.fields.address;
  return typeof address === 'string' &&
    !listingFields.address.safeParse(parsed.data.address).success
    ? { ...parsed.data, address }
    : row;
}

/** Copies only valid supplied changes. Omitted, blank, and invalid cells leave existing values intact. */
function updatedFields(
  current: CatalogEntry['fields'],
  incoming: CatalogEntry['fields'],
) {
  const changes = Object.entries(listingFields).flatMap(([key, schema]) => {
    const value = schema.safeParse(incoming[key]);
    if (!value.success) return [];

    const previous = schema.safeParse(current[key]);
    return previous.success && previous.data === value.data
      ? []
      : [[key, value.data] as const];
  });

  return changes.length
    ? { ...current, ...Object.fromEntries(changes) }
    : current;
}

/** Plans a replacement or an ID-based merge without mutating the active catalog. */
export function planCatalogImport(
  rows: readonly unknown[],
  current: readonly CatalogEntry[],
  mode: CatalogImportMode,
): CatalogImportPlan {
  const existing = new Map(current.map((entry) => [entry.id, entry]));
  const input =
    mode === 'replace'
      ? rows
      : rows.map((row) => withExistingAddress(row, existing));
  const { entries, skipped } = prepareCatalog(input);
  const plan: CatalogImportPlan = {
    mode,
    entries: [],
    usable: entries.length,
    skipped,
    skippedMatches: 0,
    added: 0,
    updated: 0,
  };

  for (const entry of entries) {
    const previous = mode === 'replace' ? undefined : existing.get(entry.id);
    if (!previous) {
      plan.entries.push(entry);
      plan.added += 1;
      continue;
    }

    const fields =
      mode === 'update'
        ? updatedFields(previous.fields, entry.fields)
        : previous.fields;
    if (fields === previous.fields) {
      plan.skippedMatches += 1;
    } else {
      plan.entries.push({ ...previous, fields });
      plan.updated += 1;
    }
  }

  return plan;
}
