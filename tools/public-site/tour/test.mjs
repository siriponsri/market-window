import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';

const require = createRequire(new URL('../../../landing/package.json', import.meta.url));
const { chromium, expect } = require('@playwright/test');
const origin = 'http://tour.test';
const script = await readFile(new URL('tour.js', import.meta.url));
const style = await readFile(new URL('tour.css', import.meta.url));
const browser = await chromium.launch();

async function fixture({ reducedMotion, saveData = false, failure } = {}) {
  const context = await browser.newContext({ reducedMotion });
  await context.addInitScript(({ saveData, failure }) => {
    window.tourCalls = [];
    Object.defineProperty(navigator, 'connection', {
      configurable: true,
      value: { saveData },
    });
    Object.defineProperty(HTMLMediaElement.prototype, 'play', {
      value() {
        window.tourCalls.push(['play', this.muted, this.currentTime]);
        return failure === 'blocked'
          ? Promise.reject(new DOMException('Blocked', 'NotAllowedError'))
          : Promise.resolve();
      },
    });
    Object.defineProperty(HTMLMediaElement.prototype, 'pause', {
      value() { window.tourCalls.push(['pause']); },
    });
    if (failure === 'error') {
      Object.defineProperty(HTMLMediaElement.prototype, 'error', {
        get() { return { code: 4 }; },
      });
    }
  }, { saveData, failure });
  await context.route('**/*', async route => {
    const url = new URL(route.request().url());
    assert.equal(url.origin, origin);
    switch (url.pathname) {
      case '/tour/tour.js':
        return route.fulfill({ contentType: 'text/javascript', body: script });
      case '/tour/tour.css':
        return route.fulfill({ contentType: 'text/css', body: style });
      case '/tour/th.vtt':
      case '/tour/en.vtt':
        return route.fulfill({ contentType: 'text/vtt', body: 'WEBVTT\n\n00:00.000 --> 00:04.000\nTour' });
      case '/tour/film.mp4':
      case '/tour/poster.jpg':
        return route.fulfill({ status: 404 });
      case '/':
      case '/app/':
        return route.fulfill({
          contentType: 'text/html',
          headers: { 'Content-Security-Policy': "default-src 'self'; object-src 'none'" },
          body: `<!doctype html><html lang="${url.searchParams.get('lang') || 'en'}">
            <meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
            <link rel="stylesheet" href="/tour/tour.css"><script defer src="/tour/tour.js"></script>
            <button data-mw-tour-open><span>Replay</span></button>
            <a href="/app/">Open app</a>
            ${'<p>Page content</p>'.repeat(90)}`,
        });
      default:
        return route.abort();
    }
  });
  const page = await context.newPage();
  return { context, page, modal: page.getByRole('dialog') };
}

try {
  const { context, page, modal } = await fixture();
  await page.goto(origin);
  await expect(page.locator('html')).toHaveAttribute('data-mw-tour-ready', '');
  await expect(modal).toBeVisible();
  await expect(modal.getByRole('button', { name: 'Close', exact: true })).toBeFocused();
  assert.equal(await modal.locator('video').evaluate(video => !video.controls && video.playsInline && video.muted), true);
  assert.equal(await modal.locator('track[srclang=en]').evaluate(track => track.track.mode), 'hidden');
  assert.deepEqual(await page.evaluate(() => window.tourCalls[0]), ['play', true, 0]);
  await modal.getByRole('button', { name: 'Play with sound from start' }).click();
  assert.deepEqual(await page.evaluate(() => window.tourCalls.at(-1)), ['play', false, 0]);
  await page.keyboard.press('Escape');
  await expect(modal).toHaveCount(0);
  assert.deepEqual(await page.evaluate(() => window.tourCalls.at(-1)), ['pause']);
  assert.equal(await page.locator('video').count(), 0);
  await page.evaluate(() => {
    localStorage.setItem('mw-lang', 'th');
    location.hash = 'details';
  });
  await expect(modal).toHaveCount(0);
  await page.getByRole('link', { name: 'Open app' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-mw-tour-ready', '');
  await expect(modal).toHaveCount(0);

  await page.getByText('Replay', { exact: true }).click();
  await expect(modal).toHaveAttribute('lang', 'th');
  await expect(modal.getByRole('heading')).toHaveText('แนะนำ Market Window');
  for (const [width, height] of [[1920, 1080], [1366, 768], [360, 800], [667, 375]]) {
    await page.setViewportSize({ width, height });
    const bounds = await modal.boundingBox();
    assert(bounds.x >= 0 && bounds.y >= 0 && bounds.x + bounds.width <= width && bounds.y + bounds.height <= height);
    assert(await modal.evaluate(element => element.scrollWidth <= element.clientWidth));
    await expect(modal.getByRole('button', { name: 'ปิด', exact: true })).toBeInViewport({ ratio: 1 });
  }
  for (let step = 0; step < 8; step++) {
    await page.keyboard.press('Tab');
    assert(await page.evaluate(() => document.activeElement === document.body ||
      document.activeElement.closest('.mw-premiere') !== null));
  }
  await page.mouse.click(1, 1);
  await expect(modal).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Replay' })).toBeFocused();
  await page.getByRole('button', { name: 'Replay' }).click();
  await modal.getByRole('link', { name: 'กลับไปที่แอป' }).click();
  await expect(modal).toHaveCount(0);
  await expect(page).toHaveURL(origin + '/app/');
  await context.close();

  {
    const { context, page, modal } = await fixture();
    await page.addInitScript(() => sessionStorage.setItem('mw-tour-seen-v1', '1'));
    await page.goto(origin + '/app/');
    await expect(page.locator('html')).toHaveAttribute('data-mw-tour-ready', '');
    await expect(modal).toHaveCount(0);
    await page.evaluate(() => {
      document.querySelector('[data-mw-tour-open]').focus({ preventScroll: true });
      window.scrollTo(0, 500);
      document.querySelector('[data-mw-tour-open]').click();
    });
    await expect(modal).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('button', { name: 'Replay' })).toBeFocused();
    assert.equal(await page.evaluate(() => window.scrollY), 500);
    await context.close();
  }

  for (const settings of [{ reducedMotion: 'reduce' }, { saveData: true }]) {
    const { context, page, modal } = await fixture(settings);
    await page.goto(origin + '/app/');
    await expect(modal).toBeVisible();
    assert.deepEqual(await page.evaluate(() => window.tourCalls), []);
    if (settings.saveData) assert.equal(await modal.locator('video').getAttribute('src'), null);
    await modal.getByRole('button', { name: 'Play video', exact: true }).click();
    assert.deepEqual(await page.evaluate(() => window.tourCalls.at(-1)), ['play', true, 0]);
    await context.close();
  }

  for (const failure of ['blocked', 'error']) {
    const { context, page, modal } = await fixture({ failure });
    await page.goto(origin);
    if (failure === 'error') await modal.locator('video').dispatchEvent('error');
    await expect(modal.getByRole('status')).toHaveText(failure === 'blocked'
      ? 'Press Play to start the video.'
      : 'The video is unavailable. You can still open the app.');
    await modal.getByRole('link', { name: 'Skip to app' }).click();
    await expect(page).toHaveURL(origin + '/app/');
    await expect(modal).toHaveCount(0);
    await context.close();
  }
  console.log('PASS tour offline Chromium regression checks');
} finally {
  await browser.close();
}
