import { createStore } from 'zustand/vanilla';
import {
  loadShortlist,
  savedListingIdSchema,
  writeShortlist,
  type ShortlistStorageAccess,
  type ShortlistStorageStatus,
} from './shortlist-storage';

interface ShortlistChange {
  readonly kind: 'saved' | 'removed';
  readonly label: string;
}

export interface ShortlistState {
  readonly savedIds: readonly string[];
  readonly storageStatus: ShortlistStorageStatus;
  readonly lastChange: ShortlistChange | null;
  save: (id: string, label: string) => void;
  remove: (id: string, label: string) => void;
}

/**
 * Creates a session store hydrated from browser storage. Real edits update the
 * in-memory shortlist even when persistence fails, and repeated actions are no-ops.
 */
export function createShortlistStore(
  getStorage: ShortlistStorageAccess = () => window.localStorage,
) {
  const initial = loadShortlist(getStorage);

  return createStore<ShortlistState>()((set, get) => {
    /** Commits the ID order and records the user action for the shared live region. */
    function applyChange(
      savedIds: readonly string[],
      lastChange: ShortlistChange,
    ) {
      const status = get().storageStatus;
      const storageStatus =
        initial.status === 'unavailable' || status === 'unsupported-version'
          ? status
          : writeShortlist(getStorage, savedIds);

      set({ savedIds, storageStatus, lastChange });
    }

    return {
      savedIds: initial.savedIds,
      storageStatus: initial.status,
      lastChange: null,
      save(id, label) {
        const { savedIds } = get();
        if (
          !savedListingIdSchema.safeParse(id).success ||
          savedIds.includes(id)
        )
          return;

        applyChange([id, ...savedIds], { kind: 'saved', label });
      },
      remove(id, label) {
        const { savedIds } = get();
        if (!savedIds.includes(id)) return;

        applyChange(
          savedIds.filter((savedId) => savedId !== id),
          { kind: 'removed', label },
        );
      },
    };
  });
}
