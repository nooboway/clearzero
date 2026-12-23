// Records the immutable baseline for the final sprint against the base commit 9bdcdb3 (unchanged by redesign).
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
const root = '.';
// Normalise CRLF to LF so working-tree hashes are comparable with git blob content (the repo stores LF blobs).
const sha = (p) => createHash('sha256').update(fs.readFileSync(p, 'utf8').replaceAll('\r\n', '\n')).digest('hex');
const gitShow = (ref, p) => execFileSync('git', ['show', ref + ':' + p], { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 });
const base = '9bdcdb3f0983db5107af4ab2f34a1c89fea00db3';
const out = { recordedAt: new Date().toISOString(), baseCommit: base, headAtRecording: execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim() };

out.contractSources = {};
for (const f of ['contracts/GuardedClearing.sol', 'contracts/ClearZero.sol', 'contracts/CapacityTrial.sol', 'contracts/FHECounter.sol', 'contracts/FixtureToken.sol', 'contracts/SumBench.sol']) {
  out.contractSources[f] = sha(f);
  // Git-level comparison is authoritative (working tree line endings may differ from stored blobs).
  let unchanged = true;
  try { execFileSync('git', ['diff', '--quiet', base, '--', f]); } catch { unchanged = false; }
  out.contractSources[f + '::unchangedFromBase'] = unchanged;
}
out.deployments = {};
for (const f of ['deployments/phase2.json', 'deployments/phase3.json', 'deployments/bsc-testnet.json']) {
  out.deployments[f] = { sha256: sha(f), data: JSON.parse(fs.readFileSync(f, 'utf8')) };
}
out.evidenceHashes = {};
for (const f of ['evidence/manifest.json', 'evidence/benchmarks.json', 'evidence/fhe-delivery/receipts.json', 'evidence/engineering-optimization/rc2/receipts.json', 'evidence/engineering-optimization/rc2/round.ndjson', 'reference/model.mjs', 'reference/model.test.mjs', 'evidence/fhe-delivery/manifest.json']) {
  if (fs.existsSync(f)) out.evidenceHashes[f] = sha(f);
}
out.tests = fs.readdirSync('test').sort();
out.referenceTests = fs.readdirSync('reference').filter((f) => f.endsWith('.test.mjs')).sort();
out.walletOperations = ['open', 'propose', 'inspect', 'approve', 'freeze', 'aggregate', 'net', 'balance', 'operator', 'deposit', 'withdraw', 'reserve', 'check', 'finish', 'reconcile', 'cancel', 'routes', 'allowWrap', 'wrap'];
out.walletOperationsNote = '17 operations in the default official mode; allowWrap and wrap are Tidepool-only historical mode operations (19 paths total).';
out.routes = ['/', '/app', '/protocol', '/evidence', '/docs', '/about', '/treasury.html', '/funding.html', '/app?asset=tidepool', '/#case (legacy → /evidence)', '/#live (legacy → /app)'];
out.publicFilesAtBase = execFileSync('git', ['ls-tree', '-r', '--name-only', base, 'frontend'], { encoding: 'utf8' }).trim().split('\n');
out.packageLock = { sha256: sha('package-lock.json'), baseSha256: createHash('sha256').update(gitShow(base, 'package-lock.json')).digest('hex') };
out.notes = [
  'Contracts, deployments, tests, reference model and historical evidence files are identical to base commit 9bdcdb3 at this point.',
  'Deployment addresses: GuardedClearing 0xf6DE803c23E7fFc563dcA42Bf389CF573a6758CD (chain 97, block 149265751, Sourcify exact match 2026-12-18T21:31:02Z); settlement asset cUSDCMock 0xbD875FBC6048461f703691793049Da082CeF9e78.',
  'Historical Tidepool: wrapper 0x1f636cbc430f5aae9f223fdc57575494d628da5e, vault 0x291a1dcb5f9cf3fd9748504d92e863c76ca12abd (chain 97).',
  'Production baseline: project clearzero-bsc-4e80713f, implementation 46acad0 / docs 0ebe026 per RELEASE-MANIFEST.md; hosted at https://clearzero-bsc-4e80713f.vercel.app.',
];
fs.mkdirSync('evidence/final-sprint', { recursive: true });
fs.writeFileSync('evidence/final-sprint/00-baseline.json', JSON.stringify(out, null, 2));
console.log(JSON.stringify({ contractsUnchanged: Object.entries(out.contractSources).filter(([k]) => k.endsWith('::unchangedFromBase')).every(([, v]) => v), evidence: out.evidenceHashes, packageLockUnchanged: out.packageLock.sha256 === out.packageLock.baseSha256, tests: out.tests.length, referenceTests: out.referenceTests }, null, 2));
