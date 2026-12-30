import sample from '../../data/properties.json';
import {
  sampleWorkspaceId,
  workspaceSchema,
  type CatalogEntry,
  type Workspace,
} from '@/domain/properties/catalog-contract';
import { prepareCatalog, type CatalogImportPlan } from '@/domain/properties/catalog-import';
import { normalizeCatalog } from '@/domain/properties/normalize-catalog';
import { detectSearchAlerts, savedSearchSchema, type SavedSearch } from '@/domain/search/saved-search';
import { normalizeSearch } from '@/domain/search/search-criteria';

const databaseName = 'investor-marketplace';
const databaseVersion = 2;
const storeName = 'workspace';
const workspaceKey = 'current';
export const sampleWorkspace: Workspace = {
  id: sampleWorkspaceId,
  revision: 0,
  version: 0,
  entries: prepareCatalog(sample).entries,
  searches: [],
  alerts: [],
};

/** Opens the origin-local workspace database without replacing an unavailable or newer database. */
function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(databaseName, databaseVersion);
    let blocked = false;

    request.onupgradeneeded = (event) => {
      if (blocked) request.transaction?.abort();
      else if (event.oldVersion === 0) request.result.createObjectStore(storeName);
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
          if (mode === 'readwrite' && outcome.workspace !== current) {
            outcome.workspace = { ...outcome.workspace, version: current.version + 1 };
            store.put(outcome.workspace, workspaceKey);
          }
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

export type SearchDetails = Pick<SavedSearch, 'name' | 'snapshot' | 'alertsEnabled'>;

/** Adds alerts to the same transaction as the changed catalog rows. Workspace replacements start a new inbox. */
function catalogWithAlerts(current: Workspace, entries: CatalogEntry[], changes: CatalogEntry[], revision: number): Workspace {
  if (!current.searches.some(({ alertsEnabled }) => alertsEnabled)) {
    return { ...current, entries, revision };
  }

  const ids = new Set(changes.map(({ id }) => id));
  const rows = (items: CatalogEntry[]) => normalizeCatalog(items.map(({ id, fields }) => ({ ...fields, id }))).listings;
  const before = new Map(rows(current.entries.filter(({ id }) => ids.has(id))).map((listing) => [listing.id, listing]));
  const differences = rows(changes).map((after) => ({ before: before.get(after.id), after, revision }));
  const alerts = detectSearchAlerts(current.searches, differences, current.alerts, Date.now());

  return { ...current, entries, revision, alerts: [...alerts, ...current.alerts] };
}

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
          workspace: { ...current, id: crypto.randomUUID(), revision, entries: changes, searches: [], alerts: [] },
          result: true,
        };
      }

      const entries = new Map(current.entries.map((entry) => [entry.id, entry]));
      for (const entry of changes) entries.set(entry.id, entry);
      return {
        workspace: catalogWithAlerts(current, [...entries.values()], changes, revision),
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
      return { workspace: catalogWithAlerts(current, entries, [entry], entry.revision), result: { kind: 'saved', entry } };
    }),

  /** Saves a new or revised search without alerting on the existing catalog. Rejects stale edit forms. */
  saveSearch: (workspaceId: string, details: SearchDetails, previous?: SavedSearch) =>
    runTransaction<SavedSearch | null>('readwrite', (current) => {
      if (current.id !== workspaceId) return { workspace: current, result: null };
      if (previous && current.searches.find(({ id }) => id === previous.id)?.revision !== previous.revision) {
        return { workspace: current, result: null };
      }

      const search = savedSearchSchema.parse({
        ...details,
        id: previous?.id ?? crypto.randomUUID(),
        revision: (previous?.revision ?? 0) + 1,
        snapshot: normalizeSearch(details.snapshot),
      });
      const searches = previous
        ? current.searches.map((item) => item.id === search.id ? search : item)
        : [...current.searches, search];

      return { workspace: { ...current, searches }, result: search };
    }),

  /** Deletes a confirmed search revision and its alerts in the same transaction. */
  deleteSearch: (workspaceId: string, search: SavedSearch) =>
    runTransaction<boolean>('readwrite', (current) => {
      const latest = current.searches.find(({ id }) => id === search.id);
      if (current.id !== workspaceId || latest?.revision !== search.revision) {
        return { workspace: current, result: false };
      }

      const searches = current.searches.filter(({ id }) => id !== search.id);
      const alerts = current.alerts.filter(({ searchId }) => searchId !== search.id);
      return { workspace: { ...current, searches, alerts }, result: true };
    }),

  /** Marks a local alert as read, leaving other alerts and the catalog revision untouched. */
  readAlert: (workspaceId: string, alertId: string) =>
    runTransaction<boolean>('readwrite', (current) => {
      if (current.id !== workspaceId) return { workspace: current, result: false };
      if (!current.alerts.some(({ id, read }) => id === alertId && !read)) return { workspace: current, result: true };

      const alerts = current.alerts.map((alert) => alert.id === alertId ? { ...alert, read: true } : alert);
      return { workspace: { ...current, alerts }, result: true };
    }),
};
