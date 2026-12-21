import {chromium} from 'playwright-core'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const d=fs.mkdtempSync('.local/zoom-')
fs.mkdirSync(d+'/Default')
fs.writeFileSync(d+'/Default/Preferences',JSON.stringify({partition:{default_zoom_level:{x:Math.log(2)/Math.log(1.2)}},profile:{default_content_setting_values:{}}}))
const c=await chromium.launchPersistentContext(d,{channel:'chrome',viewport:{width:1440,height:1000}})
try{
const p=await c.newPage()
await p.route('**/*',r=>{const u=new URL(r.request().url());return u.host==='clearzero.test'?r.fulfill({path:'public-demo/'+(u.pathname.slice(1)||'index.html')}):r.abort()})
for(const path of ['','#case','#live','funding.html','treasury.html']){
 await p.goto('https://clearzero.test/'+path)
 await p.waitForTimeout(500)
 const x=await p.evaluate(()=>[innerWidth,devicePixelRatio,document.documentElement.scrollWidth])
 console.log(path,x)
 assert(x[0]===720&&x[1]===2&&x[2]<=720)
}
}finally{await c.close()}