import fs from 'node:fs'
import solc from 'solc'
const sources={}
function load(name){
 if(sources[name])return
 const content=fs.readFileSync('phase3/'+(name!=='TidepoolWrapper.sol'?'node_modules/':'')+name,'utf8')
 sources[name]={content}
 for(const [,file] of content.matchAll(/import\s+[^;]*?["']([^"']+)["'];/g)) load(file.startsWith('.')?path.join(path.dirname(name),file):file)
}
import {posix as path} from 'node:path'
load('TidepoolWrapper.sol')
const input={language:'Solidity',sources,settings:{optimizer:{enabled:true,runs:200},outputSelection:{'*':{'*':['abi','evm.bytecode.object']}}}}
const out=JSON.parse(solc.compile(JSON.stringify(input)))
for(const e of out.errors??[])console.log(e.formattedMessage)
const {abi,evm}=out.contracts['TidepoolWrapper.sol'].TidepoolWrapper
fs.mkdirSync('.local',{recursive:true})
fs.writeFileSync('.local/wrapper.json',JSON.stringify({input,solcLongVersion:solc.version().split('.Emscripten')[0],abi,bytecode:'0x'+evm.bytecode.object}))

