import {target} from './near.mjs'
import budget from '../evidence/sponsor-auth/quotes.json'
import snapshot from '../evidence/sponsor-auth/chain56.json'
import {createPublicClient,http,parseAbi,formatUnits,isAddress,keccak256,encodeAbiParameters} from 'viem'
import {bsc} from 'viem/chains'
const $=id=>document.getElementById(id)
const c=createPublicClient({chain:bsc,transport:http(snapshot.config.rpcUrl,{batch:true})})
const d=snapshot.config.deployment
const route=stage=>budget.results.find(x=>x.name===$('asset').value&&x.request.confidentiality===$('mode').value&&x.stage===stage)
function render(){
 const {quote,date}=route('fund')
 const {symbol,blockchain}=budget.assets[$('asset').value]
 const gas=blockchain==='sol'?'0.000005 SOL per signature plus possible priority and account costs':formatUnits(BigInt(budget.baseFees[symbol==='ETH'?0:1].wei),18)+' ETH'
 $('estimate').textContent=quote.amountInFormatted+' '+symbol+' including input buffer · estimated source gas '+gas+' · '+date
 $('status').textContent='Quote only. No payment address was created.'
}
render()
$('asset').onchange=$('mode').onchange=render
function action(button,out,fn){
 $(button).onclick=async()=>{
 $(button).disabled=true
 $(out).textContent='Checking…'
 try{$(out).textContent=await fn()}catch{$(out).textContent='Unable to verify. Check network access and inputs. No funds moved.'}
 finally{$(button).disabled=false}
 }
}
action('quote','status',async()=>{
 const show=stage=>route(stage).quote.amountOutFormatted+' '+budget.assets[$('asset').value].symbol
 return 'Withdrawal alone (0.005 BNB) · '+show('withdrawal')+' / With remaining gas reserve · '+show('partial')+' and 0.015 BNB still shielded / Full exit · '+show('full')+'. These are alternative outcomes.'
})
const abi=parseAbi(['function assets(address) view returns(bool,uint256,uint256,uint256)','function paused() view returns(bool)','function latestASPRoot() view returns(uint256)','function depositVerifier() view returns(address)','function ragequitVerifier() view returns(address)','function verifiers(bytes32) view returns(address,bytes4)'])
const read=(address,functionName,args=[])=>c.readContract({address,abi,functionName,args})
action('pool','state',async()=>{
 if(await c.getChainId()!==56)throw Error()
 const [[enabled,min,fee],paused,root]=await Promise.all([read(d.entrypointAddress,'assets',[snapshot.assets.BNB.address]),read(d.poolAddress,'paused'),read(d.aspRegistryAddress,'latestASPRoot')])
 const checks=await Promise.all(Object.entries(snapshot.verifiers).map(async([name,v])=>{
 const addr=name.startsWith('transact')?(await read(d.poolAddress,'verifiers',[keccak256(encodeAbiParameters([{type:'uint256'},{type:'uint256'}],[1n,BigInt(name.at(-1))]))]))[0]:await read(d.poolAddress,name+'Verifier')
 return addr===v.address&&keccak256(await c.getCode({address:addr}))===v.runtime
 }))
 if(!enabled||paused||!root||!checks.every(Boolean)||min!==BigInt(snapshot.assets.BNB.minimum)||fee!==0n)return 'Pool requirements changed. Stop and review.'
 return 'Minimum '+formatUnits(min,18)+' BNB · '+fee+' bps screening fee · root published · five verifier contracts match. Individual notes still require screening.'
})
action('verify','delivery',async()=>{
 const address=$('address').value.trim(),hash=$('hash').value.trim()
 if(!isAddress(address)||!/^0x[a-fA-F0-9]{64}$/.test(hash)||await c.getChainId()!==56)throw Error()
 const [r,t,b,final]=await Promise.all([c.getTransactionReceipt({hash}),c.getTransaction({hash}),c.getBalance({address}),c.getBlock({blockTag:'finalized'})])
 return r.status==='success'&&t.to?.toLowerCase()===address.toLowerCase()&&t.value===BigInt(target)&&b>=BigInt(target)&&final.number>=r.blockNumber?'Finalized direct payment and current balance match. Verify provider linkage separately.':'No qualifying direct payment confirmed. Review internal transfers separately.'
})
