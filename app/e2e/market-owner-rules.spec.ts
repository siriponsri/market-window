import { expect, test } from '@playwright/test';

test('Market evidence, source and tables remain usable at phone width', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/?lang=en&theme=light#/drug/FICTIONAL%20SAMPLE%201/market');
  await page.locator('details:has(.observed-summary) > summary').click();
  await page.locator('details:has([data-testid="market-table"]) > summary').first().click();
  const observed = page.locator('.observed-summary');
  const forecast = page.getByTestId('pk-chart');
  await expect(observed).toBeVisible();
  await expect(forecast).toBeVisible();
  expect(await observed.evaluate((el) => !!(el.compareDocumentPosition(document.querySelector('[data-testid="pk-chart"]')!) & Node.DOCUMENT_POSITION_FOLLOWING))).toBe(true);
  await expect(page.locator('main')).toContainText(/United States/);
  await expect(page.locator('main')).toContainText(/NHS England/);
  await expect(page.getByTestId('market-table').getByRole('row').filter({ hasText: /source unavailable|source not available/i }).first()).toBeVisible();
  await expect(page.getByTestId('pk-notthai')).toContainText(/Thai|Thailand/i);
  const citation = page.locator('main button.cite').first();
  await citation.click();
  const drawer = page.getByRole('complementary', { name: 'Source' });
  await expect(drawer).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(citation).toBeFocused();
  await citation.click();
  await drawer.getByRole('button', { name: 'Close' }).click();
  await expect(citation).toBeFocused();
  await page.locator('.pk-table > summary').click();
  for (const wrapper of [page.locator('.twrap:has([data-testid="market-table"])').first(), page.locator('.pk-twrap')]) {
    await expect(wrapper).toHaveAttribute('tabindex', '0');
    await expect(wrapper).toHaveAttribute('aria-label', /.+/);
    await wrapper.focus();
    await page.keyboard.press('End');
    for (let i = 0; i < 20; i++) { await page.keyboard.press('ArrowRight'); await page.waitForTimeout(60); }
    await page.waitForTimeout(300);
    const state = await wrapper.evaluate((el) => ({ left: el.scrollLeft, max: el.scrollWidth - el.clientWidth }));
    expect(state.left).toBeGreaterThanOrEqual(state.max - 2);
    await expect(wrapper.locator('tbody tr').last()).toBeAttached();
  }
  const select = page.getByTestId('pk-select');
  const options = await select.locator('option').evaluateAll((els) => els.map((el) => (el as HTMLOptionElement).value));
  const before = await select.inputValue();
  await select.selectOption(options[1]);
  await expect(select).not.toHaveValue(before);
});

test('Market disclosures open for print and close afterward', async ({ page }) => {
  await page.goto('/?lang=en&theme=light#/drug/FICTIONAL%20SAMPLE%201/market');
  await expect(page.getByTestId('pk-select')).toBeVisible();
  await page.emulateMedia({ media: 'print' });
  await expect.poll(() => page.locator('main details:not([open])').count()).toBe(0);
  await page.emulateMedia({ media: 'screen' });
  await expect.poll(() => page.locator('main details[open]').count()).toBe(0);
});

for (const lang of ['en', 'th']) {
  test(`coverage table supports keyboard scrolling at 390 px (${lang})`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`/?lang=${lang}&theme=light#/drug/FICTIONAL%20SAMPLE%201/market`);
    const region = page.locator('[role="region"]:has([data-testid="market-coverage"])');
    await expect(region).toHaveAttribute('aria-label', /.+/);
    await expect(region).toHaveAttribute('tabindex', '0');
    await region.focus();
    await expect(region).toBeFocused();
    for (let i = 0; i < 25; i++) await page.keyboard.press('ArrowRight');
    await expect.poll(() => region.evaluate(el => el.scrollLeft)).toBeGreaterThan(0);
  });
}

test('keyboard reaches the final row in both labelled table regions', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/?lang=en&theme=light#/drug/FICTIONAL%20SAMPLE%201/market');
  await page.locator('details:has([data-testid="market-table"]) > summary').first().click();
  await page.locator('.pk-table > summary').click();
  for (const wrapper of [page.locator('.twrap:has([data-testid="market-table"])').first(), page.locator('.pk-twrap')]) {
    await wrapper.scrollIntoViewIfNeeded();
    await wrapper.locator('xpath=../summary').focus();
    for (let i = 0; i < 40 && !(await wrapper.evaluate(el => el === document.activeElement)); i++) await page.keyboard.press('Tab');
    await expect(wrapper).toBeFocused();
    await expect(wrapper).toHaveAttribute('aria-label', /.+/);
    await wrapper.focus();
    await page.keyboard.press('End');
    for (let i = 0; i < 20; i++) { await page.keyboard.press('ArrowRight'); await page.waitForTimeout(60); }
    for (let i = 0; i < 40; i++) await page.keyboard.press('ArrowDown');
    const cell = wrapper.locator('tbody tr').last().locator('td').last();
    await expect.poll(async () => cell.evaluate(el => {
      const c = el.getBoundingClientRect(), w = el.closest('[role="region"]')!.getBoundingClientRect();
      return c.top >= w.top && c.bottom <= w.bottom && c.left >= w.left && c.right <= w.right;
    })).toBe(true);
  }
});

test('pack transition updates selected pack and forecast values, then restores them', async ({ page }) => {
  await page.goto('/?lang=en&theme=light#/drug/FICTIONAL%20SAMPLE%201/market');
  await page.locator('.pk-table > summary').click();
  const select = page.getByTestId('pk-select');
  const values = await select.locator('option').evaluateAll(els => els.map(el => (el as HTMLOptionElement).value));
  const original = await select.inputValue();
  const cells = page.locator('.pk-twrap tbody td');
  const beforeCells = await cells.allTextContents();
  await select.selectOption(values.find(value => value !== original)!);
  await expect(select).not.toHaveValue(original);
  await expect.poll(async () => JSON.stringify(await cells.allTextContents())).not.toBe(JSON.stringify(beforeCells));
  await select.selectOption(original);
  await expect(select).toHaveValue(original);
  await expect.poll(async () => JSON.stringify(await cells.allTextContents())).toBe(JSON.stringify(beforeCells));
});

test('alternate forecast keeps observed evidence first and explains unavailable sources in both languages', async ({ page }) => {
  await page.goto('/?lang=en&theme=light#/drug/FICTIONAL%20SAMPLE%201/market');
  await page.locator('details:has(.observed-summary) > summary').click();
  await page.locator('details:has([data-testid="market-table"]) > summary').first().click();
  const observed = page.locator('.observed-summary');
  await expect(page.locator('main')).toContainText(/United States/);
  await expect(page.locator('main')).toContainText(/source unavailable/i);
  await expect(page.getByTestId('pk-notthai')).toContainText(/Thailand|Thai/i);
  await expect(page.locator('main')).toContainText(/NHS England data do not measure demand in Thailand/i);
  await page.getByTestId('fc-demo-toggle').click();
  await expect(page.getByTestId('fc-panel')).toBeVisible();
  expect(await observed.evaluate(el => !!(el.compareDocumentPosition(document.querySelector('[data-testid="fc-panel"]')!) & Node.DOCUMENT_POSITION_FOLLOWING))).toBe(true);
  await page.getByRole('button', { name: 'ไทย' }).click();
  await expect(page.locator('main')).toContainText(/สหรัฐอเมริกา/);
  await expect(page.locator('main')).toContainText(/แหล่งข้อมูลใช้ไม่ได้/);
  await expect(page.locator('main')).toContainText(/NHS England ไม่ได้วัดความต้องการในประเทศไทย/);
});
