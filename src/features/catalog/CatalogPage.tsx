import { Stack } from '@/components/layout/Stack';
import { PageIntro } from '@/components/ui/PageIntro';
import { Text } from '@/components/ui/Text';
import type { useBrowserWorkspace } from '@/data/use-browser-workspace';
import { sampleWorkspaceId } from '@/domain/properties/catalog-contract';
import { CatalogFiles } from './CatalogFiles';
import { ListingWorkspace } from './ListingWorkspace';

/** Composes the file importer and listing editor around one browser-local catalog. */
export function CatalogPage({
  local,
}: {
  local: ReturnType<typeof useBrowserWorkspace>;
}) {
  const { workspace, unavailable, importCatalog, save } = local;

  return (
    <Stack gap="page">
      <PageIntro
        title="My catalog"
        description="Import and edit listings in this browser. Your files stay on this device."
      />
      {workspace && (
        <Text>
          {workspace.id === sampleWorkspaceId
            ? workspace.revision === 0
              ? 'Sample catalog'
              : 'Catalog with sample listings'
            : 'Private catalog'}{' '}
          · {workspace.entries.length}{' '}
          {workspace.entries.length === 1 ? 'listing' : 'listings'}
        </Text>
      )}
      {workspace && !unavailable && (
        <>
          <CatalogFiles workspace={workspace} onImport={importCatalog} />
          <ListingWorkspace
            key={workspace.id}
            entries={workspace.entries}
            save={save}
          />
        </>
      )}
    </Stack>
  );
}
