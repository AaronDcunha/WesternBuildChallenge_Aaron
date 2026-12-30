import { useMemo, type ReactNode } from 'react';
import { sampleWorkspaceId } from '@/domain/properties/catalog-contract';
import { ShortlistContext } from './shortlist-context';
import { createShortlistStore } from './shortlist-store';

/** Keeps saved IDs scoped to their own catalog, preserving the original shortlist for the sample. */
export function ShortlistProvider({
  children,
  workspaceId = sampleWorkspaceId,
}: {
  children: ReactNode;
  workspaceId?: string;
}) {
  const store = useMemo(
    () =>
      workspaceId === sampleWorkspaceId
        ? createShortlistStore()
        : createShortlistStore(() => ({
            getItem: (key) =>
              window.localStorage.getItem(`${key}:${workspaceId}`),
            setItem: (key, value) =>
              window.localStorage.setItem(`${key}:${workspaceId}`, value),
          })),
    [workspaceId],
  );

  return (
    <ShortlistContext.Provider value={store}>
      {children}
    </ShortlistContext.Provider>
  );
}
