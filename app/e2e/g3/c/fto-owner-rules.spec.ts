import { expect, test } from '@playwright/test';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

test.describe('FTO owner rules', () => {
  test.skip(process.env.MW_E2E_G3C !== '1', 'Requires the admitted lane C pack');
  for (const width of [390, 1366, 1920]) {
    test(`Thai lead and table words stay on one line (${width})`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/?lang=th#/drug/U%3AU188XYD42P/fto');
      await expect(page.getByTestId('fto-lead')).toBeVisible();
      await page.evaluate(() => document.fonts.ready);
      const splits = await page.evaluate(() => {
        const segmenter = new Intl.Segmenter('th', { granularity: 'word' });
        const issues: string[] = [];
        for (const el of document.querySelectorAll('[data-testid="fto-lead"] p, [data-testid="fto-lead"] h2, main td, main th')) {
          const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
          const chars: { node: Text; offset: number }[] = [];
          let text = '';
          while (walker.nextNode()) {
            const node = walker.currentNode as Text;
            for (let i = 0; i < node.length; i++) chars.push({ node, offset: i });
            text += node.data;
          }
          for (const word of segmenter.segment(text)) {
            if (!word.isWordLike || !/[\u0e00-\u0e7f]/u.test(word.segment)) continue;
            const lines = new Set<number>();
            for (let i = word.index; i < word.index + word.segment.length; i++) {
              const { node, offset } = chars[i];
              const range = document.createRange();
              range.setStart(node, offset); range.setEnd(node, offset + 1);
              const rect = range.getBoundingClientRect();
              if (rect.width && rect.height) lines.add(Math.round(rect.top));
            }
            if (lines.size > 1) issues.push(word.segment);
          }
        }
        return issues;
      });
      expect(splits).toEqual([]);
    });
  }
  for (const lang of ['en', 'th'] as const) {
    const url = `/?lang=${lang}#/drug/U%3AU188XYD42P/fto`;
    test(`lead, incompatible evidence, statuses and disclaimer (${lang})`, async ({ page }) => {
      await page.goto(url);
      const lead = page.getByTestId('fto-lead');
      await expect(lead).toBeVisible();
      await expect(page.getByTestId('fto-lead-scope')).toBeVisible();
      await expect(page.getByTestId('fto-lead-counsel')).toBeVisible();
      const warning = page.getByTestId('fto-incompatible-evidence');
      await expect(warning).toContainText(lang === 'en' ? 'rejected as support for this scope' : 'ไม่รับเป็นหลักฐานสนับสนุนขอบเขตนี้');
      expect(await warning.evaluate(el => !!(el.compareDocumentPosition(document.querySelector('[data-testid="fto-scope"]')!) & Node.DOCUMENT_POSITION_FOLLOWING))).toBe(true);
      const status = page.getByTestId('row-status').first();
      const code = status.locator('..').locator('.code-line');
      await expect(code).toBeVisible();
      expect(await code.evaluate(el => getComputedStyle(el).display)).toBe('block');
      await expect(page.locator('main button.btn:not(.btn-2):visible')).toHaveCount(1);
      await expect(page.getByTestId('fto-disclaimer')).toBeVisible();
    });

    test(`no unresolved rows (${lang})`, async ({ page, request }) => {
      const original = JSON.parse(readFileSync('pins.json', 'utf8')).g3 as string;
      const base = `/g3/${original}`;
      const read = async (name: string) => (await request.get(`${base}/${name}`)).json();
      const fixture = await read('c/fto-fixture.json');
      for (const snapshot of fixture.snapshots) snapshot.rows = snapshot.rows.filter((row: { kind: string }) => row.kind !== 'thaiReview');
      const hash = (body: string) => createHash('sha256').update(body).digest('hex');
      const fixtureBody = JSON.stringify(fixture);
      const lane = await read('c/manifest.json');
      lane.members['fto-fixture.json'] = { sha256: hash(fixtureBody), size_bytes: Buffer.byteLength(fixtureBody) };
      const laneBody = JSON.stringify(lane);
      const root = await read('manifest.json');
      root.lanes.c = { sha256: hash(laneBody), size_bytes: Buffer.byteLength(laneBody) };
      const rootBody = JSON.stringify(root), pin = hash(rootBody);
      await page.route('**/assets/*.js', async route => {
        const response = await route.fetch();
        await route.fulfill({ response, body: (await response.text()).replaceAll(original, pin) });
      });
      await page.route(`**/g3/${pin}/**`, async route => {
        const url = route.request().url(), suffix = url.split(`/g3/${pin}/`)[1];
        const body = suffix === 'manifest.json' ? rootBody : suffix === 'c/manifest.json' ? laneBody :
          suffix === 'c/fto-fixture.json' ? fixtureBody : undefined;
        if (body !== undefined) await route.fulfill({ status: 200, contentType: 'application/json', body });
        else await route.fulfill({ response: await route.fetch({ url: url.replace(pin, original) }) });
      });
      await page.goto(url);
      await expect(page.getByTestId('fto-lead-counsel')).toContainText(lang === 'en' ? 'No row is marked unresolved.' : 'ไม่มีแถวที่ระบุว่ายังไม่ได้ข้อสรุป');
      await expect(page.getByTestId('fto-disclaimer')).toBeVisible();
    });

    test(`date keyboard path and refusal (${lang})`, async ({ page }) => {
      await page.goto(url);
      const date = page.locator('#fto-scope-date');
      await date.fill('not-a-date');
      await date.press('Enter');
      await expect(date).toHaveAttribute('aria-invalid', 'true');
      await date.fill('2026-11-29');
      await date.press('Enter');
      await expect(page.getByTestId('fto-scope-reset')).toBeEnabled();
      await expect(page.getByTestId('fto-disclaimer')).toBeVisible();
    });
  }
});
