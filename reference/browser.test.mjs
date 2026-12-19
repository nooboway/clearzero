import test from 'node:test'
import assert from 'node:assert/strict'
import {onboard,reviewInvoice,deadlineGate,requireGuarded,guarded} from '../frontend/guard.mjs'
for(const mode of ['already','known','unknown','wrong','rejected'])test('wallet '+mode,async()=>{
 let chain=mode==='already'?97:1,adds=0,switches=0
 const task=onboard({async request({method,params}){
 if(method==='eth_chainId')return chain
 assert.equal(params[0].chainId,'0x61')
 if(method==='wallet_addEthereumChain'){adds++;return}
 assert.equal(method,'wallet_switchEthereumChain')
 switches++
 if(mode==='unknown'&&!adds)throw {code:4902}
 if(mode==='rejected')throw {code:4001}
 if(mode!=='wrong')chain=97
 }})
 if(mode==='wrong')await assert.rejects(task,/Wrong network/)
 else if(mode==='rejected')await assert.rejects(task,{code:4001})
 else await task
 assert.equal(adds,Number(mode==='unknown'))
 assert.equal(switches,mode==='already'?0:1+adds)
})
test('only the designated guarded pair per mode',()=>{
 for(const [mode,{vault,asset}] of Object.entries(guarded)){
 requireGuarded(mode,vault,asset)
 for(const old of ['0x4e80713f6d0d3e48ccb87d67624be7844e1aef0c','0xf7c0801871910e132f504ed8673253e9a3b71320'])assert.throws(()=>requireGuarded(mode,old,asset))
 assert.throws(()=>requireGuarded(mode,vault,vault))
 }
})
test('review binds creditor, invoice and displays authorized value',()=>{
 const hash='0x'+'ab'.repeat(32),edge=['debtor','creditor',null,false]
 assert.match(reviewInvoice(edge,hash,hash,'creditor','0.01','ctUSDC'),/0.01 ctUSDC/)
 assert.throws(()=>reviewInvoice(edge,hash,hash,'debtor'))
 assert.throws(()=>reviewInvoice(edge,hash,'0x'+'cd'.repeat(32),'creditor'))
})
test('exclusive progression deadline and inclusive release',()=>{
 const round=[null,1,10n]
 for(const op of ['propose','approve','freeze','aggregate','net','reserve','check','finish','routes']){
 deadlineGate(op,round,9n)
 for(const t of [10n,11n])assert.throws(()=>deadlineGate(op,round,t))
 }
 assert.throws(()=>deadlineGate('cancel',round,9n))
 for(const t of [10n,11n])deadlineGate('cancel',round,t)
})
