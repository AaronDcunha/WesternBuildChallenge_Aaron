import { useId, useState } from 'react';
import { Stack } from '@/components/layout/Stack';
import { FormField, FormSelect } from '@/components/ui/FormControl';
import { Text } from '@/components/ui/Text';
import { TextButton } from '@/components/ui/TextButton';
import type { Strategy } from '@/domain/finance/evaluate-deal';
import { financeConfig } from '@/domain/marketplace-config';
import { formatPercent } from '@/lib/deal-display';
import { useScreening } from '@/state/screening-context';
import { AssumptionsForm } from './AssumptionsForm';
import { scenarioLabels } from './scenarios';

/** Provides the same active scenario and assumption editor on every screening screen. */
export function ScreeningControls({ strategy }: { strategy: Strategy }) {
  const descriptionId = useId();
  const scenario = useScreening((state) => state.scenario);
  const setScenario = useScreening((state) => state.setScenario);
  const assumptions = useScreening((state) => state.assumptions);
  const applyAssumptions = useScreening((state) => state.applyAssumptions);
  const storage = useScreening((state) => state.storageStatus);
  const [editing, setEditing] = useState(false);
  const multipliers = financeConfig.scenarioMultipliers[scenario];
  const repairIncrease = formatPercent((multipliers.repairs - 1) * 100);
  const incomeEstimate = strategy === 'flip' ? 'resale price' : 'monthly rent';
  const incomeDecrease = formatPercent(
    (1 - (strategy === 'flip' ? multipliers.resale : multipliers.rent)) * 100,
  );

  return (
    <Stack gap="compact">
      <div className="ui-action-row">
        <FormField label="Scenario" layout="inline">
          <FormSelect
            value={scenario}
            aria-describedby={descriptionId}
            onChange={(event) => {
              const value = event.target.value;
              if (
                value === 'base' ||
                value === 'repairs-plus-20' ||
                value === 'downside'
              )
                setScenario(value);
            }}
          >
            <option value="base">{scenarioLabels.base}</option>
            <option value="repairs-plus-20">
              {scenarioLabels['repairs-plus-20']}
            </option>
            <option value="downside">{scenarioLabels.downside}</option>
          </FormSelect>
        </FormField>
        <TextButton onClick={() => setEditing(true)}>
          Edit assumptions
        </TextButton>
      </div>
      <Text id={descriptionId} size="small" tone="muted">
        {scenario === 'base' &&
          'Uses the listing estimates with your applied assumptions.'}
        {scenario === 'repairs-plus-20' &&
          `Increases the listing repair estimate by ${repairIncrease}. Other inputs stay at Base.`}
        {scenario === 'downside' &&
          `Increases repairs by ${repairIncrease} and reduces ${incomeEstimate} by ${incomeDecrease}.`}
      </Text>
      {storage === 'recovered' && (
        <Text size="small" tone="muted">
          Some screening preferences could not be read. Defaults are used for
          unavailable settings.
        </Text>
      )}
      {(storage === 'unavailable' || storage === 'unsupported-version') && (
        <Text size="small" tone="muted">
          Screening preference changes may only last in this tab.
        </Text>
      )}
      {editing && (
        <AssumptionsForm
          strategy={strategy}
          assumptions={assumptions}
          onDismiss={() => setEditing(false)}
          onApply={(next) => {
            applyAssumptions(next);
            setEditing(false);
          }}
        />
      )}
    </Stack>
  );
}
