import {createPublicClient,http,keccak256,toFunctionSelector,parseAbi} from 'viem'
import {guarded,requireGuarded} from '../frontend/guard.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const client=createPublicClient({transport:http('https://bsc-testnet-rpc.publicnode.com')})
const chain=await client.getChainId(), blockNumber=await client.getBlockNumber()
assert.equal(chain,97)
const read=(address,sig,args=[])=>client.readContract({blockNumber,address,abi:parseAbi(['function '+sig]),functionName:sig.split('(')[0],args})
for(const [mode,{vault}] of Object.entries(guarded))requireGuarded(mode,vault,await read(vault,'asset() view returns (address)'))
const address=await read(guarded.tidepool.asset,'underlying() view returns (address)')
assert.equal(address.toLowerCase(),JSON.parse(fs.readFileSync('deployments/phase3.json')).underlying.toLowerCase())
const code=await client.getCode({address,blockNumber}),hash=keccak256(code)
assert.equal(hash,'0xd2722868c4732ee49432038c5633af8c51c7aaa76ea89db64b95e79a3ff7f9bc')
const selectors={}
for(const name of ['transferAndCall(address,uint256)','transferAndCall(address,uint256,bytes)','transferFromAndCall(address,address,uint256)','transferFromAndCall(address,address,uint256,bytes)','supportsInterface(bytes4)']){
 const selector=toFunctionSelector(name)
 selectors[name]={selector,push4:code.includes('63'+selector.slice(2))}
}
const implementation=await client.getStorageAt({address,blockNumber,slot:'0x360894a13ba1a3210667c828492db98dca3e2076cc3735a920a3ca505d382bbc'})
let erc1363
try{erc1363=await read(address,'supportsInterface(bytes4) view returns (bool)',['0xb0202a11'])}
catch(e){if(!/revert|returned no data/i.test(e.message))throw e;erc1363='reverted or no data'}
console.log(JSON.stringify({chain,block:String(blockNumber),guarded,address,hash,implementation,erc1363,selectors},null,2))
