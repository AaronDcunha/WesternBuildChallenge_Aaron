import { useId, useLayoutEffect, useRef, type ReactNode } from 'react';
import { Stack } from '@/components/layout/Stack';
import { SectionHeading } from './Text';

/** Opens a native modal and returns focus to its trigger when dismissed. */
export function Modal({
  title,
  onDismiss,
  children,
}: {
  title: string;
  onDismiss: () => void;
  children: ReactNode;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const headingId = useId();

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    const trigger = document.activeElement;
    if (!dialog) return;

    if (typeof dialog.showModal === 'function') dialog.showModal();
    else dialog.setAttribute('open', '');

    return () => {
      if (typeof dialog.close === 'function') dialog.close();
      if (trigger instanceof HTMLElement && trigger.isConnected)
        trigger.focus();
    };
  }, []);

  return (
    <dialog
      ref={dialogRef}
      className="ui-modal"
      aria-labelledby={headingId}
      onCancel={(event) => {
        event.preventDefault();
        onDismiss();
      }}
    >
      <Stack gap="roomy">
        <SectionHeading id={headingId}>{title}</SectionHeading>
        {children}
      </Stack>
    </dialog>
  );
}
