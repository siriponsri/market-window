import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";

const sentinel = "MW_PRIVATE_PORTFOLIO_904261";
const studioDrug = process.env.MW_E2E_FULL === "1" ? "U:NDU3J18APO" : "FICTIONAL SAMPLE 1";
const [rowA, rowB] = process.env.MW_E2E_FULL === "1" ? ["dolutegravir", "semaglutide"] : ["FICTIONAL SAMPLE 1", "FICTIONAL SAMPLE 2"];
const dossier = "#/drug/" + encodeURIComponent(studioDrug);

for (const lang of ["en", "th"]) {
  test(`Portfolio paste displays a conflicting presentation, invalid and valid row (${lang})`, async ({ page }) => {
    await page.goto(`/?lang=${lang}#/portfolio`);
    await page.locator("details.paste summary").click();
    // The default roster has unique names; a mismatched presentation is its supported ambiguous case.
    await page.locator("#pf-paste").fill(`ingredient,form\n${rowA},unlisted form\n"bad"quote,issue\n${rowB},\n`);
    await page.locator(".import-submit").click();
    const rows = page.getByTestId("portfolio-row");
    await expect(rows).toHaveCount(3);
    await expect(rows.nth(0)).toHaveAttribute("data-status", "ambiguous");
    await expect(rows.nth(0)).toContainText(lang === "th" ? "รูปแบบยา ทางให้ยา หรือความแรงขัดกับรายการในรายชื่อ" : "The form, route or strength conflicts with the roster presentation.");
    await expect(rows.nth(0).getByRole("radio")).toHaveCount(1);
    await expect(rows.nth(0).getByRole("button").first()).toBeVisible();
    await expect(rows.nth(1)).toHaveAttribute("data-status", "parse_error");
    await expect(rows.nth(1)).toContainText(lang === "th" ? "อ่านบรรทัดนี้เป็นระเบียน CSV หนึ่งรายการไม่ได้" : "The line could not be read as one CSV record.");
    await expect(rows.nth(2)).toHaveAttribute("data-status", "known");
    await expect(rows.nth(2)).toContainText(rowB);
  });
}

test("Portfolio groups a localized file input and pasted preview with local-only notice", async ({ page }) => {
  await page.goto("/?lang=th#/portfolio");
  await expect(page.getByTestId("portfolio-empty")).toBeVisible();
  await expect(page.locator("label[for=pf-file]")).toHaveText("นำเข้าไฟล์พอร์ตโฟลิโอ");
  await expect(page.locator("#pf-file")).toHaveAttribute("type", "file");
  await expect(page.locator("details.format")).not.toHaveAttribute("open", "");
  await expect(page.getByText(/ไม่ส่งออกผ่านเครือข่าย/)).toBeVisible();
  await page.locator("details.paste summary").click();
  await page.locator("#pf-paste").fill(`ingredient,note\n${rowA},example\nmissing,unmatched\n"bad"quote,issue\n`);
  await page.locator(".import-submit").click();
  const rows = page.getByTestId("portfolio-row");
  await expect(rows).toHaveCount(3);
  expect(await rows.evaluateAll(nodes => nodes.map(node => node.getAttribute("data-status")))).toEqual(["known", "unmatched", "parse_error"]);
  await expect(page.getByText(/ไม่ส่งออกผ่านเครือข่าย/)).toBeVisible();
});

test("imports Thai CSV, keeps the original rows on reopen and clears all local copies", async ({ page }) => {
  const requests: string[] = [];
  page.on("request", (request) => requests.push(request.url() + (request.postData() ?? "")));
  await page.goto("/");
  const portfolioLink = page.locator('a[href="#/portfolio"]').first();
  await portfolioLink.focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/#\/portfolio$/);
  await expect(page.getByTestId("portfolio-empty")).toBeVisible();
  const fixture = JSON.parse(readFileSync("../data-pack/g3/a/portfolio.json", "utf-8"));
  const sample = process.env.MW_E2E_FULL === "1"
    ? fixture.example.payload.csv + ',,,,"bad"quote,,\n'
    : 'ingredient,note\nFICTIONAL SAMPLE 1,"ไทย, ตัวอย่าง"\nFICTIONAL SAMPLE 1,"ไทย, ตัวอย่าง"\nmissing,unmatched\n"bad"quote,issue\n';
  const csv = sample.replace("ตัวอย่าง", sentinel + " ตัวอย่าง");
  await page.locator("#pf-file").setInputFiles({ name: "synthetic-portfolio.csv", mimeType: "text/csv", buffer: Buffer.from(csv) });
  const rows = page.getByTestId("portfolio-row");
  const states = process.env.MW_E2E_FULL === "1"
    ? ["known", "duplicate", "ambiguous", "unmatched", "parse_error"]
    : ["known", "duplicate", "unmatched", "parse_error"];
  await expect(rows).toHaveCount(states.length);
  expect(await rows.evaluateAll((nodes) => nodes.map((node) => node.getAttribute("data-status")))).toEqual(states);
  await page.reload();
  await expect(rows).toHaveCount(states.length);
  expect(await page.evaluate(() => JSON.stringify(localStorage))).toContain(sentinel);
  expect(requests.join("\n")).not.toContain(sentinel);
  expect(requests.some((url) => url.includes("/reveals/"))).toBe(false);
  await page.getByRole("button", { name: /Remove this import/i }).click();
  const dialog = page.getByRole("alertdialog");
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: /Remove/i }).click();
  await expect(page.getByTestId("portfolio-empty")).toBeVisible();
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain(sentinel);
});

test("Scout retains the native rank when target and weights change", async ({ page }) => {
  await page.goto("/" + dossier + "/scout");
  const rank = page.getByTestId("scout-rank");
  await expect(rank).toBeVisible();
  const native = await rank.textContent();
  await expect(page.getByTestId("scout-weights")).not.toHaveAttribute("open", "");
  await page.getByTestId("scout-weights").locator("summary").click();
  await page.getByTestId("weight-W").fill("0.99");
  await expect(page.getByRole("button", { name: /Apply/i })).toBeDisabled();
  await expect(rank).toHaveText(native ?? "");
  await page.locator("#sc-target").fill("2027-06-01");
  await page.getByTestId("weight-W").fill("0.75");
  await page.getByTestId("weight-T").fill("0.10");
  await page.getByTestId("weight-F").fill("0.15");
  await page.getByRole("button", { name: /Apply/i }).click();
  await expect(page.getByTestId("scout-error")).toHaveCount(0);
  await expect(rank).toHaveText(native ?? "");
  await page.reload();
  await expect(rank).toHaveText(native ?? "");
});

test("Scout displays the canonical confirmed and incomplete cases from the production reader", async ({ page }) => {
  test.skip(process.env.MW_E2E_FULL !== "1", "Calibration cases use the complete 651-drug Track A roster.");
  await page.goto("/#/drug/U%3AD26OSN9Q4R/scout");
  await expect(page.getByTestId("scout-row")).toHaveCount(2);
  const complete = page.getByTestId("scout-row").filter({ hasText: "Fictional case: confirmed procurement" });
  const incomplete = page.getByTestId("scout-row").filter({ hasText: "Fictional case: incomplete procurement search" });
  await expect(complete.getByTestId("scout-score")).toHaveText("65/100");
  await expect(incomplete.getByTestId("scout-score")).toHaveText(/40 to 65/u);
  await expect(incomplete).toHaveAttribute("data-state", "needs_evidence");
  await expect(complete.getByTestId("scout-rank")).toContainText("131");
  await expect(incomplete.getByTestId("scout-rank")).toContainText("131");
});

test("Studio retains the source inputs when a copy is edited and reopened", async ({ page }) => {
  await page.goto("/" + dossier + "/studio");
  await expect(page.getByTestId("studio-editor")).not.toHaveAttribute("open", "");
  await page.getByTestId("studio-editor").locator("summary").click();
  await expect(page.getByTestId("base-revenue")).toContainText(/100,000|100000/u);
  await expect(page.getByTestId("base-contribution")).toContainText(/40,000|40000/u);
  await expect(page.getByTestId("base-net")).toContainText(/15,000|15000/u);
  await expect(page.getByTestId("base-roi")).toContainText(/75(?:\.0+)?%/u);
  await expect(page.getByTestId("base-breakEven")).toContainText("625");
  const base = page.getByTestId("scenario-base");
  await base.getByRole("button", { name: /Copy/i }).click();
  await expect(page.getByTestId("studio-editor")).toHaveAttribute("open", "");
  await expect(page.getByTestId("studio-scenario-select")).toHaveValue("base-copy-1");
  const copy = page.getByTestId("scenario-base-copy-1");
  await expect(copy).toBeVisible();
  await page.getByTestId("base-copy-1-unitPrice").fill("105");
  await copy.getByRole("button", { name: /Calculate/i }).click();
  await expect(page.getByTestId("base-copy-1-revenue")).toContainText(/105,000|105000/u);
  await page.getByTestId("studio-scenario-select").selectOption("base");
  await expect(page.getByTestId("base-unitPrice")).toHaveValue("100");
  await page.getByTestId("studio-scenario-select").selectOption("base-copy-1");
  await expect(page.getByTestId("base-copy-1-unitPrice")).toHaveValue("105");
  await expect(page.getByTestId("base-copy-1-revenue")).toContainText(/105,000|105000/u);
  await page.reload();
  await page.getByTestId("studio-editor").locator("summary").click();
  await page.getByTestId("studio-scenario-select").selectOption("base-copy-1");
  await expect(page.getByTestId("base-copy-1-unitPrice")).toHaveValue("105");
  await page.getByTestId("studio-scenario-select").selectOption("base");
  await expect(page.getByTestId("base-unitPrice")).toHaveValue("100");
  await page.getByTestId("base-unitPrice").fill("-1");
  await base.getByRole("button", { name: /Calculate/i }).click();
  await expect(page.getByTestId("base-unitPrice")).toHaveAttribute("aria-invalid", "true");
  await expect(page.getByTestId("base-revenue")).not.toBeVisible();
  await page.getByTestId("studio-scenario-select").selectOption("base-copy-1");
  await page.getByTestId("studio-scenario-select").selectOption("base");
  await expect(page.getByTestId("base-unitPrice")).toHaveValue("-1");
  await expect(page.getByTestId("base-unitPrice")).toHaveAttribute("aria-invalid", "true");
});

for (const width of [390, 1280, 1440]) {
  for (const lang of ["en", "th"]) {
    test("G3a deep links, accessibility and bounds " + lang + " " + width, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto("/");
      if (lang === "th") await page.getByRole("button", { name: /ไทย/ }).click();
      for (const [route, target] of [
        ["#/portfolio", "portfolio-empty"], [dossier + "/scout", "scout-table"], [dossier + "/studio", "studio-compare"],
      ]) {
        await page.goto("/" + route);
        await expect(page.getByTestId(target)).toBeVisible();
        await expect(page.locator("html")).toHaveAttribute("lang", lang);
        expect(await page.locator("html").evaluate((element) => element.scrollWidth)).toBeLessThanOrEqual(width + 1);
        const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
        expect(results.violations.map(({ id, nodes }) => ({ id, targets: nodes.map(({ target }) => target) }))).toEqual([]);
      }
    });
  }
}
