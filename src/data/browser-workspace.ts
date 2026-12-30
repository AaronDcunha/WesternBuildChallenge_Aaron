import sample from '../../data/properties.json';
import {
  sampleWorkspaceId,
  workspaceSchema,
  type CatalogEntry,
  type Workspace,
} from '@/domain/properties/catalog-contract';
import { prepareCatalog, type CatalogImportPlan } from '@/domain/properties/catalog-import';

const databaseName = 'investor-marketplace';
const storeName = 'workspace';
const workspaceKey = 'current';
export const sampleWorkspace: Workspace = {
  id: sampleWorkspaceId,
  revision: 0,
  entries: prepareCatalog(sample).entries,
};

/** Opens the origin-local workspace database without replacing an unavailable or newer database. */
function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(databaseName, 1);
    let blocked = false;

    request.onupgradeneeded = () => {
      if (!blocked) request.result.createObjectStore(storeName);
      else request.transaction?.abort();
    };
    request.onerror = () => reject(request.error);
    request.onblocked = () => {
      blocked = true;
      reject(new Error('The browser database is blocked.'));
    };
    request.onsuccess = () => {
      if (blocked) request.result.close();
      else resolve(request.result);
    };
  });
}

type WorkspaceResult<T> = { workspace: Workspace; result: T };

/** Reads and validates one snapshot. A write compares and updates it inside the same transaction. */
async function runTransaction<T>(
  mode: 'readonly' | 'readwrite',
  apply: (current: Workspace) => WorkspaceResult<T>,
): Promise<WorkspaceResult<T>> {
  const database = await openDatabase();
  try {
    return await new Promise((resolve, reject) => {
      const transaction = database.transaction(storeName, mode);
      const store = transaction.objectStore(storeName);
      const request = store.get(workspaceKey);
      let outcome: WorkspaceResult<T>;
      let failure: unknown;

      request.onsuccess = () => {
        try {
          const current = request.result === undefined ? sampleWorkspace : workspaceSchema.parse(request.result);
          outcome = apply(current);
          if (mode === 'readwrite' && outcome.workspace !== current) store.put(outcome.workspace, workspaceKey);
        } catch (error) {
          failure = error;
          transaction.abort();
        }
      };

      transaction.oncomplete = () => resolve(outcome);
      transaction.onabort = () => reject(failure ?? transaction.error ?? new Error('Browser storage did not commit the catalog.'));
    });
  } finally {
    database.close();
  }
}

export type CatalogChange =
  | { kind: 'saved'; entry: CatalogEntry }
  | { kind: 'conflict'; current: CatalogEntry }
  | { kind: 'replaced' };

export const browserWorkspace = {
  /** Returns the persistent catalog or the included synthetic sample for a new browser profile. */
  read: async () => (await runTransaction('readonly', (workspace) => ({ workspace, result: null }))).workspace,

  /** Commits the previewed replacement or merge atomically, rejecting any intervening catalog edit. */
  importCatalog: (expected: Workspace, plan: CatalogImportPlan) =>
    runTransaction<boolean>('readwrite', (current) => {
      if (current.id !== expected.id || current.revision !== expected.revision) return { workspace: current, result: false };
      if (plan.entries.length === 0) return { workspace: current, result: true };

      const revision = current.revision + 1;
      const changes = plan.entries.map((entry) => ({ ...entry, revision }));
      if (plan.mode === 'replace') {
        return {
          workspace: { id: crypto.randomUUID(), revision, entries: changes },
          result: true,
        };
      }

      const entries = new Map(current.entries.map((entry) => [entry.id, entry]));
      for (const entry of changes) entries.set(entry.id, entry);
      return {
        workspace: { ...current, revision, entries: [...entries.values()] },
        result: true,
      };
    }),

  /** Keeps the ID stable for edits and rejects stale forms, including forms from a replaced workspace. */
  save: (workspaceId: string, fields: CatalogEntry['fields'], previous?: CatalogEntry) =>
    runTransaction<CatalogChange>('readwrite', (current) => {
      if (current.id !== workspaceId) return { workspace: current, result: { kind: 'replaced' } };
      if (previous) {
        const latest = current.entries.find(({ id }) => id === previous.id);
        if (!latest) return { workspace: current, result: { kind: 'replaced' } };
        if (latest.revision !== previous.revision) return { workspace: current, result: { kind: 'conflict', current: latest } };
      }

      const entry = { id: previous?.id ?? crypto.randomUUID(), revision: current.revision + 1, fields };
      const entries = previous ? current.entries.map((item) => item.id === entry.id ? entry : item) : [...current.entries, entry];
      return { workspace: { ...current, revision: entry.revision, entries }, result: { kind: 'saved', entry } };
    }),
};
