import { useState, type ReactNode } from 'react';
import { ShortlistContext } from './shortlist-context';
import { createShortlistStore } from './shortlist-store';

export function ShortlistProvider({ children }: { children: ReactNode }) {
  const [store] = useState(() => createShortlistStore());

  return (
    <ShortlistContext.Provider value={store}>
      {children}
    </ShortlistContext.Provider>
  );
}
