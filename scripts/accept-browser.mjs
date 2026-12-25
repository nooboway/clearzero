import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { guarded } from '../frontend/guard.mjs';
import { createHash } from 'node:crypto';
// Browser acceptance across the public pages, the commercial clearing demonstration (/app) and the live
// testnet workspace (/live), plus (when hosted) release manifest hash matching.
const base = process.argv[2] || 'https://clearzero.test';
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const release = JSON.parse(fs.readFileSync('public-demo/release.json'));
const routes = { '/': 'index.html', '/app': 'app.html', '/live': 'live.html', '/evidence': 'evidence.html', '/protocol': 'protocol.html', '/docs': 'docs.html', '/about': 'about.html' };
console.log(new Date().toISOString(), base, release.commit);
try {
  for (const width of [1440, 390]) {
    await Promise.allSettled(['/', '/protocol', '/evidence', '/docs', '/about', '/app', '/live', '/live?asset=tidepool', '/treasury.html', '/funding.html'].map(async (path) => {
      const page = await browser.newPage({ viewport: { width, height: 850 } });
      const errors = [];
      const assets = [];
      if (!process.argv[2]) await page.route(base + '/**', (route) => {
        const u = new URL(route.request().url());
        const file = routes[u.pathname] || (u.pathname === '/' ? 'index.html' : u.pathname.slice(1));
        return route.fulfill({ path: 'public-demo/' + file });
      });
      page.on('pageerror', (error) => errors.push(error.message.slice(0, 110)));
      page.on('requestfailed', (r) => errors.push(new URL(r.url()).pathname + ' ' + r.failure().errorText));
      page.on('response', (r) => {
        const u = new URL(r.url());
        if (r.status() >= 400) errors.push(u.pathname + ' ' + r.status());
        if (u.origin === base) assets.push(u.pathname);
      });
      const start = Date.now();
      try {
        await page.goto(base + path, { waitUntil: 'domcontentloaded', timeout: 30000 });
        const render = Date.now() - start;
        if (path.includes('treasury')) {
          assert(!assets.some((x) => x.includes('proof-')));
          await page.click('[data-shield=read]');
          await page.waitForFunction(() => document.querySelector('output').textContent.includes('enabled'), null, { timeout: 30000 });
          console.log(await page.innerText('output'));
        } else if (path.includes('funding')) {
          await page.click('#quote');
          await page.waitForFunction(() => document.querySelector('#status').textContent.includes('Full exit'));
        } else if (path === '/live' || path.startsWith('/live?')) {
          const conf = guarded[path === '/live' ? 'official' : 'tidepool'];
          await page.waitForFunction(() => document.querySelector('#addresses').textContent.includes('Vault'), null, { timeout: 15000 });
          const addresses = (await page.innerText('#addresses')).toLowerCase();
          assert(addresses.includes(conf.vault) && addresses.includes(conf.asset));
          // The workspace no longer loads a chain client on page load; reading remains wallet-free and explicit.
          assert((await page.innerText('#fundingStatus')).startsWith('Not read yet'), 'initial round state should be client-free');
          await page.click('#refreshFunding');
          await page.waitForFunction(() => document.querySelector('#fundingStatus').textContent.startsWith('Block'), null, { timeout: 30000 });
          console.log(await page.innerText('#fundingStatus'));
          assert(!(await page.isVisible('#metrics')));
        } else if (path === '/app') {
          await page.waitForSelector('.net-node', { timeout: 15000 });
          assert.equal(await page.locator('.net-node').count(), 10);
          await page.waitForFunction(() => document.querySelector('.summary-band').textContent.includes('$825,000.00'));
          assert((await page.innerText('.mode-bar')).includes('Demonstration mode'));
        } else if (path === '/evidence') {
          await page.waitForSelector('#records:visible');
          assert.equal(await page.locator('#records details a').count(), 63);
        } else if (path === '/') {
          await page.waitForSelector('#heroNetwork .net-node', { timeout: 15000 });
          await page.waitForFunction(() => document.querySelectorAll('#heroNetwork .net-node').length === 27 && document.querySelector('#heroCaption').textContent.includes('$6,643,500.00'));
        }
        await page.evaluate(() => document.fonts.ready);
        // Layout can settle one frame after webfonts swap; retry briefly before declaring overflow.
        let fits = false;
        for (let i = 0; i < 10 && !fits; i++) {
          fits = await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
          if (!fits) await page.waitForTimeout(150);
        }
        assert(fits, 'overflow ' + path + ' ' + width);
        assert.deepEqual(errors.filter((e) => !/ net::ERR_ABORTED$/.test(e) || !/^\/ /.test(e)), []);
        console.log('PASS', width, path, render, Date.now() - start, assets.join(' '));
      } catch (e) {
        console.log('FAIL', width, path, e.message.slice(0, 160), errors, await page.locator('#fundingStatus,output').first().textContent({ timeout: 500 }).catch(() => ''));
        process.exitCode = 1;
      } finally {
        await page.close();
      }
    })).then((results) => results.forEach((r) => { if (r.status === 'rejected') throw r.reason; }));
  }
  if (process.argv[2] && !process.argv.includes('--pages-only')) {
    const ctx = await browser.newContext();
    for (const file of ['release.json', ...Object.keys(release.files)]) {
      const res = await ctx.request.get(base + '/' + file, { timeout: 360000 });
      assert.equal(res.status(), 200, file);
      assert.equal(createHash('sha256').update(await res.body()).digest('hex'), createHash('sha256').update(fs.readFileSync('public-demo/' + file)).digest('hex'), file);
      console.log('matched', file);
    }
  }
} finally {
  await browser.close();
}
