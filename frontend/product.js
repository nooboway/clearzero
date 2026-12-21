import {guarded} from '../reference/model.mjs'
import staging from '../evidence/fhe-delivery/receipts.json'
import preview from '../evidence/engineering-optimization/rc2/receipts.json'
import {guarded as pairs} from './guard.mjs'
const $=s=>document.querySelector(s)
const names=['A','B','C'], defaults=[100,90,80]
const fmt=n=>Number(n).toLocaleString('en-US')
const points=[[280,54],[444,228],[116,228]]
const money=d=>d>0n?'Receives '+fmt(d):d<0n?'Pays '+fmt(-d):'Balanced'
function network(amounts,delta,net){
 const routes=net?delta.flatMap((d,i)=>d<0?delta.flatMap((r,j)=>r>0?[[i,j,r<-d?r:-d]]:[]):[]):amounts.map((v,i)=>[i,(i+1)%3,v])
 // With three participants at least one side of any net transfer is unique.
 const svg=$('#cycle')
 svg.setAttribute('aria-label',routes.map(([a,b,n])=>names[a]+' to '+names[b]+' '+n).join(', ')||'All positions balance')
 svg.innerHTML='<defs><marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path fill="var(--flow)" d="M0 0 10 5 0 10 2 5Z"/></marker></defs>'+routes.map(([a,b,n])=>{
 const [x,y]=points[a],[u,v]=points[b],dir=(a+1)%3===b?1:-1
 const dx=u-x,dy=v-y,length=Math.hypot(dx,dy)
 const cx=(x+u)/2+dir*dy/length*80,cy=(y+v)/2-dir*dx/length*80
 const near=(X,Y,r)=>[X+(cx-X)*r/Math.hypot(cx-X,cy-Y),Y+(cy-Y)*r/Math.hypot(cx-X,cy-Y)]
 const start=near(x,y,39),end=near(u,v,44)
 const tx=(start[0]+end[0]+2*cx)/4,ty=(start[1]+end[1]+2*cy)/4
 return '<path d="M'+start+' Q'+cx+ ' '+cy+' '+end+'" fill="none" stroke="var(--flow)" stroke-width="2.4" marker-end="url(#arrow)"/><g transform="translate('+tx+' '+ty+')"><rect x="-37" y="-17" width="74" height="34" rx="17" fill="var(--ink)" stroke="var(--line)"/><text y="6" fill="white" font-size="20">'+fmt(n)+'</text></g>'
 }).join('')+points.map(([x,y],i)=>'<g transform="translate('+x+' '+y+')"><circle r="39" fill="none" stroke="var(--line)" opacity=".55"/><circle r="31" fill="'+(delta[i]<0?'var(--flow)':'var(--surface)')+'"/><text y="9" font-size="26" fill="var(--ink)">'+names[i]+'</text></g>').join('')+
 (net&&!routes.length?'<text x="280" y="164" fill="var(--ink)">All positions balance</text>':'')
}
function simulator(){
 $('#inputs').innerHTML=names.map((n,i)=>'<label>'+n+' → '+names[(i+1)%3]+'<input inputmode="numeric" type="text" maxlength="5" autocomplete="off" aria-describedby="invalid" value="'+defaults[i]+'" aria-label="Invoice '+n+' to '+names[(i+1)%3]+' in whole cUSDCMock"></label>').join('')
 const fields=[...document.querySelectorAll('#inputs input')]
 let funded=false,settled=false,net=false
 function update(){
 fields.forEach(x=>x.setAttribute("aria-invalid",String(!/^\d{1,4}$/.test(x.value)||Number(x.value)>4294)))
 const invalid=fields.some(x=>!/^\d{1,4}$/.test(x.value)||Number(x.value)>4294)
 $('#invalid').textContent=invalid?'Enter whole amounts from 0 to 4,294 cUSDCMock.':''
 $('.result').hidden=$('.positions').hidden=invalid
 $('#cycle').style.visibility=invalid?'hidden':'visible'
 if(invalid){$('#overview').textContent='Check the invoice amounts below.';return}
 const amounts=fields.map(x=>BigInt(x.value))
 const edges=amounts.map((v,i)=>['demo'+i,i,(i+1)%3,v])
 const zero=[0n,0n,0n],{delta}=guarded(zero,edges,zero)
 // Reserve the initial 12 in participant order, capped at each payable.
 let left=12n
 const held=delta.map(d=>{const pay=d<0n?-d:0n,amount=funded||pay<left?pay:left;left-=amount;return amount})
 const result=guarded(held,edges,held)
 const {gross,net:required,ok}=result,available=held.reduce((a,b)=>a+b),gap=required-available
 network(amounts,delta,net)
 $('#overview').textContent=fmt(gross)+' in invoices requires '+fmt(required)+' cUSDCMock after netting.'
 $('#grossView').setAttribute('aria-pressed',String(!net))
 $('#netView').setAttribute('aria-pressed',String(net))
 $('#grossValue').textContent=fmt(gross)
 $('#netValue').textContent=$('#netLabel').textContent=fmt(required)
 $('#saving').textContent=gross?'↓ '+(100*(1-Number(required)/Number(gross))).toFixed(2)+'% less than gross prefunding':'No invoices to fund'
 $('#grossBar').style.width=gross?'100%':'0'
 $('#netBar').style.width=(gross?Number(required)*100/Number(gross):0)+'%'
 $('#phase').textContent=settled?'Settled':ok?'Ready':'Short by '+fmt(gap)
 $('#phase').className=ok?'ok':'short'
 $('#explainFund').textContent=settled?'All three invoices cleared locally. Final balances are shown below.':fmt(available)+' of '+fmt(required)+' cUSDCMock reserved. '+(ok?'All positions are covered.':'Settlement stays on hold until the gap is covered.')
 const button=$('#advance')
 button.textContent=settled?'Reset simulation ↺':ok?'Simulate settlement →':'Add '+fmt(gap)+' and recheck →'
 $('#positions').innerHTML='<table><thead><tr><th>Party</th><th>Incoming</th><th>Outgoing</th><th>Net</th><th>'+(settled?'Final':'Held')+'</th></tr></thead><tbody>'+names.map((n,i)=>'<tr><th>'+n+'</th><td>'+fmt(amounts[(i+2)%3])+'</td><td>'+fmt(amounts[i])+'</td><td>'+money(delta[i])+'</td><td>'+fmt(settled?result.balances[i]:held[i])+'</td></tr>').join('')+'</tbody></table>'
 button.onclick=()=>{if(settled)return reset();if(ok)settled=true;else funded=true;net=true;update()}
 }
 function reset(){fields.forEach((x,i)=>x.value=defaults[i]);net=settled=funded=false;update()}
 fields.forEach(x=>x.oninput=()=>{settled=funded=false;update()})
 $('#reset').onclick=reset
 $('#netView').onclick=()=>{net=true;update()}
 $('#grossView').onclick=()=>{net=false;update()}
 update()
}
const repo='https://github.com/nooboway/clearzero/'
function evidence(c,abi){
 const box=$('#records')
 box.innerHTML='<div class="card pad history"><div class="big">270 → 20 <small>cUSDCMock</small></div><p>92.59% less liquidity than gross prefunding in this fixture. A owed B 100, B owed C 90 and C owed A 80. Fees are separate.</p><div class="timeline"><b>Reserved 12</b><b>Withheld</b><b>Added 8</b><b>Settled</b></div><p>Authorized reconciliation / A 0, B 10, C 10. The public chain exposes stages, not these private balances.</p><a href="https://repo.sourcify.dev/97/'+pairs.official.vault+'">Verified vault / '+pairs.official.vault+' ↗</a></div>'
 ;[staging,preview].forEach(({id,records},i)=>{
 const release=i?'f8d6eb4c457985bc82d71ff661790198758acafc':'10b9e1b446d0d056f25986d160c61a67da07cd7b'
 const proof=i?'964acfeab2769fd05d3110124ac16cfc1d5578d8':'0ebe0261c512908037cc5a0a166c13a536b6c26d'
 const path=repo+'blob/'+proof+'/evidence/'+(i?'engineering-optimization/rc2':'fhe-delivery')+'/'
 const section=document.createElement('section')
 section.className='card pad record'
 const tx=(r,label)=>'<a target="_blank" rel="noopener" href="https://testnet.bscscan.com/tx/'+r.hash+'">'+label+' ↗</a>'
 section.innerHTML='<h2>'+(i?'RC2 preview':'Browser staging')+' / '+records.length+' receipts</h2><details><summary>Round identifier</summary><p>'+id+'</p></details><div class="actions">'+records.filter(r=>r.op==='finish'||r.op==='reserve').map((r,j)=>tx(r,['First reserve','Shortfall','Top-up reserve','Settlement'][j])).join(' ')+'</div><p><a href="'+repo+'commit/'+release+'">Release '+release.slice(0,7)+'</a> / <a href="'+path+'receipts.json">Evidence '+proof.slice(0,7)+'</a> / <a href="'+path+'round.ndjson">Authorized log</a></p><details><summary>All '+records.length+' testnet receipts</summary>'+records.map(r=>'<p>'+tx(r,r.op+' / '+r.hash)+'</p>').join('')+'</details><button class="plain">Check current chain status</button> <span role="status">RPC not queried</span>'
 const btn=section.querySelector('button'),status=section.querySelector('span')
 btn.onclick=async()=>{
 btn.disabled=true;status.textContent='Reading BSC testnet…'
 try{
 const address=pairs.official.vault,blockNumber=await c.getBlockNumber()
 const [chain,asset,r]=await Promise.all([c.getChainId(),c.readContract({address,abi,functionName:'asset',blockNumber}),c.readContract({address,abi,functionName:'rounds',args:[id],blockNumber})])
 if(chain!==97||asset.toLowerCase()!==pairs.official.asset)throw Error()
 status.textContent='Live RPC / block '+blockNumber+' / '+(['Missing','Open','Frozen','Checking','Short','Settled','Cancelled'][r[1]]??'Unknown')
 }catch{status.textContent='Live check unavailable. Recorded evidence remains accessible.'}finally{btn.disabled=false}
 }
 box.append(section)
 })
}
export function product({c,abi}){
 simulator();evidence(c,abi)
 function route(event){
 if(event&&location.hash==="#main")return
 const view=['#live','#case','#demo'].includes(location.hash)?location.hash:location.search.includes('asset=')?'#live':'#demo'
 for(const section of document.querySelectorAll('[data-view]'))section.hidden='#'+section.id!==view
 for(const link of document.querySelectorAll('header nav a'))link.setAttribute('aria-current',link.hash===view?'page':'false')
 if(event){const heading=$(view+" h1");heading.tabIndex=-1;heading.focus({preventScroll:true})}
 window.scrollTo(0,0)
 }
 route();window.addEventListener('hashchange',route)
}
