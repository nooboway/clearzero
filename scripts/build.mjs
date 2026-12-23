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
  fs.copyFileSync('frontend/fonts/' + f, dir + f);
}
generated.add('site.css');
fs.copyFileSync('frontend/site.css', dir + 'site.css');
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

// Static pages
for (const page of ['index.html', 'app.html', 'protocol.html', 'evidence.html', 'docs.html', 'about.html', 'treasury.html', 'funding.html']) {
  generated.add(page);
  fs.copyFileSync('frontend/' + page, dir + page);
}

// Homepage bundle (reference netting model + local demonstration; no wallet, no network)
const home = await build({
  entryPoints: ['frontend/home.js'],
  outfile: 'public-demo/home.js',
  bundle: true,
  format: 'esm',
  minify: true,
  target: 'es2022',
  metafile: true,
  define: { 'process.env.NODE_ENV': '"production"' },
});
for (const name of Object.keys(home.metafile.outputs)) generated.add(name.split('/').pop());

// Evidence bundle (receipts, archive, read-only chain check)
const evidence = await build({
  entryPoints: ['frontend/evidence.js'],
  outfile: 'public-demo/evidence.js',
  bundle: true,
  format: 'esm',
  minify: true,
  target: 'es2022',
  metafile: true,
  define: { 'process.env.NODE_ENV': '"production"' },
});
for (const name of Object.keys(evidence.metafile.outputs)) generated.add(name.split('/').pop());

// Workspace bundle (viem + lazy FHE SDK chunks; splitting preserved for the pinned WASM modules)
const app = await build({
  entryPoints: { app: 'frontend/workspace.js' },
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
const pinned = Object.entries(app.metafile.outputs)
  .filter(([name, out]) => name.includes('.wasm.base64-') && Object.keys(out.inputs).some((key) => /v(1\.6\.2|0\.14\.3)\//.test(key)))
  .map(([name]) => '/' + name.split('/').pop());
if (pinned.length !== 2) throw Error('Review pinned SDK modules ' + JSON.stringify(pinned));
// Insert the pinned module list only on the workspace page.
fs.writeFileSync(dir + 'app.html', fs.readFileSync(dir + 'app.html', 'utf8').replace('</head>', '<meta name="fhe-modules" content="' + pinned.join(',') + '"></head>'));
for (const name of Object.keys(app.metafile.outputs)) generated.add(name.split('/').pop());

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
  if (/\.(html)$/.test(name)) {
    const text = fs.readFileSync(dir + name, 'utf8').replaceAll('\r\n', '\n');
    fs.writeFileSync(dir + name, text);
  }
  const buffer = fs.readFileSync(dir + name);
  if (name === 'shield.js' && buffer.length > 50000) throw Error('Treasury bootstrap budget exceeded');
  if (!name.endsWith('.wasm') && /0x4e80713f6d0d3e48ccb87d67624be7844e1aef0c|0xf7c0801871910e132f504ed8673253e9a3b71320|eyJ[\w-]{12,}\.[\w-]{12,}\.[\w-]{12,}|BEGIN (?:RSA )?PRIVATE KEY/i.test(buffer.toString())) throw Error('Review artifact ' + name);
  files[name] = createHash('sha256').update(buffer).digest('hex');
}
fs.writeFileSync(dir + 'release.json', JSON.stringify({
  imports: Object.fromEntries(Object.entries(app.metafile.outputs).map(([file, m]) => [file, m.imports])),
  commit: execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(),
  files,
}, null, 2));
console.log('Built', Object.keys(files).length, 'artifacts into', dir);
