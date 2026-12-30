import { expect, test } from '@playwright/test';

// Desktop and mobile both show three deals, real charts, and readable exact estimates without hover.
test('compares three deals and reconciles repair stress with Deal Detail', async ({
  page,
  isMobile,
}) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      'investor-marketplace:shortlist',
      JSON.stringify({
        version: 1,
        savedIds: ['P023', 'P021', 'P024'],
      }),
    );
  });
  await page.goto('/#/shortlist?strategy=flip');
  const choices = page.getByRole('checkbox', { name: /Compare / });
  await expect(choices).toHaveCount(3);
  for (const choice of await choices.all()) await choice.check();

  await page
    .getByRole('combobox', { name: 'Scenario' })
    .selectOption('repairs-plus-20');
  const exact = page.getByRole(isMobile ? 'region' : 'table', {
    name: 'Property comparison',
  });
  await expect(exact.getByText('$82,120', { exact: true })).toBeVisible();
  await expect(exact.getByText('$78,920', { exact: true })).toBeVisible();
  await expect(
    page
      .getByRole('group', { name: 'Comparison chart' })
      .locator('svg.recharts-surface')
      .first(),
  ).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(await page.evaluate(() => window.innerWidth));

  await page
    .getByRole('list', { name: 'Saved properties' })
    .locator('a[href*="P023"]')
    .click();
  const preview = page.getByRole('dialog');
  await preview.getByText('Scenario and assumptions', { exact: true }).click();
  await expect(preview.getByRole('combobox', { name: 'Scenario' })).toHaveValue(
    'repairs-plus-20',
  );
  await preview
    .getByRole('combobox', { name: 'Vary one input' })
    .selectOption('repairs');
  const sensitivity = preview.getByRole('region', {
    name: 'Valuation sensitivity',
  });
  await expect(
    sensitivity
      .getByRole('group', { name: 'Sensitivity chart' })
      .locator('svg.recharts-surface')
      .first(),
  ).toBeVisible();
  await sensitivity
    .locator('summary')
    .filter({ hasText: 'Exact sensitivity values' })
    .click();
  const table = sensitivity.getByRole('table', {
    name: 'Exact sensitivity values',
  });
  await expect(table.getByText('$82,120', { exact: true })).toBeVisible();
  await expect(table.getByText('$78,920', { exact: true })).toBeVisible();
  await preview
    .getByRole('combobox', { name: 'Chart view' })
    .selectOption('scenarios');
  await preview
    .getByRole('combobox', { name: 'Chart metric' })
    .selectOption('income');
  await expect(
    preview.getByRole('group', { name: 'Scenario comparison chart' }),
  ).toBeVisible();
  await preview
    .locator('summary')
    .filter({ hasText: 'Exact scenario values' })
    .click();
  const scenarios = preview.getByRole('table', {
    name: 'Exact scenario values',
  });
  await expect(scenarios.getByText('$82,120', { exact: true })).toBeVisible();
  await expect(scenarios.getByText('$78,920', { exact: true })).toBeVisible();
  await expect(
    scenarios.getByRole('rowheader', { name: 'Downside' }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Close listing' }).click();
  await expect(exact.getByText('$78,920', { exact: true })).toBeVisible();
});

// A native modal must dismiss from the keyboard, restore focus, and persist only applied edits.
test('edits screening assumptions and keeps the applied profile after reload', async ({
  page,
}) => {
  await page.goto('/#/?strategy=flip&q=Ash+Dr&maxModeledCost=160000');
  const filtersButton = page.getByRole('button', {
    name: 'Filters',
    exact: true,
  });
  const filters = page.getByRole('dialog', { name: 'Listing filters' });
  const scenario = filters.getByRole('combobox', { name: 'Scenario' });
  const edit = filters.getByRole('button', { name: 'Edit assumptions' });
  const done = filters.getByRole('button', { name: 'Done' });
  const dialog = page.getByRole('dialog', { name: 'Investment assumptions' });
  const duration = dialog.getByRole('textbox', {
    name: 'Flip duration (months)',
  });

  await expect(page.getByText('1 listing', { exact: true })).toBeVisible();
  await filtersButton.click();
  await scenario.selectOption('repairs-plus-20');
  await done.click();
  await expect(page.getByText(/No listings match/)).toBeVisible();

  await filtersButton.click();
  await edit.click();
  await expect(dialog).toBeVisible();
  await duration.fill('0');
  await dialog.getByRole('button', { name: 'Apply assumptions' }).click();
  await expect(duration).toHaveAttribute('aria-invalid', 'true');
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(edit).toBeFocused();

  await edit.click();
  await expect(duration).toHaveValue('6');
  await duration.fill('3');
  await dialog.getByRole('button', { name: 'Apply assumptions' }).click();
  await done.click();
  await expect(page.getByText('1 listing', { exact: true })).toBeVisible();
  await page.reload();
  await filtersButton.click();
  await expect(scenario).toHaveValue('base');
  await edit.click();
  await expect(duration).toHaveValue('3');
});
