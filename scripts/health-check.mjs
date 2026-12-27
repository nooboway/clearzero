#!/usr/bin/env node
// ClearZero zero-cost operational health check (read-only; no keys, no transactions, no artificial traffic).
// Usage: node scripts/health-check.mjs [base-url] [--no-optional] [--strict-optional] [--json]
// Exit codes: 0 = all core checks passed (optional-dependency failures are reported separately unless --strict-optional);
//             1 = at least one core check failed, or an optional check failed under --strict-optional.
// Optional env: HEALTH_WEBHOOK_URL receives a JSON {text} summary when the check exits non-zero.
import { createHash } from 'node:crypto';
import fs from 'node:fs';

const args = process.argv.slice(2);
const base = (args.find((a) => !a.startsWith('--')) || process.env.CLEARZERO_URL || 'https://clearzero-bsc-4e80713f.vercel.app').replace(/\/$/, '');
const skipOptional = args.includes('--no-optional');
const strictOptional = args.includes('--strict-optional');
const asJson = args.includes('--json');
const RPC_BSC = process.env.CLEARZERO_RPC || 'https://bsc-testnet-rpc.publicnode.com';
const RPC_SEPOLIA = process.env.CLEARZERO_SEPOLIA_RPC || 'https://ethereum-sepolia-rpc.publicnode.com';
const ZAMA = 'https://relayer.testnet.zama.org';
const TIDEPOOL = 'https://www.usetidepool.tech/v0/confidential';
const timeout = (ms) => AbortSignal.timeout(ms);
const results = [];
const add = (group, name, ok, detail) => results.push({ group, name, ok, detail });

async function fetchWith(path, ms = 20000) {
  const res = await fetch(base + path, { signal: timeout(ms), redirect: 'follow', cache: 'no-store' });
  const body = await res.text();
  return { res, body };
}

// ---- Core: public product pages and their identity (not just HTTP 200) ------------------------------------
const pages = [
  ['/', 'Settle the'],
  ['/app', 'Clearing workspace'],
  ['/live', 'Live testnet clearing'],
  ['/evidence', 'Every claim has a receipt'],
  ['/protocol', 'Clearing, stated precisely'],
  ['/docs', 'Understand it. Read it. Run it.'],
  ['/about', 'described honestly'],
  ['/treasury.html', 'Shielded Treasury'],
  ['/funding.html', 'Fund a BNB treasury'],
];
for (const [path, marker] of pages) {
  try {
    const { res, body } = await fetchWith(path);
    const type = res.headers.get('content-type') || '';
    const ok = res.status === 200 && type.includes('text/html') && body.includes(marker);
    add('core', 'page ' + path, ok, 'status ' + res.status + ' · ' + body.length + ' bytes · marker ' + (body.includes(marker) ? 'present' : 'MISSING'));
  } catch (e) { add('core', 'page ' + path, false, e.message); }
}

// ---- Core: compatibility routes and invalid-route handling -------------------------------------------------
try {
  const { res, body } = await fetchWith('/live?asset=tidepool');
  const ok = res.status === 200 && body.includes('data-tidepool') && body.includes('Live testnet clearing');
  add('core', 'compatibility /live?asset=tidepool', ok, 'status ' + res.status + ' · tidepool mode markup ' + (body.includes('data-tidepool') ? 'present' : 'MISSING'));
} catch (e) { add('core', 'compatibility /live?asset=tidepool', false, e.message); }
try {
  const res = await fetch(base + '/this-route-does-not-exist-' + Date.now(), { signal: timeout(15000), redirect: 'follow' });
  const body = await res.text();
  const ok = res.status === 404 && body.includes('Page unavailable');
  add('core', 'invalid route returns branded 404', ok, 'status ' + res.status);
} catch (e) { add('core', 'invalid route returns branded 404', false, e.message); }

// ---- Core: release manifest and real payload hashes --------------------------------------------------------
let manifest = null;
let parameters;
try {
  const { res, body } = await fetchWith('/release.json');
  if (res.status !== 200) throw Error('status ' + res.status);
  manifest = JSON.parse(body);
  const expected = process.env.CLEARZERO_EXPECTED_COMMIT;
  const digest = process.env.CLEARZERO_MANIFEST_SHA256;
  if (expected) add('core', 'pinned revision', manifest.commit === expected, manifest.commit);
  if (digest) {
    const actual = createHash('sha256').update(body).digest('hex');
    add('core', 'pinned manifest', actual === digest, actual);
  }
  if (!manifest.files || !manifest.commit) throw Error('manifest missing files/commit');
  add('core', 'release manifest', true, 'commit ' + manifest.commit.slice(0, 7) + ' · ' + Object.keys(manifest.files).length + ' files');
  for (const file of ['index.html', 'home.js', 'site.css', 'app.html', 'app.js', 'app.css', 'live.html', 'live.js', 'live.css', 'network.css', 'app-workspace.css', 'source.woff2', 'rounds.json', 'evidence.js', 'fhe-manifest.json', 'protocol.html', 'evidence.html', 'docs.html', 'about.html']) {
    const payload = Buffer.from(await (await fetch(base + '/' + file, { signal: timeout(30000), cache: 'no-store' })).arrayBuffer());
    const hash = createHash('sha256').update(payload).digest('hex');
    add('core', 'hash ' + file, manifest.files[file] === hash, manifest.files[file] === hash ? hash.slice(0, 12) : 'served ' + hash.slice(0, 12) + ' ≠ manifest ' + String(manifest.files[file]).slice(0, 12));
  }
} catch (e) { add('core', 'release manifest', false, e.message); }

// ---- Core: public FHE parameter manifest (metadata only; no S3 download) -----------------------------------
try {
  const { res, body } = await fetchWith('/fhe-manifest.json');
  const m = JSON.parse(body);
  parameters = m;
  const valid = m.schemaVersion === 1 && m.sdkVersion === '0.14.9' && m.hostChainId === 97 && m.verificationChainId === 11155111 && /^[0-9a-f]{64}$/.test(m.publicKey?.sha256) && /^[0-9a-f]{64}$/.test(m.crs?.sha256);
  add('core', 'FHE manifest metadata', res.status === 200 && valid, 'sdk ' + m.sdkVersion + ' · host ' + m.hostChainId + ' · key ' + String(m.publicKey?.id).slice(0, 10) + '…');
} catch (e) { add('core', 'FHE manifest metadata', false, e.message); }

// ---- Optional dependencies: reported separately, never mixed with core result -------------------------------
async function rpcChain(url, method = 'eth_chainId', params = []) {
  const res = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }), signal: timeout(12000) });
  const j = await res.json();
  return j.result;
}
// A settled fixture exercises the read path without keys or mutable calls.
try {
  const to = '0xf6de803c23e7ffc563dca42bf389cf573a6758cd';
  const call = data => rpcChain(RPC_BSC, 'eth_call', [{to, data}, 'latest']);
  const [id, asset, round] = await Promise.all([
    rpcChain(RPC_BSC), call('0x38d52e0f'),
    call('0xa23ad88d32722aa5d78bf41438d102075dd00cac554786de0ad27c11f782f40409748e3b')
  ]);
  const word = i => BigInt('0x' + round.slice(2+i*64,66+i*64));
  const ok = id === '0x61' && asset.slice(-40).toLowerCase() === 'bd875fbc6048461f703691793049da082cef9e78'
    && word(1) === 5n && word(3) === 3n && word(4) === 3n;
  add('core','chain 97 guarded round',ok,ok ? 'Official asset, settled, 3 of 3' : 'Unexpected chain, asset or state');
} catch { add('core','chain 97 guarded round',false,'RPC or decoding failure'); }
if (!skipOptional) {
  try { const id = await rpcChain(RPC_SEPOLIA); add('optional', 'Sepolia RPC (FHE key verification)', id === '0xaa36a7', new URL(RPC_SEPOLIA).host + ' · chainId ' + id); }
  catch (e) { add('optional', 'Sepolia RPC (FHE key verification)', false, e.message); }
  try {
    const res = await fetch(ZAMA + '/v2/keyurl', { method: 'GET', signal: timeout(12000), redirect: 'manual' });
    const meta = res.ok ? await res.json() : null;
    const key = meta?.response?.fheKeyInfo?.some(k => k.fhePublicKey?.urls?.includes(parameters?.publicKey?.url));
    const crs = meta?.response?.crs?.['2048']?.urls?.includes(parameters?.crs?.url);
    add('optional', 'Zama key discovery', Boolean(meta?.status === 'succeeded' && key && crs), 'HTTP ' + res.status + ' / key ' + Boolean(key) + ' / CRS ' + Boolean(crs));
  } catch (e) { add('optional', 'Zama key discovery', false, e.message); }
  try {
    const res = await fetch(TIDEPOOL, { signal: timeout(12000), headers: { accept: 'application/json' } });
    let enabled = false;
    let detail = 'HTTP ' + res.status;
    if (res.ok) { const j = await res.json(); enabled = j.enabled === true && j.outlayerContract === 'outlayer.testnet' && j.modes?.includes('basic'); detail += ' · enabled ' + j.enabled; }
    add('optional', 'Tidepool discovery API (historical workspace)', Boolean(enabled), detail);
  } catch (e) { add('optional', 'Tidepool discovery API (historical workspace)', false, e.message); }
}

const core = results.filter((r) => r.group === 'core');
const optional = results.filter((r) => r.group === 'optional');
const coreFailed = core.filter((r) => !r.ok);
const optionalFailed = optional.filter((r) => !r.ok);
const failed = coreFailed.length > 0 || (strictOptional && optionalFailed.length > 0);

if (asJson) {
  console.log(JSON.stringify({ base, checkedAt: new Date().toISOString(), commit: manifest?.commit || null, core: { passed: core.length - coreFailed.length, failed: coreFailed.length, results: core }, optional: { passed: optional.length - optionalFailed.length, failed: optionalFailed.length, results: optional } }, null, 2));
} else {
  console.log(`ClearZero health check · ${base} · ${new Date().toISOString()}`);
  for (const r of core) console.log((r.ok ? 'PASS ' : 'FAIL ') + r.name + ' · ' + r.detail);
  if (optional.length) {
    console.log('-- optional dependencies (reported separately; do not fail core availability) --');
    for (const r of optional) console.log((r.ok ? 'OPTIONAL PASS ' : 'OPTIONAL FAIL ') + r.name + ' · ' + r.detail);
  }
  console.log(`RESULT: core ${core.length - coreFailed.length}/${core.length} passed` + (optional.length ? ` · optional ${optional.length - optionalFailed.length}/${optional.length} passed` : '') + (failed ? ' · FAILED' : ' · OK'));
}
const outArg = args.find((a) => a.startsWith('--out='));
if (outArg) {
  try { fs.writeFileSync(outArg.slice(6), JSON.stringify({ base, checkedAt: new Date().toISOString(), commit: manifest?.commit || null, results }, null, 2)); } catch (e) { console.log('Could not write --out file: ' + e.message); }
}
if (failed) {
  const webhook = process.env.HEALTH_WEBHOOK_URL;
  if (webhook) {
    try {
      await fetch(webhook, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text: 'ClearZero health check failed\n' + results.filter((r) => !r.ok).map((r) => 'FAIL ' + r.name + ' · ' + r.detail).join('\n') }), signal: timeout(15000) });
      console.log('Failure notification posted to HEALTH_WEBHOOK_URL');
    } catch (e) { console.log('Webhook delivery failed: ' + e.message); }
  } else console.log('No HEALTH_WEBHOOK_URL configured; rely on CI failure notification.');
  process.exitCode = 1;
}
