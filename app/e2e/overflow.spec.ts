import { expect, test } from "@playwright/test";
import { problems } from "./overflow-check.ts";
import { shortHeadingLines } from "./research/layout.ts";

test("twrap contains table overflow without exempting an oversized wrapper", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.setContent('<!doctype html><div class="twrap" style="width: 360px; overflow-x: auto"><div style="width: 640px">Table content</div></div>');
  const wrapper = page.locator(".twrap");
  expect(await wrapper.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true);
  expect(await problems(page)).toEqual([]);

  await wrapper.evaluate((el) => { el.style.width = "640px"; });
  const right = await problems(page);
  expect(right).toEqual(expect.arrayContaining([
    expect.stringContaining("page scrolls sideways"),
    expect.stringContaining("outside viewport: div.twrap"),
  ]));

  await wrapper.evaluate((el) => {
    el.style.width = "360px";
    el.style.transform = "translateX(-40px)";
  });
  expect(await problems(page)).toEqual(expect.arrayContaining([expect.stringContaining("outside viewport: div.twrap")]));

  await wrapper.evaluate((el) => {
    el.style.transform = "";
    el.style.overflowX = "visible";
  });
  expect(await problems(page)).toEqual(expect.arrayContaining([expect.stringContaining("page scrolls sideways")]));
});

test("the heading helper checks the selected labels and fails for an empty selection", async ({ page }) => {
  await page.setContent("<!doctype html><html lang='en'><main><h2>Single line heading</h2><div id='label'>Words on the first line<br>Now</div></main></html>");
  expect(await shortHeadingLines(page)).toEqual([]);
  expect(await shortHeadingLines(page, "#label")).toEqual([expect.stringContaining(" | Now")]);
  expect(await shortHeadingLines(page, "#missing")).toEqual(["No visible headings or labels for #missing"]);
});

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
