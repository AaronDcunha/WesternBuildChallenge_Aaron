import { expect, test } from '@playwright/test';

// Validate hash navigation and history on both desktop and mobile production builds.
test('navigates, reloads a direct link, and returns through browser history', async ({
  page,
}) => {
  await page.goto('/');
  await expect(
    page.getByRole('heading', { name: 'Browse properties' }),
  ).toBeVisible();

  await page.getByRole('link', { name: 'Shortlist' }).click();
  await expect(page).toHaveURL(/#\/shortlist$/);
  await expect(page.getByRole('heading', { name: 'Shortlist' })).toBeVisible();

  await page.reload();
  await expect(page.getByRole('heading', { name: 'Shortlist' })).toBeVisible();

  await page.goBack();
  await expect(
    page.getByRole('heading', { name: 'Browse properties' }),
  ).toBeVisible();
});

// The public build exposes the theme preview in its navigation.
test('opens Theme preview in production', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'Theme preview' }).click();
  await expect(
    page.getByRole('heading', { name: 'Theme preview' }),
  ).toBeVisible();
  const hex = page.getByRole('textbox', { name: 'Primary hex' });
  await hex.fill('#243e52');
  await expect(page.locator('html')).toHaveCSS('--palette-slate', '#243e52');
  await page.getByRole('button', { name: 'Reset', exact: true }).click();
  await expect(hex).toHaveValue('#546a7b');
});
