import fs from 'node:fs';
const { address, hash } = JSON.parse(fs.readFileSync('evidence/hardening/capacity.json'));
const dir = 'artifacts/build-info/';
const { input, solcLongVersion } = fs
  .readdirSync(dir)
  .filter((x) => !x.includes('output'))
  .map((x) => JSON.parse(fs.readFileSync(dir + x)))
  .find((x) => x.input.sources['project/contracts/CapacityTrial.sol']);
const r = await fetch('https://sourcify.dev/server/v2/verify/97/' + address, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    stdJsonInput: input,
    compilerVersion: solcLongVersion,
    contractIdentifier: 'project/contracts/CapacityTrial.sol:CapacityTrial',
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
    fs.writeFileSync('evidence/hardening/capacity-source.json', JSON.stringify(result));
    break;
  }
}

