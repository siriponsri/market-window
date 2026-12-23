import { test, expect, type Page } from '@playwright/test';

// Links appear only for modules with data. Both drugs have market records; the real one also has patent and FTO records.
const FULL = process.env.MW_E2E_FULL === '1';
const drug = FULL ? 'U%3AJHC049LO86' : 'FICTIONAL%20SAMPLE%201';
const modules = FULL ? ['market', 'patent', 'fto'] : ['market'];
const target = '2016-01-02';
const route = `#/drug/${drug}?target=${target}`;
test('the legal sentence sits in the flow, so the date input is never covered and no extra action is needed', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`/?lang=th&theme=light${route}`);
  const input = page.getByTestId('target-input');
  await expect(input).toBeVisible();
  await expect(page.getByTestId('target-cta')).toHaveCount(0);
  const position = await page.locator('footer.legal').evaluate((el) => getComputedStyle(el).position);
  expect(position).toBe('static');
  await input.scrollIntoViewIfNeeded();
  const inputBox = await input.boundingBox();
  const footer = await page.locator('footer.legal').boundingBox();
  expect(inputBox!.y + inputBox!.height).toBeLessThanOrEqual(footer!.y + 1);
});
async function open(page: Page) {
  await page.goto(`/?lang=en&theme=light${route}`);
  await expect(page.getByTestId('ov-link-market')).toBeVisible();
}

test('links are ordered and preserve the dossier and target', async ({ page }) => {
  await open(page);
  const links = page.locator('.ov-evidence-links a');
  await expect(links).toHaveCount(modules.length);
  for (const [i, module] of modules.entries()) {
    await expect(links.nth(i)).toHaveAttribute('href', `#/drug/${drug}/${module}?target=${target}`);
  }
});

for (const method of ['click', 'Enter'] as const) {
  test(`${method} focuses destination and Back restores context; Forward works`, async ({ page }) => {
    await open(page);
    const details = page.getByTestId('case-details');
    await details.locator('summary').click();
    const link = page.getByTestId('ov-link-market');
    await link.scrollIntoViewIfNeeded();
    await link.focus();
    const scroll = await page.evaluate(() => window.scrollY);
    if (method === 'click') await link.click(); else await link.press('Enter');
    await expect(page).toHaveURL(/\/market\?target=2016-01-02/);
    await expect.poll(() => page.evaluate(() => document.activeElement?.matches('#main h1, #main'))).toBe(true);
    await page.goBack();
    await expect(details).toHaveAttribute('open', '');
    await expect(link).toBeFocused();
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(scroll);
    await expect(page).toHaveURL(/target=2016-01-02/);
    await page.evaluate(() => {
      (window as any).__scrollSamples = [];
      const sample = () => {
        (window as any).__scrollSamples.push(window.scrollY);
        if ((window as any).__scrollSamples.length < 40) requestAnimationFrame(sample);
      };
      requestAnimationFrame(sample);
    });
    await page.goForward();
    await expect(page).toHaveURL(/\/market\?target=2016-01-02/);
    await expect(page.locator('#main h1').first()).toBeVisible();
    await expect(page.locator('#main h1').first()).not.toBeFocused();
    await expect.poll(() => page.evaluate(() => (window as any).__scrollSamples.length)).toBe(40);
    const samples: number[] = await page.evaluate(() => (window as any).__scrollSamples);
    const changes = samples.slice(1).filter((y, i) => y !== samples[i]);
    expect(changes.length, `scroll samples: ${samples.join(', ')}`).toBeLessThanOrEqual(1);
  });
}

test('modified click saves no return and does not arm focus', async ({ page }) => {
  await open(page);
  await page.getByTestId('ov-link-market').dispatchEvent('click', { button: 0, ctrlKey: true });
  expect(await page.evaluate(() => history.state?.ovReturn)).toBeUndefined();
  await page.locator('.rail a').filter({ hasText: 'Market' }).click();
  await expect(page).toHaveURL(/\/market\?target=2016-01-02/);
  await expect(page.locator('#main h1').first()).toBeVisible();
  await expect(page.locator('#main h1').first()).not.toBeFocused();
});

test('deep entry does not focus destination', async ({ page }) => {
  await page.goto(`/?lang=en&theme=light#/drug/${drug}/market?target=${target}`);
  await expect(page.locator('#main h1').first()).toBeVisible();
  await expect(page.locator('#main h1').first()).not.toBeFocused();
});

test('a different dossier cannot restore context and target editing preserves history state', async ({ page }) => {
  await open(page);
  await page.evaluate(() => history.replaceState({ ...history.state, ovReturn: { id: 'another', target: '', open: ['case-details'], scrollY: 0, opener: 'ov-link-market' } }, '', location.href));
  await page.getByTestId('target-input').fill('2015-06-01');
  await expect.poll(() => page.evaluate(() => history.state?.ovReturn?.id)).toBe('another');
  await page.reload();
  await expect(page.getByTestId('case-details')).not.toHaveAttribute('open', '');
  await expect(page.getByTestId('ov-link-market')).not.toBeFocused();
});

test('language and theme switches preserve route and target', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: 'ไทย', exact: true }).click();
  await expect(page).toHaveURL(/target=2016-01-02/);
  await page.getByRole('button', { name: 'ธีมมืด' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  expect(await page.evaluate(() => location.hash)).toBe(route);
});

for (const module of modules) {
  for (const method of ['inline', 'back'] as const) {
    test(`${module}: ${method} restores Overview context`, async ({ page }) => {
      await open(page);
      const details = page.getByTestId('case-details');
      await details.locator('summary').click();
      const opener = page.getByTestId(`ov-link-${module}`);
      await opener.click();
      await expect(page).toHaveURL(new RegExp(`/${module}\\?target=${target}`));
      const link = page.locator('main p.small.mt a').filter({ hasText: 'Back to the dossier' }).first();
      await expect(link).toHaveAttribute('href', route);
      if (method === 'inline') await link.click(); else await page.goBack();
      await expect(page).toHaveURL(new RegExp(`target=${target}`));
      await expect(details).toHaveAttribute('open', '');
      await expect(opener).toBeFocused();
    });
  }
  test(`${module}: direct and modified returns use normal link`, async ({ page }) => {
    await page.goto(`/?lang=en&theme=light#/drug/${drug}/${module}?target=${target}`);
    const link = page.locator('main p.small.mt a').filter({ hasText: 'Back to the dossier' }).first();
    await expect(link).toHaveAttribute('href', route);
    for (const key of ['ctrlKey', 'metaKey']) {
      const prevented = await link.evaluate((el, key) => !el.dispatchEvent(new MouseEvent('click', {bubbles:true,cancelable:true,[key]:true,button:0})), key);
      expect(prevented).toBe(false);
      await page.goto(`/?lang=en&theme=light#/drug/${drug}/${module}?target=${target}`);
      await expect(link).toHaveAttribute('href', route);
    }
    await link.click();
    await expect(page).toHaveURL(new RegExp(`target=${target}`));
  });
}

test('market dataset selection survives source drawer and locale switch', async ({ page }) => {
  const marketDrug = 'FICTIONAL%20SAMPLE%201';
  await page.goto(`/?lang=en&theme=light#/drug/${marketDrug}/market?target=${target}`);
  const select = page.getByTestId('pk-select');
  await expect(select.locator('option')).toHaveCount(12);
  const value = await select.locator('option').nth(1).getAttribute('value');
  await select.selectOption(value!);
  await page.locator('main button.cite:visible').first().click();
  const drawer = page.getByRole('complementary', { name: 'Source' });
  await expect(drawer).toBeVisible();
  await drawer.getByRole('button', { name: 'Close' }).click();
  await expect(select).toHaveValue(value!);
  await page.getByRole('button', { name: 'ไทย', exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'th');
  await expect(select).toHaveValue(value!);
});
