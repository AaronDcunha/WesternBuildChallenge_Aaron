import type { ReactNode } from 'react';

export function ActionRow({ children }: { children: ReactNode }) {
  return <div className="ui-action-row">{children}</div>;
}
