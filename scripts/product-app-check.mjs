import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import fs from 'node:fs';
// End-to-end product interaction check for the commercial clearing demonstration (/app) and live boundary (/live).
// Runs entirely against the local static build via a route harness; external hosts are blocked and must never be contacted by /app.
const origin = 'https://clearzero.test';
const release = JSON.parse(fs.readFileSync('public-demo/release.json'));
const routes = { '/': 'index.html', '/app': 'app.html', '/live': 'live.html', '/evidence': 'evidence.html', '/protocol': 'protocol.html', '/docs': 'docs.html', '/about': 'about.html' };
const outDir = process.argv[2] || 'evidence/product-sprint/screenshots/app';
const liveReads = process.argv.includes('--live-reads');
fs.mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true });

async function makePage(width = 1440, height = 950) {
  const ctx = await browser.newContext({ viewport: { width, height } });
  const page = await ctx.newPage();
  const errors = [];
  const external = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text().slice(0, 160)); });
  await page.route('**/*', (route) => {
    const u = new URL(route.request().url());
    if (u.origin !== origin) { external.push(u.host); return liveReads ? route.continue() : route.abort(); }
    const file = routes[u.pathname] || u.pathname.slice(1);
    if (!Object.hasOwn(release.files, file)) return route.fulfill({ status: 404, path: 'public-demo/404.html' });
    return route.fulfill({ path: 'public-demo/' + file });
  });
  return { ctx, page, errors, external };
}
const txt = async (page, sel) => (await page.locator(sel).first().evaluate((el) => el.innerText ?? el.textContent ?? '')).replace(/\s+/g, ' ').trim();
const shot = async (page, name, full = false) => { await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(150); await page.screenshot({ path: `${outDir}/${name}.png`, fullPage: full }); };
const waitH2 = async (page, text) => page.waitForFunction((t) => document.querySelector('#view h2')?.textContent.includes(t), text, { timeout: 15000 });

try {
  // --------------------------------------------------------------- desktop: scenario A lifecycle
  const { ctx, page, errors, external } = await makePage();
  await page.goto(origin + '/app', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.net-node');
  await waitH2(page, 'Corvus Distribution');
  assert.equal(await page.locator('.net-node').count(), 10);
  assert.equal(await page.locator('.net-edge').count(), 37, '39 obligations aggregate into 37 directed relationships');
  assert((await txt(page, '.position-panel')).includes('Payables $200,000.00'), 'Corvus payables');
  assert((await txt(page, '.position-panel')).includes('Receivables $145,000.00'), 'Corvus receivables');
  assert((await txt(page, '.position-panel')).includes('Pays $55,000.00'), 'Corvus net position');
  const sum = await txt(page, '.summary-band');
  assert(sum.includes('Gross eligible obligations $825,000.00') && sum.includes('Net liquidity required $432,000.00') && sum.includes('Liquidity reduction 47.64%'), 'network totals: ' + sum);
  assert((await txt(page, '.mode-bar')).includes('Demonstration mode'));
  const appResources = await page.evaluate(() => performance.getEntriesByType('resource').map((r) => r.name.split('/').pop()));
  assert(!appResources.some((n) => /chain-|crypto-|tfhe|kms|viem/.test(n)), 'demo must not load chain/FHE chunks');
  await shot(page, '01-app-entry-desktop', false);

  // company perspective switch through the select and by clicking a network node
  await page.selectOption('#companySelect', 'halcyon');
  await waitH2(page, 'Halcyon Therapeutics');
  assert((await txt(page, '.position-panel')).includes('Halcyon Therapeutics'));
  await page.locator('.net-node[data-org="corvus"]').click();
  await waitH2(page, 'Corvus Distribution');

  // focus + after-clearing transformation
  await page.click('[data-action="focus"][data-value="company"]');
  assert(await page.locator('.net-node--dim').count() > 0, 'non-neighbours dim in company focus');
  await shot(page, '02-app-company-focus-desktop', false);
  await page.click('[data-action="net-mode"][data-value="after"]');
  await page.waitForSelector('.net-hub');
  assert((await page.locator('.net-flow').count()) >= 2, 'net flows to/from clearing treasury');
  assert((await txt(page, '.net-hub')).includes('Clearing treasury'));
  await shot(page, '03-app-after-clearing-desktop', false);
  await page.click('[data-action="net-mode"][data-value="obligations"]');

  // edge/relationship inspection
  await page.click('[data-action="focus"][data-value="all"]');
  await page.locator('.net-edge-hit').first().dispatchEvent('click');
  await page.waitForSelector('.relation-card');
  assert((await txt(page, '.relation-card')).includes('obligation'));
  await page.click('[data-action="close-relation"]');

  // obligations ledger: filters, search, add, edit, remove -> totals change -> reset restores
  await page.click('#stepRail [data-view="obligations"]');
  await waitH2(page, 'Obligations ledger');
  assert.equal(await page.locator('[data-ob-row]').count(), 15, 'paginated ledger shows 15 rows');
  await page.click('[data-action="ob-filter"][data-value="payables"]');
  assert((await txt(page, '.pager')).includes('6 obligations'), 'Corvus has 6 payables');
  await page.click('[data-action="ob-filter"][data-value="all"]');
  await page.fill('#obSearch', 'INV-1001');
  await page.waitForFunction(() => document.querySelectorAll('[data-ob-row]').length === 1);
  assert((await txt(page, '[data-ob-row]')).includes('Q4 cardiovascular shipment'));
  await page.fill('#obSearch', '');
  await page.waitForFunction(() => document.querySelectorAll('[data-ob-row]').length === 15);

  // add an obligation: Corvus owes Lumen 5,000 -> payable rises and gross rises
  await page.click('[data-action="add-ob"]');
  await page.waitForSelector('#obDialog[open]');
  const newId = (await page.inputValue('#obId')).trim();
  assert.match(newId, /^INV-\d+$/);
  await page.fill('#obAmount', '5000');
  await page.selectOption('#obDebtor', 'corvus');
  await page.selectOption('#obCreditor', 'lumen');
  await page.fill('#obIssue', '2026-12-01');
  await page.fill('#obDue', '2026-12-20');
  await page.fill('#obDescription', 'Extra laboratory testing');
  await page.click('#obSave');
  await page.waitForFunction(() => !document.querySelector('#obDialog').open);
  await page.waitForFunction(() => document.querySelector('#status').textContent.includes('Added INV-'));
  await page.click('#stepRail [data-view="network"]');
  await waitH2(page, 'Corvus Distribution');
  assert((await txt(page, '.position-panel')).includes('Payables $205,000.00'), 'payables updated after adding obligation');
  const pAfter = await txt(page, '.position-panel');
  assert(pAfter.includes('Pays $60,000.00'), 'net position updated after adding obligation');
  // validation: invalid amount keeps dialog open with an error
  await page.click('#stepRail [data-view="obligations"]');
  await page.click('[data-action="add-ob"]');
  await page.fill('#obAmount', 'abc');
  await page.click('#obSave');
  assert((await txt(page, '#obErrors')).length > 10, 'inline validation error shown');
  await page.click('#obCancel');
  // edit the added obligation amount to 7,500
  await page.fill('#obSearch', newId);
  await page.waitForFunction(() => document.querySelectorAll('[data-ob-row]').length === 1);
  await page.click('[data-action="edit-ob"]');
  await page.waitForSelector('#obDialog[open]');
  await page.fill('#obAmount', '7500.50');
  await page.click('#obSave');
  await page.waitForFunction(() => !document.querySelector('#obDialog').open);
  await page.fill('#obSearch', '');
  await page.waitForFunction(() => document.querySelectorAll('[data-ob-row]').length === 15);
  await page.fill('#obSearch', newId);
  await page.waitForFunction(() => document.querySelectorAll('[data-ob-row]').length === 1);
  assert((await txt(page, '[data-ob-row]')).includes('$7,500.50'), 'edited amount with cents shown exactly');
  await page.click('[data-action="edit-ob"]');
  page.once('dialog', (d) => d.accept());
  await page.click('#obDelete');
  await page.waitForFunction(() => !document.querySelector('#obDialog').open);
  await page.fill('#obSearch', '');
  await page.waitForFunction(() => document.querySelectorAll('[data-ob-row]').length === 15);

  // counterparties + confidentiality lens
  await page.click('#stepRail [data-view="counterparties"]');
  await waitH2(page, 'Counterparties');
  const cps = await page.locator('.data-table tbody tr').count();
  assert.equal(cps, 7, 'Corvus has 7 unique counterparties');
  assert((await txt(page, '.data-table')).includes('Halcyon Therapeutics'));
  await shot(page, '04-app-counterparties-desktop', false);
  await page.selectOption('#lensSelect', 'public');
  await page.click('#stepRail [data-view="network"]');
  await waitH2(page, 'Corvus Distribution');
  assert((await txt(page, '.position-panel')).includes('Payables Confidential'), 'public lens hides amounts');
  const pubBand = await txt(page, '.summary-band');
  assert(pubBand.includes('Confidential'), 'public lens hides network totals');
  assert(!pubBand.includes('47.64%') && !pubBand.includes('$825,000') && !pubBand.includes('$393,000'), 'public lens must not leak reduction or aggregate totals: ' + pubBand);
  assert(await page.locator('.net-pill').count() === 0, 'public lens renders no amount labels');
  // The public-observer lens must not leak net-payer status or read as placeholder copy.
  const pubPanel = await txt(page, '.position-panel');
  assert(!/net payer|net receiver|Pays \$|Receives \$|Pays Confidential|Receives Confidential|Confidential required/.test(pubPanel), 'public lens does not reveal payer status or awkward Confidential strings: ' + pubPanel);
  assert(pubPanel.includes('Withheld in this lens'), 'public lens states the net position is withheld');
  assert(pubPanel.includes('Amounts and net positions are hidden in this lens'), 'public lens explains withheld values');
  const pubOptions = await page.locator('#companySelect option').allTextContents();
  assert(pubOptions.every((t) => !/net payer|net receiver|balanced/.test(t)), 'public lens picker hides payer/receiver status');
  assert((await txt(page, '#appLede')).includes('public observer'), 'lede explains the public-observer view');
  const widths = await page.locator('.net-edge').evaluateAll((els) => [...new Set(els.map((e) => e.getAttribute('stroke-width')))]);
  assert.equal(widths.length, 1, 'public lens uses a single edge width so relative amounts cannot be inferred');
  await shot(page, '05-app-public-lens-desktop', false);
  await page.selectOption('#lensSelect', 'company');
  assert((await txt(page, '.position-panel')).includes('Payables $200,000.00'), 'company lens shows own amounts');
  await page.click('#stepRail [data-view="positions"]');
  await page.click('[data-action="calculate"]').catch(() => {});
  // positions view was locked until calculation? the calculate button lives in the empty state
  await waitH2(page, 'Clearing statement');
  await shot(page, '06-app-positions-company-lens-desktop', false);
  assert((await txt(page, '.data-table--positions')).includes('Confidential'), 'other companies masked in company lens');
  assert.equal(await page.locator('.compare-bars').count(), 0, 'aggregate bar chart hidden outside educator lens');
  await page.selectOption('#lensSelect', 'educator');
  await page.click('#stepRail [data-view="confidentiality"]');
  const confText = await txt(page, '#view');
  for (const h of ['Live · public observer', 'Live · another participant', 'Live · your company', 'This simulation · educator view']) assert(confText.includes(h), 'confidentiality column heading: ' + h);
  assert(!confText.includes('Visible in this simulation'), 'old mislabelled live-protocol cells removed');
  assert(confText.includes('first three data columns describe the live on-chain protocol'), 'confidentiality table note present');

  // reset to a clean state, then run the lifecycle with the primary buttons
  await page.click('#resetBtn');
  await waitH2(page, 'Corvus Distribution');
  assert((await txt(page, '.summary-band')).includes('$825,000.00'));
  await page.click('#view .position-panel [data-go="eligibility"]');
  await waitH2(page, 'Which obligations can enter');
  assert((await txt(page, '.summary-band')).includes('39 obligations'));
  await shot(page, '07-app-eligibility-desktop', false);
  await page.click('#view [data-action="calculate"]');
  await waitH2(page, 'Clearing statement');
  const posSum = await txt(page, '.summary-band');
  assert(posSum.includes('Gross eligible obligations $825,000.00') && posSum.includes('Net liquidity required $432,000.00') && posSum.includes('47.64%'));
  await shot(page, '08-app-positions-desktop', true);
  await page.click('#view [data-go="treasury"]');
  await waitH2(page, 'Can every net payer');
  assert((await txt(page, '.summary-band')).includes('Fully funded'));
  await page.click('#view [data-go="settlement"]');
  await waitH2(page, 'Settle the clearing round');
  assert(await page.locator('[data-action="settle"]').isEnabled(), 'settle enabled when calculated and funded');
  const railReady = await page.locator('.step-rail__group').first().locator('.step-btn__state').allTextContents();
  assert.deepEqual(railReady, ['Complete', 'Complete', 'Complete', 'Ready to fund', 'Pending', 'Pending'], 'rail shows treasury ready but settlement and reconciliation pending before settlement: ' + railReady.join(', '));
  await shot(page, '09-app-settlement-ready-desktop', false);
  await page.click('[data-action="settle"]');
  await waitH2(page, 'Reconciliation');
  const recSum = await txt(page, '.summary-band');
  assert(recSum.includes('Settled in this window $825,000.00') && recSum.includes('39 obligations') && recSum.includes('Outstanding $0.00'), 'reconciliation totals: ' + recSum);
  assert((await txt(page, '#view')).includes('SET-W-2026-12-31'), 'settlement record id uses the consistent window id');
  assert.deepEqual(await page.locator('.step-rail__group').first().locator('.step-btn__state').allTextContents(), ['Complete', 'Complete', 'Complete', 'Complete', 'Complete', 'Complete'], 'after settlement all steps report a completed condition');
  await shot(page, '10-app-reconciliation-desktop', true);
  // obligations are locked after settlement
  await page.click('#stepRail [data-view="obligations"]');
  await page.click('[data-action="ob-filter"][data-value="settled"]');
  assert((await txt(page, '.pager')).includes('39 obligations'), '39 settled obligations');
  await page.locator('[data-action="edit-ob"]').first().click();
  await page.waitForSelector('#obDialog[open]');
  assert(await page.locator('#obSave').isHidden(), 'settled obligation locked');
  await page.click('#obClose');
  // next window: settled obligations stay settled; open network view shows no outstanding for A
  await page.click('#stepRail [data-view="reconciliation"]');
  await page.click('[data-action="next-window"]');
  await waitH2(page, 'Corvus Distribution');
  assert((await txt(page, '#windowMeta')).includes('cut-off 7 Jan 2027'));
  assert((await txt(page, '.summary-band')).includes('$0.00'), 'no eligible obligations remain in the next window for scenario A');
  assert.deepEqual(errors, [], 'page errors: ' + errors.join(' | '));
  assert.equal(external.length, 0, 'simulation must not contact external hosts: ' + external.join(','));
  await ctx.close();
  console.log('PASS scenario A lifecycle, company perspective, network modes, relationship inspection, ledger add/edit/remove/validation, confidentiality lens, settle, lock, next window');

  // --------------------------------------------------------------- scenario C: shortfall -> fund -> settle
  {
    const { ctx, page, errors } = await makePage();
    await page.goto(origin + '/app', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('.net-node');
    await page.selectOption('#scenarioSelect', 'network-c');
    await page.waitForFunction(() => document.querySelector('#windowMeta').textContent.length > 5 && document.querySelector('.net-node'));
    await shot(page, '11-shortfall-network-desktop', false);
    await page.click('#stepRail [data-view="eligibility"]');
    await page.click('#view [data-action="calculate"]');
    await waitH2(page, 'Clearing statement');
    await page.click('#view [data-go="treasury"]');
    await waitH2(page, 'Can every net payer');
    const before = await txt(page, '.summary-band');
    assert(before.includes('$33,000.00'), 'shortfall is $33,000: ' + before);
    const callout = await txt(page, '.short-callout');
    assert(callout.includes('Shortfall to resolve') && callout.includes('$25,000.00') && callout.includes('$8,000.00'), 'shortfall callout names the short payers and amounts: ' + callout);
    assert.equal(await page.locator('[data-action="fund"]').count(), 2, 'two short payers');
    await shot(page, '12-shortfall-treasury-desktop', true);
    // settlement is blocked while shortfall exists
    await page.click('#stepRail [data-view="settlement"]');
    await waitH2(page, 'Settle the clearing round');
    assert(await page.locator('[data-action="settle"]').isDisabled(), 'settle disabled during shortfall');
    assert((await txt(page, '#view')).includes('Settlement is blocked'));
    // invalid funding amount shows an inline error
    await page.click('#stepRail [data-view="treasury"]');
    const firstInput = page.locator('[data-fund-input]').first();
    const secondInput = page.locator('[data-fund-input]').nth(1);
    const firstId = await firstInput.getAttribute('data-fund-input');
    const secondId = await secondInput.getAttribute('data-fund-input');
    const firstVal = await firstInput.inputValue();
    const secondVal = await secondInput.inputValue();
    await firstInput.fill('abc');
    await page.click(`[data-action="fund"][data-org="${firstId}"]`);
    assert((await txt(page, '#status')).includes('Enter a positive simulated funding amount'));
    assert.equal(await page.locator(`[data-fund-input="${firstId}"]`).getAttribute('aria-invalid'), 'true');
    await page.fill(`[data-fund-input="${firstId}"]`, firstVal);
    await page.click(`[data-action="fund"][data-org="${firstId}"]`);
    await page.waitForFunction(() => document.querySelectorAll('[data-action="fund"]').length === 1);
    await page.fill(`[data-fund-input="${secondId}"]`, secondVal);
    await page.click(`[data-action="fund"][data-org="${secondId}"]`);
    await page.waitForFunction(() => document.querySelectorAll('[data-action="fund"]').length === 0);
    assert((await txt(page, '.summary-band')).includes('Fully funded'));
    await page.click('#view [data-go="settlement"]');
    await waitH2(page, 'Settle the clearing round');
    await page.click('[data-action="settle"]');
    await waitH2(page, 'Reconciliation');
    const rec = await txt(page, '.summary-band');
    assert(rec.includes('Settled in this window') && !rec.includes('Settled in this window $0.00'));
    assert.deepEqual(errors, []);
    console.log('PASS scenario C shortfall blocks settlement, invalid funding rejected, two fundings unlock and settle');
    await ctx.close();
  }

  // --------------------------------------------------------------- scenario D: partial eligibility + next window
  {
    const { ctx, page, errors } = await makePage();
    await page.goto(origin + '/app', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('.net-node');
    await page.selectOption('#scenarioSelect', 'network-d');
    await page.waitForFunction(() => document.querySelectorAll('.net-node').length === 10);
    await page.click('#stepRail [data-view="eligibility"]');
    await waitH2(page, 'Which obligations can enter');
    const eligText = await txt(page, '#view');
    for (const word of ['Disputed', 'Pending approval', 'Not yet due', 'Ring-fenced']) assert(eligText.includes(word), 'exclusion reason visible: ' + word);
    await shot(page, '13-partial-eligibility-desktop', true);
    const beforeExcluded = Number((await page.locator('.reason-grid .reason').first().locator('strong').innerText()).trim());
    await page.click('#view [data-action="calculate"]');
    await waitH2(page, 'Clearing statement');
    await page.click('#view [data-go="treasury"]');
    await page.click('#view [data-go="settlement"]');
    await page.click('[data-action="settle"]');
    await waitH2(page, 'Reconciliation');
    const r1 = await txt(page, '.summary-band');
    assert(!r1.includes('Outstanding $0.00'), 'scenario D leaves outstanding obligations after settlement');
    await page.click('[data-action="next-window"]');
    await waitH2(page, 'Corvus') .catch(() => {});
    await page.click('#stepRail [data-view="eligibility"]');
    await waitH2(page, 'Which obligations can enter');
    const after = await txt(page, '#view');
    assert(after.includes('Included in this window'), 'next window has eligible obligations from previously future-dated items');
    assert((await txt(page, '#windowMeta')).includes('cut-off 7 Jan 2027'));
    assert.deepEqual(errors, []);
    console.log('PASS scenario D partial eligibility reasons, outstanding after settlement, next window re-eligibility');
    await ctx.close();
  }

  // --------------------------------------------------------------- scenario B (27 companies) + stress (100)
  {
    const { ctx, page, errors } = await makePage();
    await page.goto(origin + '/app', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('.net-node');
    await page.selectOption('#scenarioSelect', 'network-b');
    await page.waitForFunction(() => document.querySelectorAll('.net-node').length === 27, null, { timeout: 15000 });
    assert((await txt(page, '#windowMeta')).length > 5);
    await shot(page, '14-complex-network-desktop', false);
    // lifecycle on the complex network
    await page.click('#stepRail [data-view="eligibility"]');
    await page.click('#view [data-action="calculate"]');
    await waitH2(page, 'Clearing statement');
    await page.click('#view [data-go="treasury"]');
    await waitH2(page, 'Can every net payer');
    // top up any shortfall automatically via the exact amounts so the complex scenario can settle
    let guard = 0;
    while (await page.locator('[data-action="fund"]').count() && guard++ < 40) {
      const inp = page.locator('[data-fund-input]').first();
      const id = await inp.getAttribute('data-fund-input');
      await page.click(`[data-action="fund"][data-org="${id}"]`);
      await page.waitForTimeout(40);
    }
    await page.click('#view [data-go="settlement"]');
    await page.click('[data-action="settle"]');
    await waitH2(page, 'Reconciliation');
    assert((await txt(page, '.summary-band')).includes('Settled in this window'));
    assert.deepEqual(errors, []);
    await ctx.close();

    const st = await makePage();
    await st.page.goto(origin + '/app', { waitUntil: 'domcontentloaded' });
    await st.page.waitForSelector('.net-node');
    const t0 = Date.now();
    await st.page.selectOption('#scenarioSelect', 'stress');
    await st.page.waitForFunction(() => document.querySelectorAll('.net-node').length === 100, null, { timeout: 30000 });
    const loadMs = Date.now() - t0;
    assert.equal(await st.page.locator('.net-svg--stress').count(), 1);
    assert((await txt(st.page, '#view')).includes('100 companies') || (await txt(st.page, '.net-note')).includes('100 companies'));
    await shot(st.page, '15-stress-network-desktop', false);
    await st.page.click('#stepRail [data-view="obligations"]');
    await waitH2(st.page, 'Obligations ledger');
    assert.equal(await st.page.locator('[data-ob-row]').count(), 15, 'stress ledger paginated to 15 rows');
    assert((await txt(st.page, '.pager')).includes('1022 obligations'));
    await st.page.click('#stepRail [data-view="positions"]');
    await st.page.click('#view [data-action="calculate"]');
    await waitH2(st.page, 'Clearing statement');
    const s = await txt(st.page, '.summary-band');
    assert(s.includes('Gross eligible obligations $42,650,000.00'), 'stress gross: ' + s);
    assert(s.includes('$17,333,500.00'), 'stress net');
    assert(s.includes('59.36%'), 'stress reduction');
    assert.deepEqual(st.errors, []);
    console.log('PASS scenarios B (27 companies, 167 obligations, full settle) and stress (100 companies, 1,022 obligations; render+compute in ' + loadMs + ' ms)');
    await st.ctx.close();
  }

  // --------------------------------------------------------------- custom network: generate, add, reset
  {
    const { ctx, page, errors } = await makePage();
    await page.goto(origin + '/app', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('.net-node');
    await page.selectOption('#scenarioSelect', 'custom');
    await page.waitForFunction(() => document.querySelectorAll('.net-node').length === 6);
    await page.click('#stepRail [data-view="obligations"]');
    await waitH2(page, 'Obligations ledger');
    await page.fill('#genOrgs', '8');
    await page.fill('#genObl', '24');
    await page.fill('#genSeed', '123');
    await page.click('.gen-form button[type="submit"]');
    await page.waitForFunction(() => document.querySelectorAll('#companySelect option').length === 8, null, { timeout: 15000 });
    assert((await txt(page, '#status')).includes('seed 123'));
    await page.click('#stepRail [data-view="network"]');
    await page.waitForFunction(() => document.querySelectorAll('.net-node').length === 8, null, { timeout: 15000 });
    await page.selectOption('#companySelect', { index: 1 });
    await shot(page, '16-custom-network-desktop', false);
    assert.deepEqual(errors, []);
    console.log('PASS custom network generation (8 companies, seed 123) and editing controls');
    await ctx.close();
  }

  // --------------------------------------------------------------- mobile + narrow screenshots and overflow
  for (const width of [390, 320, 768, 1024, 1920]) {
    const { ctx, page, errors, external } = await makePage(width, 860);
    await page.goto(origin + '/app', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('.net-node');
    await page.evaluate(() => document.fonts.ready);
    const sw = await page.evaluate(() => document.documentElement.scrollWidth);
    assert(sw <= width, `overflow at ${width}: ${sw}`);
    if ([390, 320, 768, 1920].includes(width)) await shot(page, `17-app-entry-${width}`);
    await page.click('[data-action="net-mode"][data-value="after"]');
    await page.waitForSelector('.net-hub');
    if (width === 390) await shot(page, '18-app-after-clearing-390', true);
    const sw2 = await page.evaluate(() => document.documentElement.scrollWidth);
    assert(sw2 <= width, `overflow after-clearing at ${width}: ${sw2}`);
    if (width === 390) {
      // mobile: network canvas scrolls within its card, and tables are usable via counterparties view
      const mobileNet = await page.evaluate(() => { const c = document.querySelector('.net-canvas'); const s = c.querySelector('.net-svg'); const r = s.getBoundingClientRect(); return { fits: c.scrollWidth <= c.clientWidth + 1, svgW: Math.round(r.width), canvasW: c.clientWidth, tall: r.height > r.width, nodes: c.querySelectorAll('.net-node').length }; });
      assert(mobileNet.fits && mobileNet.svgW <= mobileNet.canvasW + 1, 'mobile network fits its stage without horizontal scrolling: ' + JSON.stringify(mobileNet));
      assert(mobileNet.nodes === 10 && mobileNet.tall, 'mobile network is a complete, taller composition: ' + JSON.stringify(mobileNet));
      await page.click('#stepRail [data-view="counterparties"]');
      await waitH2(page, 'Counterparties');
      assert(await page.locator('.table-scroll').first().evaluate((el) => el.scrollWidth > el.clientWidth), 'counterparties table scrolls inside its region');
    }
    assert.deepEqual(errors, [], `errors at ${width}`);
    assert.equal(external.length, 0, `no external requests at ${width}`);
    await ctx.close();
  }
  console.log('PASS responsive layouts 320/390/768/1024/1920 with no page overflow; mobile network scrolls within its card');

  // --------------------------------------------------------------- live mode boundary
  {
    const { ctx, page, errors } = await makePage(1440, 950);
    await page.goto(origin + '/live', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#addresses');
    const body = await txt(page, '#main');
    assert(body.includes('Live testnet clearing'));
    assert(!body.includes('Corvus Distribution') && !body.includes('Simulated commercial network'));
    assert((await txt(page, '.live-mode-bar')).includes('not the simulation'));
    assert((await txt(page, '#addresses')).toLowerCase().includes('0xf6de803c23e7ffc563dca42bf389cf573a6758cd'));
    assert((await txt(page, '#addresses')).toLowerCase().includes('0xbd875fbc6048461f703691793049da082cef9e78'));
    assert((await txt(page, '#fundingStatus')).startsWith('Not read yet'));
    assert.equal(await page.locator('#connect button, #connect').count() >= 1, true);
    await page.click('#stepRail, body').catch(() => {});
    assert(!(await page.locator('.step-rail').count()), 'no simulation rail on live page');
    await shot(page, '19-live-testnet-mode-desktop', false);
    await page.goto(origin + '/app', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('.net-node');
    assert.equal(await page.locator('#connect, #action, #prime').count(), 0, 'no wallet or FHE controls in the demonstration');
    assert.deepEqual(errors, []);
    console.log('PASS simulation/live boundary: /live keeps live workspace only, /app has no wallet or FHE controls');
    await ctx.close();
  }

  console.log('\nAll product-app checks passed. Screenshots: ' + outDir);
} finally {
  await browser.close();
}
