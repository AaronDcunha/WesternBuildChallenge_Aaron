import type { ComponentPropsWithoutRef } from 'react';

type TextProps = Omit<ComponentPropsWithoutRef<'p'>, 'className' | 'style'> & {
  size?: 'body' | 'small';
  tone?: 'default' | 'muted' | 'positive' | 'negative';
};

export function Text({
  size = 'body',
  tone = 'default',
  children,
  ...props
}: TextProps) {
  return (
    <p {...props} className="ui-text" data-size={size} data-tone={tone}>
      {children}
    </p>
  );
}

export function SectionHeading({
  children,
  id,
}: Pick<ComponentPropsWithoutRef<'h2'>, 'children' | 'id'>) {
  return (
    <h2 id={id} className="ui-section-heading">
      {children}
    </h2>
  );
}
