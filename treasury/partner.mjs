import fs from 'node:fs'
export function partnerKey(){
 const s=(process.env.NEAR_INTENTS_API_KEY||fs.readFileSync('.local/near-partner.jwt','utf8')).trim()
 const header=s.split('.')[0]+'.'
 const copies=s.split(header).slice(1)
 const first=header+copies[0]
 if(!copies.every(x=>x&&copies[0].startsWith(x))||copies.at(-1)!==copies[0]||!/^[-\w]+\.[-\w]+\.[-\w]+$/.test(first))throw Error('Ambiguous partner credential')
 return first
}
