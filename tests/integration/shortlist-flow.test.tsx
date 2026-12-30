import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { App } from '@/app/App';
import { shortlistStorageKey } from '@/state/shortlist-storage';
import { workedListing } from '../fixtures/finance-listing';

beforeEach(() => localStorage.removeItem(shortlistStorageKey));
afterEach(() => localStorage.removeItem(shortlistStorageKey));

// An empty shortlist gives Maya a direct way to find properties and keeps the zero count visible.
it('opens an empty shortlist and links back to Browse', async () => {
  const user = userEvent.setup();
  render(
    <MemoryRouter initialEntries={['/shortlist']}>
      <App />
    </MemoryRouter>,
  );

  expect(screen.getByRole('link', { name: 'Shortlist (0)' })).toHaveAttribute(
    'aria-current',
    'page',
  );
  expect(screen.getByText(/Your shortlist is empty/)).toBeVisible();

  await user.click(screen.getByRole('link', { name: 'Browse properties' }));

  expect(
    screen.getByRole('heading', { name: 'Browse properties' }),
  ).toBeVisible();
});

// Save and remove from different routes must stay in sync across strategy and filter changes.
it('shares the save state and announces actions across Browse, Detail, and Shortlist', async () => {
  const user = userEvent.setup();
  const address = '1238 Ash Dr';
  render(
    <MemoryRouter>
      <App />
    </MemoryRouter>,
  );
  const table = within(
    screen.getByRole('table', { name: 'Matching properties' }),
  );

  await user.click(
    table.getByRole('button', { name: `Save to shortlist for ${address}` }),
  );

  expect(screen.getByRole('link', { name: 'Shortlist (1)' })).toBeVisible();
  expect(screen.getByRole('status')).toHaveTextContent(
    `${address} saved to shortlist`,
  );
  expect(
    within(screen.getByRole('list', { name: 'Matching properties' })).getByRole(
      'button',
      { name: `Remove from shortlist for ${address}` },
    ),
  ).toBeVisible();

  await user.click(table.getByRole('link', { name: address }));
  await user.click(screen.getByRole('radio', { name: 'Hold' }));
  await user.click(
    screen.getByRole('button', {
      name: `Remove from shortlist for ${address}`,
    }),
  );

  expect(screen.getByRole('link', { name: 'Shortlist (0)' })).toBeVisible();
  expect(screen.getByRole('status')).toHaveTextContent(
    `${address} removed from shortlist`,
  );

  await user.click(
    screen.getByRole('button', { name: `Save to shortlist for ${address}` }),
  );
  await user.click(screen.getByRole('link', { name: 'Back to Browse' }));
  await user.type(
    screen.getByRole('searchbox', { name: 'Search properties' }),
    'no-match',
  );

  expect(screen.getByText(/No listings match these filters/)).toBeVisible();
  expect(screen.getByRole('link', { name: 'Shortlist (1)' })).toBeVisible();

  await user.click(screen.getByRole('link', { name: 'Shortlist (1)' }));
  expect(
    within(screen.getByRole('list', { name: 'Saved properties' })).getByRole(
      'link',
      { name: address },
    ),
  ).toBeVisible();

  await user.click(
    screen.getByRole('button', {
      name: `Remove from shortlist for ${address}`,
    }),
  );
  expect(screen.getByText(/Your shortlist is empty/)).toBeVisible();
});

// Resolve saved IDs against the current catalog, including a status change and a listing that disappears.
it('shows a saved property after it becomes Pending and leaves a missing entry removable', async () => {
  const user = userEvent.setup();
  const raw = JSON.stringify({
    version: 1,
    savedIds: ['worked', 'missing-id'],
  });
  localStorage.setItem(shortlistStorageKey, raw);
  const active = { ...workedListing, city: 'Austin', state: 'TX' };
  const pending = {
    ...active,
    status: { kind: 'known', label: 'Pending' },
  } as const;
  const { rerender } = render(
    <MemoryRouter initialEntries={['/shortlist']}>
      <App catalog={{ listings: [active], diagnostics: [] }} />
    </MemoryRouter>,
  );

  expect(screen.getByText('Active')).toBeVisible();
  expect(
    screen.getByText(
      'Listing missing-id is unavailable in the current catalog.',
    ),
  ).toBeVisible();

  rerender(
    <MemoryRouter initialEntries={['/shortlist']}>
      <App catalog={{ listings: [pending], diagnostics: [] }} />
    </MemoryRouter>,
  );

  expect(screen.getByText('Pending')).toBeVisible();
  expect(screen.getByRole('link', { name: 'Shortlist (2)' })).toBeVisible();
  expect(localStorage.getItem(shortlistStorageKey)).toBe(raw);

  await user.click(
    screen.getByRole('button', {
      name: 'Remove from shortlist for missing-id',
    }),
  );

  expect(screen.queryByText(/Listing missing-id/)).not.toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Shortlist (1)' })).toBeVisible();
  expect(localStorage.getItem(shortlistStorageKey)).toBe(
    '{"version":1,"savedIds":["worked"]}',
  );
});

// A future storage version must remain recoverable even when Maya continues saving in this session.
it('explains unsupported storage while keeping shortlist actions available', async () => {
  const user = userEvent.setup();
  const raw = '{"version":50,"savedIds":["P030"]}';
  localStorage.setItem(shortlistStorageKey, raw);
  render(
    <MemoryRouter initialEntries={['/properties/P024']}>
      <App />
    </MemoryRouter>,
  );

  expect(screen.getByRole('alert')).toHaveTextContent(
    'Your stored data is preserved.',
  );

  await user.click(
    screen.getByRole('button', {
      name: 'Save to shortlist for 7250 Hickory Ct',
    }),
  );
  await user.click(screen.getByRole('link', { name: 'Shortlist (1)' }));

  expect(
    within(screen.getByRole('list', { name: 'Saved properties' })).getByRole(
      'link',
      { name: '7250 Hickory Ct' },
    ),
  ).toBeVisible();
  expect(localStorage.getItem(shortlistStorageKey)).toBe(raw);
});

// A write exception should update the current session and give Maya visible feedback about persistence.
it('keeps saved properties visible when browser storage rejects a write', async () => {
  const user = userEvent.setup();
  const write = vi
    .spyOn(Storage.prototype, 'setItem')
    .mockImplementationOnce(() => {
      throw new Error('Quota exceeded');
    });

  try {
    render(
      <MemoryRouter initialEntries={['/properties/P024']}>
        <App />
      </MemoryRouter>,
    );
    await user.click(
      screen.getByRole('button', {
        name: 'Save to shortlist for 7250 Hickory Ct',
      }),
    );

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Shortlist storage is unavailable',
    );
    expect(localStorage.getItem(shortlistStorageKey)).toBeNull();

    await user.click(screen.getByRole('link', { name: 'Shortlist (1)' }));

    expect(
      within(screen.getByRole('list', { name: 'Saved properties' })).getByRole(
        'link',
        { name: '7250 Hickory Ct' },
      ),
    ).toBeVisible();
  } finally {
    write.mockRestore();
  }
});
