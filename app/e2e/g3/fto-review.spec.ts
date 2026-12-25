import { expect, test } from "@playwright/test";
import { resolve } from "node:path";

test.skip(process.env.MW_E2E_FULL !== "1", "Needs the real pack.");

const executablePath = process.env.MW_CHROMIUM_EXECUTABLE;
test.use(executablePath ? { launchOptions: { executablePath } } : {});

for (const width of [390, 1280]) {
  for (const lang of ["en", "th"]) {
    for (const theme of ["light", "dark"]) {
      test(`FTO review record at ${width}px in ${lang} and ${theme}`, async ({ page, baseURL }) => {
        const label = (en: string, th: string) => lang === "th" ? th : en;
        const screenshots = resolve("../local-data/fto-review-check");
        await page.route(/^https?:/, route => {
          return new URL(route.request().url()).origin === baseURL ? route.continue() : route.abort();
        });
        await page.setViewportSize({ width, height: 900 });
        await page.goto(`/?lang=${lang}&theme=${theme}#/drug/U%3A53AXN4NNHX/fto`);
        await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
        const candidate = page.locator("tr[data-status=unreviewed]").first();
        await expect(candidate).toBeVisible();
        const id = await candidate.getAttribute("data-row");
        const row = page.locator(`tr[data-row="${id}"]`);
        const action = (name: string) => row.locator(`[data-act="${name}"]`);
        const detail = page.locator(`tr[data-detail="${id}"]`);
        const name = page.getByLabel(label("Your name", "ชื่อของคุณ"), { exact: true });
        const form = detail.getByTestId("review-form");
        const save = form.getByRole("button", { name: label("Save record", "บันทึกผลการตรวจ") });
        const fits = () => expect.poll(() => page.evaluate(() =>
          document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
        await action("verify").click();
        await expect(page.getByText(label("Enter your name to continue.", "กรอกชื่อของคุณก่อนดำเนินการต่อ"))).toBeVisible();
        await expect(name).toBeFocused();
        await name.fill("C1 Reviewer");
        const role = row.locator("select");
        await role.selectOption("Counsel");
        await action("assign").click();
        await expect(row).toContainText(label("Assigned to", "มอบหมายให้"));
        await action("verify").click();
        await expect(row).toHaveAttribute("data-status", "verified");
        await expect(row).toContainText("C1 Reviewer");
        await action("lock").click();
        await expect(row).toHaveAttribute("data-status", "locked");
        await action("signoff").click();
        const question = form.getByLabel(label("Question reviewed", "คำถามที่ตรวจสอบ"));
        await expect(question).toBeFocused();
        await page.keyboard.press("Escape");
        await expect(form).toHaveCount(0);
        await expect(action("signoff")).toBeFocused();
        await action("signoff").click();
        await question.fill("Which evidence was reviewed?");
        await save.click();
        const recipient = form.getByLabel(label("Who will receive this review?", "ใครเป็นผู้รับผลการตรวจ"));
        await expect(recipient).toHaveAttribute("aria-invalid", "true");
        await expect(recipient).toHaveAttribute("aria-describedby", "fto-error-recipient");
        await expect(question).toHaveValue("Which evidence was reviewed?");
        await recipient.fill("Review team");
        await form.getByLabel(label("What is still open?", "ยังมีประเด็นใดค้างอยู่")).fill("Check the source date");
        await save.click();
        await expect(detail.getByTestId("signed-review")).toContainText("C1 Reviewer");
        await expect(action("signoff")).toBeFocused();
        await action("flag").click();
        const reason = form.getByLabel(label("Reason for flagging", "เหตุผลที่แจ้งปัญหา"));
        await expect(reason).toBeFocused();
        await reason.fill("Check the original evidence date.");
        await fits();
        await form.screenshot({ path: resolve(screenshots, `${width}-${lang}-${theme}-form.png`) });
        await save.click();
        const flagged = detail.getByTestId("flagged-review");
        await expect(flagged).toContainText("Check the original evidence date.");
        await expect(flagged).toContainText("C1 Reviewer");
        await expect(flagged).toContainText("UTC");
        await expect(action("unflag")).toBeFocused();
        await expect(detail.getByTestId("signed-review")).toHaveCount(0);
        await fits();
        const clip = await row.evaluate(element => {
          const top = element.getBoundingClientRect();
          const bottom = element.nextElementSibling!.getBoundingClientRect();
          const tableRegion = element.closest('[role="region"]')!.getBoundingClientRect();
          const left = Math.max(0, top.left, tableRegion.left);
          const right = Math.min(document.documentElement.clientWidth, top.right, tableRegion.right);
          return { x: left + scrollX, y: top.top + scrollY, width: right - left, height: bottom.bottom - top.top };
        });
        await page.screenshot({ fullPage: true, clip, path: resolve(screenshots, `${width}-${lang}-${theme}-flagged.png`) });
        await page.reload();
        await expect(row).toHaveAttribute("data-status", "flagged");
        await expect(flagged).toContainText("Check the original evidence date.");
        await expect(name).toHaveValue("C1 Reviewer");
        await action("unflag").click();
        await expect(row).toHaveAttribute("data-status", "reopened");
        await expect(detail.getByTestId("signed-review")).toHaveCount(0);
        await page.reload();
        await expect(row).toHaveAttribute("data-status", "reopened");
        await fits();
      });
    }
  }
}

test("a second window sees the first sign-off before it can replace it", async ({ context }) => {
  const open = async () => {
    const page = await context.newPage();
    await page.goto("/?lang=en#/drug/U%3A53AXN4NNHX/fto");
    await expect(page.locator("tr[data-status]").first()).toBeVisible();
    return page;
  };
  const first = await open();
  const id = await first.locator("tr[data-status=unreviewed]").first().getAttribute("data-row");
  const act = (page: typeof first, name: string) => page.locator(`tr[data-row="${id}"] [data-act="${name}"]`);
  const fill = async (page: typeof first, question: string) => {
    await page.getByLabel("Your name", { exact: true }).fill("Reviewer");
    await act(page, "signoff").click();
    const form = page.getByTestId("review-form");
    await form.getByLabel("Question reviewed").fill(question);
    await form.getByLabel("Who will receive this review?").fill("Review team");
    await form.getByLabel("What is still open?").fill("Nothing");
    await form.getByRole("button", { name: "Save record" }).click();
  };
  await first.getByLabel("Your name", { exact: true }).fill("Reviewer");
  await act(first, "verify").click();
  await act(first, "lock").click();
  await expect(act(first, "signoff")).toBeVisible();
  const second = await open();
  await fill(first, "First question");
  await expect(first.getByTestId("signed-review")).toContainText("First question");
  await fill(second, "Second question");
  await expect(second.getByText("This row changed after you opened it.")).toBeVisible();
  await expect(second.getByTestId("signed-review")).toContainText("First question");
  await expect(second.getByTestId("review-form").getByLabel("Question reviewed")).toHaveValue("Second question");
  await second.getByTestId("review-form").getByRole("button", { name: "Save record" }).click();
  await expect(second.getByTestId("signed-review")).toContainText("Second question");
});
