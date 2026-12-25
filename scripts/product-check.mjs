import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import fs from 'node:fs';
// Product experience regression check.
//   /       commercial-network homepage (network hero derived from the shared simulation model)
//   /app    interactive clearing demonstration (simulation only; no wallet, no FHE, no external requests)
//   /live   live testnet clearing workspace (wallet + lazy FHE preparation; unchanged operations)
//   /evidence recorded rounds, 63 receipts, archive
const url = process.argv[2] || 'https://clearzero.test';
const dir = process.argv[3] || '.local/design';
fs.mkdirSync(dir, { recursive: true });
const routes = { '/': 'index.html', '/app': 'app.html', '/live': 'live.html', '/evidence': 'evidence.html', '/protocol': 'protocol.html', '/docs': 'docs.html', '/about': 'about.html' };
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const hosted = !!process.argv[2];
try {
  for (const width of [1440, 390, 320]) {
    const page = await browser.newPage({ viewport: { width, height: width > 800 ? 990 : 844 } });
    const errors = [];
    const fhe = [];
    page.on('pageerror', (e) => { errors.push(e.message); console.error(e.message); });
    page.on('request', (r) => { if (/fhe-manifest|crypto-|tfhe|kms_lib|wasm|amazonaws|relayer.testnet|ethereum-sepolia/.test(r.url())) fhe.push(new URL(r.url()).pathname); });
    if (!hosted) await page.route('**/*', (r) => {
      const u = new URL(r.request().url());
      if (u.origin !== url) return r.abort();
      const file = routes[u.pathname] || u.pathname.slice(1);
      if (!Object.hasOwn(JSON.parse(fs.readFileSync('public-demo/release.json')).files, file)) return r.fulfill({ status: 404, path: 'public-demo/404.html' });
      return r.fulfill({ path: 'public-demo/' + file });
    });
    const snap = async (name) => {
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'overflow ' + name);
      if (width === 320) return;
      // Screenshots are diagnostic evidence, not an assertion: retry once, then fall back to the viewport so a
      // transient Chromium capture error cannot fail the behavioural run.
      try { await page.screenshot({ path: dir + '/' + name + '-' + width + '.png', fullPage: true, timeout: 60000 }); }
      catch { try { await page.screenshot({ path: dir + '/' + name + '-' + width + '.png', fullPage: false, timeout: 60000 }); } catch { console.log('screenshot skipped', name, width); } }
    };

    // Homepage: commercial network hero, wallet-free, no FHE
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForSelector('#heroNetwork .net-node');
    assert.equal(await page.locator('#heroNetwork .net-node').count(), 27);
    const caption = await page.innerText('#heroCaption');
    assert(caption.includes('$6,643,500.00') && caption.includes('27 companies'), 'hero caption explains the 27-company network: ' + caption);
    assert((await page.innerText('main')).includes('49.09%') && (await page.innerText('main')).includes('$3,382,000'));
    if (width === 390) {
      const svgs = await page.evaluate(() => [...document.querySelectorAll('.net-svg')].map((s) => ({ w: Math.round(s.getBoundingClientRect().width), p: Math.round(s.parentElement.getBoundingClientRect().width), vb: s.getAttribute('viewBox') })));
      assert(svgs.length === 3 && svgs.every((x) => x.w <= x.p + 1 && x.vb === '0 0 640 840'), 'homepage mobile networks fit their stage as tall compositions: ' + JSON.stringify(svgs));
    }
    await page.keyboard.press('Tab');
    assert.equal(await page.evaluate(() => document.activeElement.className), 'skip');
    await page.keyboard.press('Enter');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'main');
    await snap('home');
    await page.click('#heroAfter');
    await page.waitForSelector('.net-hub');
    const after = await page.innerText('#heroCaption');
    assert(after.includes('$3,382,000.00') && after.includes('49.09%') && after.includes('$6,643,500.00'), 'after-clearing caption: ' + after);
    assert((await page.locator('.net-hub').textContent()).includes('Clearing treasury'));
    await snap('home-after');
    await page.click('#heroObligations');
    assert.equal(await page.locator('#heroNetwork .net-hub').count(), 0);
    assert.equal(fhe.length, 0, 'homepage must not download FHE material');

    // Evidence: 63 receipts, archive, explicit chain check
    await page.goto(url + '/evidence', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForSelector('#records:visible');
    const hrefs = await page.locator('#records details a').evaluateAll((a) => a.map((x) => x.href));
    assert.equal(new Set(hrefs).size, 63);
    for (const href of hrefs) assert.match(href, /^https:\/\/testnet\.bscscan\.com\/tx\/0x[a-f0-9]{64}$/);
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'overflow evidence');
    if (width === 1440) {
      await snap('evidence');
      await page.locator('#records details summary').first().click();
      await page.locator('#archive summary').click();
      assert.equal(await page.locator('#archive-nav button').count(), 5);
    }

    // Live testnet workspace: no FHE download before intent; forced preparation failure and retry
    await page.goto(url + '/live', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForSelector('#prime:visible');
    assert(await page.isVisible('#addresses'));
    assert((await page.innerText('#fundingStatus')).startsWith('Not read yet'));
    assert.equal(fhe.length, 0, 'live workspace must not download FHE material before intent');
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'overflow live');
    if (width === 1440) await snap('live');
    if (!hosted) {
      await page.click('#prime');
      await page.waitForFunction(() => document.querySelector('#prime').textContent.includes('Retry'), null, { timeout: 30000 });
      assert(fhe.length > 0, 'preparation should attempt public artifact requests');
      assert.equal(await page.isVisible('#stop'), false);
    }

    // Clearing demonstration: loads without wallet/chain/FHE and shows the commercial network
    fhe.length = 0; // reset counters after the explicit live preparation attempt above
    await page.goto(url + '/app', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForSelector('.net-node');
    assert.equal(fhe.length, 0, 'demonstration must not download FHE material');
    assert((await page.innerText('.mode-bar')).includes('Demonstration mode'));
    assert((await page.innerText('.position-panel')).includes('$200,000.00'));
    assert((await page.innerText('.position-panel')).includes('Pays $55,000.00'));
    await page.waitForFunction(() => document.querySelector('.summary-band').textContent.includes('$825,000.00'));
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'overflow app');
    if (width === 1440) await snap('app');
    assert.deepEqual(errors, []);
    console.log('PASS', width, 'homepage 27-company network hero, 63 receipts, live lazy preparation', hosted ? '(hosted)' : 'and forced failure/retry', ', simulation client-free');
    await page.close();
  }
} finally {
  await browser.close();
}
