import { useState, type ReactNode } from 'react';
import { ScreeningContext } from './screening-context';
import { createScreeningStore } from './screening-store';

export function ScreeningProvider({ children }: { children: ReactNode }) {
  const [store] = useState(() => createScreeningStore());
  return (
    <ScreeningContext.Provider value={store}>
      {children}
    </ScreeningContext.Provider>
  );
}
