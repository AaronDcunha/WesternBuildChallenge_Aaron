import type { ReactNode } from 'react';

/** Colors a favorable or unfavorable financial outcome. Zero and unavailable figures stay neutral. */
export function OutcomeValue({
  value,
  children,
}: {
  value: number | null;
  children: ReactNode;
}) {
  const tone =
    value === null || !Number.isFinite(value) || value === 0
      ? undefined
      : value > 0
        ? 'positive'
        : 'negative';

  return (
    <span className="ui-outcome-value" data-tone={tone}>
      {children}
    </span>
  );
}
