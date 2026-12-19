import fs from 'node:fs';
const name=process.argv[2]; if(!['wrapper','vault'].includes(name))throw Error('name');const { address, hash } = JSON.parse(fs.readFileSync('evidence/phase3/'+name+'.json'));
const dir = 'artifacts/build-info/';
const { input, solcLongVersion } = name==='wrapper'?JSON.parse(fs.readFileSync('.local/wrapper.json')):fs
  .readdirSync(dir)
  .filter((x) => !x.includes('output'))
  .map((x) => JSON.parse(fs.readFileSync(dir + x)))
  .find((x) => x.input.sources['project/contracts/GuardedClearing.sol']);
const r = await fetch('https://sourcify.dev/server/v2/verify/97/' + address, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    stdJsonInput: input,
    compilerVersion: solcLongVersion,
    contractIdentifier: name==='wrapper'?'TidepoolWrapper.sol:TidepoolWrapper':'project/contracts/GuardedClearing.sol:GuardedClearing',
    creationTransactionHash: hash,
  }),
});
const { verificationId } = await r.json();
console.log(verificationId);
for (let i = 0; i < 8; i++) {
  await new Promise((r) => setTimeout(r, 3000));
  const result = await (await fetch('https://sourcify.dev/server/v2/verify/' + verificationId)).json();
  if (result.isJobCompleted) {
    console.log(result.contract, result.error?.message);
    fs.writeFileSync('evidence/phase3/'+name+'-source.json', JSON.stringify(result));
    break;
  }
}


