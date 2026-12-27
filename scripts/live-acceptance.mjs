import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const host = process.argv[2], base = host || 'https://clearzero.test';
const dest = process.argv[3];
if (dest) fs.mkdirSync(dest,{recursive:true});
const browser = await chromium.launch({channel:'chrome'});
try {
  const p = await browser.newPage({reducedMotion:'reduce',viewport:{width:390,height:844}});
  p.setDefaultTimeout(20000);
  const errors = [];
  p.on('pageerror', e => errors.push(e.message));
  if (!host) await p.route(base+'/**', r => {
    let file = new URL(r.request().url()).pathname.slice(1) || 'index';
    if (!file.includes('.')) file += '.html';
    return r.fulfill({path:'public-demo/'+file});
  });
  await p.addInitScript(() => {
    window.calls = [];
    window.events = {};
    window.ethereum = {
      on(name,fn){ window.events[name] = fn; },
      async request({method}) {
        calls.push(method);
        if (method === 'eth_chainId') return window.chain || '0x61';
        if (method === 'wallet_switchEthereumChain') throw Object.assign(Error('Declined'),{code:4001});
        if (method === 'eth_requestAccounts' || method === 'eth_accounts') return ['0x0000000000000000000000000000000000000001'];
        throw Error('Blocked wallet method');
      }
    };
  });
  for (const tide of [false,true]) {
    await p.goto(base+'/live'+(tide?'?asset=tidepool':''));
    await p.waitForSelector('#action option',{state:'attached'});
    const ops = await p.locator('#action option').evaluateAll(list=>list.map(o=>o.value));
    assert.equal(ops.length,tide?19:17);
    for (const op of ops) {
      await p.selectOption('#action',op);
      assert.ok(await p.innerText('#help'));
      assert.equal(await p.isVisible('#amount'),['deposit','withdraw','reserve','propose','wrap','allowWrap'].includes(op));
      assert.equal(await p.isVisible('#extra'),!['balance','operator','deposit','withdraw','wrap','allowWrap'].includes(op));
      await p.click('#submit');
      assert.match(await p.innerText('#out'),/Connect a wallet/);
    }
    assert.deepEqual(await p.evaluate(()=>calls),[]);
    console.log('Disconnected, no requests',ops.join(', '));
    if (!tide) {
      await p.click('#refreshFunding');
      await p.waitForFunction(()=>document.querySelectorAll('#roundData details').length===4);
      assert.equal(await p.innerText('#roundStageValue'),'Settled');
      assert.equal(await p.locator('#roundData summary').filter({hasText:'Approved'}).count(),3);
      await p.locator('#roundData summary').first().click();
      await p.locator('#roundData summary').nth(1).click();
      if(dest) await p.locator('#overview').screenshot({path:dest+'/inspection.png'});
      await p.fill('#roundId','invalid');
      assert.equal(await p.locator('#roundData details').count(),0);
      await p.click('#restore');
      await p.click('#refreshFunding');
      await p.waitForFunction(()=>document.querySelector('#roundStageValue').textContent==='Settled');
      console.log('Public read, inspect, clear and recover',await p.innerText('#fundingStatus'));
    }
    await p.evaluate(()=>window.chain='0x1');
    await p.click('#connect');
    await p.waitForSelector('#connect:enabled');
    assert.match(await p.innerText('#out'),/declined/);
    await p.evaluate(()=>window.chain='0x61');
    await p.click('#connect');
    await p.waitForSelector('#connect:enabled');
    assert.match(await p.innerText('#connect'),/Disconnect/);
    await p.selectOption('#action','deposit');
    await p.fill('#amount','9.42');
    await p.evaluate(()=>events.accountsChanged([]));
    assert.equal(await p.inputValue('#amount'),'');
    assert.equal(await p.innerText('#connect'),'Connect wallet');
    assert.ok((await p.evaluate(()=>calls)).every(m=>['eth_chainId','wallet_switchEthereumChain','eth_requestAccounts','eth_accounts'].includes(m)));
    console.log('Mock switch rejection, reconnect, account invalidation passed');
  }
  await p.goto(base+'/app');
  await p.press('.relationship-picker summary','Enter');
  await p.waitForSelector('#edgeTo option',{state:'attached'});
  for (const selector of ['#edgeFrom', '#edgeTo']) {
    const colors = await p.locator(selector).evaluate(el => {
      const style = getComputedStyle(el);
      return [style.color, style.backgroundColor];
    });
    assert.deepEqual(colors, ['rgb(11, 31, 24)', 'rgb(255, 253, 247)'], 'Readable picker colors');
  }
  await p.press('[data-action=inspect-pair]','Enter');
  assert.ok(await p.isVisible('.relation-head h3:focus'));
  await p.press('[data-action=close-relation]','Enter');
  assert.ok(await p.isVisible('.relationship-picker summary:focus'));
  for(const [hash,target] of [['case','evidence'],['live','live']]){
    await p.goto(base+'/#'+hash);
    await p.waitForURL(u=>u.pathname==='/'+target);
  }
  assert.deepEqual(errors,[]);
  console.log('Keyboard relationship inspector, focus return and legacy redirects passed');
} finally { await browser.close(); }
