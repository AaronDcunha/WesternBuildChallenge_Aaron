import { useLayoutEffect, useRef } from 'react';
import { useLocation, useNavigationType } from 'react-router';

/** Restores scroll on history navigation while leaving same-screen filter edits in place. */
export function useRouteScroll({
  key,
  pathname,
}: Pick<ReturnType<typeof useLocation>, 'key' | 'pathname'>) {
  const navigation = useNavigationType();
  const entries = useRef(new Map<string, number>());
  const previousPath = useRef(pathname);
  const previousKey = useRef(key);

  useLayoutEffect(() => {
    const prior = window.history.scrollRestoration;
    window.history.scrollRestoration = 'manual';

    return () => {
      window.history.scrollRestoration = prior;
    };
  }, []);

  useLayoutEffect(() => {
    if (navigation === 'REPLACE' && previousKey.current !== key) {
      entries.current.delete(previousKey.current);
    }

    if (previousPath.current !== pathname) {
      const target = navigation === 'POP' ? (entries.current.get(key) ?? 0) : 0;
      if (window.scrollY !== target) window.scrollTo(0, target);
    }

    previousPath.current = pathname;
    previousKey.current = key;

    function remember() {
      entries.current.set(key, window.scrollY);
    }

    remember();
    window.addEventListener('scroll', remember, { passive: true });
    return () => window.removeEventListener('scroll', remember);
  }, [key, pathname, navigation]);
}
