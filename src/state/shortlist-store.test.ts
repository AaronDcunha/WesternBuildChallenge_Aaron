// @vitest-environment node

import { describe, expect, it, vi } from 'vitest';
import { shortlistStorageKey } from './shortlist-storage';
import { createShortlistStore } from './shortlist-store';

/** Supplies a storage double that retains its contents across store instances. */
function fakeStorage(raw: string | null = null) {
  let value = raw;
  const storage = {
    getItem: vi.fn(() => value),
    setItem: vi.fn((_key: string, payload: string) => {
      value = payload;
    }),
  };

  return { storage, read: () => value };
}

describe('shortlist store and persistence', () => {
  // A fresh profile has no saved data, and mounting alone must not write anything.
  it('starts empty with storage available', () => {
    const { storage } = fakeStorage();
    const store = createShortlistStore(() => storage);

    expect(store.getState()).toMatchObject({
      savedIds: [],
      storageStatus: 'available',
      lastChange: null,
    });
    expect(storage.getItem).toHaveBeenCalledWith(shortlistStorageKey);
    expect(storage.setItem).not.toHaveBeenCalled();
  });

  // Repeated actions are idempotent, and removing then resaving makes the ID newest.
  it('persists only ordered IDs and preserves save order on reload', () => {
    const { storage, read } = fakeStorage();
    const store = createShortlistStore(() => storage);
    const { save, remove } = store.getState();

    save('P001', 'First address');
    save('P002', 'Second address');
    save('P001', 'First address');
    save(' ', 'Invalid identifier');
    save(' P001 ', 'Invalid identifier');
    remove('missing', 'Missing listing');

    expect(store.getState().savedIds).toEqual(['P002', 'P001']);
    expect(store.getState().lastChange).toEqual({
      kind: 'saved',
      label: 'Second address',
    });
    expect(storage.setItem).toHaveBeenCalledTimes(2);

    remove('P001', 'First address');
    remove('P001', 'First address');
    expect(store.getState().lastChange).toEqual({
      kind: 'removed',
      label: 'First address',
    });
    expect(storage.setItem).toHaveBeenCalledTimes(3);

    save('P001', 'First address');

    expect(read()).toBe('{"version":1,"savedIds":["P001","P002"]}');
    expect(createShortlistStore(() => storage).getState().savedIds).toEqual([
      'P001',
      'P002',
    ]);
  });

  // Missing or malformed v1 sections are recoverable, while hydration leaves the original bytes alone.
  it.each([
    '{broken',
    'null',
    '[]',
    '{"savedIds":["P001"]}',
    '{"version":"1","savedIds":["P001"]}',
    '{"version":1}',
    '{"version":1,"savedIds":null}',
  ])('recovers from malformed local data %s', (raw) => {
    const { storage, read } = fakeStorage(raw);
    const store = createShortlistStore(() => storage);

    expect(store.getState()).toMatchObject({
      savedIds: [],
      storageStatus: 'recovered',
    });
    expect(storage.setItem).not.toHaveBeenCalled();
    expect(read()).toBe(raw);
  });

  // Keep valid IDs, drop duplicates and malformed entries, and repair the payload on the next edit.
  it('salvages valid entries in a partially corrupted array', () => {
    const { storage, read } = fakeStorage(
      '{"version":1,"savedIds":["P002","P001","P002",null,12,{}, " P003 ","", "P005"]}',
    );
    const store = createShortlistStore(() => storage);

    expect(store.getState()).toMatchObject({
      savedIds: ['P002', 'P001', 'P005'],
      storageStatus: 'recovered',
    });

    store.getState().remove('P001', 'First address');

    expect(read()).toBe('{"version":1,"savedIds":["P002","P005"]}');
    expect(store.getState().storageStatus).toBe('available');
  });

  // Unknown versions are preserved even when the user adds and removes entries in memory.
  it.each([0, 9])('preserves unsupported version %i', (version) => {
    const raw = JSON.stringify({ version, savedIds: ['P001'], extra: 'keep' });
    const { storage, read } = fakeStorage(raw);
    const store = createShortlistStore(() => storage);

    store.getState().save('P002', 'Second address');
    expect(store.getState().savedIds).toEqual(['P002']);

    store.getState().remove('P002', 'Second address');

    expect(store.getState()).toMatchObject({
      savedIds: [],
      storageStatus: 'unsupported-version',
    });
    expect(storage.setItem).not.toHaveBeenCalled();
    expect(read()).toBe(raw);
  });

  // Another app version can replace the key after this session loaded, and its payload still takes precedence.
  it('does not overwrite an unsupported version that appears before the next edit', () => {
    const { storage, read } = fakeStorage();
    const store = createShortlistStore(() => storage);
    const raw = '{"version":2,"savedIds":["P030"]}';
    storage.setItem(shortlistStorageKey, raw);

    store.getState().save('P001', 'First address');

    expect(store.getState()).toMatchObject({
      savedIds: ['P001'],
      storageStatus: 'unsupported-version',
    });
    expect(read()).toBe(raw);
    expect(storage.setItem).toHaveBeenCalledTimes(1);
  });

  // A blocked storage getter should leave the feature usable for the current tab.
  it('keeps working when the browser blocks access to its storage object', () => {
    const getStorage = vi.fn(() => {
      throw new Error('Storage denied');
    });
    const store = createShortlistStore(getStorage);

    store.getState().save('P001', 'First address');

    expect(store.getState()).toMatchObject({
      savedIds: ['P001'],
      storageStatus: 'unavailable',
      lastChange: { kind: 'saved', label: 'First address' },
    });
    expect(getStorage).toHaveBeenCalledTimes(1);
  });

  // If hydration fails, a later successful read must not overwrite an earlier unseen shortlist.
  it('keeps an unreadable initial shortlist untouched for the session', () => {
    const raw = '{"version":1,"savedIds":["P030"]}';
    const { storage, read } = fakeStorage(raw);
    storage.getItem.mockImplementationOnce(() => {
      throw new Error('Read denied');
    });
    const store = createShortlistStore(() => storage);

    store.getState().save('P001', 'First address');

    expect(store.getState()).toMatchObject({
      savedIds: ['P001'],
      storageStatus: 'unavailable',
    });
    expect(storage.setItem).not.toHaveBeenCalled();
    expect(read()).toBe(raw);
  });

  // After a write failure, persistence can retry the latest in-memory snapshot on the next real edit.
  it('recovers from a failed write without discarding the in-memory IDs', () => {
    const { storage, read } = fakeStorage('{"version":1,"savedIds":["P001"]}');
    storage.setItem.mockImplementationOnce(() => {
      throw new Error('Quota exceeded');
    });
    const store = createShortlistStore(() => storage);

    store.getState().save('P002', 'Second address');

    expect(store.getState()).toMatchObject({
      savedIds: ['P002', 'P001'],
      storageStatus: 'unavailable',
    });
    expect(read()).toBe('{"version":1,"savedIds":["P001"]}');

    store.getState().save('P003', 'Third address');

    expect(store.getState().storageStatus).toBe('available');
    expect(read()).toBe('{"version":1,"savedIds":["P003","P002","P001"]}');
  });
});
