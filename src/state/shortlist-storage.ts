import { z } from 'zod';
import {
  readVersionedPayload,
  writeVersionedPayload,
  type BrowserStorageAccess,
  type StorageStatus,
} from './versioned-storage';

export const shortlistStorageKey = 'investor-marketplace:shortlist';
const version = 1;

export const savedListingIdSchema = z
  .string()
  .min(1)
  .refine((id) => id.trim() === id);

const shortlistPayload = z.object({ savedIds: z.array(z.unknown()) });

interface LoadedShortlist {
  readonly savedIds: readonly string[];
  readonly status: StorageStatus;
}

/** Reads the versioned shortlist and preserves usable IDs in their original order. */
export function loadShortlist(
  getStorage: BrowserStorageAccess,
): LoadedShortlist {
  const { input, status } = readVersionedPayload(
    getStorage,
    shortlistStorageKey,
    version,
  );
  if (input === null) return { savedIds: [], status };

  const payload = shortlistPayload.safeParse(input).data;
  if (!payload) return { savedIds: [], status: 'recovered' };

  const savedIds = new Set<string>();
  for (const candidate of payload.savedIds) {
    const id = savedListingIdSchema.safeParse(candidate).data;
    if (id !== undefined) savedIds.add(id);
  }

  return {
    savedIds: [...savedIds],
    status:
      savedIds.size === payload.savedIds.length ? 'available' : 'recovered',
  };
}

/** Persists the current ID order unless the stored payload belongs to another version. */
export function writeShortlist(
  getStorage: BrowserStorageAccess,
  savedIds: readonly string[],
): StorageStatus {
  return writeVersionedPayload(getStorage, shortlistStorageKey, version, {
    savedIds,
  });
}
