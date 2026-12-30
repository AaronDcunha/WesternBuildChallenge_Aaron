import { useBrowserWorkspace } from '@/data/use-browser-workspace';
import { App } from './App';

/** Connects route composition to this browser's private catalog. */
export function Marketplace() {
  const local = useBrowserWorkspace();
  return <App catalog={local.catalog} local={local} />;
}
