import {chromium} from 'playwright-core'
import fs from 'node:fs'
const dir='evidence/unvibe/'+process.argv[2]
fs.mkdirSync(dir,{recursive:true})
const b=await chromium.launch({channel:'chrome'})
try{
for(const w of [390,1440,768,720]){
const p=await b.newPage({viewport:{width:w,height:900},reducedMotion:'reduce'})
await p.route('**/*',r=>{const u=new URL(r.request().url());return u.host==='clearzero.test'?r.fulfill({path:'public-demo/'+(u.pathname.slice(1)||'index.html')}):r.abort()})
for(const [name,path] of Object.entries({demo:'',case:'#case',live:'#live',treasury:'treasury.html',funding:'funding.html'})){
 await p.goto('https://clearzero.test/'+path)
 await p.waitForTimeout(350)
 await p.evaluate(()=>document.fonts.ready)
 const result=await p.evaluate(()=>{
 const pairs=new Set()
 for(const el of document.querySelectorAll('body *')){
 if(!el.getClientRects().length||!Array.from(el.childNodes).some(n=>n.nodeType===3&&n.textContent.trim()))continue
 let x=el
 while(x&&getComputedStyle(x).backgroundColor==='rgba(0, 0, 0, 0)')x=x.parentElement
 const lum=s=>s.match(/\d+/g).slice(0,3).map(Number).map(v=>v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((a,v,i)=>a+v*[.2126,.7152,.0722][i],0)
 const fg=getComputedStyle(el).color,bg=x?getComputedStyle(x).backgroundColor:'rgb(255,255,255)'
 if(el.closest('svg'))continue
 const a=lum(fg),z=lum(bg)
 pairs.add([fg,bg,((Math.max(a,z)+.05)/(Math.min(a,z)+.05)).toFixed(2)].join('/'))
 }
 return {width:document.documentElement.scrollWidth,pairs:[...pairs]}
 })
 console.log(name,w,result.width,result.pairs.filter(x=>Number(x.split('/').pop())<4.5))
 fs.writeFileSync(dir+'/'+name+w+'.json',JSON.stringify(result))
 await p.screenshot({path:dir+'/'+name+w+'.png',fullPage:true})
}
await p.close()
}
}finally{await b.close()}