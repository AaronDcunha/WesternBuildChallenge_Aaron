import type { ReactNode } from 'react';

export function ActionRow({
  children,
  align = 'center',
}: {
  children: ReactNode;
  align?: 'center' | 'end';
}) {
  return (
    <div className="ui-action-row" data-align={align}>
      {children}
    </div>
  );
}
