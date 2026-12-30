import { fireEvent, render, screen } from '@testing-library/react';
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

  // Editing a dev palette updates the semantic source temporarily, without leaking changes into the app.
  it('applies and restores a development palette override', () => {
    const root = document.documentElement.style;
    root.setProperty('--palette-slate', '#546a7b');
    try {
      const { unmount } = renderRoute('/dev/theme');
      const picker = screen.getByLabelText('Primary', { selector: 'input' });
      const hex = screen.getByRole('textbox', { name: 'Primary hex' });
      const download = screen.getByRole('button', {
        name: 'Download palette CSS',
      });

      // The picker and editable hex stay synchronized in both directions.
      fireEvent.change(picker, {
        target: { value: '#243e52' },
      });
      expect(root.getPropertyValue('--palette-slate')).toBe('#243e52');
      expect(hex).toHaveValue('#243e52');
      fireEvent.change(hex, { target: { value: 'AABBCC' } });
      expect(picker).toHaveValue('#aabbcc');
      expect(root.getPropertyValue('--palette-slate')).toBe('#aabbcc');

      // A partial or malformed draft only changes the input and blocks export.
      fireEvent.change(hex, { target: { value: '#12xy' } });
      expect(hex).toHaveAttribute('aria-invalid', 'true');
      expect(picker).toHaveValue('#aabbcc');
      expect(download).toBeDisabled();

      fireEvent.click(screen.getByRole('button', { name: 'Reset' }));
      expect(hex).toHaveValue('#546a7b');
      expect(picker).toHaveValue('#546a7b');
      expect(download).toBeEnabled();

      unmount();
      expect(root.getPropertyValue('--palette-slate')).toBe('#546a7b');
    } finally {
      root.removeProperty('--palette-slate');
    }
  });
});
