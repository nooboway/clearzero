#!/usr/bin/env node
// Sequential release verification runner.
// The FHEVM Hardhat mock checks decryption permits (wall clock − 3 s) against the latest mock block timestamp;
// running contract tests concurrently with CPU-heavy browser suites stretches the inter-block gap beyond that
// margin and produces spurious CleartextErrorStartTimestampInFuture failures. This runner therefore executes
// every stage one at a time and stops at the first failure.
// Usage: node scripts/verify-suite.mjs [--out=evidence/final-sprint/clean-room] [--skip-install]
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const outArg = process.argv.find((a) => a.startsWith('--out='));
const outDir = outArg ? outArg.slice(6) : 'evidence/final-sprint/verify';
fs.mkdirSync(outDir, { recursive: true });
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
const node = 'node';
const steps = [
  ['compile', [npm, ['run', 'compile']]],
  ['contract-tests', [npm, ['test']]],
  ['reference-tests', [npm, ['run', 'test:reference']]],
  ['build', [npm, ['run', 'build']]],
  ['release-integrity', [node, ['scripts/check-release.mjs']]],
  ['product-check', [node, ['scripts/product-check.mjs']]],
  ['product-boundaries', [node, ['scripts/product-boundaries.mjs']]],
  ['redesign-check', [node, ['scripts/redesign-check.mjs']]],
  ['product-app-check', [node, ['scripts/product-app-check.mjs']]],
  ['accept-browser', [node, ['scripts/accept-browser.mjs']]],
  ['degradation-check', [node, ['scripts/degradation-check.mjs']]],
];
const summary = [];
let failedStep = null;
for (const [name, [cmd, cmdArgs]] of steps) {
  const started = Date.now();
  const res = spawnSync(cmd, cmdArgs, { encoding: 'utf8', shell: process.platform === 'win32', maxBuffer: 64 * 1024 * 1024, env: { ...process.env, NO_COLOR: '1' } });
  const output = (res.stdout || '') + (res.stderr || '');
  fs.writeFileSync(path.join(outDir, name + '.txt'), output);
  const entry = { step: name, exitCode: res.status, ms: Date.now() - started };
  summary.push(entry);
  console.log(`${res.status === 0 ? 'PASS' : 'FAIL'} ${name} · exit ${res.status} · ${(entry.ms / 1000).toFixed(1)} s`);
  if (res.status !== 0) { failedStep = name; console.log(output.split('\n').slice(-25).join('\n')); break; }
}
fs.writeFileSync(path.join(outDir, 'suite-summary.json'), JSON.stringify({ finishedAt: new Date().toISOString(), node: process.version, platform: process.platform, steps: summary, failedStep }, null, 2));
if (failedStep) { console.error('Verification stopped at failed step: ' + failedStep); process.exitCode = 1; }
else console.log('All ' + steps.length + ' verification stages passed sequentially. Logs: ' + outDir);
