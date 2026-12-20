const buttons=[...document.querySelectorAll('[data-shield]')]
const show=text=>document.querySelector('#shield-result').textContent=text
async function rpc(method,params=[]){
 const res=await fetch('https://ethereum-sepolia-rpc.publicnode.com',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method,params}),signal:AbortSignal.timeout(12000)})
 const {result}=await res.json()
 if(!res.ok||!result)throw Error()
 return result
}
async function read(){
 if(BigInt(await rpc('eth_chainId'))!==11155111n)throw Error()
 const raw=await rpc('eth_call',[{to:'0xeb3e3961008952348445513e418ad6f43c23ca9a',data:'0xf11b8188'+'0'.repeat(24)+'e'.repeat(40)},'latest'])
 if(!/^0x[0-9a-f]{256}$/i.test(raw))throw Error()
 const [enabled,min,fee]=raw.slice(2).match(/.{64}/g).map(word=>BigInt('0x'+word))
 show(enabled===1n?'Sepolia ETH enabled · minimum '+min+' wei · screening fee '+fee+' bps':'Sepolia ETH disabled')
}
async function limit(task,ms){
 let timer
 try{return await Promise.race([task,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('timeout')),ms)})])}
 finally{clearTimeout(timer)}
}
const url=PROOF_URL
let ready=false
for(const button of buttons)button.onclick=async()=>{
 const op=button.dataset.shield
 const start=performance.now(),clock=document.querySelector('#shield-time')
 const timer=setInterval(()=>clock.textContent=Math.floor((performance.now()-start)/1000)+' s · '+op+' in progress ',1000)
 buttons.forEach(b=>b.disabled=true)
 try{
  if(op==='read'){show('Reading Ethereum Sepolia…');return await read()}
  if(!window.ethereum || BigInt(await limit(window.ethereum.request({method:'eth_chainId'}),15000))!==11155111n)return show('Connect a wallet on Ethereum Sepolia (11155111) and retry.')
  if(!ready&&op!=='connect')return show('Sign in with the treasury wallet first.')
  if(op==='connect')ready=false
  show('Loading Privacy Pools SDK · first download can take several minutes…')
  const sdk=await limit(import(url),300000)
  show('Checking Sepolia, wallet and provider. Proof assets may take several minutes. Check wallet prompts.')
  // Do not unlock a second submission while an irreversible wallet operation is pending.
  if(op==='connect')await limit(sdk.run(op),420000)
  else await sdk.run(op)
  if(op==='connect')ready=true
 }catch(error){
  show(op==='read'?'Pool unavailable. Check the Sepolia RPC connection and retry Check live pool.':
   error?.code===4001?'Wallet request declined. Review before retrying.':
   'Operation interrupted. Check wallet history before resubmitting. Check Sepolia RPC, the relayer and IPFS gateway, then reload and sign in again.')
 }finally{clearInterval(timer);clock.textContent="";buttons.forEach(b=>b.disabled=false)}
}
for(const event of ['chainChanged','accountsChanged'])window.ethereum?.on?.(event,()=>location.reload())
show('Ready · check the live pool or sign in on Sepolia.')
