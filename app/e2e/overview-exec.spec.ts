import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { shortHeadingLines } from "./research/layout.ts";
import type { Forecast, Queue } from "../src/lib/packReader.ts";

const pins: typeof import("../pins.json") = JSON.parse(readFileSync(new URL("../pins.json", import.meta.url), "utf8"));

const FULL = process.env.MW_E2E_FULL === "1";
const SAMPLE = "FICTIONAL SAMPLE 1";
const TRACK_A_PACK = process.env.MW_O1_TRACK_A_PACK;
type PackManifest = { files: Record<string, { sha256: string; size_bytes: number }> };
const FIXTURE = new URL("../../data-pack/fixtures/replay-v1/default/", import.meta.url);
const DECISION = '[data-testid="decision"]';
const LAST_LINE_TEXT = `${DECISION} h2, ${DECISION} p`;
const COPY = {
  en: {
    fixture: "Fictional replay data", trackA: "Frozen forecast, outcomes pending",
    scope: "US forecast, Thailand not forecast",
  },
  th: {
    fixture: "ข้อมูลเล่นซ้ำสมมติ", trackA: "พยากรณ์ที่ล็อกแล้ว ผลจริงยังไม่ออก",
    scope: "พยากรณ์สหรัฐฯ ไม่พยากรณ์ตลาดไทย",
  },
} as const;

type Language = keyof typeof COPY;

async function openOverview(page: Page, { lang = "en", drug = SAMPLE, target = "" }: {
  lang?: Language;
  drug?: string;
  target?: string;
} = {}) {
  await page.goto(`/?lang=${lang}&theme=light#/drug/${encodeURIComponent(drug)}${target ? `?target=${target}` : ""}`);
  await expect(page.getByRole("heading", { level: 1, name: drug, exact: true })).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", lang);
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
}

function readFixture<T>(name: string): T {
  return JSON.parse(readFileSync(new URL(name, FIXTURE), "utf8"));
}

async function useDistinctHorizons(page: Page) {
  // The published fixture ties the visible estimates across horizons. This local variant
  // keeps the synthetic provenance and re-pins only the members needed for this test.
  const manifest = readFixture<PackManifest>("manifest.json");
  const forecast12 = readFixture<Forecast>("forecast-12.json");
  const queue12 = readFixture<Queue>("queue-12.json");
  const forecast24 = readFixture<Forecast>("forecast-24.json");
  const queue24 = readFixture<Queue>("queue-24.json");
  const [first12, second12] = forecast12.rows;
  first12.claims.m3.calibrated = 0.17;
  first12.claims.m3.inclusion_probability = 0;
  second12.claims.m3.native = 0.5;
  second12.claims.m3.inclusion_probability = 1;
  queue12.slots = [{ drug_id: second12.drug_id, rank: 1, inclusion_probability: 1 }];

  const [first24, second24] = forecast24.rows;
  first24.claims.m3.calibrated = 0.23;
  first24.claims.m3.inclusion_probability = 0.5;
  second24.claims.m3.native = first24.claims.m3.native;
  second24.claims.m3.inclusion_probability = 0.5;
  queue24.slots = [first24, second24].map(({ drug_id }) => ({ drug_id, rank: 1, inclusion_probability: 0.5 }));

  const changed = new Map(Object.entries({
    "forecast-12.json": forecast12, "queue-12.json": queue12,
    "forecast-24.json": forecast24, "queue-24.json": queue24,
  }).map(([name, member]) => [name, JSON.stringify(member)]));
  for (const [name, body] of changed) {
    manifest.files[name] = {
      sha256: createHash("sha256").update(body).digest("hex"),
      size_bytes: Buffer.byteLength(body),
    };
  }
  const manifestBody = JSON.stringify(manifest);
  changed.set("manifest.json", manifestBody);
  const fixturePin = createHash("sha256").update(manifestBody).digest("hex");

  // Admit only this test fixture in this page's bundle. The normal reader still verifies
  // each member and recalculates the ranks and tied slot weights.
  await page.route("**/assets/index-*.js", async (route) => {
    const response = await route.fetch();
    const original = await response.text();
    expect(original).toContain(pins.packs["replay-v1"]);
    const body = original.replace(pins.packs["replay-v1"], fixturePin);
    await route.fulfill({ response, body });
  });
  await page.route("**/pack/*.json", (route) => {
    const name = new URL(route.request().url()).pathname.split("/").at(-1)!;
    const body = changed.get(name);
    return body === undefined
      ? route.continue()
      : route.fulfill({ status: 200, contentType: "application/json", body });
  });
}

test.describe("fictional Overview", () => {
  test.skip(FULL, "Requires the staged five-case fictional pack.");

  test("uses the exact value, rank, budget and source for each horizon", async ({ page }) => {
    await useDistinctHorizons(page);
    await openOverview(page);
    const decision = page.getByTestId("decision");
    await expect(decision.getByRole("heading", { level: 2 })).toHaveText("Boundary tie, partly inside");
    await expect(decision.getByTestId("decision-finding")).toHaveText("24-month model estimate 23.0%");
    const rankLine = decision.locator('p[data-testid="decision-rank"]');
    const capacityLine = decision.locator('p[data-testid="decision-rank"] + p');
    await expect(rankLine).toHaveText("Rank 1 of 5");
    await expect(capacityLine).toHaveText("1 of 5 entries fit the budget");
    expect((await capacityLine.boundingBox())!.y).toBeGreaterThan((await rankLine.boundingBox())!.y);
    const forecast = page.getByTestId("forecast-details");
    await forecast.locator("summary").click();
    const drawer = page.locator("aside.drawer");
    for (const [months, value, rank, budget, source, locator] of [
      [12, "17.0%", 2, "Outside budget", 3, "line:1"],
      [24, "23.0%", 1, "Boundary tie, partly inside", 4, "line:6"],
    ] as const) {
      const estimate = page.getByTestId(`estimate-${months}`);
      const queue = page.getByTestId(`queue-${months}`);
      await expect(estimate.locator("dd").first()).toHaveText(value);
      await expect(queue.locator("dd").first()).toHaveText(`Rank ${rank} of 5 ${budget}`);
      for (const row of [estimate, queue, decision]) {
        const cite = row.getByRole("button", { name: `Source ${source}`, exact: true });
        await expect(cite).toHaveText(`[${source}]`);
        await cite.click();
        await expect(drawer).toHaveClass(/\bopen\b/);
        await expect(drawer.getByText(`m3/${SAMPLE}/${months}`, { exact: true })).toBeVisible();
        await expect(drawer.getByText(locator, { exact: true })).toBeVisible();
        await expect(drawer.getByText("M3_predictions.jsonl", { exact: true })).toBeVisible();
        await page.keyboard.press("Escape");
      }
    }
  });

  for (const [drug, budget] of [[SAMPLE, "Inside budget"], ["FICTIONAL SAMPLE 2", "Outside budget"]] as const) {
    test(`24-month decision shows ${budget}`, async ({ page }) => {
      await openOverview(page, { drug });
      await expect(page.getByTestId("decision").getByRole("heading", { level: 2 })).toHaveText(budget);
    });
  }

  test("case and forecast detail each use a closed native disclosure", async ({ page }) => {
    await openOverview(page);
    for (const [id, label] of [["case-details", "Case details"], ["forecast-details", "Forecast rows and sources"]]) {
      const details = page.locator(`details[data-testid="${id}"]`);
      const summary = details.locator(":scope > summary");
      await expect(summary).toBeVisible();
      await expect(summary).toHaveText(label);
      await expect(details).toHaveJSProperty("open", false);
    }
    for (const months of [12, 24]) {
      await expect(page.getByTestId(`estimate-${months}`)).toBeHidden();
      await expect(page.getByTestId(`queue-${months}`)).toBeHidden();
    }
    const decision = page.getByTestId("decision");
    for (const source of [3, 4]) {
      await expect(decision.getByRole("button", { name: `Source ${source}`, exact: true })).toBeVisible();
    }
  });

  for (const key of ["Enter", "Space"]) {
    test(`case details open with ${key} and retain focus`, async ({ page }) => {
      await openOverview(page);
      const details = page.getByTestId("case-details");
      const summary = details.locator("summary");
      const unii = details.getByTestId("unii");
      await expect(unii).toBeHidden();
      await summary.focus();
      await page.keyboard.press(key);
      await expect(details).toHaveJSProperty("open", true);
      await expect(unii).toBeVisible();
      await expect(summary).toBeFocused();
      await page.keyboard.press(key);
      await expect(details).toHaveJSProperty("open", false);
      await expect(summary).toBeFocused();
    });

    test(`forecast details open with ${key} and retain focus`, async ({ page }) => {
      await openOverview(page);
      const details = page.getByTestId("forecast-details");
      const summary = details.locator("summary");
      const estimate = details.getByTestId("estimate-12");
      await expect(details).toHaveJSProperty("open", false);
      await summary.press(key);
      await expect(details).toHaveJSProperty("open", true);
      await expect(estimate).toBeVisible();
      await expect(summary).toBeFocused();
      await summary.press(key);
      await expect(details).toHaveJSProperty("open", false);
      await expect(estimate).toBeHidden();
      await expect(summary).toBeFocused();
    });
  }

  test("drawer returns to the exact invoking button with the target and case details intact", async ({ page }) => {
    await openOverview(page, { target: "2099-03-01" });
    const details = page.getByTestId("case-details");
    await details.locator("summary").click();
    const status = page.getByTestId("data-status");
    const target = page.getByTestId("target-shown");
    const gap = page.getByTestId("gap-pill");
    await expect(target).toHaveText("1 Mar 2099");
    await expect(gap).toContainText("with no forecast");
    const before = { status: await status.innerText(), gap: await gap.innerText(), url: page.url() };

    const cite = page.getByTestId("decision").getByRole("button", { name: "Source 4", exact: true });
    await cite.click();
    const drawer = page.locator("aside.drawer");
    await expect(drawer).toHaveClass(/\bopen\b/);
    await expect(drawer.getByRole("button", { name: "Close", exact: true })).toBeFocused();
    await page.keyboard.press("Escape");

    await expect(drawer).not.toHaveClass(/\bopen\b/);
    await expect(cite).toBeFocused();
    await expect(details).toHaveJSProperty("open", true);
    await expect(status).toHaveText(before.status);
    await expect(target).toHaveText("1 Mar 2099");
    await expect(gap).toHaveText(before.gap);
    await expect(page).toHaveURL(before.url);
  });
});

for (const lang of ["en", "th"] as const) {
  test(`fictional data status and scope are plain text in ${lang}`, async ({ page }) => {
    test.skip(FULL, "Requires the staged fictional pack.");
    await openOverview(page, { lang });
    await expect(page.getByTestId("data-status")).toHaveText(`${COPY[lang].fixture} ${COPY[lang].scope}`);
    const forecast = page.getByTestId("forecast-details");
    await expect(forecast).toHaveJSProperty("open", false);
    const limit = page.getByTestId("decision-limit");
    await expect(limit).toBeVisible();
    await expect(limit).toHaveText(lang === "en"
      ? "Cohort result, not validated for a single drug"
      : "ผลจากกลุ่มยา ยังไม่ตรวจสอบสำหรับยารายใดรายหนึ่ง");
    if (lang === "th") {
      await expect(forecast.locator("summary")).toHaveText("แถวผลพยากรณ์และแหล่งข้อมูล");
      await expect(page.getByTestId("decision").getByText("การอนุมัติยาสามัญขั้นสุดท้ายรายแรกในสหรัฐฯ", { exact: true })).toBeVisible();
    }
  });

  test(`Track A status and scope are plain text in ${lang}`, async ({ page }) => {
    test.skip(!FULL && !TRACK_A_PACK, "Requires the admitted named Track A pack.");
    if (TRACK_A_PACK) {
      const manifest = readFileSync(join(TRACK_A_PACK, "manifest.json"));
      expect(createHash("sha256").update(manifest).digest("hex")).toBe(pins.packs["track-a-v1-names"]);
      const members = new Set(["manifest.json", ...Object.keys((JSON.parse(manifest.toString()) as PackManifest).files)]);
      await page.route("**/pack/*", (route) => {
        const name = new URL(route.request().url()).pathname.split("/").at(-1)!;
        return members.has(name)
          ? route.fulfill({ path: join(TRACK_A_PACK, name) })
          : route.continue();
      });
    }
    await openOverview(page, { lang, drug: "AIR POLYMER TYPE A" });
    await expect(page.getByTestId("data-status")).toHaveText(`${COPY[lang].trackA} ${COPY[lang].scope}`);
  });

  for (const [width, height] of [[390, 844], [1366, 768], [1920, 1080]]) {
    test(`decision layout at ${width} × ${height}, ${lang}, light`, async ({ page }) => {
      test.skip(FULL, "The first-view geometry uses the default fictional case.");
      await page.setViewportSize({ width, height });
      await openOverview(page, { lang });
      await page.evaluate(() => document.fonts.ready);
      const decision = await page.getByTestId("decision").boundingBox();
      const footer = await page.locator("footer.legal").boundingBox();
      expect(decision).not.toBeNull();
      expect(footer).not.toBeNull();
      expect(await page.evaluate(() => window.scrollY)).toBe(0);
      expect.soft(decision!.y).toBeGreaterThanOrEqual(0);
      expect.soft(decision!.y + decision!.height, "decision must clear the fixed footer").toBeLessThanOrEqual(footer!.y);
      expect.soft(await shortHeadingLines(page, LAST_LINE_TEXT)).toEqual([]);
      const sourceLines = await page.getByTestId("decision").locator("p").evaluateAll((paragraphs) =>
        paragraphs.filter((p) => p.querySelector(".cite")).map((p) => {
          const citations = [...p.querySelectorAll(".cite")];
          const label = [...p.childNodes].find((node) => node.nodeType === Node.TEXT_NODE && node.textContent?.trim());
          const range = document.createRange();
          if (!label) return false;
          range.selectNodeContents(label);
          const labelBox = range.getBoundingClientRect();
          return citations.length > 0 && citations.every((citation) => {
            const text = citation.textContent?.trim() ?? "";
            const box = citation.getBoundingClientRect();
            const content = document.createRange();
            content.selectNodeContents(citation);
            const rects = [...content.getClientRects()].filter((rect) => rect.width > 0);
            return /^\[\d+\]$/.test(text) && rects.length === 1 &&
              rects[0].top < box.bottom && rects[0].bottom > box.top &&
              box.top < labelBox.bottom && box.bottom > labelBox.top;
          });
        }));
      expect.soft(sourceLines).toEqual([true]);
      const text = await page.getByRole("main").innerText();
      expect.soft(text.match(/[·•]|(?:^|\s)(?:[—–]|--)(?=\s|$)/gu) ?? [], "rendered Overview separators").toEqual([]);
    });
  }
}

test("touched Overview sources have no chip, pill or model badge classes", () => {
  const paths = [
    "../src/components/Dossier.svelte",
    "../src/components/Facts.svelte",
    "../src/lib/i18n.ts",
  ];
  for (const path of paths) {
    const source = readFileSync(new URL(path, import.meta.url), "utf8");
    const classValues = [...source.matchAll(/\bclass\s*=\s*["']([^"']*)["']/g)].map((match) => match[1]);
    expect(classValues.join(" "), path).not.toMatch(/(?:^|[\s-])(?:chips?|pills?|tag-model)(?=$|[\s-])/i);
    expect(source, path).not.toMatch(/\bclass:(?:chips?|pills?)(?:\b|-)/i);
  }
});
