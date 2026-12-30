import { expect, test } from '@playwright/test';

// Exercise the cards on mobile and the table on desktop through their visible links.
test('filters Browse, opens a Hold deal, and restores the applied controls', async ({
  page,
  isMobile,
}) => {
  if (isMobile) await page.setViewportSize({ width: 360, height: 640 });
  await page.goto('/');
  const matchResults = page.getByRole(isMobile ? 'list' : 'table', {
    name: 'Matching properties',
  });
  const filtersButton = page.getByRole('button', {
    name: 'Filters',
    exact: true,
  });
  const filters = page.getByRole('dialog', { name: 'Listing filters' });
  await expect(matchResults.getByRole('link').first()).toBeInViewport();
  await expect(filters).toHaveCount(0);
  const hold = page.getByRole('radio', { name: 'Hold' });
  await hold.click();
  await expect(hold).toBeChecked();
  await page
    .getByRole('searchbox', { name: 'Search properties' })
    .fill('Hickory Ct Dallas');
  await filtersButton.click();
  await filters
    .getByRole('textbox', { name: 'Max estimated cost' })
    .fill('110000');
  await filters.getByRole('button', { name: 'Done' }).click();
  await page
    .getByRole('combobox', { name: 'Sort by' })
    .selectOption('modeledCost:asc');

  await expect(
    page.getByRole(isMobile ? 'list' : 'table', {
      name: 'Matching properties',
    }),
  ).toBeVisible();
  await expect(page.getByText('1 listing', { exact: true })).toBeVisible();

  const listing = page.getByRole('link', {
    name: '7250 Hickory Ct',
    exact: true,
  });
  await listing.click();

  await expect(page).toHaveURL(/#\/properties\/P024\?strategy=hold$/);
  const preview = page.getByRole('dialog', { name: '7250 Hickory Ct' });
  await expect(preview).toBeVisible();
  await expect(
    page.getByRole('heading', { name: '7250 Hickory Ct' }),
  ).toBeVisible();
  const overview = preview.getByRole('region', { name: 'Base estimate' });
  await expect(overview.getByText('10.36%', { exact: true })).toBeVisible();
  await expect(
    overview.getByText('Asking price', { exact: true }),
  ).toBeInViewport();
  await expect(
    overview.getByText('Annual NOI', { exact: true }),
  ).toBeInViewport();
  const header = preview.locator('header');
  expect((await header.boundingBox())?.height).toBeLessThanOrEqual(64);
  const bookmark = header.getByRole('button', { name: /Save to shortlist/ });
  await expect(bookmark.locator('svg')).toBeVisible();
  await expect(bookmark).toHaveAttribute('aria-pressed', 'false');
  await expect(
    header.getByRole('button', { name: 'Copy listing link' }),
  ).toBeVisible();
  await expect(
    preview
      .getByRole('group', { name: 'Sensitivity chart' })
      .locator('svg.recharts-surface')
      .first(),
  ).toBeInViewport({ ratio: isMobile ? 0.8 : 0.98 });
  await expect(
    preview.getByRole('combobox', { name: 'Vary one input' }),
  ).toHaveValue('rent');

  await overview.getByRole('radio', { name: 'Flip' }).click();
  await expect(
    overview.getByText('Estimated profit', { exact: true }),
  ).toBeVisible();
  await preview.getByRole('button', { name: 'Close listing' }).click();

  await expect(listing).toBeFocused();
  await expect(page.getByRole('radio', { name: 'Hold' })).toBeChecked();
  await expect(
    page.getByRole('searchbox', { name: 'Search properties' }),
  ).toHaveValue('Hickory Ct Dallas');
  await filtersButton.click();
  await expect(
    filters.getByRole('textbox', { name: 'Max estimated cost' }),
  ).toHaveValue('110000');
  await filters.getByRole('button', { name: 'Done' }).click();
  await expect(page.getByRole('combobox', { name: 'Sort by' })).toHaveValue(
    'modeledCost:asc',
  );
});

// Opening a result deep in the list keeps Browse in place through Back, Forward, backdrop dismissal, and Escape.
test('preserves Browse scroll through popup navigation and dismissal', async ({
  page,
  isMobile,
}) => {
  await page.goto('/');

  const results = page.getByRole(isMobile ? 'list' : 'table', {
    name: 'Matching properties',
  });
  const lastListing = results.getByRole('link').last();
  await lastListing.scrollIntoViewIfNeeded();
  const before = await page.evaluate(() => window.scrollY);
  expect(before).toBeGreaterThan(0);

  await lastListing.click();
  await expect(page).toHaveURL(/#\/properties\//);
  const preview = page.getByRole('dialog');
  await expect(preview).toBeVisible();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(before);
  expect(
    await preview.evaluate(
      (dialog) => getComputedStyle(dialog, '::backdrop').backdropFilter,
    ),
  ).toMatch(/^blur\(/);

  await page.goBack();
  await expect(results).toBeVisible();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(before);

  await page.goForward();
  await expect(preview).toBeVisible();
  const bounds = (await preview.boundingBox())!;
  expect(bounds.x).toBeGreaterThan(2);
  await page.mouse.click(bounds.x / 2, bounds.y + bounds.height / 2);
  await expect(preview).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(before);

  await lastListing.click();
  await page.keyboard.press('Escape');
  await expect(preview).toHaveCount(0);
  await expect(lastListing).toBeFocused();
});

// The copied link opens standalone detail and carries only the listing ID and strategy.
test('opens a standalone listing from a direct bookmark', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/#/properties/P024?strategy=hold');
  await expect(
    page.getByRole('heading', { name: '7250 Hickory Ct' }),
  ).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.getByRole('button', { name: 'Copy listing link' }).click();
  await expect(
    page.getByText('Listing link copied.', { exact: true }),
  ).toBeVisible();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toBe(page.url());
  await page.getByRole('link', { name: 'Back to Browse' }).click();
  await expect(
    page.getByRole('heading', { name: 'Browse properties' }),
  ).toBeVisible();
});
