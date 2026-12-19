throw Error('Deprecated Phase I operation. Use GuardedClearing.')
import fs from 'node:fs'
import {f} from './sdk.mjs'
const {address,all}=JSON.parse(fs.readFileSync('evidence/hardening/capacity.json'))
for(const userAddress of all){
 const path='.local/10x2-'+userAddress+'.json'
 if(fs.existsSync(path))continue
 const data=await f.encryptValues({contractAddress:address,userAddress,values:[1,2].map(i=>({type:'euint32',value:i*1000000}))})
 fs.writeFileSync(path,JSON.stringify(data,(_,v)=>typeof v==='bigint'?String(v):v),{flag:'wx'})
 console.log('Prepared',userAddress)
}
