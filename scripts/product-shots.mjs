// Visual evidence capture for the commercial clearing sprint. Runs against the built public-demo via a route harness.
import { chromium } from 'playwright-core';
import fs from 'node:fs';
const out = 'evidence/product-sprint/screenshots/';
fs.mkdirSync(out + 'widths/', { recursive: true });
fs.mkdirSync(out + 'states/', { recursive: true });
const origin = 'https://clearzero.test';
const release = JSON.parse(fs.readFileSync('public-demo/release.json'));
const routes = { '/': 'index.html', '/app': 'app.html', '/live': 'live.html', '/evidence': 'evidence.html', '/protocol': 'protocol.html', '/docs': 'docs.html', '/about': 'about.html' };
const browser = await chromium.launch({ channel: 'chrome', headless: true });
async function open(path, width, height) {
  const ctx = await browser.newContext({ viewport: { width, height } });
  const page = await ctx.newPage();
  await page.route('**/*', (r) => {
    const u = new URL(r.request().url());
    if (u.origin !== origin) return r.abort();
    const f = routes[u.pathname] || u.pathname.slice(1);
    if (!Object.hasOwn(release.files, f)) return r.fulfill({ status: 404, path: 'public-demo/404.html' });
    return r.fulfill({ path: 'public-demo/' + f });
  });
  await page.goto(origin + path, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(700);
  await page.evaluate(() => document.fonts.ready);
  return { ctx, page };
}
const jpg = async (page, name, full = false) => page.screenshot({ path: out + name + '.jpg', type: 'jpeg', quality: 80, fullPage: full });
const png = async (page, name) => page.screenshot({ path: out + name + '.png' });

// homepage
for (const [w, h, label] of [[1440, 950, 'desktop'], [390, 844, 'mobile']]) {
  const { ctx, page } = await open('/', w, h);
  await page.waitForSelector('.net-node');
  await jpg(page, `home-${label}-${w}`, true);
  await png(page, `home-hero-${label}`);
  await page.click('#heroAfter');
  await page.waitForSelector('.net-hub');
  await page.waitForTimeout(350);
  await page.locator('#heroFigure').screenshot({ path: out + `home-hero-after-${label}.png` });
  await ctx.close();
}

// app states (desktop)
{
  const { ctx, page } = await open('/app', 1440, 950);
  await page.waitForSelector('.net-node');
  await png(page, 'states/01-network-entry');
  await jpg(page, 'app-overview-desktop', true);
  await page.click('[data-action="focus"][data-value="company"]');
  await png(page, 'states/02-company-focus');
  await page.click('[data-action="focus"][data-value="all"]');
  await page.click('[data-action="net-mode"][data-value="after"]');
  await page.waitForSelector('.net-hub');
  await page.waitForTimeout(350);
  await png(page, 'states/03-after-clearing');
  await page.click('[data-action="net-mode"][data-value="obligations"]');
  await page.locator('.net-edge-hit').first().dispatchEvent('click');
  await page.waitForSelector('.relation-card');
  await page.locator('.relation-card').scrollIntoViewIfNeeded();
  await png(page, 'states/04-relationship-inspector');
  await page.click('[data-action="close-relation"]');
  await page.click('#stepRail [data-view="eligibility"]');
  await page.waitForTimeout(200);
  await jpg(page, 'states/05-eligibility', true);
  await page.click('#view [data-action="calculate"]');
  await page.waitForFunction(() => document.querySelector('#view h2').textContent.includes('Clearing statement'));
  await jpg(page, 'states/06-positions', true);
  await page.click('#view [data-go="treasury"]');
  await png(page, 'states/07-treasury-ready');
  await page.click('#view [data-go="settlement"]');
  await png(page, 'states/08-settlement-ready');
  await page.click('[data-action="settle"]');
  await page.waitForFunction(() => document.querySelector('#view h2').textContent.includes('Reconciliation'));
  await jpg(page, 'states/09-reconciliation', true);
  await page.click('#stepRail [data-view="obligations"]');
  await page.waitForTimeout(200);
  await png(page, 'states/10-obligations-ledger');
  await page.locator('[data-action="edit-ob"]').first().click();
  await page.waitForSelector('#obDialog[open]');
  await png(page, 'states/11-obligation-inspector-settled');
  await page.click('#obClose');
  await page.click('#stepRail [data-view="counterparties"]');
  await png(page, 'states/12-counterparties');
  await page.click('#stepRail [data-view="confidentiality"]');
  await page.waitForTimeout(200);
  await png(page, 'states/13-confidentiality');
  // company lens
  await page.selectOption('#lensSelect', 'public');
  await page.click('#stepRail [data-view="network"]');
  await page.waitForTimeout(300);
  await png(page, 'states/14-public-observer-lens');
  await page.selectOption('#lensSelect', 'educator');
  await ctx.close();
}
// shortfall states (scenario C)
{
  const { ctx, page } = await open('/app', 1440, 950);
  await page.waitForSelector('.net-node');
  await page.selectOption('#scenarioSelect', 'network-c');
  await page.waitForFunction(() => document.querySelectorAll('.net-node').length === 12);
  await page.click('#stepRail [data-view="eligibility"]');
  await page.click('#view [data-action="calculate"]');
  await page.click('#view [data-go="treasury"]');
  await page.waitForFunction(() => document.querySelector('.summary-band').textContent.includes('$33,000.00'));
  await jpg(page, 'states/15-treasury-shortfall', true);
  await page.click('#stepRail [data-view="settlement"]');
  await png(page, 'states/16-settlement-blocked');
  await ctx.close();
}
// stress + complex
for (const [scenario, nodes, name] of [['network-b', 27, '17-complex-network'], ['stress', 100, '18-stress-network']]) {
  const { ctx, page } = await open('/app', 1440, 950);
  await page.waitForSelector('.net-node');
  await page.selectOption('#scenarioSelect', scenario);
  await page.waitForFunction((n) => document.querySelectorAll('.net-node').length === n, nodes, { timeout: 30000 });
  await page.waitForTimeout(400);
  await png(page, 'states/' + name);
  await ctx.close();
}
// app mobile
for (const [w, h, label] of [[390, 844, '390'], [320, 720, '320']]) {
  const { ctx, page } = await open('/app', w, h);
  await page.waitForSelector('.net-node');
  await jpg(page, `app-${label}`, true);
  await page.click('#stepRail [data-view="counterparties"]');
  await page.waitForTimeout(250);
  await png(page, `states/app-counterparties-${label}`);
  await ctx.close();
}

// all public pages at the required widths
const widths = [320, 360, 390, 768, 1024, 1440, 1920];
const pages = [['home', '/'], ['app', '/app'], ['live', '/live'], ['evidence', '/evidence'], ['protocol', '/protocol'], ['docs', '/docs'], ['about', '/about']];
const overflow = [];
for (const [name, path] of pages) {
  for (const w of widths) {
    const { ctx, page } = await open(path, w, w >= 1440 ? 1000 : w >= 768 ? 900 : 760);
    if (name === 'app') await page.waitForSelector('.net-node');
    if (name === 'home') await page.waitForSelector('.net-node');
    const sw = await page.evaluate(() => document.documentElement.scrollWidth);
    if (sw > w) overflow.push(`${name}@${w}:${sw}`);
    if ([320, 390, 768, 1024, 1440, 1920].includes(w)) await page.screenshot({ path: `${out}widths/${name}-${w}.jpg`, type: 'jpeg', quality: 78, fullPage: false });
    await ctx.close();
  }
}
// live top
{
  const { ctx, page } = await open('/live', 1440, 950);
  await png(page, 'live-testnet-desktop');
  await ctx.close();
}
await browser.close();
console.log('overflow:', overflow.length ? overflow.join(', ') : 'none');
