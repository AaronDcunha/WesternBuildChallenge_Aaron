import { useState, type FormEvent } from 'react';
import { ActionRow } from '@/components/layout/ActionRow';
import { Stack } from '@/components/layout/Stack';
import { Panel } from '@/components/ui/Panel';
import { SectionHeading, Text } from '@/components/ui/Text';
import { TextButton } from '@/components/ui/TextButton';
import type { useBrowserWorkspace } from '@/data/use-browser-workspace';
import type { CatalogEntry } from '@/domain/properties/catalog-contract';
import type { ListingDraft } from '@/domain/properties/listing-fields';
import { ListingFields, ListingPreview } from './ListingFields';
import {
  parseForm,
  reconcileDraft,
  toFormDraft,
  type FormDraft,
} from './listing-form';

/** Manages a draft and its reviewed revision, keeping form text through validation and conflicts. */
export function ListingEditor({
  entry,
  entries,
  save,
  onSaved,
  onClose,
}: {
  entry?: CatalogEntry;
  entries: readonly CatalogEntry[];
  save: ReturnType<typeof useBrowserWorkspace>['save'];
  onSaved: (entry: CatalogEntry) => void;
  onClose: () => void;
}) {
  const [base, setBase] = useState(entry);
  const [draft, setDraft] = useState(() => toFormDraft(entry));
  const [preview, setPreview] = useState<ListingDraft | null>(null);
  const [errors, setErrors] = useState<FormDraft>({});
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  const latest =
    entry && base && entry.revision > base.revision ? entry : undefined;
  const conflict = latest && reconcileDraft(toFormDraft(base), draft, latest);

  /** Validates the draft and reveals a preview before saving to the browser. */
  function review(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = parseForm(draft);

    setErrors(result.errors);
    setPreview(result.fields);
    setProblem(result.fields ? '' : 'Review the marked fields before saving.');
  }

  /** Saves the reviewed draft and keeps it available if storage rejects the edit. */
  async function saveListing() {
    if (!preview || busy || latest) return;

    setBusy(true);
    setProblem('');
    try {
      const result = await save(preview, base);
      if (result.kind === 'saved') {
        onSaved(result.entry);
      } else {
        setPreview(null);
        setProblem(
          result.kind === 'conflict'
            ? 'This listing changed in another tab. Review the latest revision before saving.'
            : 'The catalog was replaced in another tab.',
        );
      }
    } catch {
      setProblem(
        'Could not save the listing in this browser. Your draft is still here.',
      );
    } finally {
      setBusy(false);
    }
  }

  /** Adopts the saved revision and requires a fresh preview after resolving changed fields. */
  function resolve(next: FormDraft) {
    setBase(latest);
    setDraft(next);
    setPreview(null);
    setErrors({});
    setProblem('');
  }

  return (
    <Stack as="section" aria-labelledby="listing-editor-heading" gap="roomy">
      <SectionHeading id="listing-editor-heading">
        {base ? `Edit listing ${base.id}` : 'Add listing'}
      </SectionHeading>
      <Text size="small" tone="muted">
        Street address is required. Leave an optional field blank when its value
        is unavailable.
      </Text>
      {base && <Text size="small">Editing revision {base.revision}</Text>}
      {problem && (
        <Text role="alert" tone="negative">
          {problem}
        </Text>
      )}

      {conflict && latest && (
        <Panel as="section" aria-labelledby="published-changes-heading">
          <SectionHeading id="published-changes-heading">
            Review saved changes
          </SectionHeading>
          <Text>
            Revision {latest.revision} was saved in another tab. Review it
            before saving your draft.
          </Text>
          {conflict.changes.length === 0 ? (
            <Text>The saved fields match the original revision.</Text>
          ) : (
            <Stack as="ul" gap="compact">
              {conflict.changes.map(({ label, published, local, overlap }) => (
                <li key={label}>
                  {label}: saved {published || 'Unavailable'}.{' '}
                  {overlap && `Your draft: ${local || 'Unavailable'}.`}
                </li>
              ))}
            </Stack>
          )}
          <ActionRow>
            <TextButton onClick={() => resolve(conflict.merged)}>
              Keep my edits and use latest revision
            </TextButton>
            <TextButton onClick={() => resolve(conflict.latest)}>
              Load saved values
            </TextButton>
          </ActionRow>
        </Panel>
      )}

      <form onSubmit={review} noValidate>
        <Stack gap="roomy">
          <fieldset disabled={busy}>
            <legend className="sr-only">Listing fields</legend>
            <ListingFields
              draft={draft}
              errors={errors}
              onChange={(key, value) => {
                setDraft((current) => ({ ...current, [key]: value }));
                setErrors((current) => ({ ...current, [key]: undefined }));
                setPreview(null);
                setProblem('');
              }}
            />
          </fieldset>
          {preview && !latest && (
            <ListingPreview fields={preview} entries={entries} id={base?.id} />
          )}
          <ActionRow>
            <TextButton type="submit" disabled={busy || Boolean(latest)}>
              Preview listing
            </TextButton>
            {preview && !latest && (
              <TextButton disabled={busy} onClick={() => void saveListing()}>
                {busy ? 'Saving…' : 'Save listing'}
              </TextButton>
            )}
            <TextButton disabled={busy} onClick={onClose}>
              Cancel
            </TextButton>
          </ActionRow>
        </Stack>
      </form>
    </Stack>
  );
}
