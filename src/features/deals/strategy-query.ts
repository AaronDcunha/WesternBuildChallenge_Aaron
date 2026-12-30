import type { Strategy } from '@/domain/finance/evaluate-deal';

/** Uses a valid explicit strategy from the URL before the saved preference. */
export function readStrategy(
  params: URLSearchParams,
  preferred: Strategy = 'flip',
): Strategy {
  const value = params.get('strategy');
  return value === 'flip' || value === 'hold' ? value : preferred;
}
