import { chromium, expect, test } from '@playwright/test';

// Save three leads through the visible layout, check click affordance, and verify reload and removal.
test('persists three saved properties and removes one after reload', async ({
  page,
  isMobile,
}) => {
  await page.goto('/');

  const browse = page.getByRole(isMobile ? 'list' : 'table', {
    name: 'Matching properties',
  });
  const save = browse.getByRole('button', {
    name: 'Save to shortlist for 1238 Ash Dr',
  });
  await expect(save).toHaveCSS('cursor', 'pointer');
  await save.click();
  await browse
    .getByRole('button', { name: 'Save to shortlist for 754 Mesquite Dr' })
    .click();
  await browse.getByRole('link', { name: '7250 Hickory Ct' }).click();
  await page
    .getByRole('dialog', { name: '7250 Hickory Ct' })
    .getByRole('button', { name: 'Save to shortlist for 7250 Hickory Ct' })
    .click();

  await page.getByRole('button', { name: 'Close listing' }).click();
  await expect(page.getByRole('link', { name: 'Shortlist (3)' })).toBeVisible();
  await page.getByRole('radio', { name: 'Hold' }).click();
  await page
    .getByRole('searchbox', { name: 'Search properties' })
    .fill('no-match');

  await expect(page.getByText(/No listings match these filters/)).toBeVisible();
  await page.getByRole('link', { name: 'Shortlist (3)' }).click();

  const saved = page.getByRole('list', { name: 'Saved properties' });
  await expect(saved.getByRole('link')).toHaveText([
    '7250 Hickory Ct',
    '754 Mesquite Dr',
    '1238 Ash Dr',
  ]);

  await page.reload();
  await expect(saved.getByRole('listitem')).toHaveCount(3);
  const remove = saved.getByRole('button', {
    name: 'Remove from shortlist for 754 Mesquite Dr',
  });
  await expect(remove).toHaveCSS('cursor', 'pointer');
  await remove.click();

  await expect(page.getByRole('link', { name: 'Shortlist (2)' })).toBeVisible();
  await page.reload();
  await expect(saved.getByRole('link')).toHaveText([
    '7250 Hickory Ct',
    '1238 Ash Dr',
  ]);
});

// A fresh Chromium process using the same profile must retain the saved IDs.
test('reopens a browser profile with its shortlist intact', async ({
  baseURL,
  isMobile,
}, testInfo) => {
  if (!baseURL) throw new Error('Playwright baseURL is required.');

  const directory = testInfo.outputPath('shortlist-profile');
  const options = {
    viewport: testInfo.project.use.viewport,
    isMobile,
    hasTouch: isMobile,
  };
  const first = await chromium.launchPersistentContext(directory, options);
  try {
    const page = first.pages()[0] ?? (await first.newPage());
    await page.goto(new URL('/#/properties/P024', baseURL).href);
    await page
      .getByRole('button', { name: 'Save to shortlist for 7250 Hickory Ct' })
      .click();
    await expect(
      page.getByRole('link', { name: 'Shortlist (1)' }),
    ).toBeVisible();
  } finally {
    await first.close();
  }

  const second = await chromium.launchPersistentContext(directory, options);
  try {
    const page = second.pages()[0] ?? (await second.newPage());
    await page.goto(new URL('/#/shortlist', baseURL).href);
    await expect(
      page
        .getByRole('list', { name: 'Saved properties' })
        .getByRole('link', { name: '7250 Hickory Ct' }),
    ).toBeVisible();
  } finally {
    await second.close();
  }
});
