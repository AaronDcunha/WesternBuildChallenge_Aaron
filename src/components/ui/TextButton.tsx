import type { ComponentPropsWithoutRef } from 'react';

type TextButtonProps = Omit<
  ComponentPropsWithoutRef<'button'>,
  'className' | 'style'
>;

export function TextButton({ type = 'button', ...props }: TextButtonProps) {
  return <button {...props} type={type} className="ui-text-button" />;
}
