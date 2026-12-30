import type { ReactNode } from 'react';

interface FactGridProps {
  items: readonly { label: string; value: ReactNode }[];
  variant?: 'facts' | 'summary' | 'metrics';
}

export function FactGrid({ items, variant = 'facts' }: FactGridProps) {
  return (
    <dl className="ui-fact-grid" data-variant={variant}>
      {items.map(({ label, value }) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}
