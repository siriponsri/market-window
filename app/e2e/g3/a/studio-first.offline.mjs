import assert from "node:assert/strict";
import { statSync } from "node:fs";
import { join, resolve } from "node:path";
import { chromium, expect } from "@playwright/test";

// Usage: node e2e/g3/a/studio-first.offline.mjs <isolated app build> <public fixture app directory>
const [build, fixture] = process.argv.slice(2).map(path => resolve(path));
assert(build && fixture && build !== fixture, "Supply a separate build and a public fixture");
const origin = "https://studio-fixture.test";
const drugId = "U:53AXN4NNHX";
const studio = "#/drug/" + encodeURIComponent(drugId) + "/studio";
const storageKey = "market-window:g3:1:a:scenarios:" + drugId;
const browser = await chromium.launch();
try {
  for (const lang of ["en", "th"]) {
    const context = await browser.newContext({ serviceWorkers: "block", reducedMotion: "reduce" });
    await context.route("**/*", async route => {
      const url = new URL(route.request().url());
      if (url.origin !== origin || route.request().method() !== "GET") return route.abort();
      const name = url.pathname.slice(1) || "index.html";
      if (name.split("/").includes("..")) return route.abort();
      const root = name === "index.html" || name.startsWith("assets/") ? build : fixture;
      const file = join(root, name);
      return statSync(file, { throwIfNoEntry: false })?.isFile() ? route.fulfill({ path: file }) : route.abort();
    });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.goto(origin + "/?lang=" + lang + studio.slice(0, -"/studio".length));
    await page.locator('a[href$="/studio"]:visible').first().click();
    const start = page.getByTestId("studio-edit-action");
    await expect(start).toHaveText(lang === "en" ? "Start your first scenario" : "เริ่มสถานการณ์แรก");
    await start.press("Enter");
    const form = page.getByTestId("scenario-new-scenario");
    const submit = form.getByRole("button", { name: lang === "en" ? "Calculate and save on this device" : "คำนวณและบันทึกในเครื่องนี้" });
    const amounts = { unitsPerMonth: "100", sellingMonths: "6", unitPrice: "20", unitVariableCost: "8", fixedCost: "1000", investment: "500" };
    const values = { cur: "THB", unit: lang === "en" ? "pack" : "กล่อง", ps: "2028-01-01", pe: "2028-12-31", ...amounts };
    for (const key of Object.keys(values)) await expect(form.locator("input[id$='-" + key + "']")).toHaveValue("");
    await submit.click();
    await expect(form.locator("[aria-invalid=true]")).toHaveCount(10);
    assert.equal(await page.evaluate(key => localStorage.getItem(key), storageKey), null);
    for (const [key, value] of Object.entries(values)) await form.locator("input[id$='-" + key + "']").fill(value);
    assert.equal(await page.evaluate(key => localStorage.getItem(key), storageKey), null);

    await form.locator("input[id$='-unitPrice']").fill("-2");
    await submit.click();
    await expect(form.locator("input[id$='-unitPrice']")).toHaveAttribute("aria-invalid", "true");
    assert.equal(await page.evaluate(key => localStorage.getItem(key), storageKey), null);
    await form.locator("input[id$='-unitPrice']").fill(values.unitPrice);

    for (const width of [1920, 1366, 390]) {
      await page.setViewportSize({ width, height: 900 });
      assert(await form.evaluate(node => node.scrollWidth <= node.clientWidth), lang + " form overflows at " + width + "px");
      await page.screenshot({ path: join(build, lang + "-" + width + "-studio.png"), fullPage: true, animations: "disabled" });
    }

    await submit.click();
    const proposal = page.getByTestId("paper-links").getByRole("link");
    await expect(proposal).toBeVisible();
    await expect(page.locator('[data-testid$="-revenue"]')).toContainText("12,000 THB");
    await expect(page.locator('[data-testid$="-net"]')).toContainText("5,700 THB");
    const saved = JSON.parse(await page.evaluate(key => localStorage.getItem(key), storageKey));
    assert.equal(saved.length, 1);
    assert.equal(saved[0].inputs.unit, values.unit);
    await proposal.click();
    const scenario = page.locator("#paper-scenario");
    await expect(scenario.locator("option").last()).toHaveAttribute("value", saved[0].inputs.id);
    await scenario.selectOption(saved[0].inputs.id);
    await expect(page.locator("#paper-scenario")).toHaveValue(saved[0].inputs.id);
    await page.reload();
    await expect(scenario.locator("option").last()).toHaveAttribute("value", saved[0].inputs.id);
    assert.deepEqual(errors, []);
    await context.close();
    console.log(lang + " PASS: blank form, validation, no early save, calculation, proposal and overflow");
  }
} finally {
  await browser.close();
}
