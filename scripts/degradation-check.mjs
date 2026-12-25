import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import fs from 'node:fs';
// Graceful-degradation checks: with all optional external infrastructure unreachable, product discovery,
// the commercial simulation and historical evidence must stay usable, and live actions must fail clearly.
const origin = 'https://clearzero.test';
const release = JSON.parse(fs.readFileSync('public-demo/release.json'));
const routes = { '/': 'index.html', '/app': 'app.html', '/live': 'live.html', '/evidence': 'evidence.html', '/protocol': 'protocol.html', '/docs': 'docs.html', '/about': 'about.html' };
const browser = await chromium.launch({ channel: 'chrome', headless: true });
try {
  for (const width of [1440, 390]) {
    const page = await browser.newPage({ viewport: { width, height: 850 } });
    const errors = [];
    const blocked = new Set();
    page.on('pageerror', (e) => errors.push(e.message));
    await page.route('**/*', (route) => {
      const u = new URL(route.request().url());
      if (u.origin !== origin) { blocked.add(u.host); return route.abort(); }
      const file = routes[u.pathname] || u.pathname.slice(1);
      if (!Object.hasOwn(release.files, file)) return route.fulfill({ status: 404, path: 'public-demo/404.html' });
      return route.fulfill({ path: 'public-demo/' + file });
    });

    // 1. Homepage: the commercial-network hero and its toggle are fully self-contained
    await page.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#heroNetwork .net-node');
    assert((await page.innerText('#heroCaption')).includes('$6,643,500.00'));
    await page.click('#heroAfter');
    await page.waitForSelector('#heroNetwork .net-hub');
    assert((await page.innerText('#heroCaption')).includes('$3,382,000.00'));
    assert.equal(blocked.size, 0, 'homepage must not contact external infrastructure');

    // 2. Protocol/docs/about remain readable
    await page.goto(origin + '/protocol', { waitUntil: 'domcontentloaded' });
    assert((await page.innerText('main')).includes('Netting arithmetic'));
    assert.equal(blocked.size, 0);

    // 3. Simulation: complete lifecycle works with every external host blocked (including the shortfall scenario)
    await page.goto(origin + '/app', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('.net-node');
    await page.selectOption('#scenarioSelect', 'network-c');
    await page.waitForFunction(() => document.querySelectorAll('.net-node').length === 12, null, { timeout: 15000 });
    await page.click('#stepRail [data-view="eligibility"]');
    await page.click('#view [data-action="calculate"]');
    await page.waitForFunction(() => document.querySelector('#view h2').textContent.includes('Clearing statement'));
    await page.click('#view [data-go="treasury"]');
    await page.waitForFunction(() => document.querySelector('.summary-band').textContent.includes('$33,000.00'));
    assert.equal(blocked.size, 0, 'simulation must not contact external infrastructure: ' + [...blocked].join(','));

    // 4. Evidence: recorded receipts render without RPC; only the explicit live check fails, with a clear message
    await page.goto(origin + '/evidence', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#records .record');
    assert.equal(await page.locator('#records details a').count(), 63);
    await page.locator('.record-check').first().click();
    await page.waitForFunction(() => /Live check unavailable/.test(document.querySelector('.record [role=status]').textContent), null, { timeout: 20000 });
    assert((await page.innerText('#records')).includes('RC2 round'), 'recorded evidence must remain visible after a failed live check');
    assert(blocked.has('bsc-testnet-rpc.publicnode.com'));

    // 5. Live workspace: shell renders client-free; explicit read fails clearly when RPC is unreachable; no mock data shown
    await page.goto(origin + '/live', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#refreshFunding');
    assert((await page.innerText('#fundingStatus')).startsWith('Not read yet'));
    await page.click('#refreshFunding');
    await page.waitForFunction(() => document.querySelector('#fundingStatus').textContent.includes('Cannot verify round'), null, { timeout: 20000 });
    assert.equal(await page.innerText('#roundStage'), 'Round not found');
    assert.equal(await page.innerText('#roundStageValue'), '—');
    await page.click('#connect');
    await page.waitForFunction(() => /Open this workspace in a browser with an EVM wallet/.test(document.querySelector('#out').textContent));
    assert.equal(await page.getAttribute('#walletState', 'data-state'), 'err');

    // 6. NEAR funding preview: local dry-quote comparison works; chain-56 check fails clearly
    await page.goto(origin + '/funding.html', { waitUntil: 'domcontentloaded' });
    await page.click('#quote');
    await page.waitForFunction(() => /Full exit/.test(document.querySelector('#status').textContent));
    await page.click('#pool');
    await page.waitForFunction(() => /Unable to verify/.test(document.querySelector('#state').textContent), null, { timeout: 25000 });

    // 7. Privacy Pools treasury research page: recorded evidence readable; live pool read fails clearly
    await page.goto(origin + '/treasury.html', { waitUntil: 'domcontentloaded' });
    assert((await page.innerText('main')).includes('Privacy Pools v2 / Sepolia test ETH only'));
    await page.click('[data-shield=read]');
    await page.waitForFunction(() => /Pool unavailable/.test(document.querySelector('#shield-result').textContent), null, { timeout: 40000 });

    assert.deepEqual(errors, [], 'no uncaught page errors under dependency failure');
    console.log('PASS', width, 'graceful degradation: homepage, protocol, simulation lifecycle, evidence, live workspace, funding preview, shielded treasury · blocked hosts reported:', [...blocked].join(', '));
    await page.close();
  }
} finally {
  await browser.close();
}
