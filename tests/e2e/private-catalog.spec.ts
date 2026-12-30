import { expect, test, type Page } from '@playwright/test';

const street = '8 Private Test Lane';
const alternate = '9 Private Test Lane';

/** Simulates the browser file picker using a synthetic JSON file. */
async function selectJson(page: Page, rows: object[]) {
  const file = page.getByLabel('Import a JSON or CSV file');
  await expect(file).toBeEnabled();
  await file.setInputFiles({
    name: 'addition.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(rows)),
  });
}

/** Opens the private workspace and selects a JSON file without using the network. */
async function selectCatalog(page: Page) {
  await page.goto('/#/catalog');
  await page.getByLabel('Import a JSON or CSV file').setInputFiles({
    name: 'private-test.json',
    mimeType: 'application/json',
    buffer: Buffer.from(
      JSON.stringify([
        {
          id: 'P023',
          address: street,
          status: 'Active',
          list_price: 100000,
          repair_estimate: 20000,
          arv_estimate: 180000,
        },
        {
          id: 'other',
          address: alternate,
          status: 'New',
          list_price: 95000,
          repair_estimate: 10000,
          arv_estimate: 155000,
        },
      ]),
    ),
  });
}

// A file preview is reversible. A committed import and edit stay in this browser during reload and tab changes.
test('imports and edits privately without sending requests containing catalog data', async ({
  page,
  context,
  browser,
  baseURL,
  isMobile,
}) => {
  const traffic: { url: string; method: string; type: string }[] = [];
  context.on('request', (request) =>
    traffic.push({
      url: request.url(),
      method: request.method(),
      type: request.resourceType(),
    }),
  );
  await page.goto('/');
  await page
    .getByRole('button', { name: 'Save to shortlist for 1238 Ash Dr' })
    .click();
  await selectCatalog(page);
  await expect(
    page.getByText('private-test.json · 2 usable listings · 0 skipped rows'),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Cancel import' }).click();
  await expect(page.getByText('Sample catalog · 30 listings')).toBeVisible();
  await selectCatalog(page);
  await page.getByRole('button', { name: 'Replace local catalog' }).click();
  await expect(page.getByText('Private catalog · 2 listings')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Shortlist (0)' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Sign in' })).toHaveCount(0);

  const reader = await context.newPage();
  await reader.goto('/');
  for (const address of [street, alternate]) {
    await reader
      .getByRole('button', { name: `Save to shortlist for ${address}` })
      .click();
  }
  await reader.getByRole('link', { name: 'Shortlist (2)' }).click();
  for (const choice of await reader
    .getByRole('checkbox', { name: /Compare / })
    .all())
    await choice.check();
  const comparison = reader.getByRole(isMobile ? 'region' : 'table', {
    name: 'Property comparison',
  });
  await expect(comparison.getByText('$41,700', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: `Edit ${street} (P023)` }).click();
  await page
    .getByRole('textbox', { name: 'Repair estimate (USD)' })
    .fill('30000');
  await page.getByRole('button', { name: 'Preview listing' }).click();
  await page.getByRole('button', { name: 'Save listing', exact: true }).click();
  await expect(comparison.getByText('$31,700', { exact: true })).toBeVisible();

  await page.reload();
  await expect(
    page.getByRole('button', { name: `Edit ${street} (P023)` }),
  ).toBeVisible();
  const downloadEvent = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download catalog as JSON' }).click();
  const download = await downloadEvent;
  expect(download.suggestedFilename()).toBe('catalog.json');
  const downloadText = await (await download.createReadStream()).toArray();
  expect(Buffer.concat(downloadText).toString('utf8')).toContain(
    '"repair_estimate": 30000',
  );

  // A partial new listing is also saved locally and its ID is usable in Deal Detail.
  await page.getByRole('button', { name: 'Add listing' }).click();
  await page
    .getByRole('textbox', { name: 'Street address (required)' })
    .fill('10 Private Test Lane');
  await page.getByRole('button', { name: 'Preview listing' }).click();
  await page.getByRole('button', { name: 'Save listing', exact: true }).click();
  await page.getByRole('link', { name: 'View saved listing' }).click();
  await expect(
    page.getByRole('heading', { name: '10 Private Test Lane' }),
  ).toBeVisible();

  const visitor = await browser.newContext({ baseURL });
  try {
    const other = await visitor.newPage();
    await other.goto('/#/catalog');
    await expect(other.getByText('Sample catalog · 30 listings')).toBeVisible();
    await expect(other.getByText(street, { exact: true })).toHaveCount(0);
  } finally {
    await visitor.close();
  }

  expect(
    traffic.every(
      ({ url, method, type }) =>
        url.startsWith(baseURL!) &&
        method === 'GET' &&
        !['fetch', 'xhr', 'websocket'].includes(type) &&
        !url.includes('private-test.json') &&
        !url.includes('Private%20Test'),
    ),
  ).toBe(true);
});

// Imports with no usable rows leave the active catalog intact. An independent IndexedDB failure remains visible.
test('retains the catalog after rejected files and reports unavailable browser storage', async ({
  page,
  context,
}) => {
  await page.goto('/#/catalog');
  const file = page.getByLabel('Import a JSON or CSV file');
  await file.setInputFiles({
    name: 'invalid.json',
    mimeType: 'application/json',
    buffer: Buffer.from('[{}]'),
  });
  await expect(page.getByRole('alert')).toHaveText(/No usable listings/);
  await expect(page.getByText('Sample catalog · 30 listings')).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Replace local catalog' }),
  ).toHaveCount(0);

  await context.addInitScript(() => {
    indexedDB.open = () => {
      throw new Error('Test storage failure');
    };
  });
  await page.reload();
  await expect(page.getByRole('alert')).toHaveText(
    /Browser catalog storage is unavailable/,
  );
  await expect(page.getByText('Sample catalog · 30 listings')).toBeVisible();
  await expect(page.getByLabel('Import a JSON or CSV file')).toHaveCount(0);
});

// Local revisions reject stale edits and preserve independent changes from a second tab.
test('reconciles a stale private listing draft across tabs', async ({
  page,
  context,
}) => {
  await selectCatalog(page);
  await page.getByRole('button', { name: 'Replace local catalog' }).click();
  const other = await context.newPage();
  await other.goto('/#/catalog');
  for (const tab of [page, other]) {
    await tab.getByRole('button', { name: `Edit ${street} (P023)` }).click();
  }
  await page
    .getByRole('textbox', { name: 'Repair estimate (USD)' })
    .fill('30000');
  await other
    .getByRole('textbox', { name: 'Repair estimate (USD)' })
    .fill('25000');
  await other.getByRole('textbox', { name: 'City' }).fill('Dallas');
  await other.getByRole('button', { name: 'Preview listing' }).click();
  await other
    .getByRole('button', { name: 'Save listing', exact: true })
    .click();

  const conflict = page.getByRole('region', { name: 'Review saved changes' });
  await expect(
    conflict.getByText(
      'Repair estimate (USD): saved 25000. Your draft: 30000.',
    ),
  ).toBeVisible();
  await conflict
    .getByRole('button', { name: 'Keep my edits and use latest revision' })
    .click();
  await expect(page.getByRole('textbox', { name: 'City' })).toHaveValue(
    'Dallas',
  );
  await expect(
    page.getByRole('textbox', { name: 'Repair estimate (USD)' }),
  ).toHaveValue('30000');
  await expect(
    page.getByRole('button', { name: 'Save listing', exact: true }),
  ).toHaveCount(0);
});

// The subtitle combines rejected rows and skipped matches as the policy changes. Add-ons preserve the shortlist.
test('adds, selectively updates, and replaces a local catalog from JSON', async ({
  page,
}) => {
  await selectCatalog(page);
  await page.getByRole('button', { name: 'Replace local catalog' }).click();
  await page.getByRole('link', { name: 'Browse', exact: true }).click();
  await page
    .getByRole('button', { name: `Save to shortlist for ${street}` })
    .click();
  await page.getByRole('link', { name: 'My catalog' }).click();

  const rows = [
    { id: 'P023', repair_estimate: 0, list_price: null },
    { id: 'added', address: '10 Added Test Lane', status: 'New' },
    { address: 'Row without an ID' },
  ];
  const duplicatePolicy = page.getByRole('combobox', {
    name: 'Matching listing IDs',
  });
  const apply = page.getByRole('button', {
    name: 'Apply additions and updates',
  });
  await selectJson(page, rows);
  await expect(duplicatePolicy).toHaveValue('skip');
  await expect(
    page.getByText('1 new · 0 to update · 1 matching ID skipped'),
  ).toBeVisible();
  await expect(
    page.getByText('addition.json · 2 usable listings · 2 skipped rows'),
  ).toBeVisible();
  await apply.click();
  await expect(page.getByText('Private catalog · 3 listings')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Shortlist (1)' })).toBeVisible();

  const edit = page.getByRole('button', { name: `Edit ${street} (P023)` });
  await edit.click();
  await expect(
    page.getByRole('textbox', { name: 'Repair estimate (USD)' }),
  ).toHaveValue('20000');
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();

  await selectJson(page, rows);
  await expect(apply).toBeDisabled();
  await expect(
    page.getByText('addition.json · 2 usable listings · 3 skipped rows'),
  ).toBeVisible();
  await duplicatePolicy.selectOption('update');
  await expect(
    page.getByText('0 new · 1 to update · 1 matching ID skipped'),
  ).toBeVisible();
  await expect(
    page.getByText('addition.json · 2 usable listings · 2 skipped rows'),
  ).toBeVisible();
  await duplicatePolicy.selectOption('skip');
  await expect(
    page.getByText('addition.json · 2 usable listings · 3 skipped rows'),
  ).toBeVisible();
  await duplicatePolicy.selectOption('update');
  await apply.click();
  await expect(
    page.getByText('Added 0 · Updated 1 · Skipped 1 matching ID'),
  ).toBeVisible();
  await page.reload();
  await expect(page.getByRole('link', { name: 'Shortlist (1)' })).toBeVisible();
  await edit.click();
  await expect(
    page.getByRole('textbox', { name: 'Asking price (USD)' }),
  ).toHaveValue('100000');
  await expect(
    page.getByRole('textbox', { name: 'Repair estimate (USD)' }),
  ).toHaveValue('0');
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();

  await selectJson(page, rows);
  await page
    .getByRole('combobox', { name: 'Import mode' })
    .selectOption('replace');
  await expect(
    page.getByText('addition.json · 1 usable listing · 2 skipped rows'),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Replace local catalog' }).click();
  await expect(
    page.getByText('Private catalog · 1 listing', { exact: true }),
  ).toBeVisible();
  await expect(page.getByRole('link', { name: 'Shortlist (0)' })).toBeVisible();
  await expect(edit).toHaveCount(0);
});

// An append preview cannot overwrite another tab's saved changes, even if the file has a new ID.
test('rejects an append preview when another tab changed the catalog', async ({
  page,
  context,
}) => {
  await selectCatalog(page);
  await page.getByRole('button', { name: 'Replace local catalog' }).click();
  await expect(page.getByText('Private catalog · 2 listings')).toBeVisible();
  await selectJson(page, [
    { id: 'new-from-file', address: 'Stale Preview Lane' },
  ]);
  await expect(
    page.getByText('1 new · 0 to update · 0 matching IDs skipped'),
  ).toBeVisible();

  const other = await context.newPage();
  await other.goto('/#/catalog');
  await other.getByRole('button', { name: `Edit ${street} (P023)` }).click();
  await other
    .getByRole('textbox', { name: 'Repair estimate (USD)' })
    .fill('25000');
  await other.getByRole('button', { name: 'Preview listing' }).click();
  await other
    .getByRole('button', { name: 'Save listing', exact: true })
    .click();
  await expect(
    other.getByText(`Saved ${street}`, { exact: false }),
  ).toBeVisible();

  await page
    .getByRole('button', { name: 'Apply additions and updates' })
    .click();
  await expect(page.getByRole('alert')).toHaveText(
    /catalog changed after this preview/,
  );
  await expect(page.getByText('Private catalog · 2 listings')).toBeVisible();
  await expect(
    page.getByRole('button', { name: /Edit Stale Preview Lane/ }),
  ).toHaveCount(0);
});
