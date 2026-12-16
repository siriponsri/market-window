import { expect, test } from '@playwright/test';

test.describe('Patent owner rules', () => {
  test.skip(process.env.MW_E2E_G3C !== '1', 'Requires the admitted lane C pack');
  for (const lang of ['en', 'th'] as const) {
    test(`recorded scope, revision and source drawer (${lang})`, async ({ page }) => {
      await page.goto(`/?lang=${lang}#/drug/U%3AU188XYD42P/patent`);
      const lead = page.locator('main .scope-lead');
      await expect(lead).toBeVisible();
      await expect(lead).toContainText(lang === 'en' ? 'as of' : 'ณ วันที่');
      await expect(page.locator('main .finding')).toContainText(lang === 'en' ? 'Thai lookups unresolved' : 'การค้นหาในไทยที่ยังไม่ได้ข้อสรุป');
      expect(await lead.evaluate(el => !!(el.compareDocumentPosition(document.querySelector('[data-testid="revision"]')!) & Node.DOCUMENT_POSITION_FOLLOWING))).toBe(true);
      const revision = page.getByTestId('revision').filter({ has: page.locator('input[value="earlier"]') }).first();
      await revision.locator('summary').click();
      const date = revision.getByTestId('listed-date');
      const current = await date.getAttribute('data-edition');
      await revision.locator('input[value="earlier"]').check();
      await expect(date).not.toHaveAttribute('data-edition', current!);
      const citation = revision.locator('button.cite').first();
      await citation.click();
      const drawer = page.getByTestId('g3c-drawer');
      await expect(drawer).toHaveAttribute('aria-hidden', 'false');
      await expect(drawer.locator('dt').first()).toHaveText(lang === 'en' ? 'Source' : 'แหล่งข้อมูล');
      await expect(drawer.locator('.trace').first()).toContainText(lang === 'en' ? 'Source ID' : 'รหัสแหล่งข้อมูล');
      await page.keyboard.press('Escape');
      await expect(citation).toBeFocused();
      await citation.click();
      await drawer.getByRole('button', { name: lang === 'en' ? 'Close' : 'ปิด' }).click();
      await expect(citation).toBeFocused();
      const sizes = await page.locator('main .scope-lead, main .finding, main table th, main table td:not(.hash), main table .small, main table .cite, main table .trace-line').evaluateAll(els => els.map(el => ({ text: el.textContent?.slice(0, 80), size: parseFloat(getComputedStyle(el).fontSize) })).filter(x => x.size < 16));
      expect(sizes).toEqual([]);
    });

    test(`synthetic route-interception fixture: incompatible patent edition (${lang})`, async ({ page }) => {
      await page.route('**/g3/**/c/patent.json', async route => {
        const response = await route.fetch(), json = await response.json();
        json.syntheticIntegrityFailure = true;
        await route.fulfill({ response, json });
      });
      await page.goto(`/?lang=${lang}#/drug/U%3AU188XYD42P/patent`);
      await expect(page.locator('main .notice')).toContainText(lang === 'en' ? 'not compatible with the base pack' : 'ไม่เข้ากับชุดข้อมูลหลัก');
      await expect(page.getByTestId('patent-facts')).toHaveCount(0);
    });
  }
});
