const assert = require('node:assert/strict');
const path = require('node:path');
const { test } = require('node:test');
const { chromium, webkit } = require('playwright');

const engine = process.env.ENGINE || 'chromium';
const browsers = { chromium, webkit };
assert.ok(Object.hasOwn(browsers, engine), `Unsupported browser: ${engine}`);
const root = path.resolve(__dirname, '../..');
const origin = 'https://helix-browser-ci.test';
const cdn = 'https://cdn.jsdelivr.net/gh/pookat73-prog/helixamc-webflow@main';
const gsap = process.env.HELIX_GSAP_SCRIPT || require.resolve('gsap/dist/gsap.min.js');
const pageHtml = `<!doctype html>
<html lang="ko"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="stylesheet" href="/home/global/hamburger.css">
<link rel="stylesheet" href="/global/floating-cta.css">
<script src="/gsap.js" defer></script>
<script src="/home/global/hamburger.js" defer></script>
<script src="/home/global/hamburger.js" defer></script>
<script src="/global/floating-cta.js" defer></script>
<script src="/global/floating-cta.js" defer></script>
</head><body>
<header class="navbar1_component"><button class="menu-bar_mobile">메뉴</button></header>
<main style="min-height: 200vh"><h1>HELIX</h1>
<button data-cta-target="hxFctaFormBtn">본문 예약</button></main>
</body></html>`;
const assets = new Map([
  [`${origin}/gsap.js`, gsap],
  ...['home/global/hamburger.css', 'home/global/hamburger.js', 'global/accessibility.js',
    'global/floating-cta.css', 'global/floating-cta.js'].map(file => [`${origin}/${file}`, path.join(root, file)]),
  ...['cta-done.svg', 'cta-consult.svg', 'cta-mascot.svg'].map(file => [`${cdn}/global/${file}`, path.join(root, 'global', file)]),
]);

const viewports = { desktop: { width: 1280, height: 900 }, mobile: { width: 390, height: 844 } };

test(`${engine} shared UI`, { timeout: 45_000 }, async t => {
  const executablePath = engine === 'chromium' ? process.env.HELIX_CHROMIUM_EXECUTABLE : undefined;
  const browser = await browsers[engine].launch({ executablePath });
  t.after(() => browser.close());

  for (const [label, viewport] of Object.entries(viewports)) {
    await t.test(label, async subtest => {
      const context = await browser.newContext({ viewport, hasTouch: label === 'mobile', serviceWorkers: 'block' });
      subtest.after(() => context.close());
      const unexpected = [];
      await context.routeWebSocket('**/*', socket => {
        unexpected.push(socket.url());
        socket.close();
      });
      await context.route('**/*', async route => {
        const request = route.request();
        const url = request.url();
        const method = request.method();
        if (method === 'GET' && url === `${origin}/`) {
          return route.fulfill({ contentType: 'text/html', body: pageHtml });
        }
        if (method === 'GET' && assets.has(url)) {
          return route.fulfill({ path: assets.get(url) });
        }
        unexpected.push(`${method} ${url}`);
        await route.abort();
      });

      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      page.setDefaultTimeout(5_000);
      await page.goto(`${origin}/`);

      const menu = page.locator('#hx-menu-overlay');
      const menuTrigger = page.locator('.menu-bar_mobile');
      assert.equal(await menu.count(), 1, 'Duplicate scripts must mount one menu');
      assert.equal(await menu.getAttribute('aria-hidden'), 'true');
      await menuTrigger.click();
      assert.equal(await menu.getAttribute('aria-hidden'), 'false');
      assert.equal(await menuTrigger.getAttribute('aria-expanded'), 'true');
      assert.equal(await page.locator('body').evaluate(body => getComputedStyle(body).overflowY), 'hidden');
      await page.keyboard.press('Escape');
      await page.waitForFunction(() => document.querySelector('#hx-menu-overlay').getAttribute('aria-hidden') === 'true');
      assert.equal(await menuTrigger.getAttribute('aria-expanded'), 'false');
      assert.equal(await menuTrigger.evaluate(element => element === document.activeElement), true);
      assert.notEqual(await page.locator('body').evaluate(body => getComputedStyle(body).overflowY), 'hidden');

      const dialog = page.locator('#hxFctaModal');
      const formTrigger = page.getByRole('button', { name: '본문 예약' });
      const close = page.locator('#hxFctaModalClose');
      assert.equal(await dialog.count(), 1, 'Duplicate scripts must mount one dialog');
      assert.equal(await page.locator('#hxFctaCallBtn').getAttribute('href'), 'tel:0221359119');
      await formTrigger.click();
      assert.equal(await dialog.getAttribute('aria-hidden'), 'false');
      assert.equal(await close.evaluate(element => element === document.activeElement), true);
      assert.equal(await page.locator('body').evaluate(body => getComputedStyle(body).overflowY), 'hidden');
      await page.keyboard.press('Shift+Tab');
      assert.equal(await dialog.evaluate(element => element.contains(document.activeElement)), true);
      await page.keyboard.press('Escape');
      assert.equal(await dialog.getAttribute('aria-hidden'), 'true');
      assert.equal(await formTrigger.evaluate(element => element === document.activeElement), true);
      assert.notEqual(await page.locator('body').evaluate(body => getComputedStyle(body).overflowY), 'hidden');

      assert.deepEqual(errors, [], 'Uncaught browser errors');
      assert.deepEqual(unexpected, [], 'Requests outside the local browser fixture');
    });
  }
});
