import assert from 'node:assert/strict'
import {it} from 'node:test'
import {network} from 'hardhat'
import {toHex} from 'viem'
it('locks pending reserves, rejects foreign ACL, stale and forged proofs, permits valid third-party relay only once',async()=>{
 const {fhevm,viem}=await network.create()
 const [a,b,x]=(await viem.getWalletClients()).map(w=>w.account.address)
 const t=await viem.deployContract('FixtureToken')
 const z=await viem.deployContract('ClearZero',[t.address])
 const h=fhevm.helpers,contractAddress=z.address
 const enc=async(value:bigint)=>{
 const e=await h.encryptUint64({value,contractAddress,userAddress:a})
 return [e.externalEuint64,e.inputProof] as const}
 const dec=(euint64:typeof a,userAddress=a)=>h.decryptUint64({euint64,contractAddress,userAddress})
 const free=async(u:typeof a)=>dec(await z.read.free([u]),u)
 const make=async(k:number)=>{
 const id=toHex(k,{size:32})
 await z.write.open([id,[a,b]])
 const v=await h.encryptUint32({value:20,userAddress:a,contractAddress})
 await z.write.propose([id,b,v.externalEuint32,v.inputProof])
 const edge=await z.read.obligations([id,0n])
 assert.equal(await dec(edge[2],b),20n)
 await assert.rejects(dec(edge[2],x))
 await assert.rejects(z.write.approve([id,0n],{account:x}))
 await z.write.approve([id,0n],{account:b})
 await assert.rejects(z.write.approve([id,0n],{account:b}))
 await z.write.freeze([id])
 await assert.rejects(z.write.propose([id,b,v.externalEuint32,v.inputProof]))
 await z.write.aggregate([id,1n])
 await assert.rejects(z.write.aggregate([id,1n]))
 for(const u of [a,b])await z.write.net([id,u])
 return id}
 const check=async(id:typeof a)=>{
 await assert.rejects(z.write.check([id],{account:x}))
 await z.write.check([id])
 const ebool=(await z.read.rounds([id]))[8]
 return h.decryptPublicBoolWithSignatures({ebool})}
 const id=await make(60),second=await make(61)
 await z.write.deposit(await enc(12n))
 await z.write.reserve([id,...await enc(20n)])
 const first=await check(id)
 assert.equal(first.clearValue,false)
 const old=first.checkSignaturesArgs.decryptionProof
 await assert.rejects(z.write.finish([id,true,old],{account:x}))
 await z.write.finish([id,false,old])
 assert.equal(await z.read.discharged([id,0n]),false)
 await z.write.deposit(await enc(11n))
 await z.write.reserve([id,...await enc(8n)])
 const latest=await check(id)
 assert.equal(latest.clearValue,true)
 await assert.rejects(z.write.finish([id,false,old]))
 await assert.rejects(z.write.finish([id,true,'0x'],{account:x}))
 await assert.rejects(z.write.reserve([id,...await enc(1n)]))
 await z.write.withdraw(await enc(4n))
 assert.equal(await free(a),3n)
 await z.write.withdraw(await enc(1n))
 assert.equal(await free(a),2n)
 await z.write.reserve([second,...await enc(2n**64n-1n)])
 const held=async(r:typeof a)=>dec((await z.read.positions([r,a]))[6])
 assert.equal(await held(id),20n)
 assert.equal(await held(second),2n)
 assert.equal(await free(a),0n)
 const proof=latest.checkSignaturesArgs.decryptionProof
 const secondProof=await check(second)
 assert.equal(secondProof.clearValue,false)
 await assert.rejects(z.write.finish([second,true,proof]))
 await z.write.finish([id,true,proof],{account:x})
 await assert.rejects(z.write.finish([id,true,proof]))
 await assert.rejects(z.write.open([id,[a,b]]))
 assert.equal(await free(b)+await free(a)+await held(second)+1n,23n)
 assert.equal(await z.read.discharged([id,0n]),true)
})
