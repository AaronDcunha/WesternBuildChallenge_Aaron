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

// Development-only tools must stay out of the production navigation and route tree.
test('handles production access to the development theme route', async ({
  page,
}) => {
  await page.goto('/#/dev/theme');

  await expect(page.getByRole('link', { name: 'Theme preview' })).toHaveCount(
    0,
  );
  await expect(
    page.getByRole('heading', { name: 'Page not found' }),
  ).toBeVisible();

  await page.getByRole('link', { name: 'Back to Browse' }).click();
  await expect(
    page.getByRole('heading', { name: 'Browse properties' }),
  ).toBeVisible();
});
