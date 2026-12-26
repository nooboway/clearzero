import fs from 'node:fs';
import { build } from 'esbuild';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
await import('./containment.mjs');

const dir = 'public-demo/';
fs.rmSync(dir, { recursive: true, force: true });
fs.mkdirSync(dir, { recursive: true });
const generated = new Set();

// Static assets
for (const f of fs.readdirSync('frontend/fonts')) {
  generated.add(f);
  // Licence texts are normalised to LF (like HTML/CSS) so font licence hashes do not depend on checkout line endings.
  if (f.endsWith('.txt')) fs.writeFileSync(dir + f, fs.readFileSync('frontend/fonts/' + f, 'utf8').replaceAll('\r\n', '\n'));
  else fs.copyFileSync('frontend/fonts/' + f, dir + f);
}
generated.add('site.css');
// Normalise text assets to LF so artifact hashes are identical regardless of the checkout's line endings.
fs.writeFileSync(dir + 'site.css', fs.readFileSync('frontend/site.css', 'utf8').replaceAll('\r\n', '\n'));
generated.add('fhe-manifest.json');
fs.copyFileSync('evidence/fhe-delivery/manifest.json', dir + 'fhe-manifest.json');
generated.add('rounds.json');
fs.copyFileSync('evidence/benchmarks.json', dir + 'rounds.json');

for (const family of ['tfhe', 'tkms']) {
  const root = 'node_modules/@fhevm/sdk/_esm/wasm/' + family + '/';
  for (const v of fs.readdirSync(root)) {
    const name = family === 'tfhe' ? 'tfhe_bg' : 'kms_lib_bg';
    if (fs.existsSync(root + v + '/' + name + '.wasm')) {
      generated.add(name + '.' + v + '.wasm');
      fs.copyFileSync(root + v + '/' + name + '.wasm', dir + name + '.' + v + '.wasm');
    }
  }
}

// 404
generated.add('404.html');
fs.writeFileSync(
  dir + '404.html',
  '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/site.css"><title>Page unavailable | ClearZero</title><body class="aux"><main><header><a href="/">← ClearZero</a><small>PAGE UNAVAILABLE</small></header><h1>Page unavailable</h1><p>This address does not exist on the ClearZero site. Return to the <a href="/">homepage</a> or open the <a href="/app">clearing workspace</a>.</p></main></body></html>',
);

// Static pages and stylesheets
for (const page of ['index.html', 'app.html', 'live.html', 'protocol.html', 'evidence.html', 'docs.html', 'about.html', 'treasury.html', 'funding.html']) {
  generated.add(page);
  fs.copyFileSync('frontend/' + page, dir + page);
}
generated.add('app.css');
fs.copyFileSync('frontend/app.css', dir + 'app.css');
for (const extraCss of ['live.css', 'network.css', 'home.css', 'app-workspace.css']) {
  generated.add(extraCss);
  fs.writeFileSync(dir + extraCss, fs.readFileSync('frontend/' + extraCss, 'utf8').replaceAll('\r\n', '\n'));
}

// One split build for every public entry:
//   home.js     — reference netting model + local demonstration only (no viem, no network, no FHE)
//   evidence.js — recorded receipts/archive only; viem + ABI live in an on-demand chunk for the chain check
//   app.js      — commercial clearing demonstration (pure simulation; no wallet, viem, ABI or FHE imports)
//   live.js     — live testnet workspace shell and guards; viem + ABI and the FHE SDK are on-demand chunks
const site = await build({
  entryPoints: { home: 'frontend/home.js', evidence: 'frontend/evidence.js', app: 'frontend/sim/app.js', live: 'frontend/workspace.js' },
  outdir: dir,
  splitting: true,
  bundle: true,
  platform: 'browser',
  external: ['node:url'],
  format: 'esm',
  minify: true,
  target: 'es2022',
  metafile: true,
  define: { 'process.env.NODE_ENV': '"production"' },
});
const pinned = Object.entries(site.metafile.outputs)
  .filter(([name, out]) => name.includes('.wasm.base64-') && Object.keys(out.inputs).some((key) => /v(1\.6\.2|0\.14\.3)\//.test(key)))
  .map(([name]) => '/' + name.split('/').pop());
if (pinned.length !== 2) throw Error('Review pinned SDK modules ' + JSON.stringify(pinned));
// Insert the pinned module list only on the live workspace page (the demonstration never loads FHE code).
fs.writeFileSync(dir + 'live.html', fs.readFileSync(dir + 'live.html', 'utf8').replace('</head>', '<meta name="fhe-modules" content="' + pinned.join(',') + '"></head>'));
for (const name of Object.keys(site.metafile.outputs)) generated.add(name.split('/').pop());

// Treasury / funding research tools (unchanged browser bundles)
if (fs.existsSync('treasury/node_modules/@0xbow/privacy-pools-v2-sdk')) {
  generated.add((await import('../treasury/browser-build.mjs')).entry.split('/').pop());
  generated.add('shield.js');
} else throw Error('Install treasury dependencies with npm ci --prefix treasury');
await build({ entryPoints: ['treasury/funding.mjs'], bundle: true, platform: 'browser', format: 'esm', outfile: 'public-demo/funding.js', minify: true });
generated.add('funding.js');

// Normalise text line endings, verify budgets and forbidden patterns, hash every artifact.
const files = {};
for (const name of [...generated].sort()) {
  if (/\.(html|css)$/.test(name)) {
    const text = fs.readFileSync(dir + name, 'utf8').replaceAll('\r\n', '\n');
    fs.writeFileSync(dir + name, text);
  }
  const buffer = fs.readFileSync(dir + name);
  if (name === 'shield.js' && buffer.length > 50000) throw Error('Treasury bootstrap budget exceeded');
  if (!name.endsWith('.wasm') && /0x4e80713f6d0d3e48ccb87d67624be7844e1aef0c|0xf7c0801871910e132f504ed8673253e9a3b71320|eyJ[\w-]{12,}\.[\w-]{12,}\.[\w-]{12,}|BEGIN (?:RSA )?PRIVATE KEY/i.test(buffer.toString())) throw Error('Review artifact ' + name);
  files[name] = createHash('sha256').update(buffer).digest('hex');
}
fs.writeFileSync(dir + 'release.json', JSON.stringify({
  imports: Object.fromEntries(Object.entries(site.metafile.outputs).map(([file, m]) => [file, m.imports])),
  commit: execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(),
  files,
}, null, 2));
console.log('Built', Object.keys(files).length, 'artifacts into', dir);
