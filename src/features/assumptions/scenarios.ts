import type { Scenario } from '@/domain/finance/evaluate-deal';
import { financeConfig } from '@/domain/marketplace-config';
import { formatPercent } from '@/lib/deal-display';

export const scenarioLabels: Record<Scenario, string> = {
  base: 'Base',
  'repairs-plus-20': `Repairs +${formatPercent((financeConfig.scenarioMultipliers['repairs-plus-20'].repairs - 1) * 100)}`,
  downside: 'Combined Downside',
};

export function comparisonScenario(
  active: Scenario,
): Exclude<Scenario, 'base'> {
  return active === 'base' ? 'downside' : active;
}
