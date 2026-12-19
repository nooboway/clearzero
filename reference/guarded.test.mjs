import {test} from 'node:test'
import assert from 'node:assert/strict'
import {guarded} from './model.mjs'
const M=0xffffffffn
test('guarded edge, membership, conservation and reservation bounds',()=>{
 const max=Array.from({length:20},(_,i)=>[String(i),0,1,M])
 const funds=[20n*M,0n,0n,0n,0n]
 const r=guarded(funds,max,funds)
 assert.deepEqual(r.balances,[0n,20n*M,0n,0n,0n])
 assert.equal(r.gross,r.net)
 assert(!guarded(funds,max,[20n*M-1n,0n,0n,0n,0n]).ok)
 assert.throws(()=>guarded(funds,max.concat([['more',0,1,1n]]),funds))
 assert.throws(()=>guarded([...funds,0n],max,[...funds,0n]))
 assert.throws(()=>guarded(funds,[['a',0,1,M+1n]],funds))
 const edges=[['one',0,1,1n],['one',0,2,0n]]
 assert(guarded(funds,edges,funds).ok)
 assert.throws(()=>guarded(funds,[...edges,edges[0]],funds))
 assert(guarded([0n,0n],[['zero',0,1,0n]],[0n,0n]).ok)
 assert.equal(guarded([0n,0n],[['a',0,1,1n],['b',1,0,1n]],[0n,0n]).net,0n)
})
