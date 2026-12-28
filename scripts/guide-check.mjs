import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';

const browser = await chromium.launch({channel:'chrome'});
const base = process.argv[2] || 'https://clearzero.test';
try {
  for (const width of [390, 320, 1440]) {
    const p = await browser.newPage({ viewport:{width, height:width===320?640:850}, reducedMotion:width===1440?'no-preference':'reduce',hasTouch:width<500 });
    p.setDefaultTimeout(8000);
    const errors = [];
    p.on('pageerror',e=>errors.push(e.message));
    await p.route('**/*',route=>{
      const u = new URL(route.request().url());
      if (u.origin !== base || route.request().method()!=='GET') {
        errors.push(u.origin);
        return route.abort();
      }
      if(process.argv[2])return route.continue();
      const file = u.pathname === '/' ? 'index.html' : u.pathname==='/app' ? 'app.html' : u.pathname.slice(1);
      return route.fulfill({path:'public-demo/'+file});
    });
    await p.clock.install();
    const click = s => width<500?p.tap(s):p.click(s);
    await p.goto(base+'/');
    await click('a[href="/app?guide=1"]');
    await p.waitForSelector('#guide[open]');
    const text = () => p.innerText('#guide');
    assert.match(await text(),/825,000/);
    const fits = async () => assert(await p.locator('#guide').evaluate(g=>g.scrollWidth<=g.clientWidth+1 && g.getBoundingClientRect().width<=innerWidth));
    await fits();
    if(width===1440){
      assert.equal(await p.innerText('#tourPlay'),'Pause');
      await p.clock.fastForward(11000);
      assert.match(await text(),/Step 2/);
      await click('#tourPlay');
    } else {
      assert.equal(await p.innerText('#tourPlay'),'Play');
      await click('#tourNext');
    }
    await p.clock.fastForward(12000);
    assert.match(await text(),/55,000/);
    await click('#tourPrivacy');
    assert.doesNotMatch(await text(),/\$/);
    assert.doesNotMatch(await p.locator('#guide').ariaSnapshot(),/\$/);
    await click('#tourPrivacy');
    await click('#tourNext');
    await fits();
    assert.match(await text(),/47.64%/);
    assert.match(await text(),/393,000/);
    await click('#tourBack');
    await click('#tourNext');
    await click('#tourNext');
    assert.match(await text(),/432,000/);
    await click('#tourNext');
    assert.match(await text(),/39 invoices settled/);
    await click('#tourExample summary');
    assert.equal(await p.locator('#tourExample details .tour-row').count(),10);
    await fits();
    await click('#tourPlay');
    assert.match(await text(),/Step 1/);
    await p.keyboard.press('Escape');
    await p.waitForFunction(()=>document.activeElement.id==='startGuide');
    await p.selectOption('#companySelect','halcyon');
    await click('#startGuide');
    await click('#tourPlay');
    for(let i=0;i<4;i++)await p.clock.fastForward(11000);
    assert.match(await text(),/Every dollar accounted/);
    await click('#tourNext');
    assert.equal(await p.inputValue('#companySelect'),'halcyon');
    assert.equal(await p.isVisible('#guide'),false);
    assert.deepEqual(errors,[]);
    console.log('PASS',width,'entry, timing, privacy, settlement, reconciliation, replay, workspace preservation');
    await p.close();
  }
} finally {await browser.close()}
