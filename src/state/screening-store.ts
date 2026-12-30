import { createStore } from 'zustand/vanilla';
import { z } from 'zod';
import {
  defaultFinanceAssumptions,
  financeAssumptionsSchema,
  type FinanceAssumptions,
} from '@/domain/finance/assumptions';
import type { Scenario, Strategy } from '@/domain/finance/evaluate-deal';
import {
  readVersionedPayload,
  writeVersionedPayload,
  type BrowserStorageAccess,
  type StorageStatus,
} from './versioned-storage';

export const screeningStorageKey = 'investor-marketplace:screening';
const version = 1;
const profile = z.object({
  assumptions: z.unknown().optional(),
  strategy: z.unknown().optional(),
});
const strategySchema = z.enum(['flip', 'hold']);

export interface ScreeningState {
  readonly assumptions: FinanceAssumptions;
  readonly preferredStrategy: Strategy;
  readonly scenario: Scenario;
  readonly storageStatus: StorageStatus;
  applyAssumptions: (assumptions: FinanceAssumptions) => void;
  preferStrategy: (strategy: Strategy) => void;
  setScenario: (scenario: Scenario) => void;
}

/** Restores valid assumptions and strategy independently. Scenario starts at Base each session. */
function loadScreening(storage: BrowserStorageAccess) {
  const loaded = readVersionedPayload(storage, screeningStorageKey, version);
  const saved = profile.safeParse(loaded.input).data;
  const assumptions = financeAssumptionsSchema.safeParse(
    saved?.assumptions,
  ).data;
  const preferredStrategy = strategySchema.safeParse(saved?.strategy).data;

  return {
    assumptions: assumptions ?? defaultFinanceAssumptions,
    preferredStrategy: preferredStrategy ?? ('flip' as const),
    storageStatus:
      loaded.input !== null && (!assumptions || !preferredStrategy)
        ? ('recovered' as const)
        : loaded.status,
  };
}

/** Shares applied assumptions and scenario across routes, with local persistence for preferences. */
export function createScreeningStore(
  storage: BrowserStorageAccess = () => window.localStorage,
) {
  const initial = loadScreening(storage);

  return createStore<ScreeningState>()((set, get) => {
    /** Applies one complete profile and keeps it usable for the session if storage is blocked. */
    function applyProfile(
      assumptions: FinanceAssumptions,
      preferredStrategy: Strategy,
    ) {
      const status = get().storageStatus;
      const storageStatus =
        initial.storageStatus === 'unavailable' ||
        status === 'unsupported-version'
          ? status
          : writeVersionedPayload(storage, screeningStorageKey, version, {
              assumptions,
              strategy: preferredStrategy,
            });

      set({ assumptions, preferredStrategy, storageStatus });
    }

    return {
      ...initial,
      scenario: 'base',
      applyAssumptions: (assumptions) =>
        applyProfile(assumptions, get().preferredStrategy),
      preferStrategy: (strategy) => {
        if (strategy !== get().preferredStrategy)
          applyProfile(get().assumptions, strategy);
      },
      setScenario: (scenario) => set({ scenario }),
    };
  });
}
