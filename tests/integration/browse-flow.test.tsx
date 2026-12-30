import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { beforeEach, expect, it } from 'vitest';
import { App } from '@/app/App';
import type { Listing, ListingCatalog } from '@/domain/properties/listing';
import { screeningStorageKey } from '@/state/screening-store';
import { workedListing } from '../fixtures/finance-listing';

beforeEach(() => localStorage.removeItem(screeningStorageKey));

function listing(
  id: string,
  address: string,
  overrides: Partial<Listing> = {},
): Listing {
  return {
    ...workedListing,
    id,
    address,
    city: 'Dallas',
    state: 'TX',
    zip: '75201',
    ...overrides,
  };
}

function open(path: string, catalog?: ListingCatalog) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App catalog={catalog} />
    </MemoryRouter>,
  );
}

function tableRows() {
  return within(screen.getByRole('table', { name: 'Matching properties' }))
    .getAllByRole('row')
    .slice(1);
}

function resultNames() {
  return tableRows().map((row) => within(row).getByRole('link').textContent);
}

// Base Flip and Hold use different leaders, and both responsive layouts consume the same order.
it('shows the expected catalog leaders for both strategies', async () => {
  const user = userEvent.setup();
  open('/');

  expect(resultNames()[0]).toBe('1238 Ash Dr');
  expect(screen.getByText('25 listings')).toBeVisible();
  expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();

  await user.click(screen.getByRole('radio', { name: 'Hold' }));

  const cards = within(
    screen.getByRole('list', { name: 'Matching properties' }),
  ).getAllByRole('link');
  expect(cards.map((link) => link.textContent)).toEqual(resultNames());
  expect(resultNames()[0]).toBe('754 Mesquite Dr');
});

// Apply search, OR city filters, a property type, and a cost cap together. Missing resale leaves cost usable.
it('includes an exact cap, excludes a cost above it, and retains a listing without a return', () => {
  const missing = { value: null, reason: 'missing' } as const;
  const catalog = {
    diagnostics: [],
    listings: [
      listing('a', '10 Main St', {
        propertyType: 'Duplex',
        arvEstimateUsd: missing,
      }),
      listing('b', '20 Main St', { propertyType: 'Duplex', city: 'Austin' }),
      listing('c', '30 Main St', {
        propertyType: 'Duplex',
        askingPriceUsd: { value: 100_001, reason: null },
      }),
      listing('d', '40 Main St', {
        propertyType: 'Duplex',
        repairEstimateUsd: missing,
      }),
      listing('e', '50 Main St', { propertyType: 'Condo' }),
      listing('f', '60 Oak St', { propertyType: 'Duplex' }),
      listing('g', '70 Main St', { propertyType: 'Duplex', city: 'Houston' }),
    ],
  };

  open(
    '/?city=Dallas&city=Austin&type=Duplex&q=main&maxModeledCost=127500',
    catalog,
  );

  expect(resultNames()).toEqual(['20 Main St', '10 Main St']);
  expect(within(tableRows()[1]!).getByText('$127,500')).toBeVisible();
  expect(within(tableRows()[1]!).getAllByText('Unavailable')).toHaveLength(2);
  expect(
    screen.getByText(
      'Excluded 1 with unavailable modeled cost under this cap.',
    ),
  ).toBeVisible();
});

// The minimum return can include a loss; unavailable returns cannot meet the threshold.
it('filters returns with a negative minimum and excludes unavailable returns', () => {
  const catalog = {
    diagnostics: [],
    listings: [
      listing('small-loss', '10 Main St', {
        repairEstimateUsd: { value: 0, reason: null },
        arvEstimateUsd: { value: 110_000, reason: null },
      }),
      listing('large-loss', '20 Main St', {
        repairEstimateUsd: { value: 0, reason: null },
        arvEstimateUsd: { value: 100_000, reason: null },
      }),
      listing('unavailable', '30 Main St', {
        arvEstimateUsd: { value: null, reason: 'missing' },
      }),
    ],
  };

  open('/?minReturn=-5', catalog);

  expect(resultNames()).toEqual(['10 Main St']);
  expect(within(tableRows()[0]!).getByText('-3.81%')).toBeVisible();
});

// A cap draft can be invalid during editing. It must not change the applied result until it is valid or cleared.
it('keeps the previous cap during an invalid edit and resets it on clear', async () => {
  const user = userEvent.setup();
  open('/?maxModeledCost=0');
  await user.click(screen.getByRole('button', { name: 'Filters' }));

  await user.type(
    screen.getByRole('textbox', { name: 'Max estimated cost' }),
    'oops',
  );

  expect(screen.getByRole('alert')).toHaveTextContent(
    'The previous filter is still applied.',
  );
  expect(
    screen.getByText('No listings match these filters.', { exact: false }),
  ).toBeVisible();

  await user.click(screen.getByRole('button', { name: 'Clear filters' }));

  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Filters' }));
  expect(
    screen.getByRole('textbox', { name: 'Max estimated cost' }),
  ).toHaveValue('');
  expect(screen.getByText('25 listings')).toBeVisible();
});

// Equal unavailable columns should be stable by ID regardless of the direction.
it('sorts unavailable values last in both directions without displaying recommended ranks', async () => {
  const user = userEvent.setup();
  const unavailable = { value: null, reason: 'missing' } as const;
  open('/', {
    diagnostics: [],
    listings: [
      listing('z', '40 Main St', { askingPriceUsd: unavailable }),
      listing('b', '20 Main St', {
        askingPriceUsd: { value: 200_000, reason: null },
      }),
      listing('a', '10 Main St'),
      listing('y', '30 Main St', { askingPriceUsd: unavailable }),
    ],
  });

  const heading = screen.getByRole('button', { name: 'Asking price' });
  await user.click(heading);

  expect(resultNames()).toEqual([
    '10 Main St',
    '20 Main St',
    '30 Main St',
    '40 Main St',
  ]);
  expect(heading.closest('th')).toHaveAttribute('aria-sort', 'ascending');
  expect(screen.queryByText('Rank 1')).not.toBeInTheDocument();

  await user.click(heading);

  expect(resultNames()).toEqual([
    '20 Main St',
    '10 Main St',
    '30 Main St',
    '40 Main St',
  ]);
  expect(heading.closest('th')).toHaveAttribute('aria-sort', 'descending');
});

// A Pending deal can have a strong yield, but opt-in does not grant a numbered rank.
it('lets Maya view Pending deals without promoting them in Recommended order', async () => {
  const user = userEvent.setup();
  open('/?strategy=hold');

  expect(resultNames()).not.toContain('4166 Pine Ave');
  await user.click(screen.getByRole('button', { name: 'Filters' }));

  await user.selectOptions(
    screen.getByRole('combobox', { name: 'Listing status' }),
    'all',
  );

  expect(screen.getByText('30 listings')).toBeVisible();
  expect(resultNames()).toHaveLength(25);
  expect(resultNames()).not.toContain('4166 Pine Ave');
  await user.click(screen.getByRole('button', { name: 'Done' }));
  await user.click(screen.getByRole('button', { name: 'Next' }));
  expect(resultNames()).toHaveLength(5);
  expect(resultNames()).toContain('4166 Pine Ave');
  expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();
  await user.click(screen.getByRole('button', { name: 'Previous' }));
  expect(resultNames()).toHaveLength(25);
  await user.click(screen.getByRole('button', { name: 'Next' }));
  await user.click(screen.getByRole('button', { name: 'Filters' }));

  await user.selectOptions(
    screen.getByRole('combobox', { name: 'Listing status' }),
    'pending',
  );

  expect(screen.getByText('5 listings')).toBeVisible();
  expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();
  const row = tableRows().find((item) =>
    item.textContent?.includes('4166 Pine Ave'),
  )!;
  expect(within(row).getByText('10.82%')).toBeVisible();
  expect(within(row).queryByText(/^Rank /)).not.toBeInTheDocument();
});

// A direct link can open a property with a strategy, real calculations, and a Browse recovery link.
it('opens a Hold detail deep link and explains its figures', async () => {
  const user = userEvent.setup();
  open('/properties/P024?strategy=hold');

  expect(
    screen.getByRole('heading', { name: '7250 Hickory Ct' }),
  ).toBeVisible();
  expect(screen.getByRole('radio', { name: 'Hold' })).toBeChecked();
  expect(
    within(screen.getByRole('region', { name: 'Base estimate' })).getByText(
      '10.36%',
    ),
  ).toBeVisible();
  expect(screen.getAllByText('$109,850')).toHaveLength(2);
  expect(screen.getByText(/Confirm rent covers both units/)).toBeVisible();

  await user.click(screen.getByRole('link', { name: 'Back to Browse' }));

  expect(
    screen.getByRole('heading', { name: 'Browse properties' }),
  ).toBeVisible();
  expect(screen.getByRole('radio', { name: 'Hold' })).toBeChecked();
});

// Missing inputs retain independent cost figures. Missing IDs receive a clear route fallback.
it('explains a missing return and recovers from a missing property link', () => {
  const catalog = {
    diagnostics: [],
    listings: [
      listing('missing-arv', '10 Main St', {
        arvEstimateUsd: { value: null, reason: 'missing' },
      }),
    ],
  };
  const { unmount } = open('/properties/missing-arv', catalog);

  expect(
    screen.getAllByText('Resale estimate unavailable').length,
  ).toBeGreaterThan(0);
  expect(screen.getAllByText('$127,500')).toHaveLength(2);
  unmount();

  open('/properties/nonexistent', catalog);
  expect(
    screen.getByRole('heading', { name: 'Property not found' }),
  ).toBeVisible();
  expect(screen.getByRole('link', { name: 'Back to Browse' })).toBeVisible();
});

// An empty catalog is a data availability state, distinct from an empty search.
it('reports an unavailable catalog', () => {
  open('/', { listings: [], diagnostics: [{ code: 'invalid-batch' }] });

  expect(screen.getByText(/Listing data is unavailable/)).toBeVisible();
  expect(screen.queryByText(/No listings match/)).not.toBeInTheDocument();
});
