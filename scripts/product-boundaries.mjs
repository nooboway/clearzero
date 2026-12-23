import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import fs from 'node:fs';
// Boundary checks across the redesigned IA: local build only, no remote requests on exploration paths,
// invoice bounds, RPC failure isolation, keyboard navigation, lazy preparation, cancel-and-reload, missing wallet.
const browser = await chromium.launch({ channel: 'chrome' });
const origin = 'https://clearzero.test';
const release = JSON.parse(fs.readFileSync('public-demo/release.json'));
const routes = { '/': 'index.html', '/app': 'app.html', '/evidence': 'evidence.html', '/protocol': 'protocol.html', '/docs': 'docs.html', '/about': 'about.html', '/treasury.html': 'treasury.html', '/funding.html': 'funding.html' };
try {
  for (const width of [320, 390, 1440]) {
    const page = await browser.newPage({ viewport: { width, height: 844 } });
    const errors = [];
    const remote = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.route('**/*', (route) => {
      const u = new URL(route.request().url());
      const file = routes[u.pathname] || u.pathname.slice(1);
      if (u.origin !== origin || !Object.hasOwn(release.files, file)) { remote.push(u.host); return route.abort(); }
      if (file === 'fhe-manifest.json') return new Promise((resolve) => setTimeout(() => resolve(route.abort().catch(() => {})), 6000));
      return route.fulfill({ path: 'public-demo/' + file });
    });

    // Homepage invoice bounds and math
    await page.goto(origin);
    const fields = page.locator('#inputs input');
    await fields.first().fill('4295');
    assert(await page.isVisible('#invalid'));
    assert(!(await page.isVisible('#advance')));
    for (const [values, net] of [[[0, 0, 0], '0'], [[4294, 4294, 4294], '0'], [[100, 40, 65], '60'], [[20, 90, 15], '75']]) {
      for (const [i, x] of values.entries()) await fields.nth(i).fill(String(x));
      assert.equal(await page.innerText('#netValue'), net);
    }
    assert.deepEqual(remote, []);

    // Claim-organized evidence page is reachable by keyboard and wallet-free
    await page.focus('a[href="/evidence"]');
    await page.keyboard.press('Enter');
    await page.waitForSelector('#records:visible');
    assert.equal(await page.locator('#records details a').count(), 63);
    assert.deepEqual(remote, [], 'exploring the evidence page must not contact external hosts');
    // Only the explicit live-check action may contact the public RPC; with it blocked, the page degrades clearly.
    await page.locator('.record button').first().click();
    await page.getByText(/Live check unavailable/).first().waitFor();

    // Workspace: preparation is explicit, cancellable and reload-safe; missing wallet gives guidance
    await page.focus('header a[href="/app"]');
    await page.keyboard.press('Enter');
    await page.waitForSelector('#prime:visible');
    await page.focus('#prime');
    await page.keyboard.press('Enter');
    await page.waitForSelector('#stop:visible');
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    page.once('dialog', (d) => d.accept());
    await Promise.all([page.waitForEvent('domcontentloaded'), page.click('#stop')]);
    await page.waitForSelector('#prime:visible');
    assert.equal(await page.isVisible('#stop'), false);
    assert.equal(await page.innerText('#prime'), 'Prepare encryption');
    await page.click('#connect');
    await page.getByText(/Open this workspace in a browser with an EVM wallet/).waitFor();
    assert.deepEqual(errors, []);
    console.log('PASS', width, 'invoice bounds, zero and multiple payers, RPC failure, keyboard routes, lazy preparation, cancel and reload, missing wallet');
    await page.close();
  }
} finally {
  await browser.close();
}
