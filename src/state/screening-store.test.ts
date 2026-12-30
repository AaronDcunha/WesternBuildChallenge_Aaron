import { expect, it } from 'vitest';
import {
  defaultFinanceAssumptions,
  financeAssumptionsSchema,
} from '@/domain/finance/assumptions';
import { createScreeningStore, screeningStorageKey } from './screening-store';

/** Supplies isolated storage and exposes the raw value for migration and failure checks. */
function fixture(raw: string | null = null) {
  const storage = {
    getItem: () => raw,
    setItem: (key: string, value: string) => {
      expect(key).toBe(screeningStorageKey);
      raw = value;
    },
  };
  return { access: () => storage, read: () => raw };
}

const adjusted = financeAssumptionsSchema.parse({
  ...defaultFinanceAssumptions,
  vacancyRate: 0.08,
  monthlyCarryingCostUsd: 0,
});

// Rates and zero-valued costs round trip, and a new session always returns to Base.
it('restores assumptions and preferred strategy but not scenario', () => {
  const { access, read } = fixture();
  const store = createScreeningStore(access);
  store.getState().applyAssumptions(adjusted);
  store.getState().preferStrategy('hold');
  store.getState().setScenario('downside');

  expect(store.getState().scenario).toBe('downside');
  expect(JSON.parse(read()!)).toEqual({
    version: 1,
    assumptions: adjusted,
    strategy: 'hold',
  });
  expect(createScreeningStore(access).getState()).toMatchObject({
    assumptions: adjusted,
    preferredStrategy: 'hold',
    scenario: 'base',
    storageStatus: 'available',
  });
});

// A malformed part of the profile should not erase the valid part, including absent keys.
it.each([
  [{ version: 1, strategy: 'hold' }, defaultFinanceAssumptions, 'hold'],
  [
    { version: 1, assumptions: { vacancyRate: '0.08' }, strategy: 'hold' },
    defaultFinanceAssumptions,
    'hold',
  ],
  [{ version: 1, assumptions: adjusted, strategy: 'rental' }, adjusted, 'flip'],
])(
  'recovers individually from %j',
  (payload, assumptions, preferredStrategy) => {
    const { access } = fixture(JSON.stringify(payload));
    expect(createScreeningStore(access).getState()).toMatchObject({
      assumptions,
      preferredStrategy,
      storageStatus: 'recovered',
    });
  },
);

// Malformed JSON is recoverable on a subsequent intentional write. Future versions stay untouched.
it('replaces corrupt storage only on edit and preserves newer versions', () => {
  const corrupt = fixture('{invalid');
  const future = fixture('{"version":5,"strategy":"hold"}');
  const recovered = createScreeningStore(corrupt.access);
  const unsupported = createScreeningStore(future.access);

  expect(corrupt.read()).toBe('{invalid');
  recovered.getState().applyAssumptions(adjusted);
  unsupported.getState().applyAssumptions(adjusted);

  expect(recovered.getState().storageStatus).toBe('available');
  expect(unsupported.getState()).toMatchObject({
    assumptions: adjusted,
    storageStatus: 'unsupported-version',
  });
  expect(future.read()).toBe('{"version":5,"strategy":"hold"}');
});

// Browser access and quota exceptions keep a working in-memory profile.
it('keeps changes usable when storage access or a write fails', () => {
  const blocked = createScreeningStore(() => {
    throw new Error('Blocked');
  });
  let writes = 0;
  const quota = createScreeningStore(() => ({
    getItem: () => null,
    setItem: () => {
      writes += 1;
      if (writes === 1) throw new Error('Quota');
    },
  }));

  blocked.getState().preferStrategy('hold');
  quota.getState().applyAssumptions(adjusted);
  expect(blocked.getState()).toMatchObject({
    preferredStrategy: 'hold',
    storageStatus: 'unavailable',
  });
  expect(quota.getState()).toMatchObject({
    assumptions: adjusted,
    storageStatus: 'unavailable',
  });

  quota.getState().preferStrategy('hold');
  expect(quota.getState()).toMatchObject({
    assumptions: adjusted,
    preferredStrategy: 'hold',
    storageStatus: 'available',
  });
});
