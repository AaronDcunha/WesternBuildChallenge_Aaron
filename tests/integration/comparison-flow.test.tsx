import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { App } from '@/app/App';
import { screeningStorageKey } from '@/state/screening-store';
import { shortlistStorageKey } from '@/state/shortlist-storage';
import { workedListing } from '../fixtures/finance-listing';

/** Keeps browser preferences and saved IDs independent between mounted flows. */
function clearStoredState() {
  localStorage.removeItem(shortlistStorageKey);
  localStorage.removeItem(screeningStorageKey);
}

beforeEach(clearStoredState);
afterEach(clearStoredState);

// A repair-heavy deal leads at Base but falls below a zero-repair deal when stressed.
it('reorders recommended Browse results when switching scenarios', async () => {
  const user = userEvent.setup();
  const heavy = { ...workedListing, address: 'Repair-heavy property' };
  const light = {
    ...workedListing,
    id: 'light',
    address: 'Zero-repair property',
    repairEstimateUsd: { value: 0, reason: null },
    arvEstimateUsd: { value: 150_000, reason: null },
  } as const;
  render(
    <MemoryRouter>
      <App catalog={{ listings: [heavy, light], diagnostics: [] }} />
    </MemoryRouter>,
  );
  const results = within(
    screen.getByRole('table', { name: 'Matching properties' }),
  );

  expect(results.getAllByRole('link').map((link) => link.textContent)).toEqual([
    heavy.address,
    light.address,
  ]);
  await user.click(screen.getByRole('button', { name: 'Filters' }));
  await user.selectOptions(
    screen.getByRole('combobox', { name: 'Scenario' }),
    'repairs-plus-20',
  );
  await user.click(screen.getByRole('button', { name: 'Done' }));
  expect(results.getAllByRole('link').map((link) => link.textContent)).toEqual([
    light.address,
    heavy.address,
  ]);
  expect(
    within(results.getAllByRole('row')[1]!).getByRole('cell', { name: '1' }),
  ).toBeVisible();
});

// Four saved properties stay saved when three are selected. Removing selections updates the grid.
it('compares only two or three available saved properties and preserves incomplete figures', async () => {
  const user = userEvent.setup();
  const listings = [
    { ...workedListing, id: 'one', address: 'One' },
    {
      ...workedListing,
      id: 'two',
      address: 'Two',
      arvEstimateUsd: { value: null, reason: 'missing' },
    },
    { ...workedListing, id: 'three', address: 'Three' },
    { ...workedListing, id: 'four', address: 'Four' },
  ] as const;
  const stored = JSON.stringify({
    version: 1,
    savedIds: [...listings.map(({ id }) => id), 'gone'],
  });
  localStorage.setItem(shortlistStorageKey, stored);
  render(
    <MemoryRouter initialEntries={['/shortlist']}>
      <App catalog={{ listings, diagnostics: [] }} />
    </MemoryRouter>,
  );

  expect(
    screen.queryByRole('checkbox', { name: 'Compare gone' }),
  ).not.toBeInTheDocument();
  await user.click(screen.getByRole('checkbox', { name: 'Compare One' }));
  expect(
    screen.queryByRole('table', { name: 'Property comparison' }),
  ).not.toBeInTheDocument();
  await user.click(screen.getByRole('checkbox', { name: 'Compare Two' }));
  await user.click(screen.getByRole('checkbox', { name: 'Compare Three' }));

  const table = within(
    screen.getByRole('table', { name: 'Property comparison' }),
  );
  expect(screen.getByRole('checkbox', { name: 'Compare Four' })).toBeDisabled();
  expect(localStorage.getItem(shortlistStorageKey)).toBe(stored);

  await user.selectOptions(
    screen.getByRole('combobox', { name: 'Scenario' }),
    'repairs-plus-20',
  );
  const flip = within(
    table.getByRole('row', { name: /Repairs \+20% Estimated flip profit/ }),
  );
  expect(flip.getAllByRole('cell').map((cell) => cell.textContent)).toEqual([
    '$37,700',
    'Resale estimate unavailable',
    '$37,700',
  ]);
  await user.click(screen.getByRole('radio', { name: 'Hold' }));
  const hold = within(
    table.getByRole('row', { name: /Repairs \+20% annual net yield/ }),
  );
  expect(hold.getAllByRole('cell').map((cell) => cell.textContent)).toEqual([
    '8.5%',
    '8.5%',
    '8.5%',
  ]);
  await screen.findByRole('group', { name: 'Comparison chart' });

  await user.click(
    screen.getByRole('button', { name: 'Remove from shortlist for One' }),
  );
  expect(screen.getByRole('checkbox', { name: 'Compare Four' })).toBeEnabled();
  await user.click(screen.getByRole('checkbox', { name: 'Compare Two' }));
  expect(
    screen.queryByRole('table', { name: 'Property comparison' }),
  ).not.toBeInTheDocument();
});

// A stress-selected estimate can exceed a cap, and invalid or cancelled edits leave the model unchanged.
it('recalculates the Browse cap only for an applied scenario or valid assumptions', async () => {
  const user = userEvent.setup();
  const listing = { ...workedListing, address: 'Worked property' };
  render(
    <MemoryRouter initialEntries={['/?strategy=flip&maxModeledCost=129000']}>
      <App catalog={{ listings: [listing], diagnostics: [] }} />
    </MemoryRouter>,
  );
  await user.click(screen.getByRole('button', { name: 'Filters' }));
  const scenario = screen.getByRole('combobox', { name: 'Scenario' });
  const edit = screen.getByRole('button', { name: 'Edit assumptions' });
  const input = () =>
    within(
      screen.getByRole('dialog', { name: 'Investment assumptions' }),
    ).getByRole('textbox', {
      name: 'Monthly carrying cost (USD)',
    });

  expect(screen.getByText('1 listing', { exact: true })).toBeVisible();
  await user.selectOptions(scenario, 'repairs-plus-20');
  expect(screen.getByText(/No listings match/)).toBeVisible();
  await user.click(edit);
  await user.clear(input());
  await user.click(screen.getByRole('button', { name: 'Apply assumptions' }));
  expect(input()).toHaveAttribute('aria-invalid', 'true');
  expect(screen.getByRole('alert')).toHaveTextContent('Enter a number.');
  expect(localStorage.getItem(screeningStorageKey)).toBeNull();

  await user.type(input(), '0');
  await user.click(screen.getByRole('button', { name: 'Cancel' }));
  expect(screen.getByText(/No listings match/)).toBeVisible();
  await user.click(edit);
  expect(input()).toHaveValue('750');
  await user.clear(input());
  await user.type(input(), '0');
  await user.click(screen.getByRole('button', { name: 'Apply assumptions' }));
  expect(screen.getByText('1 listing', { exact: true })).toBeVisible();
  expect(
    JSON.parse(localStorage.getItem(screeningStorageKey)!).assumptions
      .monthlyCarryingCostUsd,
  ).toBe(0);

  await user.click(edit);
  await user.click(screen.getByRole('button', { name: 'Reset to defaults' }));
  expect(input()).toHaveValue('750');
  expect(screen.getByText('1 listing', { exact: true })).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'Apply assumptions' }));
  expect(screen.getByText(/No listings match/)).toBeVisible();
});
