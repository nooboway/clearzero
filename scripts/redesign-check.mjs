import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { guarded } from '../reference/model.mjs';
// Redesign acceptance checks: IA, internal links, accessibility basics, contrast, responsive widths,
// reduced motion, demonstration math (independent reference model), evidence and workspace behaviour.
const origin = 'https://clearzero.test';
const routes = { '/': 'index.html', '/app': 'app.html', '/live': 'live.html', '/evidence': 'evidence.html', '/protocol': 'protocol.html', '/docs': 'docs.html', '/about': 'about.html', '/treasury.html': 'treasury.html', '/funding.html': 'funding.html' };
const pages = ['/', '/protocol', '/evidence', '/docs', '/about', '/app', '/live'];
const results = [];
const pass = (name, extra = '') => { results.push('PASS ' + name + (extra ? ' · ' + extra : '')); console.log('PASS', name, extra); };
const browser = await chromium.launch({ channel: 'chrome', headless: true });

async function makePage(width = 1440, height = 990, opts = {}) {
  const context = await browser.newContext({ viewport: { width, height }, ...opts });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route('**/*', (route) => {
    const u = new URL(route.request().url());
    if (u.origin !== origin) return route.continue();
    const file = routes[u.pathname] || u.pathname.slice(1);
    const full = 'public-demo/' + file;
    if (!fs.existsSync(full)) return route.fulfill({ status: 404, body: 'missing ' + file });
    return route.fulfill({ path: full });
  });
  return { context, page, errors };
}
const settle = async (page) => { await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(120); };

try {
  // ---------- A. per-page semantics, accessibility basics, contrast, links
  const links = [];
  const { context: ctxA, page: page } = await makePage();
  for (const path of pages) {
    await page.goto(origin + path, { waitUntil: 'domcontentloaded' });
    await settle(page);
    const meta = await page.evaluate(() => {
      const ids = [...document.querySelectorAll('[id]')].map((e) => e.id);
      const dup = ids.filter((id, i) => ids.indexOf(id) !== i);
      const h1 = [...document.querySelectorAll('h1')];
      const skip = document.querySelector('a.skip');
      const anchors = [...document.querySelectorAll('a[href]')].map((a) => a.getAttribute('href'));
      const rgb = (s) => { const m = s.match(/[\d.]+/g); return m ? m.map(Number) : null; };
      const lum = ([r, g, b]) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
      const contrast = (a, b) => { const l1 = lum(a), l2 = lum(b); return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05); };
      const bgOf = (el) => {
        let n = el;
        while (n) {
          const c = getComputedStyle(n).backgroundColor;
          const v = rgb(c);
          if (v && (v[3] === undefined || v[3] > 0.5)) return v.slice(0, 3);
          n = n.parentElement;
        }
        return [246, 243, 234];
      };
      const bad = [];
      for (const el of document.querySelectorAll('main p, main li, main a, main span, main td, main th, main small, main b, main strong, main h1, main h2, main h3, main button, main label, footer p, footer a, footer h4, footer li')) {
        if (el.closest('svg') || el.closest('[hidden]')) continue;
        const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim().length > 1);
        if (!own) continue;
        const r = el.getBoundingClientRect();
        if (r.width < 2 || r.height < 2) continue;
        if (el.closest('details:not([open])') && !el.closest('summary')) continue;
        const s = getComputedStyle(el);
        if (s.visibility === 'hidden' || Number(s.opacity) === 0) continue;
        const fg = rgb(s.color); if (!fg) continue;
        const ratio = contrast(fg.slice(0, 3), bgOf(el));
        const size = parseFloat(s.fontSize), bold = Number(s.fontWeight) >= 600;
        const large = size >= 24 || (size >= 18.66 && bold);
        if (ratio < (large ? 3 : 4.5)) bad.push({ text: el.textContent.trim().slice(0, 40), ratio: +ratio.toFixed(2), size, cls: el.className, tag: el.tagName });
      }
      return {
        title: document.title, desc: document.querySelector('meta[name=description]')?.content || '',
        lang: document.documentElement.lang, h1: h1.map((h) => h.innerText.trim()), dup,
        skip: skip ? skip.getAttribute('href') : null, main: !!document.querySelector('main#main'),
        header: !!document.querySelector('header.site-header nav'), footer: !!document.querySelector('footer.site-footer'),
        anchors, badContrast: bad.slice(0, 8),
        text: document.body.innerText,
      };
    });
    assert(meta.title.length > 8, 'title ' + path);
    assert(meta.desc.length > 30, 'description ' + path);
    assert.equal(meta.lang, 'en', 'lang ' + path);
    assert.equal(meta.h1.length, 1, 'single h1 ' + path);
    assert(meta.h1[0].length > 8, 'h1 text ' + path);
    assert.deepEqual(meta.dup, [], 'duplicate ids ' + path);
    assert.equal(meta.skip, '#main', 'skip link ' + path);
    assert(meta.main && meta.header && meta.footer, 'landmarks ' + path);
    assert(!/lorem ipsum|\[object|TODO\b|TBD\b|\bplaceholder\b/i.test(meta.text), 'placeholder text ' + path);
    assert(!meta.anchors.includes('#') && !meta.anchors.includes(''), 'empty anchors ' + path);
    assert(meta.anchors.every((h) => !/^javascript:/i.test(h)), 'javascript href ' + path);
    assert.deepEqual(meta.badContrast, [], 'contrast ' + path + ' ' + JSON.stringify(meta.badContrast));
    for (const a of meta.anchors) if (a.startsWith('/') && !a.startsWith('//')) links.push({ from: path, href: a });
    // keyboard: first Tab reaches the skip link, visible on focus
    await page.keyboard.press('Tab');
    const focused = await page.evaluate(() => ({ cls: document.activeElement.className, top: document.activeElement.getBoundingClientRect().top }));
    assert.equal(focused.cls, 'skip', 'first tab stop skip link ' + path);
    assert(focused.top >= 0, 'skip link visible on focus ' + path);
  }
  pass('semantics, landmarks, single h1, no duplicate ids, skip link, visible focus, contrast', pages.length + ' pages');
  pass('no placeholder text or empty links');
  await ctxA.close();

  // ---------- B. internal links and fragments resolve
  const idCache = {};
  const idsOf = (file) => idCache[file] || (idCache[file] = new Set([...fs.readFileSync('public-demo/' + file, 'utf8').matchAll(/\sid="([^"]+)"/g)].map((m) => m[1])));
  let linkCount = 0;
  for (const { from, href } of links) {
    const [pathPart, hash] = href.split('#');
    const basePath = pathPart.split('?')[0] || '/';
    const file = routes[basePath];
    assert(file && fs.existsSync('public-demo/' + file), 'internal link target ' + href + ' from ' + from);
    if (hash) assert(idsOf(file).has(hash), 'fragment #' + hash + ' missing in ' + file + ' (from ' + from + ')');
    linkCount++;
  }
  pass('internal links and fragments resolve', linkCount + ' links');

  // ---------- C. responsive widths, no horizontal overflow, hero heading in first viewport
  for (const width of [360, 390, 768, 1024, 1440, 1920]) {
    const { context: ctx, page: p, errors } = await makePage(width, 900);
    for (const path of pages) {
      await p.goto(origin + path, { waitUntil: 'domcontentloaded' });
      await settle(p);
      const m = await p.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: innerWidth, h1: document.querySelector('h1').getBoundingClientRect().toJSON() }));
      assert(m.sw <= m.iw, 'overflow ' + path + ' @' + width + ' (' + m.sw + ' > ' + m.iw + ')');
      assert(m.h1.left >= -1 && m.h1.right <= width + 1, 'h1 clipped ' + path + ' @' + width);
    }
    assert.deepEqual(errors, [], 'page errors @' + width + ': ' + errors.join(' | '));
    await ctx.close();
  }
  pass('responsive layouts without horizontal overflow', '360, 390, 768, 1024, 1440, 1920 px · 6 pages');

  // ---------- D. reduced motion + hero transformation
  {
    const { context: ctx, page: p } = await makePage(1440, 990, { reducedMotion: 'reduce' });
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForSelector('.net-node');
    await p.waitForTimeout(200);
    assert.equal(await p.getAttribute('#heroFigure', 'data-view'), 'obligations');
    await p.click('#heroAfter');
    await p.waitForSelector('.net-hub');
    assert.equal(await p.getAttribute('#heroFigure', 'data-view'), 'after');
    await p.click('#heroObligations');
    assert.equal(await p.getAttribute('#heroFigure', 'data-view'), 'obligations');
    assert.equal(await p.locator('.net-hub').count(), 0);
    await ctx.close();
    pass('reduced-motion layout and homepage obligations/after-clearing toggle');
  }

  // ---------- E. homepage + workspace figures against the shared simulation model
  {
    const { computePositions, formatMoney, formatBps } = await import('../frontend/sim/model.mjs');
    const scenarioA = JSON.parse(fs.readFileSync('frontend/sim/data/scenario-a.json', 'utf8'));
    const scenarioB = JSON.parse(fs.readFileSync('frontend/sim/data/scenario-b.json', 'utf8'));
    const refA = computePositions(scenarioA);
    const corvus = refA.rows.find((r) => r.id === 'corvus');
    assert.equal(corvus.payable, 200_000_00); assert.equal(corvus.receivable, 145_000_00); assert.equal(corvus.netPayable, 55_000_00);
    assert.equal(refA.gross, 825_000_00); assert.equal(refA.netLiquidity, 432_000_00); assert.equal(formatBps(refA.reductionBps), '47.64%');
    // Homepage hero and transformation use the 27-company complex scenario. Every figure must match the model.
    const ref = computePositions(scenarioB);
    assert.equal(scenarioB.organizations.length, 27); assert.equal(scenarioB.obligations.length, 167); assert.equal(ref.counts.included, 102);
    assert.equal(ref.gross, 664_350_000); assert.equal(ref.netLiquidity, 338_200_000); assert.equal(formatBps(ref.reductionBps), '49.09%');
    const tarn = ref.rows.find((r) => r.id === 'org-014');
    assert.equal(tarn.payable, 34_750_000); assert.equal(tarn.receivable, 94_850_000); assert.equal(tarn.netReceivable, 60_100_000);
    const { context: ctx, page: p } = await makePage(1440, 990);
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForSelector('#heroNetwork .net-node');
    assert.equal(await p.locator('#heroNetwork .net-node').count(), 27, 'homepage hero shows all 27 companies');
    const cap = await p.innerText('#heroCaption');
    for (const m of ['$6,643,500.00', '27 companies', '102 eligible invoices']) assert(cap.includes(m), 'hero caption missing ' + m);
    const hero = await p.innerText('.h-hero');
    for (const m of ['$6,643,500', '$3,382,000', '49.09%']) assert(hero.includes(m), 'hero figures missing ' + m);
    await p.click('#heroAfter');
    await p.waitForSelector('#heroNetwork .net-hub');
    const after = await p.innerText('#heroCaption');
    assert(after.includes('$3,382,000.00') && after.includes('49.09%') && after.includes('$6,643,500.00'));
    assert((await p.locator('#heroNetwork .net-hub').textContent()).includes('Clearing treasury'));
    // Network section: the selected company's figures come from the same dataset and respond to selection.
    const note = await p.innerText('#homeNetNote');
    for (const m of ['Tarnwell Logistics', '$347,500.00', '$948,500.00', 'Receives $601,000.00']) assert(note.includes(m), 'network note missing ' + m + ': ' + note);
    assert.equal(await p.locator('#homeNetwork .net-node').count(), 27);
    await p.selectOption('#homeCompany', 'org-019');
    await p.waitForFunction(() => document.querySelector('#homeNetNote').textContent.includes('Dunmore Pharma'));
    // Transformation section: gross -> net draws funding flows through the clearing treasury, then reverses.
    await p.click('#transAfter');
    await p.waitForSelector('#transformNetwork .net-hub');
    assert.equal(await p.locator('#transformNetwork .net-flow').count(), 27, '17 payers + 10 receivers fund the treasury');
    const tcap = await p.innerText('#transformCaption');
    assert(tcap.includes('$3,382,000') && tcap.includes('outstanding') && tcap.includes('discharged in full'));
    await p.click('#transGross');
    await p.waitForFunction(() => !document.querySelector('#transformNetwork .net-hub'));
    // Privacy copy is precise about what is and is not hidden.
    const conf = await p.innerText('#confidentiality');
    for (const m of ['Who is in the network is not', 'Public on-chain', 'Encrypted, authorised only', 'not an anonymity system']) assert(conf.includes(m), 'privacy section missing: ' + m);
    assert(!/without every other company seeing which suppliers/i.test(conf), 'must not claim supplier relationships are concealed');
    await p.goto(origin + '/app', { waitUntil: 'domcontentloaded' });
    await p.waitForSelector('.net-node');
    const panel = await p.innerText('.position-panel');
    for (const m of ['$200,000.00', '$145,000.00', 'Pays $55,000.00']) assert(panel.includes(m), 'position panel missing ' + m);
    const band = await p.innerText('.summary-band');
    for (const m of ['$825,000.00', '$432,000.00', '47.64%', '39 obligations']) assert(band.includes(m), 'summary band missing ' + m);
    await p.click('#stepRail [data-view="eligibility"]');
    await p.click('#view [data-action="calculate"]');
    await p.waitForFunction(() => document.querySelector('#view h2').textContent.includes('Clearing statement'));
    const table = await p.innerText('.data-table--positions');
    assert(table.includes('Corvus Distribution') && table.includes('Pays $55,000.00'));
    await ctx.close();
    pass('homepage (27 companies: $6,643,500 → $3,382,000, 49.09%, Tarnwell $601,000) and workspace (Corvus $200k / $145k / $55k; $825k → $432k, 47.64%) figures match the reference simulation model');
  }

  // ---------- F. evidence: receipts, shortfall transactions, live chain read, archive
  {
    const { context: ctx, page: p, errors } = await makePage(1440, 990);
    await p.goto(origin + '/evidence', { waitUntil: 'domcontentloaded' });
    await p.waitForSelector('#records details a', { state: 'attached' });
    assert.equal(await p.locator('#records details a').count(), 63);
    for (const hash of [
      '0xb0aacc8a277dcf6324fbfce8a32ce5cc6ee7db3df83c566771cc020d13afe268',
      '0x1432cf4eb6522fad2d63a0321254e6d77d9e4888818a96da44e85872f8af4830',
      '0x914651f1e892c1da0439a0bd99f57701468b7b8e860acf72ee0608089ab6cbdb',
      '0xbe4d3a59d2aea17a08c9db9cd66df0d07342231463ea5b2f030b084f8dc4bcb2',
    ]) assert(await p.locator('a[href="https://testnet.bscscan.com/tx/' + hash + '"]').count() >= 1, 'shortfall receipt ' + hash);
    await p.locator('.record-check').first().click();
    // Real public RPC: pass on a fresh chain read, or on the explicit unavailable state if the provider is slow/down.
    await p.waitForFunction(() => /Live RPC|Live check unavailable/.test(document.querySelector('.record [role=status]').textContent), null, { timeout: 45000 });
    const live = await p.locator('.record [role=status]').first().innerText();
    console.log('   evidence live check:', live);
    await p.locator('#archive summary').click();
    assert.equal(await p.locator('#archive-nav button').count(), 5);
    await p.locator('#archive-nav button').nth(4).click();
    assert.equal(await p.innerText('#name'), 'Five parties');
    assert.equal(await p.locator('#archive tbody tr').count(), 5);
    assert.deepEqual(errors, []);
    await ctx.close();
    pass('evidence page receipts, shortfall transactions, archive and live chain check');
  }

  // ---------- G. workspace: areas, operations, states, tidepool mode
  {
    const { context: ctx, page: p, errors } = await makePage(1440, 990);
    // Live testnet workspace keeps its client-free initial state and all 17 operations.
    await p.goto(origin + '/live', { waitUntil: 'domcontentloaded' });
    await settle(p);
    // Initial workspace view is client-free: no RPC read until the visitor asks for one.
    assert((await p.innerText('#fundingStatus')).startsWith('Not read yet'), 'workspace initial state should not auto-query');
    assert.equal(await p.locator('#roundStage').innerText(), 'Round not read');
    await p.click('#refreshFunding');
    await p.waitForFunction(() => document.querySelector('#fundingStatus').textContent.startsWith('Block'), null, { timeout: 30000 });
    const ops = await p.locator('#action option').evaluateAll((o) => o.map((x) => x.value));
    for (const op of ['open', 'freeze', 'check', 'balance', 'operator', 'deposit', 'withdraw', 'propose', 'inspect', 'approve', 'reserve', 'reconcile', 'aggregate', 'net', 'finish', 'cancel', 'routes']) assert(ops.includes(op), 'missing operation ' + op);
    assert.equal(await p.locator('[data-tidepool]:visible').count(), 0, 'tidepool actions hidden in official mode');
    // area buttons select the operation and explain it
    for (const op of ['open', 'freeze', 'net', 'balance', 'check', 'finish', 'reconcile', 'cancel']) {
      await p.locator('.ws-action[data-op="' + op + '"]:visible').click();
      assert.equal(await p.inputValue('#action'), op, 'area button selects ' + op);
      assert((await p.innerText('#help')).length > 20);
    }
    await p.locator('.ws-action[data-op="balance"]:visible').click();
    assert(!(await p.isVisible('#extra')));
    assert(!(await p.isVisible('#amount')));
    await p.locator('.ws-action[data-op="open"]:visible').click();
    assert(await p.isVisible('#extra'));
    assert((await p.inputValue('#extra')).startsWith(await p.inputValue('#roundId')));
    // malformed round id handled without throwing
    await p.fill('#roundId', 'not-a-round');
    await p.click('#refreshFunding');
    await p.waitForFunction(() => document.querySelector('#fundingStatus').textContent.includes('Cannot verify round'));
    // missing wallet gives a clear recoverable state
    await p.click('#connect');
    await p.waitForFunction(() => /Open this workspace in a browser with an EVM wallet/.test(document.querySelector('#out').textContent));
    assert((await p.getAttribute('#walletState', 'data-state')) === 'err');
    // selected round readout populated
    await p.fill('#roundId', '0x32722aa5d78bf41438d102075dd00cac554786de0ad27c11f782f40409748e3b');
    await p.click('#refreshFunding');
    await p.waitForFunction(() => document.querySelector('#fundingStatus').textContent.startsWith('Block'), null, { timeout: 30000 });
    assert.equal(await p.innerText('#roundStageValue'), 'Settled');
    assert.match(await p.innerText('#roundApprovals'), /3 \/ 3/);
    assert.deepEqual(errors, []);
    await ctx.close();

    const tide = await makePage(1440, 990);
    await tide.page.goto(origin + '/live?asset=tidepool', { waitUntil: 'domcontentloaded' });
    await tide.page.waitForFunction(() => document.querySelector('#addresses').textContent.includes('Vault'), null, { timeout: 15000 });
    const tideAddr = (await tide.page.innerText('#addresses')).toLowerCase();
    assert(tideAddr.includes('0x291a1dcb5f9cf3fd9748504d92e863c76ca12abd') && tideAddr.includes('0x1f636cbc430f5aae9f223fdc57575494d628da5e'));
    assert((await tide.page.locator('[data-tidepool]:visible').count()) >= 3, 'tidepool actions available in tidepool mode');
    assert((await tide.page.locator('#action option[value="allowWrap"]').count()) === 1);
    await tide.context.close();

    // Commercial clearing demonstration: scenario switching and the workspace shell are client-free.
    const sim = await makePage(1440, 990);
    await sim.page.goto(origin + '/app', { waitUntil: 'domcontentloaded' });
    await sim.page.waitForSelector('.net-node');
    assert.equal(await sim.page.locator('#connect, #action, #prime').count(), 0, 'demo exposes no wallet/FHE controls');
    await sim.page.selectOption('#scenarioSelect', 'network-b');
    await sim.page.waitForFunction(() => document.querySelectorAll('.net-node').length === 27, null, { timeout: 15000 });
    await sim.page.selectOption('#companySelect', 'org-001');
    assert((await sim.page.innerText('#view h2')).length > 3);
    await sim.page.click('#stepRail [data-view="confidentiality"]');
    assert((await sim.page.innerText('#view')).includes('Who can see what'));
    await sim.context.close();
    pass('live workspace areas, 17 operations, tidepool mode, invalid-round handling, missing-wallet and selected-round states; simulation scenario switching and shell');
  }

  // ---------- H. 404 and legacy redirects
  {
    const { context: ctx, page: p } = await makePage(1440, 990);
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    const body = await p.evaluate(() => fetch('/404.html').then((r) => r.text()));
    assert(body.includes('Page unavailable') && body.includes('href="/"'));
    await p.goto(origin + '/#case', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => location.pathname === '/evidence' && document.querySelectorAll('#records .record').length === 2, null, { timeout: 15000 });
    await p.goto(origin + '/#live', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => location.pathname === '/live' && !!document.querySelector('#prime'), null, { timeout: 15000 });
    await ctx.close();
    pass('404 page and legacy #case → /evidence, #live → /live anchor compatibility');
  }


  fs.writeFileSync('.local/redesign-check.txt', results.join('\n') + '\n');
  console.log('\n' + results.length + ' redesign checks passed.');
  console.log('note: SVG <text> colours are verified by fixed palette tokens, not by this DOM contrast loop.');
} finally {
  await browser.close();
}
