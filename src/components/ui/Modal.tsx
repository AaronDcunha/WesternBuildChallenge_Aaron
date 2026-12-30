import { useId, useLayoutEffect, useRef, type ReactNode } from 'react';
import { Stack } from '@/components/layout/Stack';
import { SheetHeader } from './SheetHeader';
import { SectionHeading } from './Text';

/** Opens a native modal and returns focus to its trigger when dismissed. */
export function Modal({
  title,
  onDismiss,
  children,
  variant = 'standard',
  metadata,
  actions,
}: {
  title: string;
  onDismiss: () => void;
  children: ReactNode;
  variant?: 'standard' | 'sheet';
  metadata?: ReactNode;
  actions?: ReactNode;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const startedOnBackdrop = useRef(false);
  const headingId = useId();
  const sheet = variant === 'sheet';

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    const trigger = document.activeElement;
    if (!dialog) return;

    if (typeof dialog.showModal === 'function') dialog.showModal();
    else dialog.setAttribute('open', '');

    return () => {
      if (typeof dialog.close === 'function') dialog.close();
      if (trigger instanceof HTMLElement) {
        queueMicrotask(() => {
          if (trigger.isConnected) trigger.focus({ preventScroll: true });
        });
      }
    };
  }, []);

  return (
    <dialog
      ref={dialogRef}
      className="ui-modal"
      data-variant={variant}
      aria-labelledby={headingId}
      aria-modal="true"
      onPointerDown={(event) => {
        startedOnBackdrop.current =
          sheet && event.target === event.currentTarget;
      }}
      onClick={(event) => {
        if (!startedOnBackdrop.current || event.target !== event.currentTarget)
          return;

        const { left, right, top, bottom } =
          event.currentTarget.getBoundingClientRect();
        if (
          event.clientX < left ||
          event.clientX >= right ||
          event.clientY < top ||
          event.clientY >= bottom
        )
          onDismiss();
      }}
      onCancel={(event) => {
        event.preventDefault();
        event.stopPropagation();
        onDismiss();
      }}
    >
      {sheet ? (
        <div className="ui-sheet">
          <SheetHeader
            id={headingId}
            title={title}
            metadata={metadata}
            actions={actions}
            onClose={onDismiss}
          />
          <div className="ui-sheet-body">{children}</div>
        </div>
      ) : (
        <Stack gap="roomy">
          <SectionHeading id={headingId}>{title}</SectionHeading>
          {children}
        </Stack>
      )}
    </dialog>
  );
}
