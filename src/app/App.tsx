import { useLayoutEffect, useRef, type ReactNode } from 'react';
import {
  Navigate,
  Outlet,
  Route,
  Routes,
  matchPath,
  useLocation,
  useNavigate,
} from 'react-router';
import { AppShell } from '@/components/layout/AppShell';
import { Stack } from '@/components/layout/Stack';
import { PageIntro } from '@/components/ui/PageIntro';
import { Text } from '@/components/ui/Text';
import { TextLink } from '@/components/ui/TextLink';
import { loadBundledCatalog } from '@/data/bundled-catalog';
import { ThemePreviewPage } from '@/dev/ThemePreviewPage';
import type { useBrowserWorkspace } from '@/data/use-browser-workspace';
import type { ListingCatalog } from '@/domain/properties/listing';
import { BrowsePage } from '@/features/browse/BrowsePage';
import { propertyRouteStateSchema } from '@/features/deals/property-route';
import { CatalogPage } from '@/features/catalog/CatalogPage';
import { AlertsPage } from '@/features/saved-searches/AlertsPage';
import { SavedSearchesPage } from '@/features/saved-searches/SavedSearchesPage';
import { PropertyDetailPage } from '@/features/property-detail/PropertyDetailPage';
import { ShortlistFeedback } from '@/features/shortlist/ShortlistFeedback';
import { ShortlistPage } from '@/features/shortlist/ShortlistPage';
import { ShortlistProvider } from '@/state/ShortlistProvider';
import { ScreeningProvider } from '@/state/ScreeningProvider';
import { useShortlist } from '@/state/shortlist-context';
import { useRouteScroll } from './use-route-scroll';

const bundledCatalog =
  import.meta.env.MODE === 'test' ? loadBundledCatalog() : undefined;
type LocalCatalog = ReturnType<typeof useBrowserWorkspace>;

/** Renders shared navigation and the active route. */
function AppLayout({ local }: { local?: LocalCatalog }) {
  const savedCount = useShortlist((state) => state.savedIds.length);

  const navigation = [
    { label: 'Browse', to: '/', end: true },
    { label: 'Shortlist', to: '/shortlist', count: savedCount },
    ...(local
      ? [
          { label: 'Saved searches', to: '/saved-searches' },
          {
            label: 'Alerts',
            to: '/alerts',
            count:
              local.workspace?.alerts.filter(({ read }) => !read).length ?? 0,
          },
          { label: 'My catalog', to: '/catalog' },
        ]
      : []),
    { label: 'Theme preview', to: '/dev/theme' },
  ];

  return (
    <AppShell title="Investor Marketplace" navigation={navigation}>
      <Stack gap="compact">
        <ShortlistFeedback />
        {local?.unavailable && (
          <Text role="alert">
            Browser catalog storage is unavailable. Import and editing are
            paused.
          </Text>
        )}
        <Outlet />
      </Stack>
    </AppShell>
  );
}

/** Keeps the actual page mounted behind a listing dialog and lets native history dismiss it. */
function useListingOverlay() {
  const location = useLocation();
  const navigate = useNavigate();
  const background = matchPath('/properties/:id', location.pathname)
    ? propertyRouteStateSchema.safeParse(location.state).data
        ?.propertyBackground
    : undefined;

  useRouteScroll(background ?? location);

  return {
    pageLocation: background ?? location,
    background,
    close: () => void navigate(-1),
  };
}

function NotFoundPage() {
  return (
    <Stack gap="roomy">
      <PageIntro
        title="Page not found"
        description="This address does not match a marketplace page."
      />

      <TextLink to="/">Back to Browse</TextLink>
    </Stack>
  );
}

/** Defines the marketplace routes, including Theme Preview and unknown-path recovery. */
export function App({
  catalog = bundledCatalog,
  local,
}: {
  catalog?: ListingCatalog;
  local?: LocalCatalog;
}) {
  const overlay = useListingOverlay();
  const pageRef = useRef<HTMLDivElement>(null);
  const isOverlayOpen = !!overlay.background;

  useLayoutEffect(() => {
    const page = pageRef.current;
    if (!page || !isOverlayOpen) return;

    page.setAttribute('inert', '');
    page.setAttribute('aria-hidden', 'true');
    return () => {
      page.removeAttribute('inert');
      page.removeAttribute('aria-hidden');
    };
  }, [isOverlayOpen]);

  /** Keeps catalog-dependent pages out of a false not-found state while storage opens. */
  function catalogRoute(render: (ready: ListingCatalog) => ReactNode) {
    if (catalog) return render(catalog);
    return (
      <PageIntro
        title="Loading catalog…"
        description="Opening listings in this browser."
      />
    );
  }

  return (
    <ShortlistProvider workspaceId={local?.workspace?.id}>
      <ScreeningProvider>
        <div ref={pageRef}>
          <Routes location={overlay.pageLocation}>
            <Route element={<AppLayout local={local} />}>
              <Route
                index
                element={catalogRoute((ready) => (
                  <BrowsePage
                    key={local?.workspace?.id}
                    catalog={ready}
                    catalogRevision={local?.workspace?.revision}
                    savedSearches={local?.workspace?.searches}
                    onSaveSearch={
                      local?.workspace && !local.unavailable
                        ? local.saveSearch
                        : undefined
                    }
                  />
                ))}
              />
              <Route
                path="properties/:id"
                element={catalogRoute((ready) => (
                  <PropertyDetailPage
                    listings={ready.listings}
                    catalogRevision={local?.workspace?.revision}
                  />
                ))}
              />
              <Route
                path="shortlist"
                element={catalogRoute((ready) => (
                  <ShortlistPage listings={ready.listings} />
                ))}
              />
              {local && (
                <>
                  <Route
                    path="catalog"
                    element={<CatalogPage local={local} />}
                  />
                  <Route
                    path="saved-searches"
                    element={catalogRoute(() => (
                      <SavedSearchesPage
                        key={local.workspace?.id}
                        searches={local.workspace?.searches ?? []}
                        onDelete={
                          local.workspace && !local.unavailable
                            ? local.deleteSearch
                            : undefined
                        }
                        onSave={
                          local.workspace && !local.unavailable
                            ? local.saveSearch
                            : undefined
                        }
                      />
                    ))}
                  />
                  <Route
                    path="alerts"
                    element={catalogRoute(() => (
                      <AlertsPage
                        key={local.workspace?.id}
                        alerts={local.workspace?.alerts ?? []}
                        onRead={
                          local.workspace && !local.unavailable
                            ? local.readAlert
                            : undefined
                        }
                      />
                    ))}
                  />
                  <Route
                    path="admin/listings"
                    element={<Navigate to="/catalog" replace />}
                  />
                </>
              )}

              <Route path="dev/theme" element={<ThemePreviewPage />} />
              <Route path="*" element={<NotFoundPage />} />
            </Route>
          </Routes>
        </div>
        {overlay.background && (
          <Routes>
            <Route
              path="properties/:id"
              element={catalogRoute((ready) => (
                <PropertyDetailPage
                  listings={ready.listings}
                  catalogRevision={local?.workspace?.revision}
                  onClose={overlay.close}
                />
              ))}
            />
          </Routes>
        )}
      </ScreeningProvider>
    </ShortlistProvider>
  );
}
