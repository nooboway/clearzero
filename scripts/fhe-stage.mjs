import fs from 'node:fs'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
const dir=process.argv[2]
assert(dir&&!fs.existsSync(dir),'Select a new empty staging path')
const release=JSON.parse(fs.readFileSync('public-demo/release.json'))
fs.mkdirSync(dir)
const headers=[]
for(const file of ['release.json',...Object.keys(release.files)]){
 assert(/^[\w.-]+$/.test(file))
 const data=fs.readFileSync('public-demo/'+file)
 if(file!=='release.json')assert.equal(createHash('sha256').update(data).digest('hex'),release.files[file])
 fs.writeFileSync(dir+'/'+file,data)
 if(/-[A-Z0-9]{8}\.js$/.test(file))headers.push({source:'/'+file,headers:[{key:'Cache-Control',value:'public, max-age=31536000, immutable'}]})
}
for(const file of ['fhe-manifest.json','release.json'])headers.push({source:'/'+file,headers:[{key:'Cache-Control',value:'no-store'}]})
fs.writeFileSync(dir+'/vercel.json',JSON.stringify({headers},null,2))
