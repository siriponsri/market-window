import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { problems } from "../overflow-check.ts";
import { shortHeadingLines, tableClipping } from "./layout.ts";
import { card, languages, openPane, redLines, sizes, themes, url, value, withheld } from "./pane.ts";

const counsel = {
  en: "Decision support only. Qualified counsel determines freedom to operate.",
  th: "ใช้สนับสนุนการตัดสินใจเท่านั้น ที่\u2060ปรึกษา\u2060กฎหมายที่มีคุณสมบัติเป็นผู้ตัดสินเรื่องเสรีภาพในการดำเนินการ (FTO)",
};

for (const lang of languages) {
  for (const theme of themes) {
    for (const size of sizes.filter(({ width }) => width !== 1280)) {
      test(`WF005 sealed edition axe at ${size.width}px ${lang} ${theme}`, async ({ page }, info) => {
        test.setTimeout(120_000);
        await page.setViewportSize(size);
        await openPane(page, url("WF005", undefined, lang, theme));
        await expect(page.getByTestId("rp-header")).toContainText("WF005");
        await checkAxe(page, info);
      });

      for (const fixture of ["current", "stale"] as const) {
        test(`fixture ${fixture}, axe and red lines at ${size.width}px ${lang} ${theme}`, async ({ page }, info) => {
          await page.setViewportSize(size);
          await openPane(page, url(undefined, fixture, lang, theme));
          await expect(page.locator("html")).toHaveAttribute("lang", lang);
          await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
          await expect(page.getByTestId("rp-fixture")).toContainText(lang === "en" ? "Every value on this page is fictional" : "ค่าทุกค่าในหน้านี้เป็นข้อมูลสมมติ");
          await expect(page.locator("main .meta")).toContainText("FIXTURE");
          await expect(card(page, "fixture.audit").getByTestId("rp-limitation")).toContainText("FIXTURE. Values are fictional.");
          await value(page, "fixture.audit", "0");
          await expect.soft(card(page, "fixture.audit")).toContainText("pairs");
          await withheld(page, "fixture.performance", "current-release, England community dispensing");
          await withheld(page, "fixture.blocked", "Fictional prerequisite missing.");
          if (fixture === "stale") {
            await expect(page.getByTestId("rp-stale")).toBeVisible();
            await expect(page.getByTestId("rp-header")).toHaveCount(0);
            await withheld(page, "fixture.scenario", /binding differs/i);
            await withheld(page, "fixture.review", /binding differs/i);
          } else {
            await expect(page.getByTestId("rp-header")).toContainText("FIXTURE-001");
            await expect(page.getByTestId("rp-stale")).toHaveCount(0);
            await value(page, "fixture.scenario", "900");
          }
          await expect.soft(page.locator("body")).not.toContainText(redLines);
          if (size.width === 390 && theme === "dark") {
            await page.screenshot({ path: info.outputPath("fixture.png") });
          }
          await checkAxe(page, info);
        });
      }
    }
  }

  for (const size of sizes) {
    for (const edition of ["current", "stale", "real"] as const) {
      test(`overflow, audit rows and heading lines at ${size.width}px ${lang} ${edition}`, async ({ page }, info) => {
        await page.setViewportSize(size);
        await openPane(page, url(edition === "real" ? "WF005" : undefined, edition === "real" ? undefined : edition, lang));
        const failures = {
          overflow: await problems(page),
          table: await tableClipping(page),
          headings: await shortHeadingLines(page),
        };
        await info.attach("geometry.json", { body: JSON.stringify(failures, null, 2), contentType: "application/json" });
        if (Object.values(failures).some((list) => list.length)) {
          await page.screenshot({ path: info.outputPath("layout.png") });
        }
        for (const [check, findings] of Object.entries(failures)) {
          expect.soft(findings.slice(0, 12), `${check}: ${findings.length} findings (full list in geometry.json)`).toEqual([]);
        }
        await expect.soft(page.locator("body")).not.toContainText(redLines);
      });
    }
  }

  test(`keyboard traverses the pane and Escape restores focus, ${lang}`, async ({ page }, info) => {
    await openPane(page, url(undefined, "current", lang));
    const opener = card(page, "fixture.audit").getByRole("button");
    const sections: string[] = [];
    const pass = ["rp-sum-h", "cards", "rp-audit-h", "rp-act-h"];
    for (let step = 0; step < 90; step++) {
      await page.keyboard.press("Tab");
      const section = await page.evaluate(() => {
        const active = document.activeElement;
        if (active?.closest(".rp-card")) return "cards";
        return active?.closest("section.rp-panel")?.getAttribute("aria-labelledby") ?? "";
      });
      if (pass.includes(section) && !sections.includes(section)) sections.push(section);
      if (sections.length === pass.length) break;
    }
    expect.soft(sections).toEqual(pass);
    // Open via Enter from the actual Tab sequence and verify the trace and focus return.
    for (let step = 0; step < 90 && !(await opener.evaluate((el) => el === document.activeElement)); step++) {
      await page.keyboard.press("Tab");
    }
    await expect(opener).toBeFocused();
    await page.keyboard.press("Enter");
    const dialog = page.getByRole("dialog");
    const close = dialog.getByRole("button", { name: lang === "en" ? "Close" : "ปิด" });
    await expect(close).toBeFocused();
    for (const trace of ["json:/examples/0", "lines:1-2", "a".repeat(64), "b".repeat(64)]) {
      await expect.soft(dialog.getByText(trace, { exact: true })).toBeVisible();
    }
    await page.screenshot({ path: info.outputPath("trace-drawer.png") });
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    await expect(opener).toBeFocused();
    await expect(page.locator("footer")).toContainText(counsel[lang]);

    const toggle = page.locator(".rp-noprint button").nth(1);
    await toggle.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByTestId("rp-stale")).toBeVisible();
    await expect(toggle).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByTestId("rp-header")).toHaveCount(0);
  });

  test(`A4 print keeps reasons, original codes and complete locators, ${lang}`, async ({ page }, info) => {
    // A4 in CSS px (96 dpi). Print the same fixture in both languages.
    await page.setViewportSize({ width: 794, height: 1123 });
    await openPane(page, url(undefined, "current", lang));
    await card(page, "fixture.audit").getByRole("button").click();
    await page.emulateMedia({ media: "print" });
    await page.pdf({ format: "A4", path: info.outputPath(`research-${lang}-a4.pdf`), printBackground: true });
    await page.screenshot({ path: info.outputPath("a4-emulation.png"), fullPage: true });
    for (const selector of [".topbar", ".rail", ".rp-noprint", ".drawer"]) {
      await expect.soft(page.locator(selector).first()).toBeHidden();
    }
    await expect.soft(page.locator("footer")).toContainText(counsel[lang]);
    await expect.soft(page.getByTestId("rp-fixture")).toBeVisible();
    await value(page, "fixture.audit", "0");
    await expect.soft(card(page, "fixture.audit")).toContainText("pairs");
    await expect.soft(card(page, "fixture.blocked")).toContainText("NOT_ESTIMABLE");
    await expect.soft(card(page, "fixture.audit").getByTestId("rp-limitation")).toContainText("FIXTURE. Values are fictional.");
    await withheld(page, "fixture.blocked", "Fictional prerequisite missing.");
    await withheld(page, "fixture.performance", "current-release, England community dispensing");
    for (const trace of ["json:/examples/0", "lines:1-2", "a".repeat(64), "b".repeat(64)]) {
      await expect.soft(card(page, "fixture.audit").locator(".rp-print").getByText(trace, { exact: true })).toBeVisible();
    }
    expect.soft(await tableClipping(page)).toEqual([]);
    expect.soft(await shortHeadingLines(page)).toEqual([]);
    await expect.soft(page.locator("body")).not.toContainText(redLines);
    await expect.soft(page.locator(".rp-panel h2").first()).toHaveCSS("break-after", "avoid");
    await expect.soft(page.locator(".rp-audit tbody tr").first()).toHaveCSS("break-inside", "avoid");
    const printedFont = lang === "th" ? ['16px "Noto Sans Thai"', "ก"] : ['16px "Source Sans 3"', "Aa"];
    const glyphFontLoaded = await page.evaluate(async ([font, text]) => {
      const faces = await document.fonts.load(font, text);
      return faces.length > 0 && faces.every((face) => face.status === "loaded");
    }, printedFont);
    expect(glyphFontLoaded).toBe(true);
  });
}


async function checkAxe(page: Page, info: TestInfo) {
  const result = await new AxeBuilder({ page }).options({ resultTypes: ["violations"] }).analyze();
  const violations = result.violations.map(({ id, impact, nodes }) => ({
    id, impact, targets: nodes.map(({ target, failureSummary }) => ({ target, failureSummary })),
  }));
  await info.attach("axe-violations.json", { body: JSON.stringify(violations, null, 2), contentType: "application/json" });
  const summary = violations.map(({ id, targets }) => `${id}: ${targets.length} nodes`);
  if (summary.length) await page.screenshot({ path: info.outputPath("axe.png") });
  expect(summary, summary.join("\n")).toEqual([]);
}
