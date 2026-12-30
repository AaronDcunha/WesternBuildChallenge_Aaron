import { useId } from 'react';
import { Stack } from '@/components/layout/Stack';
import { FactGrid } from '@/components/ui/FactGrid';
import { FormField, FormInput } from '@/components/ui/FormControl';
import { Panel } from '@/components/ui/Panel';
import { SectionHeading, Text } from '@/components/ui/Text';
import type { CatalogEntry } from '@/domain/properties/catalog-contract';
import type { ListingDraft } from '@/domain/properties/listing-fields';
import {
  buildListingPreview,
  fieldGroups,
  listingFormFields,
  type FormDraft,
  type FormFieldKey,
} from './listing-form';
import { formatUsd } from '@/lib/deal-display';

/** Groups the source inputs by purpose and associates each error with its control. */
export function ListingFields({
  draft,
  errors,
  onChange,
}: {
  draft: FormDraft;
  errors: FormDraft;
  onChange: (key: FormFieldKey, value: string) => void;
}) {
  const id = useId();

  return (
    <Stack gap="roomy">
      {fieldGroups.map(({ label, fields }, index) => (
        <Panel
          as="section"
          key={label}
          aria-labelledby={`${id}-section-${index}`}
          gap="compact"
        >
          <SectionHeading id={`${id}-section-${index}`}>{label}</SectionHeading>
          {fields.map((field) => {
            const { key } = field;
            const errorId = `${id}-error-${key}`;
            return (
              <Stack key={key} gap="tight">
                <FormField
                  label={
                    key === 'address'
                      ? `${field.label} (required)`
                      : field.label
                  }
                >
                  <FormInput
                    value={draft[key] ?? ''}
                    required={key === 'address'}
                    inputMode={
                      'numeric' in field
                        ? 'decimal'
                        : key === 'zip'
                          ? 'text'
                          : undefined
                    }
                    aria-invalid={errors[key] ? true : undefined}
                    aria-describedby={errors[key] ? errorId : undefined}
                    onChange={(event) => onChange(key, event.target.value)}
                  />
                </FormField>
                {errors[key] && (
                  <Text role="alert" id={errorId} size="small" tone="negative">
                    {errors[key]}
                  </Text>
                )}
              </Stack>
            );
          })}
        </Panel>
      ))}
    </Stack>
  );
}

/** Shows the draft values and advisory catalog issues before saving. */
export function ListingPreview({
  fields,
  entries,
  id,
}: {
  fields: ListingDraft;
  entries: readonly CatalogEntry[];
  id?: string;
}) {
  const preview = buildListingPreview(fields, entries, id);
  const headingId = useId();

  const items = listingFormFields.map(({ key, label }) => {
    const value = key === 'status' ? preview.status?.label : fields[key];
    return {
      label,
      value:
        typeof value === 'number' && label.endsWith('(USD)')
          ? formatUsd(value)
          : (value ?? 'Unavailable'),
    };
  });

  return (
    <Panel as="section" aria-labelledby={headingId}>
      <SectionHeading id={headingId}>Listing preview</SectionHeading>
      <FactGrid items={items} />
      {preview.duplicate && (
        <Text>
          Possible duplicate address. Review listing {preview.duplicate} before
          saving.
        </Text>
      )}
      {preview.status?.label !== 'Active' &&
        preview.status?.label !== 'New' && (
          <Text>
            To find this listing in Browse, use its Pending or All listings
            status filter.
          </Text>
        )}
    </Panel>
  );
}
