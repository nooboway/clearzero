import {execFileSync} from 'node:child_process'
const git=(...args)=>execFileSync('git',args,{encoding:'utf8',maxBuffer:20000000})
const seen=new Set()
const bad=[]
for(const rev of [...git('rev-list','6243e61..HEAD').trim().split('\n'),'INDEX']){
 for(const line of git(...(rev==='INDEX'?['ls-files','-s']:['ls-tree','-r',rev])).trim().split('\n')){
 const [attr,name]=line.split('\t')
 const id=attr.split(' ')[rev==='INDEX'?1:2]
 if(/(^|\/)(\.env|\.local|\.vercel|node_modules|.*\.(dpapi|pem|p12|key)$)/i.test(name))bad.push(name)
 if(seen.has(id))continue
 seen.add(id)
 const s=git('cat-file','blob',id)
 if(/-----BEGIN [A-Z ]*PRIVATE KEY-----|(?:gh[pousr]_|github_pat_)[\w]{24,}|(?:mnemonic|private_?key|api_?key|password|bearer)\s*[:=]\s*['"][\w +/.-]{20,}/i.test(s))bad.push(name)
 }
}
console.log('Unique blobs checked',seen.size,'flags',bad)
if(bad.length)process.exit(1)
