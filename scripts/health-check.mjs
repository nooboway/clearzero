#!/usr/bin/env node
// ClearZero zero-cost operational health check (read-only; no keys, no transactions).
// Usage: node scripts/health-check.mjs [base-url] [--no-rpc]
// Optional: HEALTH_WEBHOOK_URL env receives a JSON {text} summary when any check fails.
import { createHash } from 'node:crypto';

const args = process.argv.slice(2);
const base = (args.find((a) => !a.startsWith('--')) || process.env.CLEARZERO_URL || 'https://clearzero-bsc-4e80713f.vercel.app').replace(/\/$/, '');
const checkRpc = !args.includes('--no-rpc');
const RPC = process.env.CLEARZERO_RPC || 'https://bsc-testnet-rpc.publicnode.com';
const lines = [];
let failures = 0;
const ok = (m) => { lines.push('PASS ' + m); };
const bad = (m) => { failures++; lines.push('FAIL ' + m); };
const timeout = (ms) => AbortSignal.timeout(ms);

async function page(path) {
  try {
    const res = await fetch(base + path, { signal: timeout(20000), redirect: 'follow' });
    const type = res.headers.get('content-type') || '';
    const body = await res.text();
    if (res.status === 200 && type.includes('text/html') && body.includes('ClearZero')) ok(`page ${path} · 200 · ${body.length} bytes`);
    else bad(`page ${path} · status ${res.status} · type ${type} · ClearZero marker ${body.includes('ClearZero')}`);
  } catch (e) { bad(`page ${path} · ${e.message}`); }
}

for (const path of ['/', '/app', '/evidence', '/protocol', '/docs', '/about']) await page(path);

// 1 · Release manifest and a real payload hash (detects partial/stale deployments)
try {
  const res = await fetch(base + '/release.json', { signal: timeout(20000), cache: 'no-store' });
  if (res.status !== 200) throw Error('status ' + res.status);
  const manifest = await res.json();
  if (!manifest.files || !manifest.commit) throw Error('manifest missing files/commit');
  ok(`manifest · commit ${manifest.commit.slice(0, 7)} · ${Object.keys(manifest.files).length} files`);
  for (const file of ['index.html', 'home.js', 'site.css', 'app.html', 'app.js']) {
    const payload = Buffer.from(await (await fetch(base + '/' + file, { signal: timeout(30000), cache: 'no-store' })).arrayBuffer());
    const hash = createHash('sha256').update(payload).digest('hex');
    if (manifest.files[file] === hash) ok(`hash ${file}`);
    else bad(`hash ${file} · served ${hash.slice(0, 12)} ≠ manifest ${String(manifest.files[file]).slice(0, 12)}`);
  }
} catch (e) { bad('manifest · ' + e.message); }

// 2 · Public FHE parameter manifest (no S3 download here; verifies the hosted metadata is intact)
try {
  const res = await fetch(base + '/fhe-manifest.json', { signal: timeout(20000), cache: 'no-store' });
  const m = await res.json();
  const valid = m.schemaVersion === 1 && m.sdkVersion === '0.14.9' && m.hostChainId === 97 && m.verificationChainId === 11155111 && /^[0-9a-f]{64}$/.test(m.publicKey?.sha256) && /^[0-9a-f]{64}$/.test(m.crs?.sha256);
  if (res.status === 200 && valid) ok(`fhe manifest · sdk ${m.sdkVersion} · host ${m.hostChainId} · key ${m.publicKey.id.slice(0, 10)}…`);
  else bad('fhe manifest · unexpected status or schema');
} catch (e) { bad('fhe manifest · ' + e.message); }

// 3 · Read-only chain 97 RPC probe (no wallet, no state change)
if (checkRpc) {
  try {
    const res = await fetch(RPC, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'eth_chainId', params: [] }), signal: timeout(15000) });
    const j = await res.json();
    if (j.result === '0x61') ok(`rpc · ${new URL(RPC).host} · chainId 0x61 (97)`);
    else bad(`rpc · ${new URL(RPC).host} · unexpected response ${JSON.stringify(j).slice(0, 120)}`);
  } catch (e) { bad('rpc · ' + e.message); }
}

console.log(`ClearZero health check · ${base} · ${new Date().toISOString()}`);
for (const l of lines) console.log(l);
console.log(failures ? `RESULT: ${failures} check(s) failed` : 'RESULT: all checks passed');
if (failures) {
  const webhook = process.env.HEALTH_WEBHOOK_URL;
  if (webhook) {
    try {
      await fetch(webhook, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text: 'ClearZero health check failed\n' + lines.filter((l) => l.startsWith('FAIL')).join('\n') }), signal: timeout(15000) });
      console.log('Failure notification posted to HEALTH_WEBHOOK_URL');
    } catch (e) { console.log('Webhook delivery failed: ' + e.message); }
  } else console.log('No HEALTH_WEBHOOK_URL configured; rely on CI failure notification.');
  process.exitCode = 1;
}
