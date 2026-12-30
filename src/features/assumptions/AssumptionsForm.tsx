import { useId, useState, type FormEvent } from 'react';
import { Stack } from '@/components/layout/Stack';
import { FormField, FormInput } from '@/components/ui/FormControl';
import { Modal } from '@/components/ui/Modal';
import { Text } from '@/components/ui/Text';
import { TextButton } from '@/components/ui/TextButton';
import {
  defaultFinanceAssumptions,
  financeAssumptionsSchema,
  type FinanceAssumptions,
} from '@/domain/finance/assumptions';
import type { Strategy } from '@/domain/finance/evaluate-deal';
import { financeConfig } from '@/domain/marketplace-config';

type Key = keyof typeof financeConfig.defaultAssumptions;
type Draft = Record<Key, string>;
const { assumptionLimits: limits } = financeConfig;
const numbers = new Intl.NumberFormat('en-US');

const fields = [
  {
    key: 'buyerClosingRate',
    label: 'Buyer closing costs (%)',
    rate: true,
    group: 'both',
  },
  {
    key: 'sellerTransactionRate',
    label: 'Seller transaction costs (%)',
    rate: true,
    group: 'flip',
  },
  {
    key: 'monthlyCarryingCostUsd',
    label: 'Monthly carrying cost (USD)',
    rate: false,
    group: 'flip',
  },
  {
    key: 'flipDurationMonths',
    label: 'Flip duration (months)',
    rate: false,
    group: 'flip',
  },
  { key: 'vacancyRate', label: 'Vacancy (%)', rate: true, group: 'hold' },
  {
    key: 'operatingExpenseRate',
    label: 'Operating expenses (% of base scheduled rent)',
    rate: true,
    group: 'hold',
  },
] as const;

/** Formats a rate for editing while hiding binary floating-point artifacts. */
function percentText(rate: number) {
  return String(Number((rate * 100).toPrecision(15)));
}

/** Creates editable percent and dollar strings, leaving the applied values untouched. */
function toDraft(assumptions: FinanceAssumptions): Draft {
  return {
    buyerClosingRate: percentText(assumptions.buyerClosingRate),
    sellerTransactionRate: percentText(assumptions.sellerTransactionRate),
    monthlyCarryingCostUsd: String(assumptions.monthlyCarryingCostUsd),
    flipDurationMonths: String(assumptions.flipDurationMonths),
    vacancyRate: percentText(assumptions.vacancyRate),
    operatingExpenseRate: percentText(assumptions.operatingExpenseRate),
  };
}

/** Accepts numeric form text and treats a blank field as missing, including a blank zero-cost input. */
function parseDraftValue(text: string, rate: boolean): number {
  if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(text.trim()))
    return NaN;
  const value = Number(text);
  return rate ? value / 100 : value;
}

/** Edits a draft independently of Browse and applies only a fully validated profile. */
export function AssumptionsForm({
  assumptions,
  strategy,
  onApply,
  onDismiss,
  description = 'Changes apply to Browse, Deal Detail, and comparison together.',
}: {
  assumptions: FinanceAssumptions;
  strategy: Strategy;
  onApply: (value: FinanceAssumptions) => void;
  onDismiss: () => void;
  description?: string;
}) {
  const id = useId();
  const [draft, setDraft] = useState(() => toDraft(assumptions));
  const [errors, setErrors] = useState<Partial<Record<Key, string>>>({});
  const ordered = [
    ...fields.filter(({ group }) => group === 'both' || group === strategy),
    ...fields.filter(({ group }) => group !== 'both' && group !== strategy),
  ];

  /** Validates the whole draft and preserves the original precision for unchanged fields. */
  function apply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const original = toDraft(assumptions);
    const proposed = Object.fromEntries(
      fields.map(({ key, rate }) => [
        key,
        draft[key] === original[key]
          ? assumptions[key]
          : parseDraftValue(draft[key], rate),
      ]),
    );
    const result = financeAssumptionsSchema.safeParse(proposed);

    if (result.success) {
      onApply(result.data);
      return;
    }

    const nextErrors: Partial<Record<Key, string>> = {};
    for (const issue of result.error.issues) {
      const field = fields.find(({ key }) => key === issue.path[0]);
      if (!field || nextErrors[field.key]) continue;
      nextErrors[field.key] = draft[field.key].trim()
        ? fieldError(field.key)
        : 'Enter a number.';
    }

    setErrors(nextErrors);
  }

  return (
    <Modal title="Investment assumptions" onDismiss={onDismiss}>
      <form onSubmit={apply}>
        <Stack gap="roomy">
          <Text size="small" tone="muted">
            {description}
          </Text>

          {ordered.map(({ key, label }) => (
            <Stack key={key} gap="tight">
              <FormField label={label}>
                <FormInput
                  inputMode="decimal"
                  value={draft[key]}
                  aria-invalid={errors[key] ? true : undefined}
                  aria-describedby={errors[key] ? `${id}-${key}` : undefined}
                  onChange={(event) => {
                    setDraft({ ...draft, [key]: event.target.value });
                    if (errors[key]) setErrors({ ...errors, [key]: undefined });
                  }}
                />
              </FormField>
              {errors[key] && (
                <Text
                  id={`${id}-${key}`}
                  role="alert"
                  size="small"
                  tone="negative"
                >
                  {errors[key]}
                </Text>
              )}
            </Stack>
          ))}

          <div className="ui-action-row">
            <TextButton type="submit">Apply assumptions</TextButton>
            <TextButton onClick={onDismiss}>Cancel</TextButton>
            <TextButton
              onClick={() => {
                setDraft(toDraft(defaultFinanceAssumptions));
                setErrors({});
              }}
            >
              Reset to defaults
            </TextButton>
          </div>
        </Stack>
      </form>
    </Modal>
  );
}

/** Turns schema failures into a short instruction in the units shown by the form. */
function fieldError(key: Key) {
  switch (key) {
    case 'sellerTransactionRate':
      return `Enter a percentage from ${percentText(limits[key].min)} up to, but below, ${percentText(limits[key].maxExclusive)}.`;
    case 'buyerClosingRate':
    case 'vacancyRate':
    case 'operatingExpenseRate':
      return `Enter a percentage from ${percentText(limits[key].min)} to ${numbers.format(limits[key].max * 100)}.`;
    case 'flipDurationMonths':
      return `Enter a whole number from ${limits[key].min} to ${limits[key].max}.`;
    case 'monthlyCarryingCostUsd':
      return `Enter a dollar amount from ${numbers.format(limits[key].min)} to ${numbers.format(limits[key].max)}.`;
  }
}
