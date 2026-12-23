import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import fs from 'node:fs';
// Graceful-degradation checks: with all optional external infrastructure unreachable, product discovery,
// historical evidence and the workspace shell must stay usable, and live actions must fail clearly —
// never silently substitute simulated values for live results.
const origin = 'https://clearzero.test';
const release = JSON.parse(fs.readFileSync('public-demo/release.json'));
const routes = { '/': 'index.html', '/app': 'app.html', '/evidence': 'evidence.html', '/protocol': 'protocol.html', '/docs': 'docs.html', '/about': 'about.html' };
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

    // 1. Homepage: discovery and the local demonstration are fully self-contained
    await page.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => document.querySelector('#netValue').textContent === '20');
    await page.click('#heroNet');
    assert.equal(await page.getAttribute('#heroFigure', 'data-view'), 'net');
    await page.click('#advance');
    assert.equal(await page.innerText('#phase'), 'Ready');
    assert.equal(blocked.size, 0, 'homepage must not contact external infrastructure');

    // 2. Protocol/docs/about remain readable (no external assets)
    await page.goto(origin + '/protocol', { waitUntil: 'domcontentloaded' });
    assert((await page.innerText('main')).includes('Netting arithmetic'));
    assert.equal(blocked.size, 0);

    // 3. Evidence: recorded receipts render without RPC; only the explicit live check fails, with a clear message
    await page.goto(origin + '/evidence', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#records .record');
    assert.equal(await page.locator('#records details a').count(), 63);
    await page.locator('.record-check').first().click();
    await page.waitForFunction(() => /Live check unavailable/.test(document.querySelector('.record [role=status]').textContent), null, { timeout: 20000 });
    assert((await page.innerText('#records')).includes('RC2 round'), 'recorded evidence must remain visible after a failed live check');
    assert(blocked.has('bsc-testnet-rpc.publicnode.com'));

    // 4. Workspace: shell renders client-free; explicit read fails clearly when RPC is unreachable; no mock data shown
    await page.goto(origin + '/app', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#refreshFunding');
    assert((await page.innerText('#fundingStatus')).startsWith('Not read yet'));
    await page.click('#refreshFunding');
    await page.waitForFunction(() => document.querySelector('#fundingStatus').textContent.includes('Cannot verify round'), null, { timeout: 20000 });
    assert.equal(await page.innerText('#roundStage'), 'Round not found');
    assert.equal(await page.innerText('#roundStageValue'), '—');
    await page.click('#connect');
    await page.waitForFunction(() => /Open this workspace in a browser with an EVM wallet/.test(document.querySelector('#out').textContent));
    assert.equal(await page.getAttribute('#walletState', 'data-state'), 'err');

    // 5. NEAR funding preview: local dry-quote comparison works; chain-56 check fails clearly
    await page.goto(origin + '/funding.html', { waitUntil: 'domcontentloaded' });
    await page.click('#quote');
    await page.waitForFunction(() => /Full exit/.test(document.querySelector('#status').textContent));
    await page.click('#pool');
    await page.waitForFunction(() => /Unable to verify/.test(document.querySelector('#state').textContent), null, { timeout: 25000 });

    // 6. Privacy Pools treasury research page: recorded evidence readable; live pool read fails clearly
    await page.goto(origin + '/treasury.html', { waitUntil: 'domcontentloaded' });
    assert((await page.innerText('main')).includes('Privacy Pools v2 / Sepolia test ETH only'));
    await page.click('[data-shield=read]');
    await page.waitForFunction(() => /Pool unavailable/.test(document.querySelector('#shield-result').textContent), null, { timeout: 40000 });

    assert.deepEqual(errors, [], 'no uncaught page errors under dependency failure');
    console.log('PASS', width, 'graceful degradation: homepage, protocol, evidence, workspace, funding preview, shielded treasury · blocked hosts reported:', [...blocked].join(', '));
    await page.close();
  }
} finally {
  await browser.close();
}
