import { test, expect } from "@playwright/test";
const route = process.env.MW_E2E_FULL === "1" ? "U%3ANDU3J18APO?target=2029-04-01" : "FICTIONAL%20SAMPLE%201?target=2016-04-01";
for (const lang of ["en", "th"] as const) for (const theme of ["light", "dark"] as const) {
 test("Overview print record: " + lang + ", " + theme, async ({page}, info) => {
  await page.goto("/?lang=" + lang + "#/drug/" + route);
  await expect(page.getByTestId("target-shown")).toBeVisible();
  if (theme === "dark") await page.getByRole("button", {name: lang === "th" ? "ธีมมืด" : "Dark theme"}).click();
  const ids = ["forecast-details", "case-details", "timeline"];
  await page.getByTestId("case-details").locator("summary").click();
  const states = () => Promise.all(ids.map(id => page.getByTestId(id).evaluate((el: HTMLDetailsElement) => el.open)));
  const before = await states();
  await page.emulateMedia({media: "print"});
  for (const id of ids) await expect(page.getByTestId(id)).toHaveAttribute("open", "");
  await expect(page.locator(".print-record-head")).toContainText(lang === "en" ? "Decision record" : "บันทึกการตัดสินใจ");
  await expect(page.locator(".print-record-head")).toContainText(lang === "en" ? "Data as of" : "ข้อมูล ณ วันที่");
  await expect(page.locator(".print-record-head span")).toContainText(/\d/);
  await expect(page.getByTestId("target-input")).toBeHidden();
  await expect(page.locator(".target-form button")).toBeHidden();
  const table = page.getByTestId("timeline").locator("table");
  await expect(table).toBeVisible();
  await expect(table).toContainText(await page.getByTestId("last-supported").innerText());
  await expect(table).toContainText(await page.getByTestId("target-shown").innerText());
  const styles = await page.evaluate(() => {
   const body = getComputedStyle(document.body), panel = getComputedStyle(document.querySelector('[data-testid="decision"]')!);
   const small = [...document.querySelectorAll('body *')].filter(el => {
    const h = el as HTMLElement, cs = getComputedStyle(h), rect = h.getBoundingClientRect();
    return [...h.childNodes].some(n => n.nodeType === Node.TEXT_NODE && n.textContent?.trim()) && cs.visibility === 'visible' && cs.display !== 'none' && rect.width > 1 && rect.height > 1 && parseFloat(cs.fontSize) < 13.32;
   }).map(el => ({tag: el.tagName, text: el.textContent?.trim().slice(0,50), size: getComputedStyle(el).fontSize}));
   return {bodyInk: body.color, bodyPaper: body.backgroundColor, panelInk: panel.color, panelPaper: panel.backgroundColor, small};
  });
  expect(styles.bodyInk).toMatch(/^rgb\((?:[0-4]?\d), (?:[0-4]?\d), (?:[0-4]?\d)\)$/);
  expect(styles.panelInk).toMatch(/^rgb\((?:[0-4]?\d), (?:[0-4]?\d), (?:[0-4]?\d)\)$/);
  expect(styles.bodyPaper).toBe("rgb(255, 255, 255)");
  expect(styles.panelPaper).toBe("rgb(255, 255, 255)");
  expect(styles.small).toEqual([]);
  if (theme === "dark") await page.pdf({path: info.outputPath(lang + "-dark.pdf"), format: "A4", printBackground: false});
  await page.emulateMedia({media: "screen"});
  await page.evaluate(() => window.dispatchEvent(new Event("afterprint")));
  expect(await states()).toEqual(before);
 });
}
