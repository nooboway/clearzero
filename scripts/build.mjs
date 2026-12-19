import fs from 'node:fs';
import { build } from 'esbuild';
const load = (f) => JSON.parse(fs.readFileSync(f));
const dir = 'public-demo/';
fs.mkdirSync(dir, { recursive: true });
const h = load('evidence/hcu.json'),
  receipts = load('evidence/receipts.json');
const rounds = fs
  .readdirSync('evidence')
  .filter((x) => x.startsWith('round-'))
  .sort()
  .map((file) => {
    const { id, scenario, hash, ok, block, ms, list } = load('evidence/' + file);
    const rows = Object.entries(receipts).filter(([, r]) => r.scenario === scenario);
    const gas = rows.reduce((s, [, r]) => s + Number(r.gasUsed), 0);
    const hcu = rows.reduce((s, [k]) => s + h[k].globalHCU, 0);
    const depth = Math.max(...rows.map(([k]) => h[k].maxHCUDepth));
    return {
      scenario,
      id,
      hash,
      ok,
      block,
      ms,
      list,
      gas,
      hcu,
      depth,
      transactions: rows.length,
      hashes: rows.map(([k]) => k),
    };
  });
fs.writeFileSync('evidence/benchmarks.json', JSON.stringify(rounds, null, 2));
fs.writeFileSync(dir + 'rounds.json', JSON.stringify(rounds));
fs.copyFileSync('frontend/index.html', dir + 'index.html');
for (const family of ['tfhe', 'tkms']) {
  const root = 'node_modules/@fhevm/sdk/_esm/wasm/' + family + '/';
  for (const v of fs.readdirSync(root)) {
    const name = family === 'tfhe' ? 'tfhe_bg' : 'kms_lib_bg';
    if (fs.existsSync(root + v + '/' + name + '.wasm'))
      fs.copyFileSync(root + v + '/' + name + '.wasm', dir + name + '.' + v + '.wasm');
  }
}
await build({
  entryPoints: ['frontend/app.js'],
  outdir: dir,
  splitting: true,
  bundle: true,
  platform: 'browser',
  external: ['node:url'],
  format: 'esm',
  minify: true,
  define: { 'process.env.NODE_ENV': '"production"' },
});
if(fs.existsSync('treasury/node_modules/@0xbow/privacy-pools-v2-sdk')){await import('../treasury/browser-build.mjs');fs.copyFileSync('frontend/treasury.html','public-demo/treasury.html')}else throw Error('Install treasury dependencies with npm ci --prefix treasury')
await build({entryPoints:['treasury/funding.mjs'],bundle:true,platform:'browser',format:'esm',outfile:'public-demo/funding.js',minify:true})
fs.copyFileSync('frontend/funding.html','public-demo/funding.html')
