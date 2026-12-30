import { createContext, useContext } from 'react';
import { useStore, type StoreApi } from 'zustand';
import type { ShortlistState } from './shortlist-store';

export const ShortlistContext = createContext<StoreApi<ShortlistState> | null>(
  null,
);

/** Selects shortlist state from the app's session store. */
export function useShortlist<T>(selector: (state: ShortlistState) => T): T {
  const store = useContext(ShortlistContext);

  if (!store) throw new Error('Shortlist state requires ShortlistProvider.');

  return useStore(store, selector);
}
