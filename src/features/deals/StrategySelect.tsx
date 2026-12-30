import { useId } from 'react';
import { ChoiceLabel } from '@/components/ui/FormControl';
import type { Strategy } from '@/domain/finance/evaluate-deal';

interface StrategySelectProps {
  strategy: Strategy;
  onChange: (strategy: Strategy) => void;
  compact?: boolean;
}

export function StrategySelect({
  strategy,
  onChange,
  compact = false,
}: StrategySelectProps) {
  const group = useId();
  return (
    <fieldset className="strategy-select">
      <legend className={compact ? 'sr-only' : undefined}>
        Investment strategy
      </legend>

      {(['flip', 'hold'] as const).map((option) => (
        <ChoiceLabel key={option}>
          <input
            type="radio"
            name={group}
            value={option}
            checked={strategy === option}
            onChange={() => onChange(option)}
          />
          {option === 'flip' ? 'Flip' : 'Hold'}
        </ChoiceLabel>
      ))}
    </fieldset>
  );
}
