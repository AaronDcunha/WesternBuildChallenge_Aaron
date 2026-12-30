import type { HTMLAttributes } from 'react';
import type { StackGap } from '@/components/layout/Stack';

type PanelProps = Omit<HTMLAttributes<HTMLElement>, 'className' | 'style'> & {
  as?: 'div' | 'section' | 'li';
  gap?: StackGap;
  density?: 'compact' | 'standard';
  tone?: 'surface' | 'plain';
};

export function Panel({
  as: Element = 'div',
  gap = 'compact',
  density = 'standard',
  tone = 'surface',
  children,
  ...props
}: PanelProps) {
  return (
    <Element
      {...props}
      className="ui-panel ui-stack"
      data-gap={gap}
      data-density={density}
      data-tone={tone}
    >
      {children}
    </Element>
  );
}
