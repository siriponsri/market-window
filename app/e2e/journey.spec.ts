import { expect, test, type Locator, type Page } from "@playwright/test";

// Runs against whichever pack is staged in public/pack. The committed default is the fictional
// replay fixture (5 drugs). MW_E2E_FULL=1 expects the staged Track A pack (651 drugs).
const FULL = process.env.MW_E2E_FULL === "1";
const SEARCH_LABEL = { en: "Drug name, synonym or UNII", th: "ชื่อยา ชื่อพ้อง หรือรหัส UNII" } as const;
const ESTIMATE_LABEL = { en: "Model estimate (M3)", th: "ค่าประมาณจากแบบจำลอง (M3)" } as const;
const LEGAL = "Decision support only. Qualified counsel determines freedom to operate.";

test("search, open a dossier, enter a target, switch language and theme", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Find the drug to study");
  await expect(page.getByText(LEGAL)).toBeVisible();

  const box = page.getByRole("searchbox", { name: SEARCH_LABEL.en, exact: true });
  if (FULL) {
    await expect(page.locator("#sample-h")).toBeVisible();
    await box.fill("semaglutide");
  } else {
    await box.fill("sample 3");
  }
  const first = page.locator('#home-results a[href^="#/drug/"] b').filter({ hasText: FULL ? /^semaglutide$/i : /sample 3/i }).first();
  await expect(first).toBeVisible();
  const name = (await first.textContent())!.trim();
  await first.click();

  await expect(page.getByRole("heading", { level: 1 })).toHaveText(name);
  // Real drugs lead on to live data; fictional ones have none.
  if (FULL) await expect(page.getByTestId("ov-link-live")).toHaveAttribute("href", /^#\/live\/semaglutide$/i);
  else await expect(page.getByTestId("ov-link-live")).toHaveCount(0);
  await page.getByTestId("forecast-details").locator("summary").click();
  for (const months of [12, 24]) {
    await expect(page.getByTestId(`estimate-${months}`)).toContainText(ESTIMATE_LABEL.en);
  }
  await expect(page.getByText(LEGAL)).toBeVisible();
  const last = (await page.getByTestId("last-supported").textContent())!;
  expect(last).toMatch(/^\d{1,2} [A-Z][a-z]{2} \d{4}$/);
  await expect(page.getByTestId("target-shown")).toHaveText("Not set");
  await expect(page.getByTestId("gap-pill")).toHaveCount(0);

  // The user's target, typed by the user, never invented.
  await page.getByTestId("target-input").fill("2099-03-01");
  await expect(page.getByTestId("target-shown")).toHaveText("1 Mar 2099");
  await expect(page.getByTestId("gap-pill")).toContainText("with no forecast");
  await expect(page.getByTestId("gap-hatch")).toBeVisible();
  expect(page.url()).toContain("target=2099-03-01");

  // A target inside the supported span draws no gap.
  await page.getByTestId("target-input").fill(FULL ? "2028-01-15" : "2015-06-01");
  await expect(page.getByTestId("gap-pill")).toHaveText("Inside the supported span");
  await expect(page.getByTestId("gap-hatch")).toHaveCount(0);

  // A target on or before the origin is refused with a message.
  await page.getByTestId("target-input").fill("2000-01-01");
  await expect(page.getByRole("status").filter({ hasText: "must be after the forecast origin" })).toBeVisible();

  await page.getByTestId("target-input").fill("2099-03-01");

  // Language: Thai with a Buddhist year, legal line in Thai.
  await page.getByRole("button", { name: "ไทย" }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "th");
  for (const months of [12, 24]) {
    await expect(page.getByTestId(`estimate-${months}`)).toContainText(ESTIMATE_LABEL.th);
  }
  await expect(page.getByTestId("target-shown")).toHaveText("1 มี.ค. 2642");
  await expect(page.getByText("ใช้สนับสนุนการตัดสินใจเท่านั้น").and(page.locator(":visible"))).toBeVisible();
  await expect(page.getByTestId("gap-pill")).toContainText("ที่ไม่มีการพยากรณ์");

  // Theme.
  const light = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  await page.getByRole("button", { name: "ธีมมืด" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  const dark = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  expect(dark).not.toBe(light);
});

test("deep link opens a dossier with its target and the registered values stay exact", async ({ page }) => {
  await page.goto(FULL ? "/#/drug/AIR%20POLYMER%20TYPE%20A?target=2029-03-01" : "/#/drug/FICTIONAL%20SAMPLE%201?target=2016-04-01");
  await expect(page.getByTestId("target-shown")).toBeVisible();
  await page.getByText("How the model was tested").click();
  const body = page.locator("details.more").filter({ has: page.getByText("How the model was tested", { exact: true }) });
  await expect(body).toContainText("66.85%");
  await expect(body).toContainText("26.62%");
  await expect(body).toContainText("+20.37");
  await expect(body).toContainText("+14.37 to +26.16");
});

test("source drawer opens from a citation and Escape returns focus", async ({ page }) => {
  await page.goto("/#/drug/" + encodeURIComponent(FULL ? "AIR POLYMER TYPE A" : "FICTIONAL SAMPLE 1"));
  const cite = page.getByRole("button", { name: "Source 3" }).first();
  await cite.click();
  const drawer = page.locator("aside.drawer");
  await expect(drawer).toHaveClass(/open/);
  await expect(drawer).toContainText(/[0-9a-f]{64}/);
  await expect(page.getByRole("button", { name: "Close" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(drawer).not.toHaveClass(/open/);
  await expect(cite).toBeFocused();
});

test("Market opens from the dossier and links back to the overview", async ({ page }) => {
  await page.goto("/#/drug/" + encodeURIComponent(FULL ? "AIR POLYMER TYPE A" : "FICTIONAL SAMPLE 1"));
  await page.getByRole("link", { name: "Market", exact: true }).click();
  await expect(page).toHaveURL(/\/market$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Market");
  await page.getByRole("link", { name: "Back to the dossier" }).click();
  await expect(page.getByTestId("last-supported")).toBeVisible();
});

test("an unknown drug and a failed pack both fail closed", async ({ page }) => {
  await page.goto("/#/drug/NO%20SUCH%20DRUG");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("This drug is not in the pack.");

  // A changed byte in a pack member: nothing from the pack is shown.
  await page.route("**/pack/forecast-24.json", async (route) => {
    const response = await route.fetch();
    const body = Buffer.from(await response.body());
    body[1] ^= 1;
    await route.fulfill({ response, body });
  });
  await page.goto("/#/");
  await page.reload();
  await expect(page.getByRole("alert")).toContainText("The data pack could not be opened");
  await expect(page.getByRole("alert")).toContainText("mismatch");
  await expect(page.locator("table")).toHaveCount(0);
});

async function tabTo(page: Page, target: Locator): Promise<void> {
  for (let i = 0; i < 40; i++) {
    await page.keyboard.press("Tab");
    if (await target.evaluate((node) => node === document.activeElement)) return;
  }
  await expect(target).toBeFocused();
}

for (const lang of ["en", "th"] as const) {
  test(`keyboard-only search, dossier and citation in ${lang}`, async ({ page }) => {
    await page.goto(`/?lang=${lang}`);
    await expect(page.locator("html")).toHaveAttribute("lang", lang);
    const search = page.getByRole("searchbox", { name: SEARCH_LABEL[lang], exact: true });
    await expect(search).toBeVisible();
    await tabTo(page, search);
    await page.keyboard.type(FULL ? "Ozempic" : "sample 2");
    const result = page.locator('#home-results a[href^="#/drug/"] b').filter({ hasText: FULL ? /^semaglutide$/i : /sample 2/i }).first();
    await expect(result).toBeVisible();
    await page.keyboard.press("Enter");
    await expect(page.getByTestId("last-supported")).toBeVisible();
    await expect(page.getByRole("heading", { level: 1 })).toContainText(FULL ? /SEMAGLUTIDE/i : /SAMPLE 2/i);
    const citation = page.getByRole("button", { name: /^(Source|แหล่งข้อมูล) 3$/ }).first();
    await tabTo(page, citation);
    await page.keyboard.press("Enter");
    await expect(page.locator("aside.drawer")).toHaveClass(/open/);
    await page.keyboard.press("Escape");
    await expect(citation).toBeFocused();
  });
}
