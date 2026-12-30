import { useState, type ReactNode } from 'react';

/** Groups secondary content behind a native disclosure, with optional deferred rendering on first open. */
export function Disclosure({
  title,
  children,
  defer = false,
}: {
  title: string;
  children: ReactNode;
  defer?: boolean;
}) {
  const [opened, setOpened] = useState(false);

  return (
    <details
      className="ui-disclosure"
      onToggle={(event) => {
        if (defer && event.currentTarget.open) setOpened(true);
      }}
    >
      <summary>{title}</summary>
      {(!defer || opened) && (
        <div className="ui-disclosure-body">{children}</div>
      )}
    </details>
  );
}
