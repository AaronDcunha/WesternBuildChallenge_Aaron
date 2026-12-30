import type { ComponentPropsWithoutRef } from 'react';

type TextButtonProps = Omit<
  ComponentPropsWithoutRef<'button'>,
  'className' | 'style'
> & { variant?: 'text' | 'primary' | 'secondary' };

export function TextButton({
  type = 'button',
  variant = 'text',
  ...props
}: TextButtonProps) {
  return (
    <button
      {...props}
      type={type}
      className="ui-text-button"
      data-variant={variant}
    />
  );
}
