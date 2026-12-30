import type { HTMLAttributes } from 'react';

export type StackGap =
  'tight' | 'compact' | 'regular' | 'roomy' | 'page' | 'section';

type StackProps = Omit<HTMLAttributes<HTMLElement>, 'className' | 'style'> & {
  as?: 'div' | 'section' | 'ul';
  gap?: StackGap;
};

export function Stack({
  as: Element = 'div',
  gap = 'regular',
  children,
  ...props
}: StackProps) {
  return (
    <Element {...props} className="ui-stack" data-gap={gap}>
      {children}
    </Element>
  );
}
