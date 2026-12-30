import { expect, test, type Page } from '@playwright/test';

const property = {
  id: 'lead-a',
  address: '41 Harbor Test Lane',
  city: 'Dallas',
  status: 'Active',
  list_price: 100_000,
  arv_estimate: 190_000,
  repair_estimate: 25_000,
};

/** Selects synthetic rows through the catalog file input. */
async function selectFile(page: Page, rows: object[]) {
  const input = page.getByLabel('Import a JSON or CSV file');
  await expect(input).toBeEnabled();
  await input.setInputFiles({
    name: 'search-fixture.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(rows)),
  });
}

/** Replaces this test's browser-local workspace with one known property. */
async function seedCatalog(page: Page) {
  await page.goto('/#/catalog');
  await selectFile(page, [property]);
  await page.getByRole('button', { name: 'Replace local catalog' }).click();
  await expect(
    page.getByText('Private catalog · 1 listing', { exact: true }),
  ).toBeVisible();
}

/** Commits a new matching listing to the current workspace. */
async function addListing(
  page: Page,
  id: string,
  address: string,
  count: number,
) {
  await page.getByRole('link', { name: 'My catalog' }).click();
  await selectFile(page, [{ ...property, id, address }]);
  await page
    .getByRole('button', { name: 'Apply additions and updates' })
    .click();
  await expect(
    page.getByText(`Private catalog · ${count} listings`, { exact: true }),
  ).toBeVisible();
}

/** Captures the applied Browse choices through the saved-search dialog. */
async function saveSearch(page: Page, name: string) {
  await page.getByRole('button', { name: 'Save search', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Save search' });
  await dialog
    .getByRole('button', { name: 'Save search', exact: true })
    .click();
  await expect(dialog.getByRole('alert')).toHaveText(
    'Enter a name for this search.',
  );
  await dialog.getByRole('textbox', { name: 'Search name' }).fill(name);
  await dialog
    .getByRole('button', { name: 'Save search', exact: true })
    .click();
  await expect(page.getByText(`Saved search “${name}”.`)).toBeVisible();
}

/** Applies a buyer closing rate in the active screening context. */
async function applyClosingRate(page: Page, rate: string) {
  await page.getByRole('button', { name: 'Edit assumptions' }).click();
  const dialog = page.getByRole('dialog', { name: 'Investment assumptions' });
  await dialog
    .getByRole('textbox', { name: 'Buyer closing costs (%)' })
    .fill(rate);
  await dialog.getByRole('button', { name: 'Apply assumptions' }).click();
}

/** Opens the compact filter dialog so saved and live settings can be edited. */
async function openFilters(page: Page) {
  await page.getByRole('button', { name: 'Filters', exact: true }).click();
  return page.getByRole('dialog', { name: 'Listing filters' });
}

// A qualifying edit under saved settings creates one durable alert even when live Browse differs.
test('persists a saved snapshot, updates alerts across tabs, and reruns and edits the search', async ({
  page,
  context,
}) => {
  await seedCatalog(page);
  await page.getByRole('link', { name: 'Browse', exact: true }).click();
  await page
    .getByRole('searchbox', { name: 'Search properties' })
    .fill('Harbor');
  const liveFilters = await openFilters(page);
  await page
    .getByRole('textbox', { name: 'Max estimated cost' })
    .fill('135000');
  await page
    .getByRole('combobox', { name: 'Scenario' })
    .selectOption('repairs-plus-20');
  await applyClosingRate(page, '4');
  await liveFilters.getByRole('button', { name: 'Done' }).click();
  await expect(page.getByText(/No listings match these filters/)).toBeVisible();
  await saveSearch(page, 'Under my repair budget');

  await openFilters(page);
  await page.getByRole('combobox', { name: 'Scenario' }).selectOption('base');
  await applyClosingRate(page, '12');
  await page.getByRole('textbox', { name: 'Max estimated cost' }).fill('90000');
  await liveFilters.getByRole('button', { name: 'Done' }).click();

  const inbox = await context.newPage();
  await inbox.goto('/#/alerts');
  await expect(inbox.getByText(/No alerts yet/)).toBeVisible();
  await page.getByRole('link', { name: 'My catalog' }).click();
  await page
    .getByRole('button', { name: `Edit ${property.address} (${property.id})` })
    .click();
  await page
    .getByRole('textbox', { name: 'Repair estimate (USD)' })
    .fill('20000');
  await page.getByRole('button', { name: 'Preview listing' }).click();
  await page.getByRole('button', { name: 'Save listing', exact: true }).click();

  await expect(
    inbox.getByRole('link', { name: 'Alerts (1)', exact: true }),
  ).toBeVisible();
  await expect(
    inbox.getByText(
      'The listing now meets your $135,000 estimated cost limit.',
    ),
  ).toBeVisible();
  await inbox
    .getByRole('link', { name: `Open listing ${property.address}` })
    .click();
  await expect(
    inbox
      .getByRole('dialog', { name: property.address })
      .getByRole('heading', { name: property.address }),
  ).toBeVisible();
  await expect(
    inbox.getByText(/Saved search settings.*Repairs \+20%/),
  ).toBeVisible();
  await expect(
    inbox
      .getByRole('region', { name: 'Repairs +20% estimate' })
      .getByText('$132,500', { exact: true }),
  ).toBeVisible();
  await inbox.getByRole('button', { name: 'Close listing' }).click();
  await inbox
    .getByRole('button', { name: `Mark alert for ${property.address} as read` })
    .click();
  await expect(
    page.getByRole('link', { name: 'Alerts (0)', exact: true }),
  ).toBeVisible();
  await inbox.reload();
  await expect(
    inbox.getByText('Under my repair budget · Read', { exact: true }),
  ).toBeVisible();

  await inbox
    .getByRole('link', { name: 'Run search Under my repair budget' })
    .click();
  const savedFilters = await openFilters(inbox);
  await expect(
    inbox.getByRole('textbox', { name: 'Max estimated cost' }),
  ).toHaveValue('135000');
  await expect(inbox.getByRole('combobox', { name: 'Scenario' })).toHaveValue(
    'repairs-plus-20',
  );
  await savedFilters.getByRole('button', { name: 'Done' }).click();
  await inbox
    .getByRole('link', { name: property.address, exact: true })
    .click();
  await expect(inbox.getByText('Rank 1 in your Browse results')).toBeVisible();
  await inbox.getByRole('button', { name: 'Close listing' }).click();
  await expect(
    inbox.getByRole('heading', { name: 'Under my repair budget' }),
  ).toBeVisible();
  await openFilters(inbox);
  await inbox
    .getByRole('textbox', { name: 'Max estimated cost' })
    .fill('130000');
  await savedFilters.getByRole('button', { name: 'Done' }).click();
  await expect(
    inbox.getByText(/No listings match these filters/),
  ).toBeVisible();
  await inbox.getByRole('button', { name: 'Save search changes' }).click();
  await expect(inbox.getByText('Saved search updated.')).toBeVisible();
  await inbox.reload();
  await openFilters(inbox);
  await expect(
    inbox.getByRole('textbox', { name: 'Max estimated cost' }),
  ).toHaveValue('130000');
  await savedFilters.getByRole('button', { name: 'Done' }).click();
  await expect(
    inbox.getByRole('link', { name: 'Alerts (0)', exact: true }),
  ).toBeVisible();

  await page.getByRole('link', { name: 'Browse', exact: true }).click();
  await openFilters(page);
  await expect(page.getByRole('combobox', { name: 'Scenario' })).toHaveValue(
    'base',
  );
  await page.getByRole('button', { name: 'Edit assumptions' }).click();
  await expect(
    page.getByRole('textbox', { name: 'Buyer closing costs (%)' }),
  ).toHaveValue('12');
});

// Cancelling preserves the search, and a confirmed removal survives reload.
test('deletes a saved search after confirmation', async ({ page }) => {
  await page.goto('/');
  await saveSearch(page, 'Temporary search');
  await page.getByRole('link', { name: 'Saved searches', exact: true }).click();
  const remove = page.getByRole('button', {
    name: 'Delete search Temporary search',
  });

  page.once('dialog', (dialog) => dialog.dismiss());
  await remove.click();
  await expect(remove).toBeVisible();

  page.once('dialog', (dialog) => dialog.accept());
  await remove.click();
  await expect(page.getByText(/No saved searches yet/)).toBeVisible();
  await page.reload();
  await expect(remove).toHaveCount(0);
});

// Paused searches do not backfill matches. Replacing a workspace separates its saved searches and inbox.
test('pauses and resumes local alerts without backfill and isolates a replacement catalog', async ({
  page,
}) => {
  await seedCatalog(page);
  await page.getByRole('link', { name: 'Browse', exact: true }).click();
  await saveSearch(page, 'All current leads');
  await expect(
    page.getByRole('link', { name: 'Alerts (0)', exact: true }),
  ).toBeVisible();

  await page.getByRole('link', { name: 'Saved searches', exact: true }).click();
  await page
    .getByRole('button', { name: 'Edit details for All current leads' })
    .click();
  let dialog = page.getByRole('dialog', { name: 'Edit search details' });
  await dialog.getByRole('textbox', { name: 'Search name' }).fill('Area leads');
  await dialog
    .getByRole('checkbox', { name: 'Alert when a listing newly matches' })
    .uncheck();
  await dialog
    .getByRole('button', { name: 'Save search', exact: true })
    .click();
  await expect(page.getByText('Paused', { exact: true })).toBeVisible();

  await addListing(page, 'paused', '42 Harbor Test Lane', 2);
  await expect(
    page.getByRole('link', { name: 'Alerts (0)', exact: true }),
  ).toBeVisible();
  await page.getByRole('link', { name: 'Saved searches', exact: true }).click();
  await page
    .getByRole('button', { name: 'Edit details for Area leads' })
    .click();
  dialog = page.getByRole('dialog', { name: 'Edit search details' });
  await dialog
    .getByRole('checkbox', { name: 'Alert when a listing newly matches' })
    .check();
  await dialog
    .getByRole('button', { name: 'Save search', exact: true })
    .click();
  await expect(page.getByText('On', { exact: true })).toBeVisible();
  await expect(
    page.getByRole('link', { name: 'Alerts (0)', exact: true }),
  ).toBeVisible();

  await addListing(page, 'new-match', '43 Harbor Test Lane', 3);
  await expect(
    page.getByRole('link', { name: 'Alerts (1)', exact: true }),
  ).toBeVisible();
  await page.getByRole('link', { name: 'Alerts (1)', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: '43 Harbor Test Lane' }),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { name: '42 Harbor Test Lane' }),
  ).toHaveCount(0);

  await page.getByRole('link', { name: 'My catalog' }).click();
  await selectFile(page, [property]);
  await page
    .getByRole('combobox', { name: 'Import mode' })
    .selectOption('replace');
  await page.getByRole('button', { name: 'Replace local catalog' }).click();
  await expect(
    page.getByText('Private catalog · 1 listing', { exact: true }),
  ).toBeVisible();
  await page.getByRole('link', { name: 'Saved searches', exact: true }).click();
  await expect(page.getByText(/No saved searches yet/)).toBeVisible();
  await page.getByRole('link', { name: 'Alerts (0)', exact: true }).click();
  await expect(page.getByText(/No alerts yet/)).toBeVisible();
});

// A B6 database upgrades in place and search revisions protect later edits made in a second tab.
test('preserves an existing catalog and shortlist when enabling saved searches', async ({
  page,
  context,
}) => {
  await page.route('**/legacy-workspace-test', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<title>Legacy workspace fixture</title>',
    }),
  );
  await page.goto('/legacy-workspace-test');
  await page.evaluate(async (entry) => {
    const database = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('investor-marketplace', 1);
      request.onupgradeneeded = () =>
        request.result.createObjectStore('workspace');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction('workspace', 'readwrite');
      const { id, ...fields } = entry;
      transaction
        .objectStore('workspace')
        .put(
          { id: 'legacy', revision: 4, entries: [{ id, revision: 4, fields }] },
          'current',
        );
      transaction.oncomplete = () => resolve();
      transaction.onabort = () => reject(transaction.error);
    });
    database.close();
    localStorage.setItem(
      'investor-marketplace:shortlist:legacy',
      JSON.stringify({ version: 1, savedIds: [entry.id] }),
    );
  }, property);

  await page.goto('/');
  await expect(
    page.getByRole('link', { name: property.address, exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole('link', { name: 'Shortlist (1)', exact: true }),
  ).toBeVisible();
  await saveSearch(page, 'Migrated catalog leads');
  await page.getByRole('link', { name: 'Saved searches', exact: true }).click();
  await page.reload();
  await expect(
    page.getByRole('heading', { name: 'Migrated catalog leads' }),
  ).toBeVisible();
  await expect(
    page.getByRole('link', { name: 'Shortlist (1)', exact: true }),
  ).toBeVisible();

  await page
    .getByRole('button', { name: 'Edit details for Migrated catalog leads' })
    .click();
  const stale = page.getByRole('dialog', { name: 'Edit search details' });
  await stale.getByRole('textbox', { name: 'Search name' }).fill('Stale name');
  const other = await context.newPage();
  await other.goto('/#/saved-searches');
  await other
    .getByRole('button', { name: 'Edit details for Migrated catalog leads' })
    .click();
  const editor = other.getByRole('dialog', { name: 'Edit search details' });
  await editor
    .getByRole('textbox', { name: 'Search name' })
    .fill('Latest name');
  await editor
    .getByRole('button', { name: 'Save search', exact: true })
    .click();
  await expect(
    other.getByRole('heading', { name: 'Latest name' }),
  ).toBeVisible();

  await stale.getByRole('button', { name: 'Save search', exact: true }).click();
  await expect(stale.getByRole('alert')).toHaveText(/changed in another tab/);
  await expect(stale.getByRole('textbox', { name: 'Search name' })).toHaveValue(
    'Stale name',
  );
  await stale.getByRole('button', { name: 'Cancel' }).click();
  await expect(
    page.getByRole('heading', { name: 'Latest name' }),
  ).toBeVisible();
});
