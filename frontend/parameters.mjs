const root='https://relayer.testnet.zama.org'
const names=['publicKey','crs']
const hex=bytes=>[...new Uint8Array(bytes)].map(x=>x.toString(16).padStart(2,'0')).join('')
export function parseManifest(m){
 if(m?.schemaVersion!==1||m.sdkVersion!=='0.14.9'||m.hostChainId!==97||m.verificationChainId!==11155111||
 m.relayerUrl!==root||m.kms!=='0x77389113d7000EcBCfc2bDed57202f5f46109934'||m.crs?.capacity!==2048||
 !Number.isFinite(Date.parse(m.verifiedAt))||!(Date.parse(m.retrievedAt)<=Date.parse(m.verifiedAt)))throw Error('Incompatible public parameters. Refresh the application.')
 for(const name of names){
 const a=m[name]
 if(!/^0x[0-9a-f]{64}$/.test(a?.id)||!Number.isSafeInteger(a.byteLength)||a.byteLength<1||a.byteLength>16000000||
 !/^[a-f0-9]{64}$/.test(a.sha256)||!/^https:\/\/zama-mpc-testnet-public-[a-z0-9]+\.s3\.eu-west-1\.amazonaws\.com\/[\w/-]+$/.test(a.url)||
 !a.url.endsWith('/'+a.id.slice(2)))throw Error('Invalid public artifact manifest.')
 }
 return m
}
export function cacheKey(m){
 return '/fhe-public/'+[m.schemaVersion,m.sdkVersion,m.hostChainId,m.verificationChainId,encodeURIComponent(m.relayerUrl),m.publicKey.id,m.crs.id,m.crs.capacity,m.publicKey.sha256,m.crs.sha256].join('/')
}
export async function validate(m,bytes){
 if(bytes.length!==m.publicKey.byteLength+m.crs.byteLength)throw Error('Incomplete public parameters. Retry download.')
 const parts=[bytes.slice(0,m.publicKey.byteLength),bytes.slice(m.publicKey.byteLength)]
 for(const [i,name] of names.entries()){
 if(hex(await crypto.subtle.digest('SHA-256',parts[i]))!==m[name].sha256)throw Error('Public parameter checksum mismatch. Retry download.')
 }
 return {metadata:{chainId:97,relayerUrl:root},publicKeyBytes:{id:m.publicKey.id,bytes:parts[0]},crsBytes:{id:m.crs.id,capacity:2048,bytes:parts[1]}}
}
function pause(ms,signal){
 signal.throwIfAborted()
 return new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>{signal.removeEventListener('abort',stop);resolve()},ms)
  function stop(){clearTimeout(timer);reject(signal.reason)}
  signal.addEventListener('abort',stop,{once:true})
 })
}

// One pool covers the key and the CRS, including retries. A retry never
// renews the enclosing preparation deadline or opens a seventh slot.
async function downloadPair(m,signal,tick,request,completed,notify){
 const jobs=[]
 const buffers=names.map(name=>{
  const artifact=m[name],bytes=new Uint8Array(artifact.byteLength)
  for(let start=0;start<bytes.length;start+=131072){
   jobs.push({artifact,bytes,start,end:Math.min(start+131072,bytes.length)-1})
  }
  return bytes
 })
 const group=new AbortController()
 const active=AbortSignal.any([signal,group.signal])
 async function worker(){
  while(jobs.length){
   active.throwIfAborted()
   const {artifact,bytes,start,end}=jobs.shift()
   const key=artifact.sha256+':'+start+':'+end
   let part=completed?.get(key)
   for(let attempt=0;!part&&attempt<4;attempt++){
    if(attempt){
     notify('Retrying a public range · attempt '+(attempt+1)+' of 4')
     await pause(250*2**(attempt-1),active)
    }
    active.throwIfAborted()
    try{
     const r=await request(artifact.url,{
      headers:{Range:'bytes='+start+'-'+end},credentials:'omit',
      referrerPolicy:'no-referrer',redirect:'error',
      signal:AbortSignal.any([active,AbortSignal.timeout(50000)])
     })
     if(r.status!==206){
      void r.body?.cancel().catch(()=>{})
      throw Error('Range unavailable')
     }
     const data=new Uint8Array(await r.arrayBuffer())
     active.throwIfAborted()
     if(data.length!==end-start+1)throw Error('Interrupted')
     completed?.set(key,data)
     part=data
    }catch{
     active.throwIfAborted()
     if(attempt===3)throw Error('Zama public storage unavailable after four attempts. Retry to resume.')
    }
   }
   bytes.set(part,start)
   tick(part.length)
  }
 }
 try{
  await Promise.all(Array.from({length:Math.min(6,jobs.length)},worker))
  return buffers
 }finally{group.abort()}
}
export function shared(start){
 let pending
 return ()=>pending??=Promise.resolve().then(start).catch(e=>{pending=undefined;throw e})
}
export function bounded(promise,ms,label){
 let timer
 return Promise.race([promise,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error(label+' timed out. Retry or refresh.')),ms)})]).finally(()=>clearTimeout(timer))
}
export async function loadPair(m,cache,notify,signal,request=fetch,resume){
 const key=cacheKey(m)
 if(resume&&resume.key!==key){resume.key=key;resume.parts=new Map()}
 const parts=resume?.parts
 try{
 const hit=await bounded(cache?.match(key),4000,'Cache')
 if(hit){
 const bytes=new Uint8Array(await bounded(hit.arrayBuffer(),4000,'Cache'))
 return {supplied:await validate(m,bytes),source:'cache',key}
 }
 }catch{/* Invalid or unavailable storage is never trusted. */}
 const total=m.publicKey.byteLength+m.crs.byteLength
 let done=0
 const tick=n=>notify('Preparing public encryption parameters · '+Math.floor(100*(done+=n)/total)+'%')
 const [pk,crs]=await downloadPair(m,signal,tick,request,parts,notify)
 const bytes=new Uint8Array(total)
 bytes.set(pk);bytes.set(crs,pk.length)
 try{return {supplied:await validate(m,bytes),source:'official',key,bytes}}
 finally{parts?.clear()}
}
export async function prepare({engine,makeClient,notify,manifest,store,resume}){
 const start=performance.now()
 const abort=new AbortController()
 const timings={}
 const mark=name=>timings[name]=Math.round(performance.now()-start)
 try{
 notify('Preparing confidential transaction · loading cryptographic engine')
 const engineTask=engine()
 const [runtime,{m,cache,pair}]=await Promise.all([engineTask,(async()=>{
 const m=parseManifest(await manifest(abort.signal))
 const cache=await bounded(store(),3000,'Storage').catch(()=>null)
 const pair=await loadPair(m,cache,notify,AbortSignal.any([abort.signal,AbortSignal.timeout(225000)]),fetch,resume)
 mark('parametersMs')
 notify('Public bytes checked · waiting for cryptographic engine')
 return {m,cache,pair}
 })()])
 if(runtime.chain.id!==m.hostChainId||runtime.chain.fhevm.relayerUrl!==m.relayerUrl||runtime.sepolia.id!==m.verificationChainId||runtime.sepolia.fhevm.contracts.kmsGeneration.address!==m.kms)throw Error('Zama network configuration mismatch.')
 notify('Verifying parameters against Zama')
 const client=makeClient(runtime,pair.supplied)
 mark('verificationStartMs')
 try{await bounded(client.fetchFheEncryptionKeyBytes(),45000,'KMS verification')}
 catch{throw Error('Zama verification failed. Retry to refresh the manifest. If keys rotated the publisher must refresh the release.')}
 mark('verifiedMs')
 let saved=pair.source==='cache'
 if(cache&&pair.bytes){
 try{await bounded(cache.put(pair.key,new Response(pair.bytes)),4000,'Cache write');saved=true}catch{/* Cache is optional. */}
 }
 notify('Verified by Zama · '+(pair.source==='cache'?'cached parameters':saved?'downloaded and cached':'session only'))
 return {client,source:pair.source,saved,timings}
 }finally{abort.abort()}
}
