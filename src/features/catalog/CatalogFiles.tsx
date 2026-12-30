import { useMemo, useState, type ChangeEvent } from 'react';
import { ActionRow } from '@/components/layout/ActionRow';
import { FormField, FormInput, FormSelect } from '@/components/ui/FormControl';
import { Panel } from '@/components/ui/Panel';
import { SectionHeading, Text } from '@/components/ui/Text';
import { TextButton } from '@/components/ui/TextButton';
import {
  sampleWorkspaceId,
  type Workspace,
} from '@/domain/properties/catalog-contract';
import {
  maxCatalogFileBytes,
  planCatalogImport,
  readCatalogFile,
  type CatalogImportPlan,
} from '@/domain/properties/catalog-import';

/** Downloads a copy of the latest catalog as a local JSON file. */
function downloadCatalog(workspace: Workspace) {
  const rows = workspace.entries.map(({ id, fields }) => ({ ...fields, id }));
  const blob = new Blob([JSON.stringify(rows, null, 2)], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'catalog.json';
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Previews additions or replacements and requires confirmation before changing the local catalog. */
export function CatalogFiles({
  workspace,
  onImport,
}: {
  workspace: Workspace;
  onImport: (expected: Workspace, plan: CatalogImportPlan) => Promise<boolean>;
}) {
  const [preview, setPreview] = useState<{
    name: string;
    expected: Workspace;
    rows: readonly unknown[];
  }>();
  const [mode, setMode] = useState<'add' | 'replace'>('add');
  const [matching, setMatching] = useState<'skip' | 'update'>('skip');
  const [problem, setProblem] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const plan = useMemo(
    () =>
      preview &&
      planCatalogImport(
        preview.rows,
        preview.expected.entries,
        mode === 'replace' ? 'replace' : matching,
      ),
    [preview, mode, matching],
  );
  const skippedRows = plan ? plan.skipped + plan.skippedMatches : 0;

  /** Reads only the selected file, leaving the saved workspace untouched during validation. */
  async function selectFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = '';
    if (!file) return;

    setPreview(undefined);
    setProblem('');
    setNotice('');
    if (file.size > maxCatalogFileBytes) {
      setProblem(
        `Choose a file no larger than ${maxCatalogFileBytes / (1024 * 1024)} MB.`,
      );
      return;
    }

    setBusy(true);
    try {
      const rows = readCatalogFile(file.name, await file.text());
      if (planCatalogImport(rows, workspace.entries, 'skip').usable === 0) {
        throw new Error(
          'No usable listings were found. New listings need a unique ID and street address.',
        );
      }

      setMode(
        workspace.id === sampleWorkspaceId && workspace.revision === 0
          ? 'replace'
          : 'add',
      );
      setMatching('skip');
      setPreview({ name: file.name, expected: workspace, rows });
    } catch (error) {
      setProblem(
        error instanceof Error
          ? error.message
          : 'The selected file could not be read.',
      );
    } finally {
      setBusy(false);
    }
  }

  /** Saves only the revision Maya previewed and preserves her existing data on failure. */
  async function applyImport() {
    if (!preview || !plan?.entries.length || busy) return;
    setBusy(true);
    setProblem('');

    try {
      const committed = await onImport(preview.expected, plan);
      if (committed)
        setNotice(
          plan.mode === 'replace'
            ? `Imported ${plan.entries.length} ${plan.entries.length === 1 ? 'listing' : 'listings'} into this browser.`
            : `Added ${plan.added} · Updated ${plan.updated} · Skipped ${plan.skippedMatches} matching ${plan.skippedMatches === 1 ? 'ID' : 'IDs'}`,
        );
      else
        setProblem(
          'The catalog changed after this preview. Choose the file again to review the new import.',
        );
      setPreview(undefined);
    } catch {
      setProblem(
        'The import could not be saved in this browser. Your current catalog is still available.',
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <Panel as="section" aria-labelledby="catalog-files-heading">
      <SectionHeading id="catalog-files-heading">Catalog files</SectionHeading>
      <FormField label="Import a JSON or CSV file">
        <FormInput
          type="file"
          accept=".json,.csv"
          disabled={busy}
          onChange={(event) => void selectFile(event)}
        />
      </FormField>
      <TextButton onClick={() => downloadCatalog(workspace)}>
        Download catalog as JSON
      </TextButton>
      {problem && (
        <Text role="alert" tone="negative">
          {problem}
        </Text>
      )}
      {notice && <Text role="status">{notice}</Text>}
      {preview && plan && (
        <Panel tone="plain">
          <SectionHeading>Import preview</SectionHeading>
          <Text>
            {preview.name} · {plan.usable} usable{' '}
            {plan.usable === 1 ? 'listing' : 'listings'} · {skippedRows} skipped{' '}
            {skippedRows === 1 ? 'row' : 'rows'}
          </Text>
          <FormField label="Import mode">
            <FormSelect
              disabled={busy}
              value={mode}
              onChange={(event) =>
                setMode(event.target.value === 'replace' ? 'replace' : 'add')
              }
            >
              <option value="add">Add to catalog</option>
              <option value="replace">Replace catalog</option>
            </FormSelect>
          </FormField>
          {mode === 'add' ? (
            <>
              <FormField label="Matching listing IDs">
                <FormSelect
                  disabled={busy}
                  value={matching}
                  onChange={(event) =>
                    setMatching(
                      event.target.value === 'update' ? 'update' : 'skip',
                    )
                  }
                >
                  <option value="skip">Skip existing listings</option>
                  <option value="update">Update existing listings</option>
                </FormSelect>
              </FormField>
              <Text role="status">
                {plan.added} new · {plan.updated} to update ·{' '}
                {plan.skippedMatches} matching{' '}
                {plan.skippedMatches === 1 ? 'ID' : 'IDs'} skipped
              </Text>
              <Text size="small">
                Adding keeps your current shortlist. Updates apply valid fields
                from the file. Blank or omitted fields keep their current
                values.
              </Text>
            </>
          ) : (
            <Text size="small">
              Replacing this browser’s catalog starts a new shortlist. Download
              the current catalog first if you want to keep a copy.
            </Text>
          )}
          {plan.entries.length === 0 && (
            <Text>There are no changes to save with these options.</Text>
          )}
          <ActionRow>
            <TextButton
              disabled={busy || !plan.entries.length}
              onClick={() => void applyImport()}
            >
              {mode === 'replace'
                ? 'Replace local catalog'
                : 'Apply additions and updates'}
            </TextButton>
            <TextButton disabled={busy} onClick={() => setPreview(undefined)}>
              Cancel import
            </TextButton>
          </ActionRow>
        </Panel>
      )}
    </Panel>
  );
}
