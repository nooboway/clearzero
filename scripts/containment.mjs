import fs from 'node:fs'
import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'
const files=execFileSync('git',['ls-files','-z'],{encoding:'utf8'}).split('\0').filter(Boolean)
const old=/4e80713f6d0d3e48ccb87d67624be7844e1aef0c|f7c0801871910e132f504ed8673253e9a3b71320/i
const direct=/CapacityTrial|ClearZero\.sol|["'`]ClearZero["'`]|contract ClearZero\b|evidence\/(vault\.json|hardening\/capacity)|Phase I\b|benchmarks\.json/i
const report={}
const retired=/^scripts\/(?:participants|custody|vault|capacity|rounds|parties|prepare-density|inputs)\.(ps1|mjs)$/
for(const file of files){
 if(file==='remediation/legacy.json')continue
 const body=fs.readFileSync(file,'utf8')
 const active=/^(frontend|scripts\/phase2|phase3|treasury)\//.test(file)
 if(active)assert(!old.test(body)&&!/CapacityTrial|ClearZero\.sol/i.test(body),file)
 if(retired.test(file))assert.match(body,/^(?:param.*\r?\n)?throw .*Deprecated Phase I/,file)
 const refs=[]
 body.split(/\r?\n/).forEach((line,i)=>{
 if(old.test(line)||direct.test(line)||(!active&&file!=='scripts/phase2.ps1'&&/^scripts\//.test(file)&&/vault\.mjs|parties\.mjs|capacity\.json/.test(line)))refs.push(i+1)
 })
 if(refs.length||(/^evidence\/[^/]+$/.test(file)&&!/^evidence\/(counter|network|budget)/.test(file))||retired.test(file)||/^(evidence\/(hardening|rounds)\/|scripts\/(audit|acceptance|hcu|independent|report|reconcile|verify-capacity)\.)/.test(file)){
 const category=file==='scripts/audit.mjs'?'Historical evidence · disabled via legacy module':retired.test(file)?'Active script target at baseline · disabled':file.endsWith('.md')?'Documentation':file.startsWith('frontend/')?'Historical evidence · read only':file.startsWith('scripts/')?'Historical evidence · checks or reports':'Historical evidence'
 report[file]={category,lines:refs}
 }
}
for(const file of ['frontend/workspace.js','frontend/trial.js','phase3/round.mjs','phase3/exit.mjs','phase3/fund.mjs','scripts/phase2/vault.mjs'])assert.match(fs.readFileSync(file,'utf8'),/requireGuarded\(/,file)
if(process.argv.includes('--record'))fs.writeFileSync('remediation/legacy.json',JSON.stringify(report,null,2)+'\n')
console.log(Object.keys(report).length,'reference files. No active legacy browser or script targets permitted.')
