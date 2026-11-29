import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const FULL = process.env.MW_E2E_FULL === "1";
const DRUG = encodeURIComponent(FULL ? "AIR POLYMER TYPE A" : "FICTIONAL SAMPLE 1");

const pages: { name: string; hash: string; prepare?: (page: Page) => Promise<void> }[] = [
  { name: "start", hash: "#/" },
  { name: "dossier without target", hash: `#/drug/${DRUG}` },
  { name: "dossier with gap", hash: `#/drug/${DRUG}?target=2099-03-01` },
  { name: "dossier with target inside", hash: `#/drug/${DRUG}?target=${FULL ? "2028-06-01" : "2015-06-01"}` },
  { name: "dossier with source drawer", hash: `#/drug/${DRUG}`, prepare: async (p) => void (await p.getByRole("button", { name: /(Source|แหล่งข้อมูล) 3/ }).first().click()) },
  { name: "module not built", hash: `#/drug/${DRUG}/patent` },
];

for (const lang of ["en", "th"]) {
  for (const theme of ["light", "dark"]) {
    for (const entry of pages) {
      test(`axe WCAG 2.2 AA: ${entry.name}, ${lang}, ${theme}`, async ({ page }) => {
        await page.goto(`/?lang=${lang}&theme=${theme}${entry.hash}`);
        await page.locator("main h1, main h2").first().waitFor();
        await page.evaluate(() => document.fonts.ready);
        if (entry.prepare) await entry.prepare(page);
        const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
        const summary = results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`);
        expect(summary, summary.join("\n")).toEqual([]);
      });
    }
  }
}
