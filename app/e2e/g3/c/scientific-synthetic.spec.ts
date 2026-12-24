import { expect, test } from '@playwright/test';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

// Synthetic route interception: only the source coverage is changed and the
// member, lane and root pins are recomputed so the production verifier runs.
// Evidence files load in parallel, so some may still be on their way when a test ends.
test.afterEach(({ page }) => page.unrouteAll({ behavior: 'ignoreErrors' }));

for (const lang of ['en', 'th'] as const) {
  test(`Scientific synthetic partial source is explicit (${lang})`, async ({ page, request }) => {
    test.skip(process.env.MW_E2E_G3C !== '1', 'Requires the staged lane C pack');
    const original = JSON.parse(readFileSync('pins.json', 'utf8')).g3 as string;
    const base = `/g3/${original}`;
    const read = async (name: string) => (await request.get(`${base}/${name}`)).json();
    const member = await read('c/chembl.json');
    member.sources[0].coverageState = 'PENDING-EVENING';
    const hash = (body: string) => createHash('sha256').update(body).digest('hex');
    const memberBody = JSON.stringify(member);
    const lane = await read('c/manifest.json');
    lane.members['chembl.json'] = { sha256: hash(memberBody), size_bytes: Buffer.byteLength(memberBody) };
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
        suffix === 'c/chembl.json' ? memberBody : undefined;
      if (body !== undefined) await route.fulfill({ status: 200, contentType: 'application/json', body });
      else await route.fulfill({ response: await route.fetch({ url: url.replace(pin, original) }) });
    });
    await page.goto(`/?lang=${lang}#/drug/U%3AU188XYD42P/scientific`);
    await expect(page.getByTestId('scientific-facts')).toBeVisible();
    await expect(page.locator('main .notice')).toContainText(lang === 'en' ? 'Only part of the scientific evidence' : 'หลักฐานด้านวิทยาศาสตร์พร้อมใช้งานเพียงบางส่วน');
    const table = page.locator('main table.status-table');
    const pendingSource = table.locator('tbody tr').filter({ hasText: 'EMBL-EBI' }).filter({ hasText: lang === 'en' ? 'Pending, not yet captured' : 'รอดำเนินการ ยังไม่ได้เก็บข้อมูล' });
    await expect(pendingSource).toHaveCount(1);
    expect(await page.locator('#sc-ans-h').evaluate((el) => !!(el.compareDocumentPosition(document.querySelector('#sc-status-h')!) & Node.DOCUMENT_POSITION_FOLLOWING))).toBe(true);
    const sizes = await table.locator('th, td').evaluateAll(els => els.map(el => parseFloat(getComputedStyle(el).fontSize)));
    expect(Math.min(...sizes)).toBeGreaterThanOrEqual(16);
  });

  test(`Scientific synthetic incompatible edition stays closed (${lang})`, async ({ page }) => {
    test.skip(process.env.MW_E2E_G3C !== '1', 'Requires the staged lane C pack');
    await page.route('**/g3/**/c/scientific-fixture.json', async route => {
      const response = await route.fetch(), json = await response.json();
      json.syntheticIntegrityFailure = true;
      await route.fulfill({ response, json });
    });
    await page.goto(`/?lang=${lang}#/drug/U%3AU188XYD42P/scientific`);
    await expect(page.locator('main .notice')).toContainText(lang === 'en' ? 'not compatible with the base pack' : 'ไม่เข้ากับชุดข้อมูลหลัก');
    await expect(page.getByTestId('scientific-facts')).toHaveCount(0);
    await expect(page.locator('main table.status-table')).toHaveCount(0);
  });
}
