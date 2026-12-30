import type { ReactNode } from 'react';
import { useLocation } from 'react-router';
import { TextLink } from '@/components/ui/TextLink';
import type { Strategy } from '@/domain/finance/evaluate-deal';

/** Opens a listing over the current route, with an ordinary href for new tabs and copied links. */
export function PropertyLink({
  id,
  strategy,
  detailState,
  emphasis,
  label,
  children,
}: {
  id: string;
  strategy?: Strategy;
  detailState?: object;
  emphasis?: 'normal' | 'strong';
  label?: string;
  children: ReactNode;
}) {
  const propertyBackground = useLocation();

  return (
    <TextLink
      emphasis={emphasis}
      aria-label={label}
      to={{
        pathname: `/properties/${encodeURIComponent(id)}`,
        search: strategy ? `?strategy=${strategy}` : '',
      }}
      state={{ ...detailState, propertyBackground }}
      onClick={(event) => {
        if (
          event.button === 0 &&
          !event.metaKey &&
          !event.ctrlKey &&
          !event.shiftKey &&
          !event.altKey
        ) {
          event.currentTarget.focus({ preventScroll: true });
        }
      }}
    >
      {children}
    </TextLink>
  );
}
