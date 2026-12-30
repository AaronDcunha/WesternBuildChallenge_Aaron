import { useId, useState } from 'react';
import { Stack } from '@/components/layout/Stack';
import { ActionRow } from '@/components/layout/ActionRow';
import { Modal } from '@/components/ui/Modal';
import {
  ChoiceLabel,
  FormField,
  FormInput,
  FormSelect,
} from '@/components/ui/FormControl';
import { Panel } from '@/components/ui/Panel';
import { Text } from '@/components/ui/Text';
import { TextButton } from '@/components/ui/TextButton';
import { StrategySelect } from '@/features/deals/StrategySelect';
import type { FinanceAssumptions } from '@/domain/finance/assumptions';
import type { Scenario } from '@/domain/finance/evaluate-deal';
import { financeConfig } from '@/domain/marketplace-config';
import type { ScreeningSettings } from '@/domain/search/search-criteria';
import { ScreeningControls } from '@/features/assumptions/ScreeningControls';
import { scenarioLabels } from '@/features/assumptions/scenarios';
import { formatPercent, formatUsd } from '@/lib/deal-display';
import {
  parseNumericFilter,
  type BrowseFacets,
  type BrowseQuery,
  type NumericFilterKey,
} from './browse-query';

interface BrowseFiltersProps {
  query: BrowseQuery;
  facets: BrowseFacets;
  pendingCount: number;
  assumptions: FinanceAssumptions;
  scenario: Scenario;
  onChange: (change: Partial<BrowseQuery>) => void;
  onReset: () => void;
  onChangeSettings?: (settings: ScreeningSettings) => void;
}

/** Keeps invalid text visible while Browse continues using the previous valid value. */
function NumericFilter({
  field,
  label,
  value,
  onChange,
  hint,
}: {
  field: NumericFilterKey;
  label: string;
  value: number | null;
  onChange: (value: number | null) => void;
  hint: string;
}) {
  const id = useId();
  const [draft, setDraft] = useState<{ basis: number | null; text: string }>();
  const text = draft?.basis === value ? draft.text : String(value ?? '');
  const invalid = !parseNumericFilter(field, text).valid;

  return (
    <Stack gap="tight">
      <label htmlFor={id}>{label}</label>
      <FormInput
        id={id}
        inputMode="decimal"
        aria-invalid={invalid || undefined}
        aria-describedby={`${id}-hint${invalid ? ` ${id}-error` : ''}`}
        value={text}
        onChange={(event) => {
          const nextText = event.target.value;
          const result = parseNumericFilter(field, nextText);

          setDraft({
            basis: result.valid ? result.value : value,
            text: nextText,
          });
          if (result.valid && result.value !== value) onChange(result.value);
        }}
      />
      <Text id={`${id}-hint`} size="small" tone="muted">
        {hint}
      </Text>
      {invalid && (
        <Text id={`${id}-error`} role="alert" size="small" tone="negative">
          {field === 'maxModeledCost'
            ? 'Enter a nonnegative dollar amount.'
            : 'Enter a percentage as a number.'}{' '}
          The previous filter is still applied.
        </Text>
      )}
    </Stack>
  );
}

/** Renders a filter group where matching any checked value is sufficient. */
function FacetFilter({
  label,
  options,
  selected,
  onChange,
}: {
  label: string;
  options: string[];
  selected: string[];
  onChange: (selected: string[]) => void;
}) {
  if (!options.length) return null;

  return (
    <details className="browse-facet">
      <summary>
        {label}
        {selected.length > 0 ? ` (${selected.length})` : ''}
      </summary>
      <fieldset className="browse-facet-options">
        <legend className="sr-only">{label}</legend>
        {options.map((option) => (
          <ChoiceLabel key={option}>
            <input
              type="checkbox"
              checked={selected.includes(option)}
              onChange={(event) =>
                onChange(
                  event.target.checked
                    ? [...selected, option]
                    : selected.filter((value) => value !== option),
                )
              }
            />
            {option}
          </ChoiceLabel>
        ))}
      </fieldset>
    </details>
  );
}

/** Composes the controls that update the applied Browse query. */
export function BrowseFilters({
  query,
  facets,
  pendingCount,
  assumptions,
  scenario,
  onChange,
  onReset,
  onChangeSettings,
}: BrowseFiltersProps) {
  const [showFilters, setShowFilters] = useState(false);
  const closing = formatPercent(assumptions.buyerClosingRate * 100);
  const carrying = formatUsd(assumptions.monthlyCarryingCostUsd);
  const months = assumptions.flipDurationMonths;
  const repairMultiplier = financeConfig.scenarioMultipliers[scenario].repairs;
  const repairs =
    repairMultiplier === 1
      ? 'listing repairs'
      : `listing repairs × ${repairMultiplier}`;
  const costHint = `Asking price + ${closing} buyer closing costs + ${repairs}${query.strategy === 'flip' ? ` + ${carrying}/month for ${months} months` : ''}. ${scenarioLabels[scenario]} scenario.`;
  const applied = [
    query.cities.length > 0 && `Cities: ${query.cities.join(', ')}`,
    query.propertyTypes.length > 0 &&
      `Types: ${query.propertyTypes.join(', ')}`,
    query.maxModeledCost !== null &&
      `Cost up to ${formatUsd(query.maxModeledCost)}`,
    query.minReturn !== null &&
      `Return at least ${formatPercent(query.minReturn)}`,
    query.status === 'pending' && 'Pending only',
    query.status === 'all' && 'All statuses',
    scenario !== 'base' && scenarioLabels[scenario],
  ].filter(Boolean);

  return (
    <Panel
      as="section"
      aria-label="Browse filters"
      gap="compact"
      density="compact"
    >
      <div className="browse-quick-filter">
        <FormInput
          type="search"
          aria-label="Search properties"
          value={query.search}
          onChange={(event) => onChange({ search: event.target.value })}
          placeholder="Search address, city or ZIP"
        />
        <ActionRow>
          <StrategySelect
            compact
            strategy={query.strategy}
            onChange={(strategy) =>
              onChange({
                strategy,
                ...(strategy === 'flip' && query.sort?.column === 'rent'
                  ? { sort: null }
                  : {}),
              })
            }
          />
          <TextButton
            variant="secondary"
            aria-label="Filters"
            aria-haspopup="dialog"
            onClick={() => setShowFilters(true)}
          >
            Filters
            {applied.length > 0 && (
              <span aria-hidden="true"> ({applied.length})</span>
            )}
          </TextButton>
        </ActionRow>
      </div>
      {applied.length > 0 && (
        <Text size="small" tone="muted">
          {applied.join(' · ')}
        </Text>
      )}
      {showFilters && (
        <Modal title="Listing filters" onDismiss={() => setShowFilters(false)}>
          <ScreeningControls
            strategy={query.strategy}
            draft={
              onChangeSettings
                ? {
                    settings: { assumptions, scenario },
                    onChange: onChangeSettings,
                  }
                : undefined
            }
          />

          <div className="browse-filter-grid">
            <NumericFilter
              field="maxModeledCost"
              label="Max estimated cost"
              value={query.maxModeledCost}
              onChange={(maxModeledCost) => onChange({ maxModeledCost })}
              hint={costHint}
            />

            <FormField label="Listing status">
              <FormSelect
                value={query.status}
                onChange={(event) => {
                  const value = event.target.value;
                  if (
                    value === 'eligible' ||
                    value === 'all' ||
                    value === 'pending'
                  )
                    onChange({ status: value });
                }}
              >
                <option value="eligible">Active and New</option>
                <option value="all">
                  All statuses (including {pendingCount} Pending)
                </option>
                <option value="pending">Pending only ({pendingCount})</option>
              </FormSelect>
            </FormField>
          </div>

          <div className="browse-filter-grid">
            <FacetFilter
              label="Cities"
              options={facets.cities}
              selected={query.cities}
              onChange={(cities) => onChange({ cities })}
            />
            <FacetFilter
              label="Property types"
              options={facets.propertyTypes}
              selected={query.propertyTypes}
              onChange={(propertyTypes) => onChange({ propertyTypes })}
            />
            <NumericFilter
              field="minReturn"
              label="Minimum return (%)"
              value={query.minReturn}
              onChange={(minReturn) => onChange({ minReturn })}
              hint={
                query.strategy === 'flip'
                  ? 'Flip return on modeled cost.'
                  : 'Annual net rental yield on cost.'
              }
            />
          </div>
          <ActionRow>
            <TextButton variant="primary" onClick={() => setShowFilters(false)}>
              Done
            </TextButton>
            <TextButton onClick={onReset}>Clear filters</TextButton>
          </ActionRow>
        </Modal>
      )}
    </Panel>
  );
}
