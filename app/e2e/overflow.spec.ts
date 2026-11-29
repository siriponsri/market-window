import { expect, test } from "@playwright/test";
import { problems } from "./overflow-check.ts";

// Bounding-box overflow check with the bundled fonts, English and Thai, at 1440, 1280 and 390 px.
const FULL = process.env.MW_E2E_FULL === "1";
const DRUG = encodeURIComponent(FULL ? "AIR POLYMER TYPE A" : "FICTIONAL SAMPLE 1");
const SIZES = [
  { width: 1440, height: 900 },
  { width: 1280, height: 800 },
  { width: 390, height: 844 },
];
const PAGES = [
  { name: "start", hash: "#/" },
  { name: "dossier", hash: `#/drug/${DRUG}` },
  { name: "gap", hash: `#/drug/${DRUG}?target=2099-03-01` },
  { name: "inside", hash: `#/drug/${DRUG}?target=${FULL ? "2028-06-01" : "2015-06-01"}` },
  { name: "before origin", hash: `#/drug/${DRUG}?target=2000-01-01` },
  { name: "not built", hash: `#/drug/${DRUG}/fto` },
];


for (const size of SIZES) {
  for (const lang of ["en", "th"]) {
    for (const theme of ["light", "dark"]) {
      test(`no overflow at ${size.width}px, ${lang}, ${theme}`, async ({ page }) => {
        await page.setViewportSize(size);
        const failures: string[] = [];
        for (const entry of PAGES) {
          await page.goto(`/?lang=${lang}&theme=${theme}${entry.hash}`);
          await page.locator("main h1, main h2").first().waitFor();
          await page.evaluate(async () => {
            await document.fonts.ready;
            await Promise.all([document.fonts.load('16px "Source Sans 3"', "Aa"), document.fonts.load('16px "Noto Sans Thai"', "ก")]);
          });
          const fonts = await page.evaluate(() => ({
            latin: document.fonts.check('16px "Source Sans 3"', "Aa"),
            thai: document.fonts.check('16px "Noto Sans Thai"', "ก"),
          }));
          expect(fonts, "bundled fonts must be loaded").toEqual({ latin: true, thai: true });
          for (const p of await problems(page)) failures.push(`${entry.name}: ${p}`);
        }
        expect(failures, failures.join("\n")).toEqual([]);
      });
    }
  }
}
