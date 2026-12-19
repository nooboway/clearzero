const out={}
for(const [name,url] of Object.entries({production:'https://api-v2.0xbow.io/global/public/entrypoints',relay:'https://relayer-v2-prod-149184580131.us-east1.run.app/v1/details',staging:'https://relayer-v2-staging-149184580131.us-east1.run.app/v1/details',near:'https://1click.chaindefuser.com/v0/tokens'})){
 const r=await fetch(url,{signal:AbortSignal.timeout(40000)})
 const rec=out[name]={url,status:r.status}
 if(!r.ok)continue
 const v=await r.json()
 if(name==='near'){
 rec.count=v.length
 rec.networks=[...new Set(v.map(x=>x.blockchain))]
 rec.tidepool=v.filter(x=>JSON.stringify(x).toLowerCase().includes('38d81431b9f76d9699af7517040d5221d9dea252'))
 }else{
 rec.chains=(v.chains||v.pools).map(x=>x.id??x.chainId)
 if(v.pools)rec.chains=v.pools.map(x=>x.chainId)
 rec.bnb=(v.chains||v.pools).filter(x=>Number(x.chainId??x.id)===56).map(x=>x.contracts||x.entrypoint)
 }
}
import fs from 'node:fs'
fs.writeFileSync('evidence/phase4b/providers.json',JSON.stringify(out,null,2))
