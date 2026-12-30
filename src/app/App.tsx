import { Outlet, Route, Routes } from 'react-router';
import { AppShell } from '@/components/layout/AppShell';
import { Stack } from '@/components/layout/Stack';
import { PageIntro } from '@/components/ui/PageIntro';
import { TextLink } from '@/components/ui/TextLink';
import { loadBundledCatalog } from '@/data/bundled-catalog';
import { ThemePreviewPage } from '@/dev/ThemePreviewPage';
import type { ListingCatalog } from '@/domain/properties/listing';
import { BrowsePage } from '@/features/browse/BrowsePage';
import { PropertyDetailPage } from '@/features/property-detail/PropertyDetailPage';
import { ShortlistFeedback } from '@/features/shortlist/ShortlistFeedback';
import { ShortlistPage } from '@/features/shortlist/ShortlistPage';
import { ShortlistProvider } from '@/state/ShortlistProvider';
import { ScreeningProvider } from '@/state/ScreeningProvider';
import { useShortlist } from '@/state/shortlist-context';
import { useRouteScroll } from './use-route-scroll';

const bundledCatalog = loadBundledCatalog();

/** Renders shared navigation and the active route, with a theme link in development builds. */
function AppLayout() {
  useRouteScroll();
  const savedCount = useShortlist((state) => state.savedIds.length);

  const navigation = [
    { label: 'Browse', to: '/', end: true },
    { label: 'Shortlist', to: '/shortlist', count: savedCount },
    ...(import.meta.env.DEV
      ? [{ label: 'Theme preview', to: '/dev/theme' }]
      : []),
  ];

  return (
    <AppShell title="Investor Marketplace" navigation={navigation}>
      <Stack gap="compact">
        <ShortlistFeedback />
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
}: {
  catalog?: ListingCatalog;
}) {
  return (
    <ShortlistProvider>
      <ScreeningProvider>
        <Routes>
          <Route element={<AppLayout />}>
            <Route index element={<BrowsePage catalog={catalog} />} />
            <Route
              path="properties/:id"
              element={<PropertyDetailPage listings={catalog.listings} />}
            />
            <Route
              path="shortlist"
              element={<ShortlistPage listings={catalog.listings} />}
            />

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
