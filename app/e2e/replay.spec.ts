import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { formatDay } from "../src/lib/dates.ts";
import type { ReplayCase, ReplayReveal } from "../src/lib/packReader.ts";
import { problems } from "./overflow-check.ts";

const root = new URL("../../data-pack/fixtures/historical-replay-v1/", import.meta.url);
const cases = [
  { unii: "A8910SQJ1U", name: "Solifenacin", label: "Miss" },
  { unii: "AZV954TZ9N", name: "Gadolinium contrast-agent group", label: "False alarm" },
  { unii: "U188XYD42P", name: "Moxifloxacin", label: "Catch" },
];
const current = (page: Page) => page.getByTestId("replay-case");
const fresh = (page: Page) => page.getByTestId("replay-reveal");
const outcome = (page: Page) => page.getByTestId("replay-outcome");
const citations = (page: Page) => current(page).getByTestId("replay-citation");
const sourceLinks = (page: Page) => citations(page);

async function openCase(page: Page, name: string, lang = "en", theme = "light") {
  await page.goto(`/?lang=${lang}&theme=${theme}#/replay`);
  await page.getByRole("link", { name, exact: true }).click();
  await expect(current(page)).toBeVisible();
}

async function chooseAndReveal(page: Page) {
  await expect(fresh(page)).toBeDisabled();
  await current(page).getByTestId("replay-decide-fto").check();
  await expect(fresh(page)).toBeEnabled();
  await fresh(page).click();
  await expect(outcome(page)).toBeVisible();
}

async function surfaces(page: Page) {
  return page.evaluate(() => ({
    domText: document.documentElement.textContent ?? "",
    attributes: [...document.querySelectorAll("*")].flatMap((el) =>
      [...el.attributes].map(({ name, value }) => `${name}=${value}`)).join("\n"),
    title: document.title,
    url: decodeURIComponent(location.href),
  }));
}

function hiddenTokens(reveal: ReplayReveal): string[] {
  const evidence = reveal.sources.flatMap(({ source, evidence }) => [
    source.canonical_url!, source.member, source.sha256, evidence.claim_id,
  ]);
  const date = reveal.first_final_anda_date;
  return [...evidence, "first_final_anda_date", "development_rank", "development_queue_size",
    ...(date ? [date, formatDay(date, "en"), formatDay(date, "th")] : [])];
}

async function assertClosed(page: Page, allTokens: string[]) {
  await expect(outcome(page)).toHaveCount(0);
  await expect(citations(page)).toHaveCount(2);
  for (const result of Object.values(await surfaces(page))) {
    for (const token of allTokens) expect(result).not.toContain(token);
  }
}

async function printText(page: Page) {
  await page.emulateMedia({ media: "print" });
  try {
    const text = await page.locator("main").innerText();
    expect((await page.pdf()).subarray(0, 5).toString()).toBe("%PDF-");
    return text;
  } finally {
    await page.emulateMedia({ media: "screen" });
  }
}

const defaultRows = JSON.parse(readFileSync(new URL("default/replay.json", root), "utf8")) as ReplayCase[];
const payloads = cases.map(({ unii }) =>
  JSON.parse(readFileSync(new URL(`reveals/${unii}.json`, root), "utf8")) as ReplayReveal);
const allTokens = [...new Set([...payloads.flatMap(hiddenTokens), "2016-01-01", "1 Jan 2016", "1 ม.ค. 2559"])];

for (const [i, item] of cases.entries()) {
  test(`replay reveal audit: ${item.name}`, async ({ page }) => {
    const reads: string[] = [];
    page.on("request", (req) => {
      if (new URL(req.url()).pathname.includes("/replay/reveals/")) reads.push(req.url());
    });
    await openCase(page, item.name);
    const defaultUrl = page.url();
    const defaultTitle = `${item.name} | Historical replay | Market Window`;
    await expect(page).toHaveTitle(defaultTitle);
    expect(new URL(defaultUrl).hash).toBe(`#/replay/${encodeURIComponent(`U:${item.unii}`)}`);
    const reveal = payloads[i];
    const defaultRow = defaultRows.find((row) => row.drug_id === reveal.drug_id)!;
    const defaultLocators = [defaultRow.products_evidence.locator, defaultRow.patent_evidence.locator];
    const decision = current(page).getByRole("radio", { name: i === 1 ? "Not now" : "Send to FTO review", exact: true });
    await assertClosed(page, allTokens);
    await expect(page.getByTestId("replay-state")).toContainText("Outcome hidden until you reveal it");
    await expect(page.locator(".rp-status-date")).toContainText("As of");
    expect(reads).toEqual([]);
    const defaultPrint = await printText(page);
    expect(defaultPrint).toContain(item.name);
    expect(defaultPrint).toContain("Outcome not revealed.");
    for (const token of allTokens) expect(defaultPrint).not.toContain(token);
    for (const [j, link] of (await sourceLinks(page).all()).entries()) {
      await link.click();
      const drawer = page.locator("aside.drawer.open");
      await expect(drawer).toContainText(/Orange Book/i);
      await expect(drawer).toContainText(defaultLocators[j]);
      const observed = await surfaces(page);
      for (const token of allTokens) {
        expect(observed.domText).not.toContain(token);
        expect(observed.attributes).not.toContain(token);
      }
      await page.keyboard.press("Escape");
      await expect(drawer).toHaveCount(0);
    }

    await expect(fresh(page)).toBeDisabled();
    await decision.check();
    await expect(fresh(page)).toBeEnabled();
    expect(reads).toEqual([]);
    await fresh(page).click();
    await expect(outcome(page)).toBeVisible();
    await expect(page.getByTestId("replay-state")).toContainText("Outcome revealed through");
    await expect(outcome(page)).toContainText(new RegExp(item.label, "i"));
    await expect(outcome(page)).toContainText(String(reveal.development_rank));
    await expect(outcome(page)).toContainText(String(reveal.development_queue_size));
    if (reveal.first_final_anda_date) {
      await expect(outcome(page)).toContainText(formatDay(reveal.first_final_anda_date, "en"));
    }
    expect(reads.map((url) => new URL(url).pathname.split("/").at(-1))).toEqual([`${item.unii}.json`]);
    await expect(citations(page)).toHaveCount(2 + reveal.sources.length);
    for (const [j, entry] of reveal.sources.entries()) {
      await sourceLinks(page).nth(2 + j).click();
      const drawer = page.locator("aside.drawer.open");
      await expect(drawer).toContainText(entry.evidence.locator);
      await expect(drawer.locator(`a[href="${entry.source.canonical_url}"]`)).toHaveCount(1);
      await page.keyboard.press("Escape");
    }
    const revealed = await surfaces(page);
    expect(revealed.url).toBe(decodeURIComponent(defaultUrl));
    expect(revealed.title).toBe(defaultTitle);
    const revealedPrint = await printText(page);
    expect(revealedPrint).toMatch(/revealed/i);
    expect(revealedPrint).toMatch(new RegExp(item.label, "i"));

    await page.getByRole("button", { name: "Hide the outcome again", exact: true }).click();
    await assertClosed(page, allTokens);
    await expect(page.locator("aside.drawer.open")).toHaveCount(0);
    await expect(page).toHaveTitle(defaultTitle);
    expect(page.url()).toBe(defaultUrl);
    const hiddenPrint = await printText(page);
    expect(hiddenPrint).toContain("Outcome not revealed.");
    for (const token of allTokens) expect(hiddenPrint).not.toContain(token);
    expect(reads).toHaveLength(1);

    await fresh(page).click();
    await expect(outcome(page)).toBeVisible();
    expect(reads.map((url) => new URL(url).pathname.split("/").at(-1))).toEqual([
      `${item.unii}.json`, `${item.unii}.json`,
    ]);
    const other = cases[(i + 1) % cases.length];
    await openCase(page, other.name);
    await assertClosed(page, allTokens);
    await page.goto(defaultUrl);
    await assertClosed(page, allTokens);
    await page.reload();
    await assertClosed(page, allTokens);
    expect(reads).toHaveLength(2);
  });
}

for (const lang of ["en", "th"]) {
  for (const theme of ["light", "dark"]) {
    test(`replay default and reveal WCAG 2.2 AA, ${lang}, ${theme}`, async ({ page }) => {
      await openCase(page, cases[2].name, lang, theme);
      for (const revealed of [false, true]) {
        if (revealed) {
          await chooseAndReveal(page);
        }
        const result = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
        expect(result.violations.map(({ id, nodes }) => [id, nodes.map(({ target }) => target)])).toEqual([]);
      }
    });
  }
  for (const width of [1440, 1280, 390]) {
    test(`replay bounds, ${width}px, ${lang}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await openCase(page, cases[1].name, lang);
      await page.evaluate(() => document.fonts.ready);
      expect(await problems(page)).toEqual([]);
      await chooseAndReveal(page);
      expect(await problems(page)).toEqual([]);
    });
  }
}
