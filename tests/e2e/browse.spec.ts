import { expect, test } from '@playwright/test';

// Exercise the cards on mobile and the table on desktop through their visible links.
test('filters Browse, opens a Hold deal, and restores the applied controls', async ({
  page,
  isMobile,
}) => {
  await page.goto('/');
  const hold = page.getByRole('radio', { name: 'Hold' });
  await hold.click();
  await expect(hold).toBeChecked();
  await page
    .getByRole('searchbox', { name: 'Search properties' })
    .fill('Hickory Ct Dallas');
  await page
    .getByRole('textbox', { name: 'Max estimated cost' })
    .fill('110000');
  await page
    .getByRole('combobox', { name: 'Sort by' })
    .selectOption('modeledCost:asc');

  await expect(
    page.getByRole(isMobile ? 'list' : 'table', {
      name: 'Matching properties',
    }),
  ).toBeVisible();
  await expect(page.getByText('1 listing', { exact: true })).toBeVisible();

  await page
    .getByRole('link', { name: '7250 Hickory Ct', exact: true })
    .click();

  await expect(page).toHaveURL(/#\/properties\/P024\?strategy=hold$/);
  await expect(
    page.getByRole('heading', { name: '7250 Hickory Ct' }),
  ).toBeVisible();
  await expect(
    page
      .getByRole('region', { name: 'Base estimate' })
      .getByText('10.36%', { exact: true }),
  ).toBeVisible();

  await page.getByRole('link', { name: 'Back to Browse' }).click();

  await expect(page.getByRole('radio', { name: 'Hold' })).toBeChecked();
  await expect(
    page.getByRole('searchbox', { name: 'Search properties' }),
  ).toHaveValue('Hickory Ct Dallas');
  await expect(
    page.getByRole('textbox', { name: 'Max estimated cost' }),
  ).toHaveValue('110000');
  await expect(page.getByRole('combobox', { name: 'Sort by' })).toHaveValue(
    'modeledCost:asc',
  );
});

// Returning from a result down the page restores the previous scroll position instead of resetting Browse.
test('restores Browse scroll on browser Back', async ({ page, isMobile }) => {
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
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);

  await page.goBack();
  await expect(results).toBeVisible();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(before);
});
