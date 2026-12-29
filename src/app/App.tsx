import { Link, NavLink, Outlet, Route, Routes } from 'react-router';
import { PageIntro } from '@/components/ui/PageIntro';
import { ThemePreviewPage } from '@/dev/ThemePreviewPage';

/** Renders shared navigation and the active route, with a theme link in development builds. */
function AppLayout() {
  return (
    <>
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-4">
          <Link to="/" className="text-lg font-semibold">
            Investor Marketplace
          </Link>

          <nav aria-label="Primary" className="flex flex-wrap gap-2">
            <NavLink
              to="/"
              end
              className="rounded-control px-3 py-2 aria-[current=page]:bg-accent"
            >
              Browse
            </NavLink>
            <NavLink
              to="/shortlist"
              className="rounded-control px-3 py-2 aria-[current=page]:bg-accent"
            >
              Shortlist
            </NavLink>
            {import.meta.env.DEV && (
              <NavLink
                to="/dev/theme"
                className="rounded-control px-3 py-2 aria-[current=page]:bg-accent"
              >
                Theme preview
              </NavLink>
            )}
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8">
        <Outlet />
      </main>
    </>
  );
}

function NotFoundPage() {
  return (
    <>
      <PageIntro
        title="Page not found"
        description="This address does not match a marketplace page."
      />

      <Link className="mt-4 inline-block underline" to="/">
        Back to Browse
      </Link>
    </>
  );
}

/** Defines the marketplace routes, including unknown-path recovery and the development-only preview. */
export function App() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route
          index
          element={
            <PageIntro
              title="Browse properties"
              description="Listing screening is coming in the next project phases."
            />
          }
        />
        <Route
          path="shortlist"
          element={
            <PageIntro
              title="Shortlist"
              description="Saved properties and comparison will appear here."
            />
          }
        />

        {import.meta.env.DEV && (
          <Route path="dev/theme" element={<ThemePreviewPage />} />
        )}
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
