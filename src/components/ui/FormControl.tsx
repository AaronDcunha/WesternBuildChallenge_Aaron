import type { ComponentPropsWithoutRef, ReactNode } from 'react';

type InputProps = Omit<
  ComponentPropsWithoutRef<'input'>,
  'className' | 'style'
>;
type SelectProps = Omit<
  ComponentPropsWithoutRef<'select'>,
  'className' | 'style'
>;

export function FormInput(props: InputProps) {
  return <input {...props} className="ui-form-control" />;
}

export function FormSelect(props: SelectProps) {
  return <select {...props} className="ui-form-control" />;
}

export function FormField({
  label,
  children,
  layout = 'stack',
}: {
  label: string;
  children: ReactNode;
  layout?: 'stack' | 'inline';
}) {
  return (
    <label className="ui-form-field" data-layout={layout}>
      {label}
      {children}
    </label>
  );
}

export function ChoiceLabel({ children }: { children: ReactNode }) {
  return <label className="ui-choice-label">{children}</label>;
}
