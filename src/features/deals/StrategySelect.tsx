import { ChoiceLabel } from '@/components/ui/FormControl';
import type { Strategy } from '@/domain/finance/evaluate-deal';

interface StrategySelectProps {
  strategy: Strategy;
  onChange: (strategy: Strategy) => void;
}

export function StrategySelect({ strategy, onChange }: StrategySelectProps) {
  return (
    <fieldset className="strategy-select">
      <legend>Investment strategy</legend>

      {(['flip', 'hold'] as const).map((option) => (
        <ChoiceLabel key={option}>
          <input
            type="radio"
            name="strategy"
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
