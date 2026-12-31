import { test, expect } from '@playwright/test';

const FULL = process.env.MW_E2E_FULL === '1';
// The first real drug has a molecule record only. The second has a prepared record on every evidence page.
const NONE = FULL ? 'U%3A2PU6O23V1G' : 'FICTIONAL%20SAMPLE%202';
const SOME = FULL ? 'U%3A08W5N2C97Q' : 'FICTIONAL%20SAMPLE%201';
const ALWAYS = ['overview', 'research', 'locator', 'scout', 'studio'];
const SHOWN = FULL ? ['market', 'competitor', 'patent', 'regulatory', 'scientific', 'fto'] : ['market', 'competitor', 'regulatory'];
const FEW = FULL ? ['scientific'] : [];
const icons = (names: string[]) => names.map((name) => `#i-${name}`).sort();

for (const width of [1440, 390]) {
  for (const lang of ['th', 'en'] as const) {
    test(`${lang} ${width}: only pages with data are linked`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      const rail = () => page.locator('.rail a[href*="/drug/"] use').evaluateAll((all) =>
        all.map((use) => use.getAttribute('href')).sort());
      await page.goto(`/?lang=${lang}#/drug/${SOME}`);
      await expect.poll(rail).toEqual(icons([...ALWAYS, ...SHOWN]));
      await page.goto(`/?lang=${lang}#/drug/${NONE}`);
      await expect(page.getByTestId('case-details')).toBeVisible();
      await expect.poll(rail).toEqual(icons([...ALWAYS, ...FEW]));
      await expect(page.locator('.ov-evidence-links')).toHaveCount(0);
      await expect(page.getByTestId('ov-link-live')).toHaveCount(FULL ? 1 : 0);
    });

    test(`${lang} ${width}: an old link to a page without data explains itself`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(`/?lang=${lang}#/drug/${NONE}/market`);
      const empty = page.getByTestId('g3-empty-view');
      await expect(empty.locator('h1')).toBeVisible();
      if (FULL) await expect(page.getByTestId('g3-empty-live')).toHaveAttribute('href', /^#\/live\/sutilains$/i);
      else await expect(page.getByTestId('g3-empty-live')).toHaveCount(0);
      await expect(page.locator('.rail use[href="#i-market"]')).toHaveCount(0);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await empty.locator('.btn-2').click();
      await expect(page.getByTestId('case-details')).toBeVisible();
    });
  }
}
