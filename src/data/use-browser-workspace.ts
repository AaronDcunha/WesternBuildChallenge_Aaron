import { useEffect, useMemo, useRef, useState } from 'react';
import type { CatalogEntry, Workspace } from '@/domain/properties/catalog-contract';
import type { CatalogImportPlan } from '@/domain/properties/catalog-import';
import type { ListingDraft } from '@/domain/properties/listing-fields';
import { normalizeCatalog } from '@/domain/properties/normalize-catalog';
import type { SavedSearch } from '@/domain/search/saved-search';
import { browserWorkspace, sampleWorkspace, type SearchDetails } from './browser-workspace';

/** Hydrates the browser workspace and shares committed changes among tabs on the same origin. */
export function useBrowserWorkspace() {
  const [snapshot, setSnapshot] = useState<Workspace>();
  const [unavailable, setUnavailable] = useState(false);
  const channel = useRef<BroadcastChannel | null>(null);

  useEffect(() => {
    let active = true;
    const updates = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('marketplace-workspace');
    channel.current = updates;

    /** Loads committed data after a tab notification or when returning to a browser tab. */
    function refresh() {
      void browserWorkspace.read().then((current) => {
        if (!active) return;
        setSnapshot((previous) => previous && previous.version >= current.version ? previous : current);
        setUnavailable(false);
      }, () => {
        if (active) setUnavailable(true);
      });
    }

    if (updates) updates.onmessage = refresh;
    window.addEventListener('focus', refresh);
    refresh();

    return () => {
      active = false;
      updates?.close();
      channel.current = null;
      window.removeEventListener('focus', refresh);
    };
  }, []);

  const workspace = snapshot ?? (unavailable ? sampleWorkspace : undefined);
  const catalog = useMemo(() => workspace && normalizeCatalog(
    workspace.entries.map(({ id, fields }) => ({ ...fields, id })),
  ), [workspace]);

  /** Applies a completed IndexedDB transaction and broadcasts only a change notification. */
  function adopt(next: Workspace, notify: boolean) {
    setSnapshot((previous) => previous && previous.version > next.version ? previous : next);
    setUnavailable(false);
    if (notify) channel.current?.postMessage('changed');
  }

  /** Confirms a reviewed file against the exact snapshot shown in its preview. */
  async function importCatalog(expected: Workspace, plan: CatalogImportPlan) {
    const { workspace: next, result } = await browserWorkspace.importCatalog(expected, plan);
    adopt(next, result && plan.entries.length > 0);
    return result;
  }

  /** Writes an edit or addition locally and returns the transaction's stale-draft result. */
  async function save(fields: ListingDraft, previous?: CatalogEntry) {
    if (!workspace) throw new Error('The workspace has not loaded.');
    const { workspace: next, result } = await browserWorkspace.save(workspace.id, fields, previous);
    adopt(next, result.kind === 'saved');
    return result;
  }

  /** Persists search details in this catalog and exposes the committed revision to the editor. */
  async function saveSearch(details: SearchDetails, previous?: SavedSearch) {
    if (!workspace) throw new Error('The workspace has not loaded.');
    const { workspace: next, result } = await browserWorkspace.saveSearch(workspace.id, details, previous);
    adopt(next, result !== null);
    return result;
  }

  /** Removes a confirmed search and shares the committed workspace across tabs. */
  async function deleteSearch(search: SavedSearch) {
    if (!workspace) throw new Error('The workspace has not loaded.');
    const { workspace: next, result } = await browserWorkspace.deleteSearch(workspace.id, search);
    adopt(next, result);
    return result;
  }

  /** Persists the read marker and refreshes the navigation count in other tabs. */
  async function readAlert(alertId: string) {
    if (!workspace) throw new Error('The workspace has not loaded.');
    const { workspace: next, result } = await browserWorkspace.readAlert(workspace.id, alertId);
    adopt(next, result && next.version !== workspace.version);
    return result;
  }

  return { workspace, catalog, unavailable, importCatalog, save, saveSearch, deleteSearch, readAlert };
}
