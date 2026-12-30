import { z } from 'zod';

export const shortlistStorageKey = 'investor-marketplace:shortlist';
const version = 1;

export const savedListingIdSchema = z
  .string()
  .min(1)
  .refine((id) => id.trim() === id);

const envelope = z.object({ version: z.int().nonnegative() });
const shortlistPayload = z.object({ savedIds: z.array(z.unknown()) });

export type ShortlistStorageStatus =
  'available' | 'recovered' | 'unavailable' | 'unsupported-version';

interface LoadedShortlist {
  readonly savedIds: readonly string[];
  readonly status: ShortlistStorageStatus;
}

export type ShortlistStorageAccess = () => Pick<Storage, 'getItem' | 'setItem'>;

/** Decodes a saved payload and preserves usable IDs in their original order. */
function decode(raw: string | null): LoadedShortlist {
  if (raw === null) return { savedIds: [], status: 'available' };

  let input: unknown;
  try {
    input = JSON.parse(raw);
  } catch {
    return { savedIds: [], status: 'recovered' };
  }

  const storedVersion = envelope.safeParse(input).data?.version;
  if (storedVersion === undefined) return { savedIds: [], status: 'recovered' };
  if (storedVersion !== version)
    return { savedIds: [], status: 'unsupported-version' };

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

/** Reads the versioned shortlist, including browsers that block access to their storage object. */
export function loadShortlist(
  getStorage: ShortlistStorageAccess,
): LoadedShortlist {
  try {
    return decode(getStorage().getItem(shortlistStorageKey));
  } catch {
    return { savedIds: [], status: 'unavailable' };
  }
}

/** Persists the current ID order unless the stored payload belongs to another version. */
export function writeShortlist(
  getStorage: ShortlistStorageAccess,
  savedIds: readonly string[],
): ShortlistStorageStatus {
  try {
    const storage = getStorage();
    const current = decode(storage.getItem(shortlistStorageKey));

    if (current.status === 'unsupported-version') return current.status;

    storage.setItem(shortlistStorageKey, JSON.stringify({ version, savedIds }));
    return 'available';
  } catch {
    return 'unavailable';
  }
}
