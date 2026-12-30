import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import { App } from './App';

function renderRoute(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
}

describe('marketplace routing', () => {
  // A duplicate query key and a zero-valued cap must leave the app shell usable.
  it.each(['/', '/?city=Dallas&city=Atlanta', '/?maxModeledCost=0'])(
    'opens Browse at %s',
    (path) => {
      renderRoute(path);

      expect(
        screen.getByRole('heading', { name: 'Browse properties', level: 1 }),
      ).toBeVisible();
      expect(screen.getByRole('link', { name: 'Browse' })).toHaveAttribute(
        'aria-current',
        'page',
      );
    },
  );

  // A direct link must work without first visiting Browse.
  it('opens Shortlist directly', () => {
    renderRoute('/shortlist');

    expect(
      screen.getByRole('heading', { name: 'Shortlist', level: 1 }),
    ).toBeVisible();
    expect(screen.getByRole('link', { name: 'Shortlist (0)' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(screen.getByRole('link', { name: 'Browse' })).not.toHaveAttribute(
      'aria-current',
    );
  });

  // An unknown child path, stale bookmark, or encoded unknown path must offer recovery.
  it.each(['/unknown', '/shortlist/unknown', '/%E2%98%83'])(
    'offers a way back to Browse from %s',
    async (path) => {
      const user = userEvent.setup();
      renderRoute(path);

      expect(
        screen.getByRole('heading', { name: 'Page not found', level: 1 }),
      ).toBeVisible();

      await user.click(screen.getByRole('link', { name: 'Back to Browse' }));
      expect(
        screen.getByRole('heading', { name: 'Browse properties', level: 1 }),
      ).toBeVisible();
    },
  );

  // The theme preview must remain reachable in development for component checks.
  it('opens the theme preview in development', () => {
    renderRoute('/dev/theme');

    expect(
      screen.getByRole('heading', { name: 'Theme preview', level: 1 }),
    ).toBeVisible();
  });
});
