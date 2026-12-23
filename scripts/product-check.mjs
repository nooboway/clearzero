import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import fs from 'node:fs';
// Product experience regression check. Updated for the separated IA:
//   /          product homepage with wallet-free clearing demonstration
//   /evidence  recorded rounds, 63 receipts, legacy archive
//   /app       clearing workspace with lazy FHE preparation
const url = process.argv[2] || 'https://clearzero.test';
const dir = process.argv[3] || '.local/design';
fs.mkdirSync(dir, { recursive: true });
const routes = { '/': 'index.html', '/app': 'app.html', '/evidence': 'evidence.html', '/protocol': 'protocol.html', '/docs': 'docs.html', '/about': 'about.html' };
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const hosted = !!process.argv[2];
try {
  for (const width of [1440, 390, 320]) {
    const page = await browser.newPage({ viewport: { width, height: width > 800 ? 990 : 844 } });
    const errors = [];
    const fhe = [];
    page.on('pageerror', (e) => { errors.push(e.message); console.error(e.message); });
    page.on('request', (r) => { if (/fhe-manifest|crypto-|wasm|amazonaws|relayer.testnet|ethereum-sepolia/.test(r.url())) fhe.push(new URL(r.url()).pathname); });
    if (!hosted) await page.route('**/*', (r) => {
      const u = new URL(r.request().url());
      if (u.origin !== url) return r.abort();
      const file = routes[u.pathname] || u.pathname.slice(1);
      return r.fulfill({ path: 'public-demo/' + file });
    });
    const snap = async (name) => {
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'overflow ' + name);
      if (width !== 320) await page.screenshot({ path: dir + '/' + name + '-' + width + '.png', fullPage: true });
    };

    // Homepage: wallet-free demonstration, keyboard and narrative toggles
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForFunction(() => document.querySelector('#netValue').textContent === '20');
    await snap('home');
    await page.keyboard.press('Tab');
    assert.equal(await page.evaluate(() => document.activeElement.className), 'skip');
    await page.keyboard.press('Enter');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'main');
    await page.click('#netView');
    await page.fill('#inputs input:first-of-type >> nth=0', '90');
    assert.equal(await page.innerText('#netValue'), '10');
    await page.click('#reset');
    assert.equal(await page.innerText('#grossValue'), '270');
    assert.equal(await page.innerText('#phase'), 'Short by 8');
    await page.click('#advance');
    assert.equal(await page.innerText('#phase'), 'Ready');
    await page.click('#advance');
    assert.equal(await page.innerText('#phase'), 'Settled');
    assert.deepEqual(await page.locator('#positions td:last-child').allTextContents(), ['0', '10', '10']);
    await snap('settled');
    await page.click('[data-preset="100,100,100"]');
    assert.equal(await page.innerText('#netValue'), '0');
    await page.click('[data-preset="100,0,0"]');
    assert.equal(await page.innerText('#netValue'), '100');
    await page.click('#reset');
    assert.equal(await page.innerText('#netValue'), '20');
    await page.click('#heroNet');
    assert.equal(await page.getAttribute('#heroFigure', 'data-view'), 'net');
    await page.click('#heroGross');
    assert.equal(await page.getAttribute('#heroFigure', 'data-view'), 'gross');
    await page.click('#confAuthBtn');
    assert(await page.isVisible('#confAuth'));
    assert(!(await page.isVisible('#confPublic')));
    await page.click('#confPublicBtn');
    assert(await page.isVisible('#confPublic'));
    assert.equal(fhe.length, 0, 'homepage must not download FHE material');

    // Evidence: 63 receipts, live check failure path, legacy archive
    await page.goto(url + '/evidence', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForSelector('#records:visible');
    const hrefs = await page.locator('#records details a').evaluateAll((a) => a.map((x) => x.href));
    assert.equal(new Set(hrefs).size, 63);
    for (const href of hrefs) assert.match(href, /^https:\/\/testnet.bscscan.com\/tx\/0x[a-f0-9]{64}$/);
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'overflow evidence');
    if (width === 1440) {
      await snap('evidence');
      await page.locator('#records details summary').first().click();
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await page.locator('#archive summary').click();
      assert.equal(await page.locator('#archive-nav button').count(), 5);
      if (!hosted) {
        await page.locator('.record-check').first().click();
        await page.getByText(/Live check unavailable/).first().waitFor();
      }
    }

    // Workspace: no FHE download on load; forced preparation failure and retry path
    await page.goto(url + '/app' + (width === 390 ? '?asset=tidepool' : ''), { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForSelector('#prime:visible');
    assert(await page.isVisible('#addresses'));
    assert(await page.isVisible('#fundingStatus'));
    await page.waitForFunction(() => document.querySelector('#fundingStatus').textContent.length > 5);
    assert.equal(fhe.length, 0, 'workspace must not download FHE material before intent');
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'overflow workspace');
    if (width === 1440) await snap('workspace');
    if (!hosted) {
      await page.click('#prime');
      await page.waitForFunction(() => document.querySelector('#prime').textContent.includes('Retry'), null, { timeout: 30000 });
      assert(fhe.length > 0, 'preparation should attempt public artifact requests');
      assert.equal(await page.isVisible('#stop'), false);
      await snap('preparation-error');
    }
    assert.deepEqual(errors, []);
    console.log('PASS', width, 'keyboard, demo, presets, hero, confidentiality, receipts, archive, wallet-free isolation, workspace lazy preparation', hosted ? '(hosted)' : 'and forced preparation failure/retry');
    await page.close();
  }
} finally {
  await browser.close();
}
