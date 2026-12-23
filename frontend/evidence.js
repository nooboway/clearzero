// ClearZero Evidence page — recorded settlement receipts, live read-only round check and the legacy archive.
import { guarded as pairs } from './guard.mjs';
import staging from '../evidence/fhe-delivery/receipts.json';
import preview from '../evidence/engineering-optimization/rc2/receipts.json';
import rounds from '../evidence/benchmarks.json';

const $ = (s) => document.querySelector(s);
const repo = 'https://github.com/nooboway/clearzero/';
// Chain-verification dependencies (viem + contract ABI) are imported only when a visitor explicitly asks
// for a fresh read-only check. The recorded evidence above never waits for the RPC or downloads viem.
let verifierPromise;
async function verifier() {
  if (!verifierPromise) {
    verifierPromise = import('./chain.js').then((chain) => ({ abi: chain.abi, c: chain.c })).catch((error) => { verifierPromise = undefined; throw error; });
  }
  return verifierPromise;
}

function records() {
  const box = $('#records');
  box.innerHTML =
    '<div class="card history">' +
    '<div class="big" style="font-size:clamp(2.8rem,5vw,4.4rem);margin:0">270 → 20 <small>cUSDCMock</small></div>' +
    '<div><h3 style="margin-bottom:6px">Verified fixture · 92.59% less liquidity than gross prefunding</h3>' +
    '<p>A owed B 100, B owed C 90 and C owed A 80. Net positions: A pays 20; B and C each receive 10. Fees and gas are separate.</p></div>' +
    '<div class="band-flow"><div><b>Step 1</b>Reserve 12 cUSDCMock</div><div><b>Step 2</b>Feasibility false · withheld</div><div><b>Step 3</b>Add 8 · check again</div><div><b>Step 4</b>Settled · 0 / 10 / 10</div></div>' +
    '<p>Authorized reconciliation reads A 0, B 10, C 10 cUSDCMock. The public chain exposes stages and the feasibility result, not these private balances. The percentage is arithmetic for this synthetic fixture, not a guaranteed saving.</p>' +
    '<p><a href="https://repo.sourcify.dev/97/' + pairs.official.vault + '" target="_blank" rel="noopener">Verified vault · ' + pairs.official.vault + ' ↗</a></p>' +
    '</div>';

  [staging, preview].forEach(({ id, records: list }, i) => {
    const release = i ? 'f8d6eb4c457985bc82d71ff661790198758acafc' : '10b9e1b446d0d056f25986d160c61a67da07cd7b';
    const proof = i ? '964acfeab2769fd05d3110124ac16cfc1d5578d8' : '0ebe0261c512908037cc5a0a166c13a536b6c26d';
    const path = repo + 'blob/' + proof + '/evidence/' + (i ? 'engineering-optimization/rc2' : 'fhe-delivery') + '/';
    const section = document.createElement('section');
    section.className = 'card record';
    const tx = (r, label) => '<a target="_blank" rel="noopener" href="https://testnet.bscscan.com/tx/' + r.hash + '">' + label + ' ↗</a>';
    const key = list.filter((r) => r.op === 'finish' || r.op === 'reserve');
    section.innerHTML =
      '<div class="row"><h3>' + (i ? 'RC2 round' : 'Staging round') + '</h3><span class="tag tag--ok"><span class="status-dot"></span>' + list.length + ' receipts</span></div>' +
      '<p style="font-size:.92rem">' + (i ? 'Preview deployment. First reserve was withheld; a top-up of 8 settled the round.' : 'Initial browser-signed execution on the staging deployment. Same 12 → withheld → +8 → settled sequence.') + '</p>' +
      '<div class="receipt-actions">' + key.map((r, j) => tx(r, ['First reserve', 'Shortfall (withheld)', 'Top-up reserve', 'Settlement'][j] || r.op)).join('') + '</div>' +
      '<div class="meta"><span><a href="' + repo + 'commit/' + release + '">Release ' + release.slice(0, 7) + '</a></span><span><a href="' + path + 'receipts.json" target="_blank" rel="noopener">Receipts file</a></span><span><a href="' + path + 'round.ndjson" target="_blank" rel="noopener">Authorized round log</a></span></div>' +
      '<details><summary>Round identifier</summary><p class="mono" style="font-size:.76rem">' + id + '</p></details>' +
      '<details><summary>All ' + list.length + ' testnet receipts</summary><div class="receipt-list">' + list.map((r) => tx(r, r.op + ' · ' + r.hash)).join('') + '</div></details>' +
      '<div class="actions-row"><button type="button" class="btn btn--ghost btn--sm record-check">Check current chain status</button><span role="status" style="font-size:.82rem;color:var(--faint)">RPC not queried</span></div>';
    const btn = section.querySelector('button');
    const status = section.querySelector('span[role=status]');
    btn.onclick = async () => {
      btn.disabled = true;
      status.textContent = 'Loading the read-only verification client…';
      try {
        const { c, abi } = await verifier();
        status.textContent = 'Reading BSC testnet…';
        const address = pairs.official.vault;
        const blockNumber = await c.getBlockNumber();
        const [chain, asset, r] = await Promise.all([
          c.getChainId(),
          c.readContract({ address, abi, functionName: 'asset', blockNumber }),
          c.readContract({ address, abi, functionName: 'rounds', args: [id], blockNumber }),
        ]);
        if (chain !== 97 || asset.toLowerCase() !== pairs.official.asset) throw Error();
        status.textContent = 'Live RPC / block ' + blockNumber + ' / ' + (['Missing', 'Open', 'Frozen', 'Checking', 'Short', 'Settled', 'Cancelled'][r[1]] ?? 'Unknown') + ' · fresh read, ' + new Date().toISOString().slice(11, 19) + ' UTC';
      } catch {
        status.textContent = 'Live check unavailable. Recorded evidence remains accessible.';
      } finally {
        btn.disabled = false;
      }
    };
    box.append(section);
  });
}

// Legacy Phase I archive: read-only historical benchmarks, kept for traceability.
function archive() {
  const names = ['Circular', 'Residual', 'Shortfall', 'Recovery', 'Five parties'];
  const rows = [[100, 100, 100], [100, 90, 80], [100, 90, 80], [100, 90, 80], [100, 95, 90, 85, 80]];
  const notes = [
    'All liabilities cancel. No liquidity changes hands.',
    'A pays 20. B and C receive 10 each.',
    'A reserved 12 of 20 required. All obligations remained open.',
    'A reserved another 8 in the same round. The new proof released settlement.',
    'A pays 20. Four recipients receive 5 each.',
  ];
  const nav = $('#archive-nav');
  if (!nav) return;
  function show(i) {
    const r = rounds[i];
    const v = rows[i];
    const n = v.length;
    const gross = v.reduce((a, b) => a + b);
    [...nav.children].forEach((b, j) => {
      b.classList.toggle('active', i === j);
      b.setAttribute('aria-pressed', String(i === j));
    });
    $('#name').textContent = names[i];
    $('#status').textContent = r.ok ? 'Settled' : 'Withheld';
    $('#explain').textContent = notes[i];
    $('#headline').textContent = (r.ok ? gross + ' cleared' : '270 withheld') + ' / ' + (i && r.ok ? 20 : 0) + ' transferred';
    $('#summary').textContent = r.ok
      ? ((1 - (i ? 20 : 0) / gross) * 100).toFixed(1) + '% less payer liquidity vs. gross funding'
      : '8 cUSDCMock funding gap';
    $('#archive tbody').innerHTML = v
      .map((out, j) => {
        const inc = v[(j + n - 1) % n];
        return '<tr><td>Institution ' + 'ABCDE'[j] + '</td><td>' + inc + '</td><td>' + out + '</td><td>' + (inc > out ? '+' : '') + (inc - out) + '</td></tr>';
      })
      .join('');
    const pts = v.map((_, j) => [210 + 140 * Math.sin((j * 2 * Math.PI) / n), 155 - 112 * Math.cos((j * 2 * Math.PI) / n)]);
    $('#graph').innerHTML =
      '<svg viewBox="0 0 420 310" aria-label="Directed obligations">' +
      '<defs><marker id="tip" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0 0L8 4L0 8Z" fill="#cfe6dc"/></marker></defs>' +
      pts.map(([x, y], j) => {
        const [a, b] = pts[(j + 1) % n];
        const m = (a + x) / 2;
        const l = (y + b) / 2;
        const d = Math.hypot(a - x, b - y);
        return '<path d="M' + x + ' ' + y + ' L' + (a - (30 * (a - x)) / d) + ' ' + (b - (30 * (b - y)) / d) + '" stroke="#cfe6dc" stroke-width="2" fill="none" marker-end="url(#tip)"/><rect x="' + (m - 21) + '" y="' + (l - 14) + '" width="42" height="28" rx="2" fill="#0d4a38"/><text x="' + m + '" y="' + (l + 6) + '" fill="#fff" text-anchor="middle">' + v[j] + '</text>';
      }).join('') +
      pts.map(([x, y], j) => '<circle cx="' + x + '" cy="' + y + '" r="24" fill="#f6f3ea"/><text x="' + x + '" y="' + (y + 6) + '" text-anchor="middle" font-weight="650" fill="#15251f">' + 'ABCDE'[j] + '</text>').join('') +
      '</svg>';
    $('#proof').innerHTML = '<a target="_blank" rel="noopener" href="https://testnet.bscscan.com/tx/' + r.hash + '">Block ' + r.block + ' / View receipt ↗</a>';
    $('#metrics').textContent = r.transactions + ' transactions / ' + r.gas.toLocaleString() + ' gas / ' + r.ms / 1000 + 's proof retrieval';
  }
  names.forEach((n, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = n;
    b.onclick = () => show(i);
    nav.append(b);
  });
  show(1);
}

records();
archive();
