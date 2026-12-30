import { createContext, useContext } from 'react';
import { useStore, type StoreApi } from 'zustand';
import type { ScreeningState } from './screening-store';

export const ScreeningContext = createContext<StoreApi<ScreeningState> | null>(
  null,
);

/** Subscribes to one value from the app's screening session. */
export function useScreening<T>(selector: (state: ScreeningState) => T): T {
  const store = useContext(ScreeningContext);
  if (!store) throw new Error('Screening state requires ScreeningProvider.');

  return useStore(store, selector);
}
