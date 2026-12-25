import { expect, test } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import path from "node:path";
test.use({ launchOptions: { executablePath: process.env.MW_CHROMIUM_EXECUTABLE } });
const output = path.resolve("../local-data/papers-check");
for (const lang of ["en", "th"]) for (const theme of ["light", "dark"]) for (const width of [390, 1280]) {
 test(`${lang} ${theme} ${width}: documents and print`, async ({ browser }) => {
  await mkdir(output, { recursive: true });
  const context = await browser.newContext({ viewport: { width, height: 900 } });
  const page = await context.newPage();
  await page.goto(`/?lang=${lang}&theme=${theme}#/papers`);
  await page.locator('#drug-search').fill('a');
  await page.locator('form').filter({ has: page.locator('#drug-search') }).locator('button').click();
  const result = page.locator('a[href^="#/papers/fto/"]').first();
  await expect(result).toBeVisible({ timeout: 30000 });
  const href = await result.getAttribute('href'); const id = href!.split('/').pop()!;
  for (const kind of ['fto','letter','proposal','portfolio']) {
   await page.goto(`/?lang=${lang}&theme=${theme}#/papers/${kind}${kind === 'portfolio' ? '' : '/' + id}`);
   await expect(page.getByTestId('paper-preview')).toBeVisible({ timeout: 30000 });
   expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
   await page.screenshot({ path: path.join(output, `${kind}-${lang}-${theme}-${width}.png`), fullPage: true });
   if (width === 1280 && theme === 'light') await page.pdf({ path: path.join(output, `${kind}-${lang}.pdf`), format: 'A4', printBackground: true });
  }
  await context.close();
 });
}
