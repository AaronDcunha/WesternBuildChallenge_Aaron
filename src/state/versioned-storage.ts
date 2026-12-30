import { z } from 'zod';

export type BrowserStorageAccess = () => Pick<Storage, 'getItem' | 'setItem'>;
export type StorageStatus =
  'available' | 'recovered' | 'unavailable' | 'unsupported-version';

const envelope = z.object({ version: z.int().nonnegative() });

/** Reads a JSON envelope without changing its feature payload. */
export function readVersionedPayload(
  storage: BrowserStorageAccess,
  key: string,
  version: number,
): {
  input: unknown;
  status: StorageStatus;
} {
  let raw: string | null;
  try {
    raw = storage().getItem(key);
  } catch {
    return { input: null, status: 'unavailable' };
  }

  if (raw === null) return { input: null, status: 'available' };

  try {
    const input: unknown = JSON.parse(raw);
    const parsed = envelope.safeParse(input);

    if (!parsed.success) return { input: null, status: 'recovered' };
    if (parsed.data.version !== version)
      return { input: null, status: 'unsupported-version' };

    return { input, status: 'available' };
  } catch {
    return { input: null, status: 'recovered' };
  }
}

/** Writes the current payload unless an unreadable or unsupported envelope would be overwritten. */
export function writeVersionedPayload(
  getStorage: BrowserStorageAccess,
  key: string,
  version: number,
  payload: Record<string, unknown>,
): StorageStatus {
  try {
    const storage = getStorage();
    const { status } = readVersionedPayload(() => storage, key, version);
    if (status === 'unsupported-version' || status === 'unavailable')
      return status;

    storage.setItem(key, JSON.stringify({ version, ...payload }));
    return 'available';
  } catch {
    return 'unavailable';
  }
}
