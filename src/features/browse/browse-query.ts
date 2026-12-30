import { z } from 'zod';
import type { Strategy } from '@/domain/finance/evaluate-deal';

const columns = z.enum([
  'askingPrice',
  'modeledCost',
  'income',
  'rent',
  'return',
]);
const statusModes = z.enum(['eligible', 'all', 'pending']);

const numericText = z
  .string()
  .trim()
  .regex(/^[+-]?(?:[0-9]+(?:\.[0-9]*)?|\.[0-9]+)(?:e[+-]?[0-9]+)?$/i)
  .transform(Number)
  .pipe(z.number());

export type NumericFilterKey = 'maxModeledCost' | 'minReturn';
export type BrowseColumn = z.infer<typeof columns>;
type StatusMode = z.infer<typeof statusModes>;

export interface BrowseSort {
  column: BrowseColumn;
  direction: 'asc' | 'desc';
}

export interface BrowseQuery {
  strategy: Strategy;
  search: string;
  cities: string[];
  propertyTypes: string[];
  status: StatusMode;
  maxModeledCost: number | null;
  minReturn: number | null;
  sort: BrowseSort | null;
}

export interface BrowseFacets {
  cities: string[];
  propertyTypes: string[];
}

export function readStrategy(params: URLSearchParams): Strategy {
  return params.get('strategy') === 'hold' ? 'hold' : 'flip';
}

/** Parses a numeric control or URL value without converting blanks into zero. */
export function parseNumericFilter(key: NumericFilterKey, text: string) {
  if (text.trim() === '') return { valid: true, value: null } as const;

  const result = numericText.safeParse(text);

  if (!result.success || (key === 'maxModeledCost' && result.data < 0)) {
    return { valid: false } as const;
  }

  return { valid: true, value: result.data } as const;
}

function readNumericFilter(params: URLSearchParams, key: NumericFilterKey) {
  const result = parseNumericFilter(key, params.get(key) ?? '');
  return result.valid ? result.value : null;
}

/** Reads the known Browse controls from a potentially stale or malformed URL. */
export function readBrowseQuery(
  params: URLSearchParams,
  facets: BrowseFacets,
): BrowseQuery {
  const strategy = readStrategy(params);
  const status = statusModes.safeParse(params.get('status'));
  const column = columns.safeParse(params.get('sort'));
  const direction = params.get('direction');
  const canSort =
    column.success && (column.data !== 'rent' || strategy === 'hold');

  return {
    strategy,
    search: params.get('q') ?? '',
    cities: [...new Set(params.getAll('city'))].filter((value) =>
      facets.cities.includes(value),
    ),
    propertyTypes: [...new Set(params.getAll('type'))].filter((value) =>
      facets.propertyTypes.includes(value),
    ),
    status: status.data ?? 'eligible',
    maxModeledCost: readNumericFilter(params, 'maxModeledCost'),
    minReturn: readNumericFilter(params, 'minReturn'),
    sort:
      canSort && (direction === 'asc' || direction === 'desc')
        ? { column: column.data, direction }
        : null,
  };
}

/** Encodes applied Browse criteria and omits the default values. */
export function writeBrowseQuery(query: BrowseQuery) {
  const params = new URLSearchParams();

  if (query.strategy === 'hold') params.set('strategy', 'hold');
  if (query.search.trim()) params.set('q', query.search);
  for (const city of query.cities) params.append('city', city);
  for (const type of query.propertyTypes) params.append('type', type);
  if (query.status !== 'eligible') params.set('status', query.status);
  if (query.maxModeledCost !== null)
    params.set('maxModeledCost', String(query.maxModeledCost));
  if (query.minReturn !== null)
    params.set('minReturn', String(query.minReturn));

  if (query.sort !== null) {
    params.set('sort', query.sort.column);
    params.set('direction', query.sort.direction);
  }

  return params;
}
