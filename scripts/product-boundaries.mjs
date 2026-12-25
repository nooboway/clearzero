import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import fs from 'node:fs';
// Boundary checks across the redesigned IA:
//  - exploration pages make no remote requests and the simulation never touches wallet/FHE code
//  - invalid invoice input is rejected; obligation editing validates and recalculates
//  - the live workspace keeps lazy preparation, cancel-and-reload and missing-wallet guidance
const browser = await chromium.launch({ channel: 'chrome' });
const origin = 'https://clearzero.test';
const release = JSON.parse(fs.readFileSync('public-demo/release.json'));
const routes = { '/': 'index.html', '/app': 'app.html', '/live': 'live.html', '/evidence': 'evidence.html', '/protocol': 'protocol.html', '/docs': 'docs.html', '/about': 'about.html', '/treasury.html': 'treasury.html', '/funding.html': 'funding.html' };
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

    // Homepage is fully self-contained; the network hero renders from the local dataset
    await page.goto(origin);
    await page.waitForSelector('#heroNetwork .net-node');
    assert.equal(await page.locator('#heroNetwork .net-node').count(), 27);
    assert.equal(await page.locator('#homeNetwork .net-node').count(), 27);
    assert.equal(await page.locator('#transformNetwork .net-node').count(), 27);
    await page.click('#heroAfter');
    await page.waitForSelector('#heroNetwork .net-hub');
    await page.click('#transAfter');
    await page.waitForSelector('#transformNetwork .net-hub');
    await page.click('#heroObligations');
    await page.click('#transGross');
    assert.equal(remote.length, 0, 'homepage must not contact external hosts');
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'homepage overflow');

    // Simulation: no external calls across scenarios; invalid edits rejected; totals recompute; reset restores
    await page.goto(origin + '/app');
    await page.waitForSelector('.net-node');
    assert.equal(await page.locator('#connect, #action, #prime').count(), 0, 'no wallet/FHE controls in the simulation');
    for (const [scenario, nodes] of [['network-b', 27], ['custom', 6], ['network-c', 12], ['stress', 100], ['network-d', 10], ['network-a', 10]]) {
      await page.selectOption('#scenarioSelect', scenario);
      await page.waitForFunction((n) => document.querySelectorAll('.net-node').length === n, nodes, { timeout: 20000 });
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'overflow ' + scenario + ' @' + width);
    }
    assert.equal(remote.length, 0, 'simulation must never contact external hosts: ' + remote.join(','));
    await page.click('#stepRail [data-view="obligations"]');
    await page.waitForSelector('[data-ob-row]');
    await page.click('[data-action="add-ob"]');
    await page.waitForSelector('#obDialog[open]');
    await page.fill('#obAmount', '4294967296');
    await page.click('#obSave');
    assert((await page.innerText('#obErrors')).length > 5, 'out-of-range amount rejected inline');
    await page.fill('#obAmount', '12.345');
    await page.click('#obSave');
    assert((await page.innerText('#obErrors')).includes('two decimals'), 'three-decimal amount rejected');
    await page.selectOption('#obCreditor', 'corvus');
    await page.selectOption('#obDebtor', 'corvus');
    await page.fill('#obAmount', '100');
    await page.click('#obSave');
    assert((await page.innerText('#obErrors')).includes('different companies'), 'self-obligation rejected');
    await page.click('#obCancel');
    // Reset returns to the deterministic dataset
    await page.click('#resetBtn');
    await page.waitForFunction(() => document.querySelector('.summary-band')?.textContent.includes('$825,000.00'));
    assert.equal(remote.length, 0);

    // Evidence: claimed receipts load with all external hosts blocked; only explicit chain check degrades
    await page.goto(origin + '/evidence');
    await page.waitForSelector('#records .record');
    assert.equal(await page.locator('#records details a').count(), 63);
    assert.equal(remote.length, 0, 'evidence exploration must not contact external hosts');
    await page.locator('.record button').first().click();
    await page.getByText(/Live check unavailable/).first().waitFor();

    // Live workspace: explicit preparation, cancel-and-reload, missing wallet
    await page.goto(origin + '/live');
    await page.waitForSelector('#prime:visible');
    await page.click('#prime');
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
    console.log('PASS', width, 'homepage/simulation zero remote calls, invalid obligation input rejected, scenarios switch offline, evidence degrades clearly, live preparation cancel/reload and missing wallet');
    await page.close();
  }
} finally {
  await browser.close();
}
