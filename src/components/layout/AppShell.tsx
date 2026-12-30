import type { ReactNode } from 'react';
import { Link, NavLink, type NavLinkProps } from 'react-router';

interface NavigationItem {
  label: string;
  to: NavLinkProps['to'];
  end?: boolean;
  count?: number;
}

interface AppShellProps {
  title: string;
  homeTo?: NavLinkProps['to'];
  navigation: readonly NavigationItem[];
  children: ReactNode;
}

/** Supplies the shared header, active navigation, and content container for the supplied routes. */
export function AppShell({
  title,
  homeTo = '/',
  navigation,
  children,
}: AppShellProps) {
  return (
    <>
      <header className="site-header">
        <div className="site-container site-header-content">
          <Link to={homeTo} className="site-title">
            {title}
          </Link>

          <nav aria-label="Primary" className="site-navigation">
            {navigation.map(({ label, to, end, count }) => (
              <NavLink
                key={label}
                to={to}
                end={end}
                className="site-navigation-link"
              >
                {label}
                {count !== undefined && ` (${count})`}
              </NavLink>
            ))}
          </nav>
        </div>
      </header>

      <main className="site-container site-main">{children}</main>
    </>
  );
}
