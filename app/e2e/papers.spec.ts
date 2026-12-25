import { execFileSync } from "node:child_process";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { papers } from "../src/lib/strings/papers";

test.skip(process.env.MW_E2E_FULL !== "1", "Uses the full evidence pack and saved-work journeys.");
test.use({ launchOptions: { executablePath: process.env.MW_CHROMIUM_EXECUTABLE } });
const output = path.resolve("../local-data/papers-check");
const reviewDrug = encodeURIComponent("U:53AXN4NNHX");
const studioDrug = encodeURIComponent("U:NDU3J18APO");
const patentDrug = encodeURIComponent("AIR POLYMER TYPE A");

async function navigate(page: Page, hash: string) {
  await page.evaluate(hash => { location.hash = hash; }, hash);
}

async function savedWork(page: Page) {
  await navigate(page, "#/drug/" + reviewDrug + "/fto");
  const candidates = page.locator("tr[data-status=unreviewed]");
  await expect(candidates.nth(1)).toBeVisible();
  const ids = await candidates.evaluateAll(rows => rows.slice(0, 2).map(row => row.getAttribute("data-row")));
  await page.getByLabel("Your name", { exact: true }).fill("Paper Reviewer");
  const flagged = page.locator('tr[data-row="' + ids[0] + '"]');
  await flagged.locator('[data-act="flag"]').click();
  const review = page.getByTestId("review-form");
  await review.getByLabel("Reason for flagging").fill("Confirm the original evidence date.");
  await review.getByRole("button", { name: "Save record" }).click();
  await expect(flagged).toHaveAttribute("data-status", "flagged");
  const signed = page.locator('tr[data-row="' + ids[1] + '"]');
  await signed.locator('[data-act="verify"]').click();
  await expect(signed).toHaveAttribute("data-status", "verified");
  await signed.locator('[data-act="lock"]').click();
  await expect(signed).toHaveAttribute("data-status", "locked");
  await signed.locator('[data-act="signoff"]').click();
  await review.getByLabel("Question reviewed").fill("Which claim text was reviewed?");
  await review.getByLabel("Who will receive this review?").fill("Review team");
  await review.getByLabel("What is still open?").fill("Check the date.");
  await review.getByRole("button", { name: "Save record" }).click();
  await expect(page.getByTestId("signed-review")).toContainText("Paper Reviewer");

  await navigate(page, "#/drug/" + studioDrug + "/studio");
  await expect(page.getByTestId("paper-links").getByRole("link")).toHaveAttribute("href", "#/papers/proposal/" + studioDrug);
  await page.getByTestId("studio-editor").locator("summary").click();
  await page.getByTestId("scenario-base").getByRole("button", { name: "Copy scenario", exact: true }).click();
  await page.getByTestId("base-copy-1-unitPrice").fill("105");
  await page.getByTestId("scenario-base-copy-1").getByRole("button", { name: "Calculate", exact: true }).click();
  await expect(page.getByTestId("base-copy-1-revenue")).toContainText("105,000");

  await navigate(page, "#/portfolio");
  await page.locator("details.paste summary").click();
  await page.locator("#pf-paste").fill('ingredient,form\ndolutegravir,unlisted form\n"bad"quote,issue\nsemaglutide,\n');
  await page.locator(".import-submit").click();
  await expect(page.getByTestId("portfolio-row")).toHaveCount(3);
}

for (const lang of ["en", "th"] as const) for (const theme of ["light", "dark"]) for (const width of [390, 1280]) {
  test(lang + " " + theme + " " + width + ": documents and print", async ({ page }) => {
    const t = papers[lang];
    const full = lang === "en" && theme === "light" && width === 1280;
    if (full) test.setTimeout(60_000);
    const pdf = width === 1280 && theme === "light";
    const preview = page.getByTestId("paper-preview");
    await mkdir(output, { recursive: true });
    await page.setViewportSize({ width, height: 900 });
    const url = "/?lang=" + lang + "&theme=" + theme;
    await page.goto(url + "#/papers");
    await expect(page.locator("html")).toHaveAttribute("lang", lang);
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
    if (full) {
      await page.locator("#drug-search").fill("AIR POLYMER TYPE A");
      await page.getByRole("button", { name: t.search }).click();
      await page.locator('a[href="#/papers/fto/' + patentDrug + '"]').click();
      await expect(preview).toContainText("US 9034300");
      expect((await preview.innerText()).match(/AIR POLYMER TYPE A/g)).toHaveLength(1);
      await expect(preview).toContainText("for at least 1");
      await expect(preview).toContainText(t.shortened);
      const exposed = await page.evaluate(async drug => {
        const stale: string[] = [];
        const check = () => {
          const paper = document.querySelector('[data-testid="paper-preview"]');
          const selects = document.querySelector('[data-testid="paper-form"]');
          if (paper?.textContent?.includes("Investment proposal") &&
              /US9034300|AIR_POLYMER_TYPE_A\//.test(selects?.innerHTML ?? "")) stale.push(selects?.innerHTML ?? "");
        };
        const observer = new MutationObserver(check);
        observer.observe(document.body, { subtree: true, childList: true, characterData: true });
        location.hash = "#/papers/proposal/" + drug;
        for (let i = 0; i < 10; i++) await new Promise(requestAnimationFrame);
        observer.disconnect();
        return stale;
      }, patentDrug);
      expect(exposed).toEqual([]);
      await expect(preview).toContainText(t.noScenarios);
      await expect(page.locator("#paper-scenario")).toHaveCount(0);
      await navigate(page, "#/papers/portfolio");
      await expect(preview).toContainText(t.noPortfolio);
      await savedWork(page);
    }

    for (const kind of ["fto", "letter", "proposal", "portfolio"] as const) {
      const drug = kind === "proposal" ? studioDrug : full ? reviewDrug : patentDrug;
      await navigate(page, "#/papers/" + kind + (kind === "portfolio" ? "" : "/" + drug));
      await expect(preview.getByRole("heading", { name: t[kind], exact: true })).toBeVisible();
      await expect(preview.locator("header")).toContainText(kind === "proposal" || kind === "portfolio" ? "track-a-20261127" : "mw-g3-c/");
      if (kind === "fto" && full) {
        await expect(preview.getByRole("heading", { name: t.unusable }).locator("..")).toContainText("Confirm the original evidence date.");
        await expect(preview.getByRole("heading", { name: t.reviewed, exact: true }).locator("..")).toContainText("Which claim text was reviewed?");
        await expect(preview).toContainText(/\d:\d\d.*UTC/);
        const decision = page.locator("#field-decision");
        await decision.fill("Review request");
        await page.reload();
        await expect(decision).toHaveValue("Review request");
        await page.getByRole("button", { name: t.clear }).click();
        await expect(decision).toHaveValue("");
        await page.reload();
        await expect(decision).toHaveValue("");
      }
      if (kind === "letter") {
        const boxes = page.getByTestId("paper-form").getByRole("checkbox");
        for (const route of ["dip", "fda", "counsel"]) {
          await page.locator("#route").selectOption(route);
          await expect(preview).toContainText(t.noneChosen);
          await expect(boxes.first()).toBeVisible();
          await expect(boxes.and(page.locator(":checked"))).toHaveCount(0);
          await boxes.first().check();
          await expect(preview.locator("ol li")).toHaveCount(1);
        }
        await page.getByRole("button", { name: t.none }).click();
        await expect(preview).toContainText(t.noneChosen);
        await page.getByRole("button", { name: t.all }).click();
        await expect(preview.locator("ol li")).toHaveCount(await boxes.count());
        await page.locator("#field-subject").fill("Source review");
      }
      if (kind === "proposal") {
        const select = page.locator("#paper-scenario");
        await expect(select.locator('option[value="base"]')).toContainText(t.fictional);
        await select.selectOption(full ? "base-copy-1" : "base");
        if (full) await page.getByTestId("paper-form").getByRole("checkbox", { name: /Fictional example/ }).first().check();
        await expect(preview).toContainText(full ? "105,000" : "100,000");
        await expect(preview).toContainText(t.fictional);
      }
      if (kind === "portfolio" && full) {
        await expect(preview).toContainText("semaglutide");
        await expect(preview.locator("table").last().locator("tbody tr")).toHaveCount(3);
      }
      const ax = await new AxeBuilder({ page }).include(".paper-page").analyze();
      expect(ax.violations.filter(item => item.impact === "serious" || item.impact === "critical")
        .map(item => ({ id: item.id, targets: item.nodes.map(node => node.target) }))).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.screenshot({ path: path.join(output, [kind, lang, theme, width].join("-") + ".png"), fullPage: true });
      await page.emulateMedia({ media: "print" });
      await expect(page.getByTestId("paper-form")).toBeHidden();
      await expect(preview).toHaveCSS("border-top-width", "0px");
      await expect(preview).toHaveCSS("color", "rgb(0, 0, 0)");
      await expect(preview).toHaveCSS("background-color", "rgb(255, 255, 255)");
      if (pdf) {
        const file = path.join(output, kind + "-" + lang + ".pdf");
        await page.pdf({ path: file, preferCSSPageSize: true, printBackground: true });
        if (process.env.MW_E2E_PDF_TEXT === "1") {
          const body = execFileSync("py", ["-3.12", "-c",
            "import json, pymupdf, sys; print(json.dumps([page.get_text() for page in pymupdf.open(sys.argv[1])]))",
            file,
          ], { encoding: "utf8" });
          const pages: string[] = JSON.parse(body);
          if (kind === "fto" && lang === "th") expect(pages.length).toBeGreaterThanOrEqual(2);
          for (const [index, content] of pages.entries()) {
            expect(content).toContain(t[kind]);
            expect(content).toContain(t.edition);
            expect(content.replace(/\s+/g, " ")).toContain(t.draft);
            expect(content.split("\n")).toContain(String(index + 1));
            expect(content).not.toContain(t.print);
          }
          const expected = {
            fto: full ? "Which claim text was reviewed?" : "for at least 1",
            letter: full ? "Google Patents" : "US 9034300",
            proposal: full ? "105,000" : "100,000",
            portfolio: full ? "semaglutide" : t.noPortfolio,
          };
          expect(pages.join(" ").replace(/\s+/g, " ")).toContain(expected[kind]);
        }
      }
      await page.emulateMedia({ media: "screen" });
    }
  });
}
