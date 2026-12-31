import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";

test.use({ launchOptions: { executablePath: process.env.MW_CHROMIUM_EXECUTABLE } });
for (const lang of ["en", "th"] as const) for (const width of [390, 1280]) {
  test(`${lang} ${width}: export, import and undo`, async ({ browser }) => {
    const source = await browser.newContext({ viewport: { width, height: 900 }, acceptDownloads: true });
    const page = await source.newPage();
    await page.goto(`/?lang=${lang}#/workspace`);
    await page.evaluate(() => localStorage.setItem("market-window:g3:1:a:imports", '{"test":1}'));
    await page.reload();
    const save = lang === "en" ? "Save file" : "บันทึกไฟล์";
    const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: save }).click()]);
    const path = await download.path(); if (!path) throw Error("No download");
    const bytes = await readFile(path);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    const target = await browser.newContext({ viewport: { width, height: 900 } });
    const other = await target.newPage(); await other.goto(`/?lang=${lang}#/workspace`);
    await other.locator('input[type="file"]').setInputFiles({ name: "work.mwpack", mimeType: "application/json", buffer: bytes });
    await other.getByRole("button", { name: lang === "en" ? "Import work" : "นำเข้างาน" }).click();
    expect(await other.evaluate(() => localStorage.getItem("market-window:g3:1:a:imports"))).toBe('{"test":1}');
    await other.getByRole("button", { name: lang === "en" ? "Undo this import" : "ยกเลิกการนำเข้านี้" }).click();
    expect(await other.evaluate(() => localStorage.getItem("market-window:g3:1:a:imports"))).toBeNull();
    expect(await other.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await source.close(); await target.close();
  });
}
