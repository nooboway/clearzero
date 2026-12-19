import {readFileSync,readdirSync} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const dir='public-demo/'
const release=JSON.parse(readFileSync(dir+'release.json'))
const checks=[/-----BEGIN [A-Z ]*PRIVATE KEY-----/,/(?:gh[pousr]_|github_pat_)[\w]{24,}/,/(?:mnemonic|private_?key|api_?key|password|bearer)\s*[:=]\s*['"][\w +/.-]{20,}/i,/eyJ[\w-]{12,}\.[\w-]{12,}\.[\w-]{12,}/,/4e80713f6d0d3e48ccb87d67624be7844e1aef0c|f7c0801871910e132f504ed8673253e9a3b71320/i]
const files=['release.json',...Object.keys(release.files)]
assert.deepEqual(readdirSync(dir).filter(f=>f!=='.vercel').sort(),files.sort())
for(const file of files){
 const buf=readFileSync(dir+file)
 if(file!=='release.json')assert.equal(createHash('sha256').update(buf).digest('hex'),release.files[file],file)
 for(const check of checks)assert(!check.test(buf.toString('latin1')),file)
}
console.log(release.commit,files.length,'artifacts checked. Manifest and hashes match. No credential patterns or legacy addresses detected.')
