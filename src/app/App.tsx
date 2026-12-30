import type { ReactNode } from 'react';
import { Navigate, Outlet, Route, Routes } from 'react-router';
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

/** Renders shared navigation and the active route, with a theme link in development builds. */
function AppLayout({ local }: { local?: LocalCatalog }) {
  useRouteScroll();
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
    ...(import.meta.env.DEV
      ? [{ label: 'Theme preview', to: '/dev/theme' }]
      : []),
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

/** Defines the marketplace routes, including unknown-path recovery and the development-only preview. */
export function App({
  catalog = bundledCatalog,
  local,
}: {
  catalog?: ListingCatalog;
  local?: LocalCatalog;
}) {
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
        <Routes>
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
                <Route path="catalog" element={<CatalogPage local={local} />} />
                <Route
                  path="saved-searches"
                  element={catalogRoute(() => (
                    <SavedSearchesPage
                      key={local.workspace?.id}
                      searches={local.workspace?.searches ?? []}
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

            {import.meta.env.DEV && (
              <Route path="dev/theme" element={<ThemePreviewPage />} />
            )}
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
      </ScreeningProvider>
    </ShortlistProvider>
  );
}
