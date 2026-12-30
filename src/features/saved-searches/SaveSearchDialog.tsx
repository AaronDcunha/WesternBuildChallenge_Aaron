import { useId, useState, type FormEvent } from 'react';
import { ActionRow } from '@/components/layout/ActionRow';
import { Stack } from '@/components/layout/Stack';
import { ChoiceLabel, FormField, FormInput } from '@/components/ui/FormControl';
import { Modal } from '@/components/ui/Modal';
import { Text } from '@/components/ui/Text';
import { TextButton } from '@/components/ui/TextButton';
import {
  searchNameLimit,
  searchNameSchema,
} from '@/domain/search/saved-search';

/** Edits a search name and alert preference before committing the captured search. */
export function SaveSearchDialog({
  title,
  name = '',
  alertsEnabled = true,
  onSave,
  onDismiss,
}: {
  title: string;
  name?: string;
  alertsEnabled?: boolean;
  onSave: (name: string, alertsEnabled: boolean) => Promise<boolean>;
  onDismiss: () => void;
}) {
  const [draftName, setDraftName] = useState(name);
  const [enabled, setEnabled] = useState(alertsEnabled);
  const [busy, setBusy] = useState(false);
  const [nameError, setNameError] = useState('');
  const [saveError, setSaveError] = useState('');
  const errorId = useId();

  /** Validates the name first and retains the entered values if storage rejects the write. */
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const result = searchNameSchema.safeParse(draftName);
    if (!result.success) {
      setNameError(result.error.issues[0]?.message ?? 'Check the search name.');
      return;
    }

    setBusy(true);
    setSaveError('');
    try {
      if (await onSave(result.data, enabled)) onDismiss();
      else
        setSaveError(
          'The search or catalog changed in another tab. Reopen this form to review the latest version.',
        );
    } catch {
      setSaveError('Could not save this search in the browser. Try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      title={title}
      onDismiss={() => {
        if (!busy) onDismiss();
      }}
    >
      <form onSubmit={(event) => void submit(event)} noValidate>
        <Stack>
          <FormField label="Search name">
            <FormInput
              value={draftName}
              maxLength={searchNameLimit}
              disabled={busy}
              aria-invalid={nameError ? true : undefined}
              aria-describedby={nameError ? errorId : undefined}
              onChange={(event) => {
                setDraftName(event.target.value);
                setNameError('');
              }}
            />
          </FormField>
          {nameError && (
            <Text id={errorId} role="alert" tone="negative">
              {nameError}
            </Text>
          )}
          <ChoiceLabel>
            <input
              type="checkbox"
              checked={enabled}
              disabled={busy}
              onChange={(event) => setEnabled(event.target.checked)}
            />
            Alert when a listing newly matches
          </ChoiceLabel>
          {saveError && (
            <Text role="alert" tone="negative">
              {saveError}
            </Text>
          )}
          <ActionRow>
            <TextButton type="submit" disabled={busy}>
              {busy ? 'Saving…' : 'Save search'}
            </TextButton>
            <TextButton disabled={busy} onClick={onDismiss}>
              Cancel
            </TextButton>
          </ActionRow>
        </Stack>
      </form>
    </Modal>
  );
}
