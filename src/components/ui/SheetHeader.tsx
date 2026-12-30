import type { ReactNode } from 'react';

/** Keeps the listing identity, actions and dismissal control on one compact row. */
export function SheetHeader({
  title,
  id,
  metadata,
  actions,
  onClose,
}: {
  title: string;
  id?: string;
  metadata?: ReactNode;
  actions?: ReactNode;
  onClose?: () => void;
}) {
  return (
    <header className="ui-sheet-header">
      <div className="ui-sheet-identity">
        <h1 id={id} className="ui-sheet-title" title={title}>
          {title}
        </h1>
        {metadata}
      </div>
      {actions}
      {onClose && (
        <button
          type="button"
          className="ui-sheet-close"
          aria-label="Close listing"
          onClick={onClose}
        >
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <path d="m6 6 12 12M18 6 6 18" />
          </svg>
        </button>
      )}
    </header>
  );
}
