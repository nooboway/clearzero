// ClearZero commercial clearing demonstration — controller.
// Simulation only: this module never imports a wallet, viem, the contract ABI or FHE code.
import { installGuide } from './guide.mjs';
import * as M from './model.mjs';
import { renderNetwork } from './network.mjs';
import scenarioA from './data/scenario-a.json';

const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const LOADERS = {
  'network-a': async () => scenarioA,
  'network-b': async () => (await import('./data/scenario-b.json')).default,
  'network-c': async () => (await import('./data/scenario-c.json')).default,
  'network-d': async () => (await import('./data/scenario-d.json')).default,
  custom: async () => (await import('./data/custom.json')).default,
  stress: async () => (await import('./data/stress.json')).default,
};
const SCENARIO_LABELS = {
  'network-a': 'Regional healthcare network', 'network-b': 'Complex regional network', 'network-c': 'Treasury shortfall',
  'network-d': 'Partial eligibility', custom: 'Custom network', stress: 'Stress network',
};

const STEPS = [
  { id: 'network', label: 'Network' },
  { id: 'eligibility', label: 'Eligibility' },
  { id: 'positions', label: 'Positions' },
  { id: 'treasury', label: 'Treasury' },
  { id: 'settlement', label: 'Settle' },
  { id: 'reconciliation', label: 'Reconcile' },
];
const TOOLS = [
  { id: 'obligations', label: 'Obligations' },
  { id: 'counterparties', label: 'Counterparties' },
  { id: 'confidentiality', label: 'Confidentiality' },
  { id: 'evidence', label: 'Evidence' },
];

const state = {
  scenarioId: 'network-a',
  dataset: null,
  pristine: null,
  company: 'corvus',
  lens: 'educator',
  view: 'network',
  calculated: false,
  netMode: 'obligations',
  focus: 'all',
  edgeFilter: 'all',
  relationship: null,
  obFilter: 'all',
  obSearch: '',
  obSort: 'amount-desc',
  obPage: 1,
  obPageSize: 15,
  obDialogMode: 'add',
  status: '',
  statusKind: 'info',
  busy: false,
};

// ------------------------------------------------------------------ state helpers
function setStatus(text, kind = 'info') { state.status = text; state.statusKind = kind; renderStatus(); }
function renderStatus() {
  const el = $('#status');
  el.textContent = state.status;
  el.dataset.kind = state.statusKind;
  el.hidden = !state.status;
}

function company() { return state.dataset.organizations.find((o) => o.id === state.company) || state.dataset.organizations[0]; }

function viewPositions() {
  const ds = state.dataset;
  const calc = M.computePositions(ds);
  const record = (ds.settlements || []).find((s) => s.windowId === ds.window.id) || null;
  if (!record) return { positions: calc, calc, record: null, settled: false };
  const rows = calc.rows.map((r) => {
    const rec = record.positions?.find((x) => x.id === r.id);
    if (!rec) return r;
    const cps = new Set();
    const ids = new Set(record.obligationIds);
    for (const o of ds.obligations) {
      if (!ids.has(o.id)) continue;
      if (o.debtor === r.id) cps.add(o.creditor);
      if (o.creditor === r.id) cps.add(o.debtor);
    }
    return { ...r, payable: rec.payable, receivable: rec.receivable, net: rec.net, netPayable: rec.netPayable, netReceivable: rec.netReceivable, counterparties: [...cps], outCount: rec.outCount ?? 0, inCount: rec.inCount ?? 0 };
  });
  const includedIds = new Set(record.obligationIds);
  const included = ds.obligations.filter((o) => includedIds.has(o.id)).map((o) => ({ ...o, eligible: true, reason: 'eligible' }));
  const positions = {
    ...calc, rows, included,
    gross: record.gross, netLiquidity: record.netLiquidity, reduction: record.reduction, reductionBps: record.reductionBps,
    counts: { ...calc.counts, included: record.obligationCount, excluded: record.excludedCount },
  };
  return { positions, calc, record, settled: true };
}

function canSeeAmounts(ownerId) {
  if (state.lens === 'educator') return true;
  if (state.lens === 'public') return false;
  return ownerId === state.company;
}
function money(minor, ownerId) {
  if (!canSeeAmounts(ownerId)) return 'Confidential';
  return M.formatMoney(minor);
}
function compact(minor, ownerId) {
  if (!canSeeAmounts(ownerId)) return 'Confidential';
  return M.formatCompact(minor);
}
function invoiceVisible(o) {
  return canSeeAmounts(o.debtor) || canSeeAmounts(o.creditor);
}
function fmtDate(iso) { return M.formatDate(iso); }
function money2(minor) { return M.formatMoney(minor); }

function netText(row) {
  if (!canSeeAmounts(row.id)) return 'Net position withheld';
  if (row.netPayable > 0) return 'Pays ' + M.formatMoney(row.netPayable);
  if (row.netReceivable > 0) return 'Receives ' + M.formatMoney(row.netReceivable);
  return 'Balanced';
}
function netHeadline(row) {
  if (!canSeeAmounts(row.id)) return 'Withheld in this lens';
  if (row.netPayable > 0) return 'Pays ' + M.formatMoney(row.netPayable);
  if (row.netReceivable > 0) return 'Receives ' + M.formatMoney(row.netReceivable);
  return 'Balanced';
}
function netKind(row) { if (!canSeeAmounts(row.id)) return 'zero'; return row.netPayable > 0 ? 'pay' : row.netReceivable > 0 ? 'recv' : 'zero'; }

function eligibilityBadge(ob) {
  if (ob.settled) return '<span class="badge badge--settled">Settled</span>';
  if (ob.eligible) return '<span class="badge badge--eligible">Eligible</span>';
  const map = { disputed: 'Disputed', pending: 'Pending approval', excluded: 'Ring-fenced', not_due: 'Not yet due', settled: 'Settled', settled_other: 'Settled earlier' };
  return '<span class="badge badge--excluded">' + esc(map[ob.reason] || 'Excluded') + '</span>';
}

// ------------------------------------------------------------------ chrome (toolbar, rail, heading)
function renderChrome() {
  const ds = state.dataset;
  const vp = viewPositions();
  const co = company();
  const lede = $('#appLede');
  if (lede) {
    if (state.lens === 'public') lede.innerHTML = 'You are viewing the network as a <strong>public observer</strong>. Amounts and net positions are withheld; company names, obligation direction, counts and status remain visible — as they do on a public chain.';
    else if (state.lens === 'company') lede.innerHTML = `You are viewing <strong>${esc(co.name)}</strong>'s side of a fictional network of <strong>${ds.organizations.length}</strong> businesses. Only this company's amounts are shown.`;
    else lede.innerHTML = `You are viewing <strong>${esc(co.name)}</strong> in a fictional network of <strong>${ds.organizations.length}</strong> businesses. ClearZero works out how eligible obligations can offset one another, so each company funds only its net position.`;
  }
  $('#scenarioSelect').value = state.scenarioId;
  const sel = $('#companySelect');
  const rows = new Map(vp.positions.rows.map((r) => [r.id, r]));
  // Payer/receiver status is an encrypted net position in live clearing: the public lens must not expose it through the picker.
  sel.innerHTML = ds.organizations.map((o) => {
    const r = rows.get(o.id);
    const tail = state.lens === 'educator' && r ? (r.netPayable > 0 ? ' — net payer' : r.netReceivable > 0 ? ' — net receiver' : ' — balanced') : '';
    return `<option value="${o.id}">${esc(o.name)}${tail}</option>`;
  }).join('');
  sel.value = state.company;
  $('#lensSelect').value = state.lens;
  $('#windowMeta').textContent = `${ds.window.label} · cut-off ${fmtDate(ds.window.cutoffDate)}${ds.window.status === 'settled' ? ' · settled' : ''}`;
  renderRail(vp);
  renderStatus();
}

function renderRail(vp) {
  const ready = vp.settled ? true : M.treasuryReadiness(state.dataset, vp.calc).ready;
  const done = {
    network: true,
    eligibility: state.calculated || vp.settled,
    positions: state.calculated || vp.settled,
    treasury: vp.settled || (state.calculated && ready),
    settlement: vp.settled,
    reconciliation: vp.settled,
  };
  // State labels describe the condition of each step (derived from the dataset), not pages the visitor has opened.
  const flags = vp.settled
    ? { network: 'done', eligibility: 'done', positions: 'done', treasury: 'done', settlement: 'done', reconciliation: 'done' }
    : {
        network: state.calculated ? 'done' : 'current',
        eligibility: state.calculated ? 'done' : state.view === 'eligibility' ? 'current' : 'todo',
        positions: state.calculated ? 'done' : state.view === 'positions' ? 'current' : 'todo',
        treasury: state.calculated ? (ready ? 'ready' : 'attention') : 'todo',
        settlement: state.calculated ? (ready ? 'todo' : 'attention') : 'todo',
        reconciliation: 'todo',
      };
  const label = (f) => f === 'done' ? 'Complete' : f === 'ready' ? 'Ready to fund' : f === 'attention' ? 'Needs funding' : f === 'current' ? 'Start here' : 'Pending';
  if (state.lens !== 'educator' && !vp.settled) flags.treasury = flags.settlement = 'todo';
  const steps = STEPS.map((s, i) => `<button type="button" class="step-btn" data-view="${s.id}" ${state.view === s.id ? 'aria-current="step"' : ''} data-state="${flags[s.id]}"><span class="step-btn__num" aria-hidden="true">${i + 1}</span><span class="step-btn__label">${esc(s.label)}</span><span class="step-btn__state">${label(flags[s.id])}</span></button>`).join('');
  const tools = TOOLS.map((s) => `<button type="button" class="step-btn step-btn--tool" data-view="${s.id}" ${state.view === s.id ? 'aria-current="page"' : ''}>${esc(s.label)}</button>`).join('');
  $('#stepRail').innerHTML = `<div class="step-rail__group" role="group" aria-label="Clearing steps"><span class="step-rail__caption">Clearing steps</span><div class="step-rail__items">${steps}</div></div><div class="step-rail__group step-rail__group--tools" role="group" aria-label="Ledger and context"><span class="step-rail__caption">Ledger and context</span><div class="step-rail__items">${tools}</div></div>`;
}

// ------------------------------------------------------------------ view: network
function networkDims() {
  return window.innerWidth < 760 ? { width: 640, height: 840 } : { width: 1120, height: 700 };
}

// Use the filtered, directed edges already drawn. No weight, amount or rank
// affects the choices, including when the public observer lens is active.
function bindRelationshipPicker(view) {
  const picker = view.querySelector('.relationship-picker');
  if (!picker) return;
  picker.addEventListener('toggle', () => {
    if (!picker.open || $('#edgeFrom', picker).options.length) return;
    const companies = [...state.dataset.organizations].sort((a,b) => a.name.localeCompare(b.name));
    const pairs = new Map();
    for (const {dataset: {edgeFrom, edgeTo}} of view.querySelectorAll('.net-edge-hit')) {
      if (!pairs.has(edgeFrom)) pairs.set(edgeFrom, new Set());
      pairs.get(edgeFrom).add(edgeTo);
    }
    const from = $('#edgeFrom', picker);
    const to = $('#edgeTo', picker);
    const options = ids => companies.filter(o => ids.has(o.id)).map(o => new Option(o.name, o.id));
    from.replaceChildren(...options(pairs));
    if (pairs.has(state.company)) from.value = state.company;
    const update = () => to.replaceChildren(...options(pairs.get(from.value)));
    from.onchange = update;
    update();
  });
}

function inspectPair(from, to) {
  state.relationship = { from, to };
  state.netMode = 'obligations';
  state.focus = 'all';
  if (state.view !== 'network') {
    state.view = 'network';
    state.edgeFilter = 'all';
    state.status = '';
  }
  render();
  $('.relation-head h3')?.focus();
}

function viewNetwork() {
  const ds = state.dataset;
  const vp = viewPositions();
  const p = vp.positions;
  const co = company();
  const row = p.rows.find((r) => r.id === co.id) || { payable: 0, receivable: 0, net: 0, netPayable: 0, netReceivable: 0, counterparties: [] };
  const tr = vp.settled ? null : M.treasuryReadiness(ds, vp.calc);
  const tre = tr ? tr.rows.find((r) => r.id === co.id) : null;
  const windowObjs = ds.obligations.filter((o) => (vp.record ? vp.record.obligationIds.includes(o.id) : (vp.calc.included.some((x) => x.id === o.id))) || (!o.settled && vp.calc.excluded.some((x) => x.id === o.id)));
  const filtered = state.edgeFilter === 'eligible' ? windowObjs.filter((o) => !vp.calc.excluded.some((x) => x.id === o.id) || vp.settled) : state.edgeFilter === 'excluded' ? windowObjs.filter((o) => vp.calc.excluded.some((x) => x.id === o.id) && !o.settled) : windowObjs;
  const dims = networkDims();
  const svg = renderNetwork({
    dataset: { ...ds, obligations: filtered },
    positions: { ...p, included: state.edgeFilter === 'excluded' ? [] : p.included, excluded: state.edgeFilter === 'eligible' ? [] : (vp.settled ? [] : vp.calc.excluded) },
    mode: state.netMode, focus: state.focus, edgeFilter: 'all', selected: state.company, lens: state.lens, highlightRelation: state.relationship,
    width: dims.width, height: dims.height,
  });
  // top counterparties for the selected company
  const cpRows = counterpartiesOf(vp).slice(0, 5);
  const next = vp.settled
    ? `<button type="button" class="btn" data-go="reconciliation">View reconciliation <span class="arr" aria-hidden="true">→</span></button>`
    : !state.calculated
      ? `<button type="button" class="btn" data-go="eligibility">Check eligibility <span class="arr" aria-hidden="true">→</span></button>`
      : state.lens !== 'educator' ? '<button class="btn" data-go="positions">Review positions</button>'
      : !tr.ready
        ? `<button type="button" class="btn" data-go="treasury">Resolve funding shortfall <span class="arr" aria-hidden="true">→</span></button>`
        : `<button type="button" class="btn" data-go="settlement">Settle the clearing round <span class="arr" aria-hidden="true">→</span></button>`;
  const stress = ds.organizations.length > 40;
  const relation = state.relationship && state.netMode === 'obligations' ? relationHtml(vp) : '';
  const lensNote = state.lens === 'public' ? 'Public-observer lens: amounts are hidden and line thickness is uniform. Counts, direction and status remain visible — as metadata does on a public chain.' : state.lens === 'company' ? `Company lens: you see ${esc(co.name)}'s amounts. Other companies' amounts, edge weights and payer/receiver status are hidden.` : 'Educator lens: this demonstration shows the whole dataset. In live clearing, amounts are encrypted and visible only to authorised participants.';
  const stateLine = state.netMode === 'after'
    ? vp.settled ? 'Settled through the clearing treasury.' : 'Calculated positions only. Gross obligations remain outstanding until settlement.'
    : 'Highlighted arrows run from debtor to creditor. Dashed lines include obligations outside the window.';

  return `
  <div class="stage-head">
    <div>
      <h2 tabindex="-1">${esc(co.name)}</h2>
      <p class="view-sub">${esc(co.sector)} · ${row.counterparties.length} counterparties · ${(row.outCount || 0) + (row.inCount || 0)} eligible obligations in this window${vp.settled ? ' · settled' : ''}</p>
    </div>
    <div class="seg seg--stage" role="group" aria-label="Network view">
      <button type="button" data-action="net-mode" data-value="obligations" aria-pressed="${state.netMode === 'obligations'}">Gross obligations</button>
      <button type="button" data-action="net-mode" data-value="after" aria-pressed="${state.netMode === 'after'}">Net settlement positions</button>
    </div>
  </div>
  <div class="workspace-grid">
    <section class="stage-panel on-night" aria-label="Commercial network">
      <div class="stage-panel__tools">
        <div class="seg seg--night" role="group" aria-label="Network focus">
          <button type="button" data-action="focus" data-value="all" aria-pressed="${state.focus === 'all'}">Whole network</button>
          <button type="button" data-action="focus" data-value="company" aria-pressed="${state.focus === 'company'}">${esc(co.short || co.name)} and neighbours</button>
        </div>
        ${state.netMode === 'obligations' ? `<label class="net-filter">Show
          <select data-change="edgeFilter">
            <option value="all"${state.edgeFilter === 'all' ? ' selected' : ''}>All obligations in window</option>
            <option value="eligible"${state.edgeFilter === 'eligible' ? ' selected' : ''}>Eligible only${vp.settled ? ' (settled)' : ''}</option>
            <option value="excluded"${state.edgeFilter === 'excluded' ? ' selected' : ''}>Excluded only</option>
          </select></label>` : ''}
      </div>
      ${state.netMode === 'obligations' && filtered.length ? `<details class="relationship-picker">
        <summary>Inspect a relationship by name</summary>
        <div>
          <label>Debtor<select id="edgeFrom"></select></label>
          <label>Creditor<select id="edgeTo"></select></label>
          <button type="button" class="btn" data-action="inspect-pair">Inspect invoices</button>
        </div>
      </details>` : ''}
      <button type="button" class="skip" data-action="skip-graph">Skip graph to company position</button>
      <div class="net-canvas">${svg}</div>
      ${relation}
      ${stress ? `<p class="net-note">100 companies and ${ds.obligations.length.toLocaleString('en-US')} obligations. For legibility only the selected company is labelled; arrows are aggregated by counterparty pair. Focus the selected company, or use Counterparties and Obligations for exact figures.</p>` : ''}
      <div class="net-foot">
        <p class="stage-panel__state">${esc(stateLine)}</p>
        ${state.netMode === 'obligations' ? `<ul class="net-legend"  aria-label="How to read the network">
          <li><span class="lg lg--edge" aria-hidden="true"></span>Debtor → creditor</li>
          ${state.lens==='educator'?'<li>Thicker lines carry larger totals</li>':''}
          <li><span class="lg lg--dash" aria-hidden="true"></span>Dashed = outside this window</li>
          <li><span class="lg lg--sel" aria-hidden="true"></span>Gold ring = selected company</li>
        </ul>` : ''}
        <p class="lens-note">${lensNote}</p>
      </div>
    </section>
    <aside class="position-panel" aria-label="${esc(co.name)} position">
      <h3 tabindex="-1">${esc(co.name)}</h3>
      <p class="position-sector">${esc(co.sector)} · ${esc(ds.window.label)}</p>
      <div class="figures">
        <div class="figure"><span>Payables</span><strong>${money(row.payable, co.id)}</strong><small>${row.outCount || 0} outgoing obligations</small></div>
        <div class="figure"><span>Receivables</span><strong>${money(row.receivable, co.id)}</strong><small>${row.inCount || 0} incoming obligations</small></div>
      </div>
      <div class="net-position net-position--${canSeeAmounts(co.id) ? netKind(row) : 'zero'}">
        <span>Net position</span>
        <strong>${netHeadline(row)}</strong>
        <small>${!canSeeAmounts(co.id) ? 'Amounts and net positions are hidden in this lens' : row.netPayable > 0 ? 'Funds this amount into the clearing treasury' : row.netReceivable > 0 ? 'Credited this amount by the clearing treasury' : 'Payables equal receivables'}</small>
      </div>
      <dl class="position-facts">
        <div><dt>Eligible obligations</dt><dd>${(row.outCount || 0) + (row.inCount || 0)} of ${(row.outAll !== undefined ? row.outCount : 0) + (row.inCount || 0) + excludedForCompany(vp, co.id)} for this company</dd></div>
        <div><dt>Counterparties</dt><dd>${row.counterparties.length}</dd></div>
        <div><dt>Window requirement</dt><dd>${!canSeeAmounts(co.id) ? 'Withheld in this lens' : vp.settled ? 'Settled' : row.netPayable > 0 ? money(row.netPayable, co.id) + ' required' : 'No funding required'}</dd></div>
        ${tre && row.netPayable > 0 && canSeeAmounts(co.id) ? `<div><dt>Simulated treasury</dt><dd>${money(tre.available, co.id)} available${tre.shortfall > 0 ? ' · shortfall ' + money(tre.shortfall, co.id) : ''}</dd></div>` : ''}
        ${vp.settled ? `<div><dt>Outcome</dt><dd>Paid ${money(recordMove(vp.record, co.id)?.paid, co.id)} · received ${money(recordMove(vp.record, co.id)?.received, co.id)}</dd></div>` : ''}
      </dl>
      ${next}
      <p class="position-hint">${state.lens === 'public' ? 'Public-observer lens: counts, direction and status are visible; amounts and net positions are withheld.' : state.lens === 'company' ? `Company lens: only ${esc(co.name)}'s amounts are shown. Other companies' amounts and positions are withheld.` : 'You are viewing this company\'s side of the network. Switch “Viewing as” above to see another participant\'s position.'}</p>
    </aside>
  </div>
  <div class="summary-band" aria-label="Network clearing summary">
    <div><span>Gross eligible obligations</span><strong>${money(p.gross)}</strong><small>${p.counts.included} obligations included</small></div>
    <div><span>Net liquidity required</span><strong>${money(p.netLiquidity)}</strong><small>Sum of every net payer's position</small></div>
    <div><span>Liquidity reduction</span><strong>${aggregatePct(p.reductionBps)}</strong><small>${state.lens === 'educator' ? money(p.reduction) + ' less than settling gross' : 'Aggregate figures are hidden in this lens'}${p.counts.excluded ? ` · ${p.counts.excluded} obligations excluded` : ''}</small></div>
  </div>
  ${state.lens === 'public' && cpRows.length ? `<p class="view-note" style="margin-top:22px">Largest relationships for ${esc(co.name)} are withheld in the public-observer lens. Switch the visibility lens to see amounts and net positions.</p>` : ''}
  ${cpRows.length && state.lens !== 'public' ? `<div class="mini-table"><h3>Largest relationships for ${esc(co.name)}</h3><div class="table-scroll"><table class="data-table"><thead><tr><th scope="col">Counterparty</th><th scope="col">Relationship</th><th scope="col">You owe</th><th scope="col">Owed to you</th><th scope="col">Net</th></tr></thead><tbody>${cpRows.map((c) => `<tr><td>${esc(c.name)}</td><td>${esc(c.relation)}</td><td class="num">${money(c.owe, co.id)}</td><td class="num">${money(c.owed, co.id)}</td><td class="num">${c.net > 0 ? 'You are owed ' + money(c.net, co.id) : c.net < 0 ? 'You owe ' + money(-c.net, co.id) : 'Square'}</td></tr>`).join('')}</tbody></table></div><p class="view-foot"><button type="button" class="link-btn" data-go="counterparties">All counterparties</button> · <button type="button" class="link-btn" data-go="obligations">Open the obligations ledger</button></p></div>` : ''}
  `;
}

function namePct(bps) { return M.formatBps(bps); }
// Aggregate liquidity figures (network gross, net requirement, reduction %) are not visible to a single
// participant or to a public observer in this demonstration — only the educator lens shows the whole dataset.
function aggregatePct(bps) { return state.lens === 'educator' ? M.formatBps(bps) : 'Confidential'; }
function recordMove(record, id) { return record ? record.movements.find((m) => m.id === id) || { paid: 0, received: 0, before: 0, after: 0 } : null; }
function excludedForCompany(vp, id) {
  if (vp.settled) return vp.record.excludedCount;
  return (vp.calc.excluded || []).filter((o) => (o.debtor === id || o.creditor === id)).length;
}
function counterpartiesOf(vp) {
  const p = vp.positions;
  const map = new Map();
  const co = state.company;
  // counterparties derived from included, excluded-open and settled-in-window obligations
  const seen = new Set();
  const list = vp.settled
    ? state.dataset.obligations.filter((o) => vp.record.obligationIds.includes(o.id) || !o.settled)
    : state.dataset.obligations;
  for (const o of list) {
    if (seen.has(o.id)) continue; seen.add(o.id);
    if (o.debtor !== co && o.creditor !== co) continue;
    const other = o.debtor === co ? o.creditor : o.debtor;
    let c = map.get(other);
    if (!c) { c = { id: other, name: state.dataset.organizations.find((x) => x.id === other).name, owe: 0, owed: 0, count: 0, eligible: 0, excludedOpen: 0, isSupplier: false, isCustomer: false }; map.set(other, c); }
    c.count++;
    if (o.creditor === other) { c.owe += o.amount; c.isSupplier = true; } else { c.owed += o.amount; c.isCustomer = true; }
    const inWindow = vp.settled ? vp.record.obligationIds.includes(o.id) : vp.calc.included.some((x) => x.id === o.id);
    if (inWindow) c.eligible++; else if (!o.settled) c.excludedOpen++;
  }
  return [...map.values()].map((c) => ({ ...c, net: c.owed - c.owe, relation: c.isSupplier && c.isCustomer ? 'Supplier and customer' : c.isSupplier ? 'Supplier — you owe' : 'Customer — owes you', volume: c.owe + c.owed })).sort((a, b) => state.lens === 'public' ? a.name.localeCompare(b.name) : b.volume - a.volume);
}

function relationHtml(vp) {
  const { from, to } = state.relationship;
  const orgs = new Map(state.dataset.organizations.map((o) => [o.id, o]));
  const list = state.dataset.obligations.filter((o) => (o.debtor === from && o.creditor === to));
  const total = list.reduce((a, o) => a + o.amount, 0);
  const owner = from === state.company || to === state.company ? state.company : null;
  return `<div class="relation-card" role="region" aria-label="Relationship detail">
    <div class="relation-head"><h3 tabindex="-1">${esc(orgs.get(from)?.name)} → ${esc(orgs.get(to)?.name)}</h3><button type="button" class="link-btn" data-action="close-relation">Close</button></div>
    <p class="relation-sub">${list.length} obligation${list.length === 1 ? '' : 's'} · total ${money(total, owner)}. ${list.some((o) => !vp.calc.included.some((x) => x.id === o.id) && !o.settled) ? 'Some of these are outside this window (shown dashed in the network).' : ''}</p>
    <div class="table-scroll"><table class="data-table"><thead><tr><th scope="col">Reference</th><th scope="col">Description</th><th scope="col">Due</th><th scope="col">Amount</th><th scope="col">Status</th></tr></thead><tbody>
      ${list.map((o) => { const a = vp.calc.obligations.find((x) => x.id === o.id) || o; return `<tr><td class="mono-cell">${invoiceVisible(o) ? esc(o.id) : 'Withheld'}</td><td>${invoiceVisible(o) ? esc(o.description) : 'Withheld'}</td><td>${invoiceVisible(o) ? fmtDate(o.dueDate) : 'Withheld'}</td><td class="num">${money(o.amount, owner)}</td><td>${eligibilityBadge(a)}</td></tr>`; }).join('')}
    </tbody></table></div>
    ${from !== state.company ? `<button type="button" class="link-btn" data-action="select-company" data-company="${from}">View network as ${esc(orgs.get(from)?.short || '')}</button>` : ''}
  </div>`;
}

// ------------------------------------------------------------------ view: eligibility
function viewEligibility() {
  const ds = state.dataset;
  const vp = viewPositions();
  const p = vp.positions;
  const calc = vp.calc;
  const reasons = new Map();
  for (const o of (vp.settled ? [] : calc.excluded)) {
    const r = reasons.get(o.reason) || { reason: o.reason, count: 0, amount: 0 };
    r.count++; r.amount += o.amount; reasons.set(o.reason, r);
  }
  const excludedList = vp.settled ? [] : calc.excluded;
  const includedGross = vp.settled ? vp.record.gross : calc.gross;
  const reasonRows = [...reasons.values()].sort((a, b) => state.lens === 'educator' ? b.amount - a.amount : a.reason.localeCompare(b.reason));
  return `
  <div class="view-head"><div><h2 tabindex="-1">Which obligations can enter this clearing window?</h2>
    <p class="view-sub">${esc(ds.window.label)} · cut-off ${fmtDate(ds.window.cutoffDate)}. An obligation is included when it is approved, undisputed, due on or before the cut-off and not ring-fenced. Everything else stays outstanding.</p></div></div>
  <div class="summary-band">
    <div><span>Included in this window</span><strong>${(vp.settled ? vp.record.obligationCount : calc.counts.included)} obligations</strong><small>${money(includedGross)} of gross obligations can be offset</small></div>
    <div><span>Excluded from this window</span><strong>${vp.settled ? vp.record.excludedCount : calc.counts.excluded} obligations</strong><small>${vp.settled ? 'Excluded at the time this window settled' : money(excludedList.reduce((a, o) => a + o.amount, 0)) + ' remains outstanding outside this clearing calculation'}</small></div>
    <div><span>Why items are excluded</span><strong>${reasonRows.length ? reasonRows.length + (reasonRows.length === 1 ? ' reason' : ' reasons') : (vp.settled ? 'Window settled' : 'Nothing excluded')}</strong><small>${reasonRows.map((r) => esc(M.REASONS[r.reason]) + ' (' + r.count + ')').join(', ') || (vp.settled ? 'Settlement discharged every included obligation.' : 'Every obligation is eligible')}</small></div>
  </div>
  ${reasonRows.length ? `<div class="reason-grid">${reasonRows.map((r) => `<div class="reason"><span>${esc(M.REASONS[r.reason])}</span><strong>${r.count}</strong><small>${money(r.amount)}</small></div>`).join('')}</div>` : ''}
  ${excludedList.length ? `<div class="card card--flush view-card"><div class="card__pad"><h3>Excluded obligations</h3><p class="view-sub">These invoices stay outstanding. Disputed or unapproved items can be resolved with the counterparty; future-dated items become eligible in a later window; ring-fenced items stay out until that designation is removed.</p></div>
    <div class="table-scroll"><table class="data-table"><thead><tr><th scope="col">Reference</th><th scope="col">Debtor → creditor</th><th scope="col">Description</th><th scope="col">Due</th><th scope="col">Amount</th><th scope="col">Why excluded</th></tr></thead><tbody>
    ${excludedList.slice(0, 60).map((o) => `<tr><td class="mono-cell">${invoiceVisible(o) ? esc(o.id) : 'Withheld'}</td><td>${esc(shortOf(o.debtor))} → ${esc(shortOf(o.creditor))}</td><td>${invoiceVisible(o) ? esc(o.description) : 'Withheld'}</td><td>${invoiceVisible(o) ? fmtDate(o.dueDate) : 'Withheld'}</td><td class="num">${money(o.amount)}</td><td>${esc(M.REASONS[o.reason] || o.reason)}</td></tr>`).join('')}
    </tbody></table></div>${excludedList.length > 60 ? `<p class="card__pad view-foot">Showing the first 60 of ${excludedList.length} excluded obligations. The full ledger is under Obligations.</p>` : ''}</div>` : ''}
  <div class="cta-row">
    ${vp.settled ? `<button type="button" class="btn" data-go="reconciliation">View reconciliation <span class="arr" aria-hidden="true">→</span></button>` : !state.calculated ? `<button type="button" class="btn" data-action="calculate">Calculate net positions <span class="arr" aria-hidden="true">→</span></button>` : `<button type="button" class="btn" data-go="positions">View the clearing statement <span class="arr" aria-hidden="true">→</span></button>`}
    <button type="button" class="link-btn" data-go="obligations">Inspect or edit obligations</button>
  </div>
  <p class="view-note">Eligibility for a clearing window is a commercial and contractual decision. The simulation applies one explicit rule so you can see its effect; it does not decide what may legally be offset.</p>
  `;
}

function shortOf(id) { return state.dataset.organizations.find((o) => o.id === id)?.short || id; }

// ------------------------------------------------------------------ view: positions
function viewPositionsView() {
  const ds = state.dataset;
  const vp = viewPositions();
  const p = vp.positions;
  const co = company();
  const row = p.rows.find((r) => r.id === state.company);
  if (!state.calculated && !vp.settled) {
    return `<div class="view-head"><div><h2 tabindex="-1">Clearing statement</h2><p class="view-sub">Net positions follow from the obligations eligible in this window. They are calculated when you ask for them.</p></div></div>
    <div class="empty-state"><h3>Positions not calculated yet</h3><p>Review which obligations qualify, then calculate each company's net position. For ${esc(co.name)}, ${money(row.payable, co.id)} of eligible payables and ${money(row.receivable, co.id)} of eligible receivables are waiting to be offset.</p><div class="cta-row"><button type="button" class="btn" data-action="calculate">Calculate net positions <span class="arr" aria-hidden="true">→</span></button><button type="button" class="link-btn" data-go="eligibility">Review eligibility first</button></div></div>`;
  }
  const maxPay = Math.max(1, ...p.rows.map((r) => r.payable));
  const sorted = state.lens === 'educator' ? [...p.rows].sort((a, b) => b.netPayable - a.netPayable || b.netReceivable - a.netReceivable) : [...p.rows].sort((a, b) => a.name.localeCompare(b.name));
  const grossOfCompany = row.payable;
  const ownReduction = row.netPayable > 0 ? grossOfCompany - row.netPayable : 0;
  return `
  <div class="view-head"><div><h2 tabindex="-1">Clearing statement</h2>
    <p class="view-sub">${esc(ds.window.label)} · cut-off ${fmtDate(ds.window.cutoffDate)}. Gross eligible obligations are offset into each company's net position. All figures derive from the ${p.counts.included} included obligations; amounts are in USD.</p></div></div>
  <div class="summary-band">
    <div><span>Gross eligible obligations</span><strong>${money(p.gross)}</strong><small>What the network would settle if every invoice were paid in full</small></div>
    <div><span>Net liquidity required</span><strong>${money(p.netLiquidity)}</strong><small>Sum of the net payers' positions</small></div>
    <div><span>Liquidity reduction</span><strong>${aggregatePct(p.reductionBps)}</strong><small>${state.lens === 'educator' ? money(p.reduction) + ' less cash required for this window' : 'Aggregate figures are hidden in this lens'}</small></div>
    <div><span>Your company, ${esc(co.short || co.name)}</span><strong>${netText(row)}</strong><small>${!canSeeAmounts(row.id) ? 'Position withheld' : row.netPayable > 0 ? `Offsets ${money(ownReduction, co.id)} of ${money(row.payable, co.id)} gross payables` : row.netReceivable > 0 ? 'No funding needed — you are a net receiver' : 'Payables and receivables match exactly'}</small></div>
  </div>
  <div class="card view-card">
    <h3>Gross obligations against required liquidity</h3>
    ${state.lens === 'educator' ? `<div class="compare-bars" role="img" aria-label="Gross eligible obligations ${money2(p.gross)} compared with net liquidity required ${money2(p.netLiquidity)}">
      <div class="cbar"><span class="cbar__label">Gross eligible</span><div class="cbar__track"><div class="cbar__fill cbar__fill--gross" style="width:100%"></div></div><span class="cbar__value">${money(p.gross)}</span></div>
      <div class="cbar"><span class="cbar__label">After netting</span><div class="cbar__track"><div class="cbar__fill cbar__fill--net" style="width:${p.gross ? Math.max(1.5, (100 * p.netLiquidity) / p.gross).toFixed(2) : 0}%"></div></div><span class="cbar__value">${money(p.netLiquidity)}</span></div>
    </div>` : '<p class="view-note">Network-wide liquidity figures are hidden in the selected-company and public-observer lenses. Your own position above is what a participant sees. Switch to the Educator lens to compare gross obligations with the network’s required liquidity.</p>'}
    <p class="view-note">Netting reduces the liquidity that must be available at settlement; it does not forgive debt. Included obligations are discharged in full through the clearing treasury, and every net position is derived from obligations approved for this window.</p>
  </div>
  <div class="card card--flush view-card">
    <div class="card__pad"><h3>Participant positions</h3><p class="view-sub">${state.lens === 'educator' ? 'Sorted by net payable. Select a company to view its side of the network.' : 'Listed alphabetically; net amounts and positions are withheld in this lens. Select a company to view its side of the network.'}</p></div>
    <div class="table-scroll"><table class="data-table data-table--positions"><thead><tr><th scope="col">Company</th><th scope="col">Payables</th><th scope="col">Receivables</th><th scope="col">Net position</th>${state.lens === 'educator' ? '<th scope="col">Share of gross</th>' : ''}<th scope="col"><span class="sr-only">Action</span></th></tr></thead><tbody>
      ${sorted.map((r) => `<tr class="${r.id === state.company ? 'is-selected-row' : ''}"><td><strong>${esc(r.name)}</strong>${r.id === state.company ? ' <span class="you-tag">viewing</span>' : ''}</td><td class="num">${money(r.payable, r.id)}</td><td class="num">${money(r.receivable, r.id)}</td><td class="num net-cell net-cell--${netKind(r)}">${netText(r)}</td>${state.lens === 'educator' ? `<td class="bar-cell"><span class="mini-bar" aria-hidden="true"><span style="width:${Math.max(1, Math.round((100 * r.payable) / maxPay))}%"></span></span><span class="pct-text">${p.gross ? ((100 * r.payable) / p.gross).toFixed(1) : '0.0'}% of gross</span></td>` : ''}<td><button type="button" class="link-btn" data-action="select-company" data-company="${r.id}">View</button></td></tr>`).join('')}
    </tbody></table></div>
  </div>
  <div class="cta-row">
    ${vp.settled ? `<button type="button" class="btn" data-go="reconciliation">View reconciliation <span class="arr" aria-hidden="true">→</span></button>` : `<button type="button" class="btn" data-go="treasury">Review treasury readiness <span class="arr" aria-hidden="true">→</span></button><button type="button" class="link-btn" data-action="net-mode-jump" data-value="after">See the net settlement network</button>`}
  </div>
  <p class="view-note">Accounting checks passed: total payables equal total receivables (${money(p.eligibleGrossPayable)}), net positions sum to zero, and net payables equal net receivables (${money(p.netLiquidity)}).</p>
  `;
}

// ------------------------------------------------------------------ view: treasury
function viewTreasury() {
  const ds = state.dataset;
  const vp = viewPositions();
  if (!state.calculated && !vp.settled) {
    return `<div class="view-head"><div><h2 tabindex="-1">Treasury readiness</h2><p class="view-sub">Funding requirements depend on the calculated net positions.</p></div></div><div class="empty-state"><h3>Calculate the positions first</h3><p>Once the clearing statement exists, each net payer's requirement can be compared with its simulated treasury balance.</p><div class="cta-row"><button type="button" class="btn" data-action="calculate">Calculate net positions <span class="arr" aria-hidden="true">→</span></button></div></div>`;
  }
  if (vp.settled) {
    const rec = vp.record;
    return `<div class="view-head"><div><h2 tabindex="-1">Treasury after settlement</h2><p class="view-sub">${esc(ds.window.label)} settled under ${esc(rec.id)}. Funding was complete before settlement was allowed; balances below are the simulated treasury positions after settlement.</p></div></div>
    <div class="card card--flush view-card"><div class="table-scroll"><table class="data-table"><thead><tr><th scope="col">Company</th><th scope="col">Net position at settlement</th><th scope="col">Paid into treasury</th><th scope="col">Received from treasury</th><th scope="col">Balance before</th><th scope="col">Balance after</th></tr></thead><tbody>
      ${rec.movements.map((m) => `<tr><td>${esc(nameOf(m.id))}</td><td class="num">${m.net < 0 ? 'Pays ' + money(-m.net, m.id) : m.net > 0 ? 'Receives ' + money(m.net, m.id) : 'Balanced'}</td><td class="num">${money(m.paid, m.id)}</td><td class="num">${money(m.received, m.id)}</td><td class="num">${money(m.before, m.id)}</td><td class="num">${money(m.after, m.id)}</td></tr>`).join('')}
    </tbody></table></div></div>
    <div class="cta-row"><button type="button" class="btn" data-go="reconciliation">Continue to reconciliation <span class="arr" aria-hidden="true">→</span></button></div>`;
  }
  const tr = M.treasuryReadiness(ds, vp.calc);
  const co = company();
  return `
  <div class="view-head"><div><h2 tabindex="-1">Can every net payer fund its position?</h2>
    <p class="view-sub">Each net payer needs its net payable available at settlement. Simulated treasury balances stand in for each company's cash. In the live protocol, payers deposit and reserve funds in the clearing vault; here the same requirement is checked against a simulated balance.</p></div></div>
  <div class="summary-band summary-band--readiness" data-ready="${tr.ready}">
    <div><span>Required from net payers</span><strong>${money(tr.required)}</strong><small>${tr.payers.length} net payers</small></div>
    <div><span>Held by net payers</span><strong>${money(tr.payers.reduce((a, r) => a + r.available, 0))}</strong><small>Simulated available balance of the payers</small></div>
    <div><span>${tr.ready ? 'Funding status' : 'Shortfall'}</span><strong>${tr.ready ? 'Fully funded' : money(tr.totalShortfall)}</strong><small>${tr.ready ? 'Every net payer can cover its position' : tr.payers.filter((r) => r.shortfall > 0).length + ' net payer' + (tr.payers.filter((r) => r.shortfall > 0).length > 1 ? 's are' : ' is') + ' short — settlement stays blocked'}</small></div>
  </div>
  ${!tr.ready ? `<p class="short-callout" role="note"><strong>Shortfall to resolve:</strong> ${tr.payers.filter((r) => r.shortfall > 0).map((r) => `${esc(r.name)} (${money(r.shortfall, r.id)})`).join(' and ')}. Add simulated funding in the highlighted rows below; settlement stays blocked until every one is covered.</p>` : ''}
  <div class="card card--flush view-card">
    <div class="card__pad"><h3>Participant funding requirements</h3><p class="view-sub">Companies with a net payable position must hold at least that amount. Net receivers need no funding and are credited at settlement. ClearZero does not lend, finance or advance funds to participants.</p></div>
    <div class="table-scroll"><table class="data-table"><thead><tr><th scope="col">Company</th><th scope="col">Net payable</th><th scope="col">Available simulated funds</th><th scope="col">Shortfall</th><th scope="col">Simulated funding</th></tr></thead><tbody>
      ${tr.payers.map((r) => {
        const short = r.shortfall > 0;
        return `<tr class="${short ? 'row-shortfall' : ''}"><td><strong>${esc(r.name)}</strong>${r.id === state.company ? ' <span class="you-tag">viewing</span>' : ''}</td><td class="num">${money(r.required, r.id)}</td><td class="num">${money(r.available, r.id)}</td><td class="num ${short ? 'short-cell' : ''}">${short ? money(r.shortfall, r.id) : 'None'}</td><td>${short ? `<div class="fund-inline"><label class="sr-only" for="fund-${r.id}">Simulated funding to add for ${esc(r.name)}</label><input id="fund-${r.id}" data-fund-input="${r.id}" inputmode="decimal" value="${(r.shortfall / 100).toFixed(2)}" aria-describedby="fundHint-${r.id}"><button type="button" class="btn btn--sm" data-action="fund" data-org="${r.id}">Add simulated funding</button></div><small id="fundHint-${r.id}" class="fund-hint">Editable amount in USD. Simulated only — adds to this company's balance, no payment is taken.</small>` : '<span class="muted-text">No action needed</span>'}</td></tr>`;
      }).join('')}
    </tbody></table></div>
    <div class="card__pad"><p class="view-note">Excluded obligations are not part of this requirement. Funding is checked again from the actual dataset whenever it changes.</p></div>
  </div>
  <div class="cta-row">
    ${tr.ready ? `<button type="button" class="btn" data-go="settlement">Continue to settlement <span class="arr" aria-hidden="true">→</span></button>` : `<span class="cta-note">Add funding to each short payer to unlock settlement.</span>`}
    <button type="button" class="link-btn" data-go="positions">Back to the clearing statement</button>
  </div>
  `;
}
function nameOf(id) { return state.dataset.organizations.find((o) => o.id === id)?.name || id; }

// ------------------------------------------------------------------ view: settlement
function viewSettlement() {
  const ds = state.dataset;
  const vp = viewPositions();
  const tr = vp.settled ? null : M.treasuryReadiness(ds, vp.calc);
  const ready = vp.settled ? true : !!(state.calculated && tr.ready);
  const co = company();
  const checks = [
    { ok: state.calculated || vp.settled, title: 'Positions calculated', detail: state.calculated || vp.settled ? 'Each company’s payables and receivables have been offset into a net position.' : 'Not yet — calculate the clearing statement.', go: state.calculated || vp.settled ? null : 'eligibility', goLabel: 'Go to eligibility' },
    { ok: vp.settled || (state.calculated && tr.ready), title: 'Funding complete', detail: vp.settled ? 'All net payers were funded when the window settled.' : !state.calculated ? 'Depends on the calculated positions.' : tr.ready ? 'Every net payer can cover its net payable from simulated treasury funds.' : 'Shortfall of ' + money(tr.totalShortfall) + ' remains. Settlement stays blocked until it is funded.', go: !vp.settled && state.calculated && !tr.ready ? 'treasury' : null, goLabel: 'Resolve shortfall' },
    { ok: true, title: 'Clearing arithmetic consistent', detail: 'Total payables equal total receivables and net positions sum to zero.' },
    { ok: vp.settled, title: vp.settled ? 'Window settled' : 'Window not yet settled', detail: vp.settled ? 'Settlement record ' + vp.record.id + ' was created. Included obligations are discharged.' : 'Settlement runs once for this window; settled obligations cannot be settled twice.' },
  ];
  const rec = vp.record;
  return `
  <div class="view-head"><div><h2 tabindex="-1">Settle the clearing round</h2>
    <p class="view-sub">${esc(ds.window.label)} · cut-off ${fmtDate(ds.window.cutoffDate)} · settlement date ${fmtDate(ds.window.settlementDate)}. Settlement runs only when positions are calculated and every net payer is funded.</p></div></div>
  <div class="card view-card">
    <h3>Readiness checks</h3>
    <ul class="check-list">
      ${checks.map((c) => `<li class="${c.ok ? 'is-ok' : 'is-todo'}"><span class="check-mark" aria-hidden="true">${c.ok ? '✓' : '•'}</span><div><strong>${esc(c.title)}</strong><span>${esc(c.detail)}</span></div><span class="check-state">${c.ok ? 'Ready' : 'Waiting'}</span>${c.go ? `<button type="button" class="link-btn" data-go="${c.go}">${esc(c.goLabel)}</button>` : ''}</li>`).join('')}
    </ul>
    ${!rec ? `<div class="settle-action"><button type="button" class="btn" data-action="settle" ${ready ? '' : 'disabled aria-describedby="settleWhy"'}>Settle clearing round <span class="arr" aria-hidden="true">→</span></button>
      <p id="settleWhy" class="view-note">${ready ? `Simulated settlement will discharge ${vp.calc.counts.included} included obligations and move ${money(vp.calc.netLiquidity)} through the simulated clearing treasury. No blockchain transaction occurs.` : !state.calculated ? 'Calculate the positions first.' : 'Resolve the funding shortfall first.'}</p></div>` : ''}
  </div>
  ${rec ? `<div class="card view-card settlement-record">
    <div class="record-head"><div><h3>Settlement record ${esc(rec.id)}</h3><p class="view-sub">${esc(rec.label)} · settled for settlement date ${fmtDate(rec.settlementDate)} · simulated</p></div><span class="badge badge--settled">Settled</span></div>
    <div class="summary-band summary-band--compact">
      <div><span>Obligations discharged</span><strong>${rec.obligationCount}</strong><small>of ${rec.obligationCount + rec.excludedCount} in the window</small></div>
      <div><span>Gross obligations settled</span><strong>${money(rec.gross)}</strong><small>offset, not paid invoice by invoice</small></div>
      <div><span>Funds moved through treasury</span><strong>${money(rec.netLiquidity)}</strong><small>${formatPctText(rec.reductionBps)} below gross</small></div>
    </div>
    <div class="table-scroll"><table class="data-table"><thead><tr><th scope="col">Company</th><th scope="col">Paid into clearing treasury</th><th scope="col">Received from clearing treasury</th><th scope="col">Treasury balance after</th></tr></thead><tbody>
      ${rec.movements.map((m) => `<tr><td>${esc(nameOf(m.id))}${m.id === state.company ? ' <span class="you-tag">viewing</span>' : ''}</td><td class="num">${money(m.paid, m.id)}</td><td class="num">${money(m.received, m.id)}</td><td class="num">${money(m.after, m.id)}</td></tr>`).join('')}
    </tbody></table></div>
    <div class="card__pad"><div class="cta-row"><button type="button" class="btn" data-go="reconciliation">Reconcile the result <span class="arr" aria-hidden="true">→</span></button></div></div>
  </div>` : ''}
  ${!rec && !ready ? `<div class="empty-state"><h3>Settlement is blocked</h3><p>${!state.calculated ? 'Positions for this window have not been calculated.' : 'At least one net payer cannot cover its position: shortfall ' + money(tr.totalShortfall) + '.'} ${co ? '' : ''}ClearZero holds the round instead of partially settling it.</p><div class="cta-row">${!state.calculated ? '<button type="button" class="btn" data-go="eligibility">Review eligibility</button>' : '<button type="button" class="btn" data-go="treasury">Open treasury</button>'}</div></div>` : ''}
  <p class="view-note">Live protocol note: the deployed BSC testnet contract settles inside a confidential vault with encrypted positions and requires a signed feasibility result. This simulation reproduces the financial workflow, not the cryptography. <a href="/evidence">See recorded execution</a>.</p>
  `;
}
function formatPctText(bps) { return M.formatBps(bps); }

// ------------------------------------------------------------------ view: reconciliation
function viewReconciliation() {
  const ds = state.dataset;
  const vp = viewPositions();
  if (!vp.settled) {
    return `<div class="view-head"><div><h2 tabindex="-1">Reconciliation</h2><p class="view-sub">Reconciliation shows what happened to every obligation after settlement: what was discharged in this window, what remains outstanding, and how each company's position and treasury balance ended.</p></div></div>
    <div class="empty-state"><h3>Nothing to reconcile yet</h3><p>${state.calculated ? 'The positions are calculated. Settle the round to discharge the included obligations and create the reconciliation record.' : 'Calculate the positions, fund any shortfall and settle the round first.'}</p><div class="cta-row">${state.calculated ? '<button type="button" class="btn" data-go="settlement">Go to settlement</button>' : '<button type="button" class="btn" data-go="eligibility">Check eligibility</button>'}<button type="button" class="link-btn" data-go="obligations">Open the obligations ledger</button></div></div>`;
  }
  const rec = vp.record;
  const recon = M.reconcile(ds);
  const rows = recon.obligations;
  const pageSize = 12;
  const pages = Math.max(1, Math.ceil(rows.length / pageSize));
  const page = Math.min(state.obPage, pages);
  const slice = rows.slice((page - 1) * pageSize, page * pageSize);
  const sumBy = (arr) => arr.reduce((a, o) => a + o.amount, 0);
  return `
  <div class="view-head"><div><h2 tabindex="-1">Reconciliation</h2>
    <p class="view-sub">${esc(recon.window.label)} · settled under ${esc(rec.id)}. Every obligation is accounted for: discharged in this window, discharged earlier, or still outstanding.</p></div></div>
  <div class="summary-band">
    <div><span>Settled in this window</span><strong>${money(recon.totals.settledHereAmount)}</strong><small>${recon.totals.settledHereCount} obligations discharged through the clearing treasury</small></div>
    <div><span>Outstanding</span><strong>${money(recon.totals.outstandingAmount)}</strong><small>${recon.totals.outstandingCount} obligations remain open for a later window</small></div>
    <div><span>Total obligations</span><strong>${money(recon.totals.allAmount)}</strong><small>${recon.totals.allCount} records · arithmetic check ${recon.totals.settledHereAmount + recon.totals.outstandingAmount + (recon.totals.settledEarlierAmount || 0) === recon.totals.allAmount ? 'balances' : 'does not balance'}</small></div>
  </div>
  <div class="two-panel">
    <div class="card card--flush view-card">
      <div class="card__pad"><h3>Final positions and treasury movements</h3><p class="view-sub">Figures at settlement for ${esc(ds.window.label)}. Net payers' balances fall by their net payable; net receivers are credited their net receivable. Total simulated funds are conserved.</p></div>
      <div class="table-scroll"><table class="data-table"><thead><tr><th scope="col">Company</th><th scope="col">Position at settlement</th><th scope="col">Paid in</th><th scope="col">Received</th><th scope="col">Treasury after</th></tr></thead><tbody>
        ${rec.positions.map((pr) => { const m = rec.movements.find((x) => x.id === pr.id) || { paid: 0, received: 0, after: ds.treasury[pr.id] ?? 0 }; return `<tr class="${pr.id === state.company ? 'is-selected-row' : ''}"><td>${esc(nameOf(pr.id))}${pr.id === state.company ? ' <span class="you-tag">viewing</span>' : ''}</td><td class="num net-cell net-cell--${pr.netPayable > 0 ? 'pay' : pr.netReceivable > 0 ? 'recv' : 'zero'}">${pr.netPayable > 0 ? 'Pays ' + money(pr.netPayable, pr.id) : pr.netReceivable > 0 ? 'Receives ' + money(pr.netReceivable, pr.id) : 'Balanced'}</td><td class="num">${money(m.paid, pr.id)}</td><td class="num">${money(m.received, pr.id)}</td><td class="num">${money(m.after, pr.id)}</td></tr>`; }).join('')}
      </tbody></table></div>
    </div>
    <div class="card view-card">
      <h3>What your company should see</h3>
      <p class="view-sub">As ${esc(company().name)} in this window:</p>
      <ul class="plain-list">
        <li><strong>${money(recordMove(rec, state.company)?.paid, state.company)}</strong> paid into the clearing treasury against ${(vp.positions.rows.find((r) => r.id === state.company)?.outCount || 0)} outgoing obligations.</li>
        <li><strong>${money(recordMove(rec, state.company)?.received, state.company)}</strong> received from the clearing treasury against ${(vp.positions.rows.find((r) => r.id === state.company)?.inCount || 0)} incoming obligations.</li>
        <li>Net effect: ${vp.positions.rows.find((r) => r.id === state.company)?.netPayable > 0 ? 'paid ' + money(vp.positions.rows.find((r) => r.id === state.company).netPayable, state.company) : vp.positions.rows.find((r) => r.id === state.company)?.netReceivable > 0 ? 'received ' + money(vp.positions.rows.find((r) => r.id === state.company).netReceivable, state.company) : 'no net movement'}.</li>
        <li>Obligations discharged this window are marked Settled in the ledger. Excluded and unresolved obligations remain outstanding.</li>
      </ul>
      <p class="view-note">Every company's figures derive from the same obligation dataset. View another company to see its own reconciliation.</p>
    </div>
  </div>
  <div class="card card--flush view-card">
    <div class="card__pad"><h3>Obligation outcomes</h3><p class="view-sub">Each obligation after settlement. ${recon.totals.settledHereCount} settled here, ${recon.totals.settledEarlierCount || 0} settled earlier, ${recon.totals.outstandingCount} outstanding.</p></div>
    <div class="table-scroll"><table class="data-table"><thead><tr><th scope="col">Reference</th><th scope="col">Debtor → creditor</th><th scope="col">Description</th><th scope="col">Amount</th><th scope="col">Outcome</th></tr></thead><tbody>
      ${slice.map((o) => { const mine = o.debtor === state.company || o.creditor === state.company; return `<tr class="${mine ? 'is-selected-row' : ''}"><td class="mono-cell">${invoiceVisible(o) ? esc(o.id) : 'Withheld'}</td><td>${esc(shortOf(o.debtor))} → ${esc(shortOf(o.creditor))}</td><td>${invoiceVisible(o) ? esc(o.description) : 'Withheld'}</td><td class="num">${money(o.amount, mine ? state.company : null)}</td><td><span class="badge ${o.settled && o.settledWindow === ds.window.id ? 'badge--settled' : o.settled ? 'badge--muted' : 'badge--excluded'}">${esc(o.state)}</span></td></tr>`; }).join('')}
    </tbody></table></div>
    <div class="pager card__pad"><button type="button" class="link-btn" data-action="recon-page" data-page="${page - 1}" ${page <= 1 ? 'disabled' : ''}>← Previous</button><span>Page ${page} of ${pages} · ${rows.length} obligations</span><button type="button" class="link-btn" data-action="recon-page" data-page="${page + 1}" ${page >= pages ? 'disabled' : ''}>Next →</button></div>
  </div>
  <div class="cta-row">
    <button type="button" class="btn" data-action="next-window">Open the next clearing window <span class="arr" aria-hidden="true">→</span></button>
    <button type="button" class="btn btn--ghost" data-action="reset">Reset demonstration</button>
  </div>
  <p class="view-note">The next window advances the cut-off by seven days. Obligations still outstanding — including those excluded here — are re-tested for eligibility; obligations settled in this window stay settled.</p>
  `;
}

// ------------------------------------------------------------------ view: obligations ledger
function filteredObligations(vp) {
  const ds = state.dataset;
  const co = state.company;
  const inc = new Set(vp.settled ? vp.record.obligationIds : vp.calc.included.map((o) => o.id));
  const calcMap = new Map(vp.calc.obligations.map((o) => [o.id, o]));
  let list = ds.obligations.map((o) => ({ ...o, _calc: calcMap.get(o.id) || o }));
  switch (state.obFilter) {
    case 'payables': list = list.filter((o) => o.debtor === co); break;
    case 'receivables': list = list.filter((o) => o.creditor === co); break;
    case 'eligible': list = list.filter((o) => inc.has(o.id)); break;
    case 'excluded': list = list.filter((o) => !inc.has(o.id) && !o.settled); break;
    case 'settled': list = list.filter((o) => o.settled); break;
    default: break;
  }
  const q = state.obSearch.trim().toLowerCase();
  if (q) list = list.filter((o) => [shortOf(o.debtor), shortOf(o.creditor), ...(invoiceVisible(o) ? [o.id,o.description,o.reference,o.amount / 100] : [])].some((v) => String(v).toLowerCase().includes(q)));
  const sorters = {
    'amount-desc': (a, b) => b.amount - a.amount || a.id.localeCompare(b.id),
    'amount-asc': (a, b) => a.amount - b.amount || a.id.localeCompare(b.id),
    'due-asc': (a, b) => a.dueDate.localeCompare(b.dueDate) || a.id.localeCompare(b.id),
    'id-asc': (a, b) => a.id.localeCompare(b.id),
  };
  if (state.lens !== 'educator') return list;
  return list.sort(sorters[state.obSort] || sorters['amount-desc']);
}

function viewObligations(vp) {
  const ds = state.dataset;
  const co = company();
  const inc = new Set(vp.settled ? vp.record.obligationIds : vp.calc.included.map((o) => o.id));
  const all = ds.obligations;
  const counts = {
    all: all.length, payables: all.filter((o) => o.debtor === co.id).length, receivables: all.filter((o) => o.creditor === co.id).length,
    eligible: all.filter((o) => inc.has(o.id)).length, excluded: all.filter((o) => !inc.has(o.id) && !o.settled).length, settled: all.filter((o) => o.settled).length,
  };
  const list = filteredObligations(vp);
  const pages = Math.max(1, Math.ceil(list.length / state.obPageSize));
  const page = Math.min(state.obPage, pages);
  const slice = list.slice((page - 1) * state.obPageSize, page * state.obPageSize);
  const filters = [['all', 'All'], ['payables', 'Payables'], ['receivables', 'Receivables'], ['eligible', 'Eligible'], ['excluded', 'Excluded'], ['settled', 'Settled']];
  const custom = state.scenarioId === 'custom';
  const cut = state.pristine?.window?.cutoffDate || ds.window.cutoffDate;
  return `
  <div class="view-head"><div><h2 tabindex="-1">Obligations ledger</h2>
    <p class="view-sub">Every fictional invoice in ${esc(ds.name)}. ${vp.settled ? 'Settlement has discharged the included obligations; outstanding items remain open.' : state.lens === 'educator' ? 'Select a row to inspect or edit it. Changes reset the calculation.' : 'Switch to Educator to edit obligations.'}</p></div>
    <button type="button" class="btn btn--sm" data-action="add-ob">Add obligation</button></div>
  ${custom ? `<div class="card view-card generator-card"><h3>Shape a custom network</h3><p class="view-sub">Generate a deterministic synthetic network, or edit the obligations below. A seed always produces the same companies and invoices.</p><form class="gen-form" data-form="generate"><label for="genOrgs">Companies<input id="genOrgs" type="number" min="4" max="12" value="${ds.organizations.length}" required></label><label for="genObl">Obligations<input id="genObl" type="number" min="8" max="80" value="${ds.obligations.length}" required></label><label for="genSeed">Seed<input id="genSeed" type="number" min="1" max="99999" value="7" required></label><button type="submit" class="btn btn--ghost btn--sm">Generate network</button></form></div>` : ''}
  <div class="ledger-tools">
    <div class="seg seg--wrap" role="group" aria-label="Filter obligations">
      ${filters.map(([id, label]) => `<button type="button" data-action="ob-filter" data-value="${id}" aria-pressed="${state.obFilter === id}">${label} <span class="seg-count">${counts[id]}</span></button>`).join('')}
    </div>
    <div class="ledger-search">
      <label for="obSearch">Search<input id="obSearch" type="search" placeholder="Reference, company, description or amount" value="${esc(state.obSearch)}" autocomplete="off"></label>
      <label for="obSort">Sort<select id="obSort" data-change="obSort">
        <option value="amount-desc"${state.obSort === 'amount-desc' ? ' selected' : ''}>Amount, largest first</option>
        <option value="amount-asc"${state.obSort === 'amount-asc' ? ' selected' : ''}>Amount, smallest first</option>
        <option value="due-asc"${state.obSort === 'due-asc' ? ' selected' : ''}>Due date, soonest first</option>
        <option value="id-asc"${state.obSort === 'id-asc' ? ' selected' : ''}>Reference</option>
      </select></label>
    </div>
  </div>
  ${list.length === 0 ? `<div class="empty-state"><h3>No obligations match these filters</h3><p>Try a different search, status filter or company perspective.</p><div class="cta-row"><button type="button" class="btn btn--ghost btn--sm" data-action="clear-ob-filters">Clear filters</button></div></div>` : `
  <div class="card card--flush view-card">
    <div class="table-scroll"><table class="data-table"><thead><tr><th scope="col">Reference</th><th scope="col">Debtor → creditor</th><th scope="col">Description</th><th scope="col">Issued</th><th scope="col">Due</th><th scope="col">Amount</th><th scope="col">Status</th><th scope="col"><span class="sr-only">Action</span></th></tr></thead><tbody>
      ${slice.map((o) => {
        const mine = o.debtor === co.id || o.creditor === co.id;
        const owner = mine ? co.id : null;
        const badge = o.settled ? eligibilityBadge({ settled: true }) : eligibilityBadge({ settled: false, eligible: inc.has(o.id), reason: o._calc.reason || 'excluded' });
        return `<tr class="${mine ? 'is-selected-row' : ''}" data-ob-row="${invoiceVisible(o) ? o.id : ''}"><td class="mono-cell">${invoiceVisible(o) ? esc(o.id) : 'Withheld'}</td><td>${esc(shortOf(o.debtor))} → ${esc(shortOf(o.creditor))}</td><td>${invoiceVisible(o) ? esc(o.description) : 'Withheld'}</td><td>${invoiceVisible(o) ? fmtDate(o.issueDate) : 'Withheld'}</td><td>${invoiceVisible(o) ? fmtDate(o.dueDate) : 'Withheld'}</td><td class="num">${money(o.amount, owner)}</td><td>${badge}</td><td><button type="button" class="link-btn" data-action="edit-ob" data-id="${o.id}" aria-label="${o.settled ? 'Inspect' : 'Inspect or edit'} obligation ${invoiceVisible(o) ? esc(o.id) : 'Withheld'}">${o.settled ? 'Inspect' : 'Edit'}</button></td></tr>`;
      }).join('')}
    </tbody></table></div>
    <div class="pager card__pad"><button type="button" class="link-btn" data-action="ob-page" data-page="${page - 1}" ${page <= 1 ? 'disabled' : ''}>← Previous</button><span>Page ${page} of ${pages} · ${list.length} obligation${list.length === 1 ? '' : 's'}${list.length !== all.length ? ' matching' : ''}</span><button type="button" class="link-btn" data-action="ob-page" data-page="${page + 1}" ${page >= pages ? 'disabled' : ''}>Next →</button></div>
  </div>`}
  <p class="view-note">Obligations due after ${fmtDate(cut)} are not yet due and stay outside this window. Ring-fenced, disputed or pending items are likewise excluded. All records are fictional.</p>
  `;
}

// ------------------------------------------------------------------ view: counterparties
function viewCounterparties(vp) {
  const co = company();
  const rows = counterpartiesOf(vp);
  return `
  <div class="view-head"><div><h2 tabindex="-1">Counterparties of ${esc(co.name)}</h2>
    <p class="view-sub">Who this company buys from and sells to across the whole network, whether or not the invoices are eligible in this window. A counterparty can be both a supplier and a customer.</p></div></div>
  ${rows.length === 0 ? `<div class="empty-state"><h3>No counterparties</h3><p>${esc(co.name)} has no obligations in this network yet. Add one from the Obligations ledger.</p></div>` : `
  <div class="card card--flush view-card">
    <div class="table-scroll"><table class="data-table"><thead><tr><th scope="col">Counterparty</th><th scope="col">Commercial relationship</th><th scope="col">Obligations</th><th scope="col">You owe</th><th scope="col">Owed to you</th><th scope="col">Net bilateral</th><th scope="col">In this window</th><th scope="col"><span class="sr-only">Actions</span></th></tr></thead><tbody>
      ${rows.map((c) => `<tr><td><strong>${esc(c.name)}</strong></td><td>${esc(c.relation)}</td><td class="num">${c.count}</td><td class="num">${money(c.owe, co.id)}</td><td class="num">${money(c.owed, co.id)}</td><td class="num">${!canSeeAmounts(co.id) ? 'Withheld' : c.net > 0 ? 'They owe you ' + money(c.net, co.id) : c.net < 0 ? 'You owe ' + money(-c.net, co.id) : 'Square'}</td><td>${c.eligible} eligible${c.excludedOpen ? ` · ${c.excludedOpen} open exclusion` : ''}</td><td class="row-actions"><button type="button" class="link-btn" data-action="relation" data-from="${co.id}" data-to="${c.id}">Relationship</button><button type="button" class="link-btn" data-action="focus-org" data-org="${c.id}">Show in network</button></td></tr>`).join('')}
    </tbody></table></div>
  </div>`}
  <div class="cta-row"><button type="button" class="btn btn--ghost btn--sm" data-action="select-company-reset">Back to ${esc(co.short || co.name)}'s overview</button><button type="button" class="link-btn" data-go="network">Open the network view</button></div>
  <p class="view-note">“Relationship” shows every invoice between the two companies in one direction; for obligations in both directions compare the two rows. Selecting a counterparty as the viewing company shows their full ledger and position.</p>
  `;
}

// ------------------------------------------------------------------ view: confidentiality
function viewConfidentiality() {
  const co = company();
  const lensLabel = state.lens === 'educator' ? 'Educator — all simulated data' : state.lens === 'company' ? `Selected company (${co.name})` : 'Public observer';
  const cells = (v) => `<td>${esc(v)}</td>`;
  // Columns 2–4 describe the live protocol. Column 5 describes what this demonstration's educator lens shows.
  const rows = [
    ['Participant names and sectors', 'Public', 'Public', 'Visible', 'Visible'],
    ['Who owes whom (obligation direction)', 'Public', 'Public', 'Visible', 'Visible'],
    ['Invoice reference, dates and commercial description', 'Not public — only an invoice commitment is stored', 'Hidden', 'Visible for own obligations', 'Visible'],
    ['Invoice amounts', 'Encrypted', 'Hidden', 'Visible for own obligations', 'Visible'],
    ['Your company’s totals and net position', 'Encrypted', 'Hidden', 'Visible with a signed permit', 'Visible'],
    ['Another company’s position', 'Encrypted', 'Hidden', 'Hidden', 'Visible'],
    ['Funding deposits and withdrawals', 'Public transfers; vault balances encrypted', 'Public transfers; balances hidden', 'Own transfers and balance', 'Visible'],
    ['Settlement feasibility (one bit: funded or not)', 'Public', 'Public', 'Public', 'Public'],
    ['Which organisations are in the clearing network', 'Public', 'Public', 'Public', 'Visible'],
  ];
  return `
  <div class="view-head"><div><h2 tabindex="-1">Who can see what?</h2>
    <p class="view-sub">Confidential clearing lets a company join a network without exposing its whole book. The visibility lens at the top masks this display to show the commercial principle; masking on screen is educational and is not evidence of cryptographic privacy. The live protocol's privacy comes from encrypted computation, access control and signed decryption permits on-chain.</p></div></div>
  <div class="card card--flush view-card">
    <div class="table-scroll"><table class="data-table conf-table"><thead><tr><th scope="col">Information</th><th scope="col">Live · public observer</th><th scope="col">Live · another participant</th><th scope="col">Live · your company</th><th scope="col">This simulation · educator view</th></tr></thead><tbody>
      ${rows.map((r) => `<tr><td><strong>${esc(r[0])}</strong></td>${r.slice(1).map((c) => cells(c)).join('')}</tr>`).join('')}
    </tbody></table></div>
    <p class="card__pad view-note">The first three data columns describe the live on-chain protocol. The last column is what this fictional demonstration shows in its Educator lens; the visibility selector at the top masks the screen for the company and public-observer perspectives, but those columns are not claims about the live protocol.</p>
  </div>
  <div class="two-panel">
    <div class="card view-card"><h3>Why a distributor cares</h3><p>${esc(co.name)} can take part in a clearing network without every other company reading its amounts: what it pays each supplier and what each customer owes it stay encrypted. Its counterparties learn only what concerns their own relationship. Every participant can see who owes whom, its own position and the single fact of whether the round is funded — the network graph is not hidden.</p><p class="view-note">The visibility lens currently set is: <strong>${esc(lensLabel)}</strong>. Switch it above to see the same network as a participant or as a public observer.</p></div>
    <div class="card view-card"><h3>What the live deployment actually does</h3><ul class="plain-list"><li><strong>Encrypted on-chain:</strong> invoice amounts, each participant's net position and confidential vault balances, using Zama FHE on BNB Smart Chain testnet 97.</li><li><strong>Public on-chain:</strong> participating addresses, who owes whom, approvals, timing, funding transactions, round stage and the feasibility result.</li><li><strong>Access control:</strong> the contract grants each encrypted value only to the contract and the participant concerned; decrypting your own values needs a signed, time-limited permit.</li><li><strong>Not promised:</strong> anonymity, or secrecy of the network graph. Small groups, repeated shortfalls, known invoices and funding flows can reveal amounts.</li></ul><p class="view-foot"><a href="/protocol#privacy">Privacy model</a> · <a href="/evidence">Verified evidence</a></p></div>
  </div>
  <p class="view-note">The omniscient network view on this page is an educational tool built from a fictional dataset. It is not what a participant or the public sees in the live protocol.</p>
  `;
}

// ------------------------------------------------------------------ view: evidence
function viewEvidence() {
  return `
  <div class="view-head"><div><h2 tabindex="-1">Simulation and demonstrated execution</h2>
    <p class="view-sub">This workspace is a financial simulation. ClearZero's recorded testnet execution is separate, smaller in scale and independently verifiable.</p></div></div>
  <div class="two-panel">
    <div class="card view-card"><h3>This demonstration</h3><ul class="plain-list">
      <li><strong>Fictional data.</strong> Company names, invoices and treasury balances are invented; none is a customer or real transaction.</li>
      <li><strong>Calculated in your browser.</strong> Gross obligations, net positions, funding readiness and settlement are recomputed from the selected dataset using integer cents. No wallet is used and no network request is needed.</li>
      <li><strong>Illustrates a scalable model.</strong> Scenarios here hold 10 to 100 companies. The deployed testnet contract supports only 2–5 members and up to 20 obligations per round; this simulation does not change that limit.</li>
      <li><strong>Single clearing treasury.</strong> Net payers fund a clearing treasury and net receivers are credited from it; no direct bilateral payments are modelled.</li>
    </ul></div>
    <div class="card view-card"><h3>Recorded testnet execution</h3><ul class="plain-list">
      <li><strong>Verified contract:</strong> GuardedClearing on BNB Smart Chain testnet 97 at <span class="mono">0xf6DE…58CD</span>, Sourcify exact match.</li>
      <li><strong>Two browser-signed rounds, 63 receipts.</strong> Synthetic three-party fixture: gross 270 cUSDCMock → net liquidity 20 (92.59% less for that fixture).</li>
      <li><strong>Shortfall handled:</strong> 12 reserved → feasibility false, settlement withheld → 8 more → feasibility true → settled; final balances 0 / 10 / 10.</li>
      <li><strong>Boundaries:</strong> unaudited testnet prototype; Privacy Pools is separate Sepolia research; NEAR Intents is dry-quote research only.</li>
    </ul><p class="view-foot"><a href="/evidence">Inspect the 63 receipts</a> · <a href="/protocol">Protocol and limits</a> · <a href="/about#status">Integration status</a></p></div>
  </div>
  <div class="cta-row"><a class="btn" href="/live">Open live testnet clearing <span class="arr" aria-hidden="true">→</span></a><a class="btn btn--ghost" href="/evidence">View verified evidence</a></div>
  <p class="view-note">Live testnet mode requires a wallet only for writing; reading a round remains wallet-free. Synthetic data from this page is never presented in live mode.</p>
  `;
}

// ------------------------------------------------------------------ render
function renderView(focusHeading = false) {
  const vp = viewPositions();
  let html = '';
  if (state.lens !== 'educator' && ['treasury','settlement','reconciliation'].includes(state.view)) {
    const own = vp.positions.rows.find(r => r.id === state.company);
    html = `<div class="view-head"><h2>${esc(STEPS.find(s=>s.id===state.view).label)}</h2></div>
      <p>${vp.settled ? 'Round settled.' : state.calculated ? 'Calculated positions remain outstanding until settlement.' : 'Positions have not been calculated.'}</p>
      <p>${esc(netText(own))}</p><p>Switch the visibility lens to Educator for network-wide funding, settlement and reconciliation.</p>`;
  } else switch (state.view) {
    case 'network': html = viewNetwork(); break;
    case 'eligibility': html = viewEligibility(); break;
    case 'positions': html = viewPositionsView(); break;
    case 'treasury': html = viewTreasury(); break;
    case 'settlement': html = viewSettlement(); break;
    case 'reconciliation': html = viewReconciliation(); break;
    case 'obligations': html = viewObligations(vp); break;
    case 'counterparties': html = viewCounterparties(vp); break;
    case 'confidentiality': html = viewConfidentiality(); break;
    case 'evidence': html = viewEvidence(); break;
    default: html = viewNetwork();
  }
  const view = $('#view');
  view.dataset.view = state.view;
  view.innerHTML = html;
  bindRelationshipPicker(view);
  if (state.lens !== 'educator') {
    view.querySelectorAll('label[for="obSort"],[data-action="edit-ob"],[data-action="add-ob"]').forEach(el => el.remove());
    const search = view.querySelector('#obSearch');
    if (search) search.placeholder = 'Reference, company or description';
  }
  for (const table of view.querySelectorAll('.table-scroll')) {
    if (table.scrollWidth <= table.clientWidth + 1) continue;
    table.tabIndex = 0;
    const hint = document.createElement('p');
    hint.className = 'table-hint';
    hint.textContent = 'Scroll sideways for more columns →';
    table.before(hint);
  }
  if (focusHeading) {
    const h = view.querySelector('h2');
    if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); }
  }
}

function render(focusHeading = false) {
  renderChrome();
  renderView(focusHeading);
}

// ------------------------------------------------------------------ actions
function go(view) {
  state.view = view;
  state.status = '';
  if (view !== 'network') state.relationship = state.relationship;
  render(true);
  const v = $('#view');
  if (v) v.scrollIntoView({ block: 'start', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
}

async function loadScenario(id) {
  if (!LOADERS[id]) return;
  state.busy = true;
  $('#scenarioSelect').disabled = true;
  try {
    const raw = await LOADERS[id]();
    state.scenarioId = id;
    state.dataset = M.clone(raw);
    state.pristine = M.clone(raw);
    state.company = raw.defaultCompany && raw.organizations.some((o) => o.id === raw.defaultCompany) ? raw.defaultCompany : raw.organizations[0].id;
    state.calculated = false;
    state.view = 'network';
    state.netMode = 'obligations';
    state.focus = 'all';
    state.edgeFilter = 'all';
    state.relationship = null;
    state.obFilter = 'all';
    state.obSearch = '';
    state.obSort = 'amount-desc';
    state.obPage = 1;
    state.status = '';
    render(false);
  } catch (e) {
    setStatus('Could not load that scenario: ' + (e.message || 'unknown error'), 'error');
  } finally {
    state.busy = false;
    $('#scenarioSelect').disabled = false;
  }
}

function resetScenario() {
  if (!state.pristine) return;
  state.dataset = M.clone(state.pristine);
  state.company = state.pristine.defaultCompany && state.pristine.organizations.some((o) => o.id === state.pristine.defaultCompany) ? state.pristine.defaultCompany : state.pristine.organizations[0].id;
  state.calculated = false;
  state.view = 'network';
  state.netMode = 'obligations';
  state.focus = 'all';
  state.edgeFilter = 'all';
  state.relationship = null;
  state.obFilter = 'all';
  state.obSearch = '';
  state.obPage = 1;
  setStatus('Demonstration reset to its original deterministic state.', 'info');
  render(true);
}

function calculate() {
  const p = M.computePositions(state.dataset);
  state.calculated = true;
  state.view = 'positions';
  if (state.lens === 'educator') setStatus(`Positions calculated from ${p.counts.included} included obligations: ${M.formatMoney(p.gross)} gross becomes ${M.formatMoney(p.netLiquidity)} of required liquidity (${M.formatBps(p.reductionBps)} less).`, 'ok');
  else if (state.lens === 'public') setStatus('Positions calculated for this window. Aggregate figures are withheld in the public-observer lens.', 'ok');
  else setStatus('Positions calculated for this window. Your company’s position is shown in the clearing statement; other companies’ figures remain withheld.', 'ok');
  render(true);
}

function settle() {
  const vp = viewPositions();
  if (!state.calculated || vp.settled) return;
  try {
    const { dataset, record } = M.settleWindow(state.dataset);
    state.dataset = dataset;
    state.view = 'reconciliation';
    state.relationship = null;
    state.obPage = 1;
    state.obFilter = 'all';
    setStatus(`Settled ${record.obligationCount} obligations for ${M.formatMoney(record.gross)} gross; ${M.formatMoney(record.netLiquidity)} moved through the clearing treasury. Record ${record.id} created (simulated).`, 'ok');
    render(true);
  } catch (e) {
    setStatus(e.message, 'error');
    render();
  }
}

function fund(orgId) {
  const input = document.querySelector(`[data-fund-input="${orgId}"]`);
  const minor = M.parseAmountToMinor(input ? input.value : '');
  if (minor === null) { setStatus('Enter a positive simulated funding amount with at most two decimals (for example 25000 or 25000.50).', 'error'); if (input) { input.setAttribute('aria-invalid', 'true'); input.focus(); } return; }
  state.dataset = M.addFunding(state.dataset, orgId, minor);
  const tr = M.treasuryReadiness(state.dataset);
  setStatus(`Added ${M.formatMoney(minor)} of simulated funding to ${nameOf(orgId)}. ${tr.ready ? 'All net payers are now funded — settlement is unlocked.' : 'Remaining shortfall: ' + M.formatMoney(tr.totalShortfall) + '.'}`, tr.ready ? 'ok' : 'info');
  render();
}

function nextWindow() {
  try {
    state.dataset = M.openNextWindow(state.dataset);
    state.calculated = false;
    state.view = 'network';
    state.relationship = null;
    state.obFilter = 'all';
    state.obPage = 1;
    setStatus(`Opened ${state.dataset.window.label} (cut-off ${M.formatDate(state.dataset.window.cutoffDate)}). Outstanding obligations were re-tested for eligibility; settled obligations stay settled.`, 'info');
    render(true);
  } catch (e) { setStatus(e.message, 'error'); }
}

function setCompany(id) {
  if (!state.dataset.organizations.some((o) => o.id === id)) return;
  state.company = id;
  state.relationship = null;
  state.obPage = 1;
  state.status = '';
  render();
}

function openObligationDialog(mode, id) {
  const dlg = $('#obDialog');
  const ds = state.dataset;
  const orgs = ds.organizations;
  const options = (sel) => orgs.map((o) => `<option value="${o.id}"${o.id === sel ? ' selected' : ''}>${esc(o.name)}</option>`).join('');
  $('#obErrors').textContent = '';
  if (mode === 'edit') {
    const ob = ds.obligations.find((o) => o.id === id);
    if (!ob) return;
    state.obDialogMode = 'edit';
    state.obEditId = id;
    $('#obDialogTitle').textContent = ob.settled ? 'Inspect settled obligation' : 'Inspect or edit obligation';
    $('#obLede').textContent = ob.settled ? `${ob.id} was discharged in ${ob.settledWindow || 'an earlier window'}. Settled obligations are locked so they cannot be settled twice.` : 'Changes are simulated and only affect this fictional network. Accepted changes reset the clearing calculation so positions are recalculated from the updated dataset.';
    $('#obId').value = ob.id; $('#obId').readOnly = true;
    $('#obAmount').value = (ob.amount / 100).toFixed(2);
    $('#obDebtor').innerHTML = options(ob.debtor); $('#obCreditor').innerHTML = options(ob.creditor);
    $('#obIssue').value = ob.issueDate; $('#obDue').value = ob.dueDate;
    $('#obApproval').value = ob.approval; $('#obExcluded').checked = !!ob.excluded;
    $('#obDescription').value = ob.description;
    $('#obSave').textContent = 'Save changes';
    for (const el of [$('#obAmount'), $('#obDebtor'), $('#obCreditor'), $('#obIssue'), $('#obDue'), $('#obApproval'), $('#obExcluded'), $('#obDescription')]) el.disabled = !!ob.settled;
    $('#obSave').hidden = !!ob.settled;
    const del = $('#obDelete');
    if (del) del.remove();
    if (!ob.settled) {
      const btn = document.createElement('button'); btn.type = 'button'; btn.id = 'obDelete'; btn.className = 'btn btn--ghost btn--sm btn--danger'; btn.textContent = 'Remove obligation';
      btn.addEventListener('click', () => {
        if (!confirm('Remove ' + ob.id + ' from this fictional network?')) return;
        try {
          state.dataset = M.removeObligation(state.dataset, ob.id);
          state.calculated = false; state.obPage = 1;
          dlg.close();
          setStatus(`Removed ${ob.id}. Clearing positions need to be recalculated.`, 'info');
          render();
        } catch (e) { $('#obErrors').textContent = e.message; }
      });
      $('.ob-dialog__actions').prepend(btn);
    }
  } else {
    state.obDialogMode = 'add';
    const cut = state.pristine?.window?.cutoffDate || ds.window.cutoffDate;
    const nextNum = 9000 + ds.obligations.length + 1;
    $('#obDialogTitle').textContent = 'Add obligation';
    $('#obLede').textContent = 'Add a fictional invoice between two companies in this network. It becomes eligible for the current window when approved, undisputed, due by the cut-off and not ring-fenced.';
    $('#obId').value = 'INV-' + nextNum; $('#obId').readOnly = false;
    $('#obAmount').value = ''; $('#obAmount').disabled = false;
    $('#obDebtor').innerHTML = options(state.company); $('#obCreditor').innerHTML = options(orgs.find((o) => o.id !== state.company)?.id);
    $('#obDebtor').disabled = false; $('#obCreditor').disabled = false;
    $('#obIssue').value = M.addDays(cut, -14); $('#obIssue').disabled = false;
    $('#obDue').value = M.addDays(cut, -3); $('#obDue').disabled = false;
    $('#obApproval').value = 'approved'; $('#obApproval').disabled = false;
    $('#obExcluded').checked = false; $('#obExcluded').disabled = false;
    $('#obDescription').value = ''; $('#obDescription').disabled = false;
    $('#obSave').textContent = 'Add obligation'; $('#obSave').hidden = false;
    const del = $('#obDelete'); if (del) del.remove();
  }
  dlg.showModal();
}

function submitObligation(e) {
  e.preventDefault();
  const errors = [];
  const amount = M.parseAmountToMinor($('#obAmount').value);
  if (amount === null) errors.push('Amount must be a positive USD value with at most two decimals.');
  const payload = {
    id: $('#obId').value.trim(), debtor: $('#obDebtor').value, creditor: $('#obCreditor').value,
    amount: amount === null ? 0 : amount, currency: 'USD', issueDate: $('#obIssue').value, dueDate: $('#obDue').value,
    reference: $('#obId').value.trim(), description: $('#obDescription').value.trim(), approval: $('#obApproval').value, excluded: $('#obExcluded').checked,
  };
  $('#obErrors').textContent = errors.join(' ');
  if (errors.length) return;
  try {
    if (state.obDialogMode === 'edit') {
      const patch = { debtor: payload.debtor, creditor: payload.creditor, amount: payload.amount, issueDate: payload.issueDate, dueDate: payload.dueDate, description: payload.description, approval: payload.approval, excluded: payload.excluded };
      state.dataset = M.updateObligation(state.dataset, state.obEditId, patch);
      setStatus(`Updated ${state.obEditId}. Clearing positions need to be recalculated.`, 'info');
    } else {
      state.dataset = M.addObligation(state.dataset, payload);
      setStatus(`Added ${payload.id}: ${shortOf(payload.debtor)} owes ${shortOf(payload.creditor)} ${M.formatMoney(payload.amount)}. Clearing positions need to be recalculated.`, 'info');
    }
    state.calculated = false;
    state.obPage = 1;
    if (state.view !== 'obligations' && state.view !== 'network') state.view = 'obligations';
    $('#obDialog').close();
    render();
  } catch (err) {
    $('#obErrors').textContent = err.errors ? err.errors.join(' ') : err.message;
  }
}

// ------------------------------------------------------------------ event wiring
function bindGlobal() {
  $('#scenarioSelect').addEventListener('change', (e) => loadScenario(e.target.value));
  $('#companySelect').addEventListener('change', (e) => setCompany(e.target.value));
  $('#lensSelect').addEventListener('change', (e) => { state.lens = e.target.value;
    state.obSearch = '';
    state.obPage = 1;
    state.obSort = state.lens === 'educator' ? 'amount-desc' : 'id-asc';
    $('#obForm').reset();
    $('#obErrors').textContent = '';
    $('#obLede').textContent = '';
    $('#obAmount').value = '';
    state.status = ''; render(); });
  $('#resetBtn').addEventListener('click', resetScenario);
  $('#stepRail').addEventListener('click', (e) => { const b = e.target.closest('[data-view]'); if (b) go(b.dataset.view); });

  const view = $('#view');
  view.addEventListener('click', (e) => {
    const node = e.target.closest('.net-node[data-org]');
    if (node) { setCompany(node.dataset.org); return; }
    const edge = e.target.closest('[data-edge-from]');
    if (edge) { inspectPair(edge.dataset.edgeFrom,edge.dataset.edgeTo); return; }
    const el = e.target.closest('[data-action],[data-go]');
    if (!el) return;
    if (el.dataset.go) { go(el.dataset.go); return; }
    const action = el.dataset.action;
    if (action === 'net-mode') { state.netMode = el.dataset.value; state.relationship = null; render(); return; }
    if (action === 'net-mode-jump') { state.netMode = 'after'; go('network'); return; }
    if (action === 'focus') { state.focus = el.dataset.value; state.relationship = null; render(); return; }
    if (action === 'inspect-pair') { inspectPair($('#edgeFrom').value,$('#edgeTo').value); return; }
    if (action === 'skip-graph') { $('.position-panel h3')?.focus(); return; }
    if (action === 'close-relation') { state.relationship = null; render(); $('.relationship-picker summary')?.focus(); return; }
    if (action === 'relation') { state.relationship = { from: el.dataset.from, to: el.dataset.to }; state.netMode = 'obligations'; go('network'); return; }
    if (action === 'focus-org') { state.company = el.dataset.org; state.relationship = null; state.focus = 'company'; go('network'); return; }
    if (action === 'select-company') { setCompany(el.dataset.company); return; }
    if (action === 'select-company-reset') { setCompany(state.pristine?.defaultCompany || state.dataset.organizations[0].id); return; }
    if (action === 'calculate') { calculate(); return; }
    if (action === 'settle') { settle(); return; }
    if (action === 'fund') { fund(el.dataset.org); return; }
    if (action === 'next-window') { nextWindow(); return; }
    if (action === 'reset') { resetScenario(); return; }
    if (action === 'add-ob') { openObligationDialog('add'); return; }
    if (action === 'edit-ob') { openObligationDialog('edit', el.dataset.id); return; }
    if (action === 'ob-filter') { state.obFilter = el.dataset.value; state.obPage = 1; render(); return; }
    if (action === 'ob-page') { state.obPage = Math.max(1, Number(el.dataset.page)); render(); return; }
    if (action === 'recon-page') { state.obPage = Math.max(1, Number(el.dataset.page)); render(); return; }
    if (action === 'clear-ob-filters') { state.obFilter = 'all'; state.obSearch = ''; state.obPage = 1; render(); return; }
  });
  view.addEventListener('change', (e) => {
    const t = e.target;
    if (t.dataset.change === 'edgeFilter') { state.edgeFilter = t.value; render(); }
    if (t.dataset.change === 'obSort') { state.obSort = t.value; state.obPage = 1; render(); }
  });
  view.addEventListener('input', (e) => {
    if (e.target.id === 'obSearch') {
      const pos = e.target.selectionStart;
      state.obSearch = e.target.value; state.obPage = 1;
      render();
      const el = $('#obSearch'); if (el) { el.focus(); try { el.setSelectionRange(pos, pos); } catch {} }
    }
  });
  view.addEventListener('submit', (e) => {
    if (e.target.matches('[data-form="generate"]')) {
      e.preventDefault();
      const orgCount = Math.max(4, Math.min(12, Number($('#genOrgs').value) || 6));
      const obligationCount = Math.max(8, Math.min(80, Number($('#genObl').value) || 14));
      const seed = Math.max(1, Math.min(99999, Math.floor(Number($('#genSeed').value) || 7)));
      const cut = state.pristine?.window?.cutoffDate || '2026-12-31';
      const ds = M.generateNetwork({ seed, orgCount, obligationCount, id: 'custom', name: 'Custom network', description: 'A synthetic network generated from your inputs.', cutoffDate: cut });
      ds.shortName = 'Custom network'; ds.defaultCompany = ds.organizations[0].id; ds.fictional = true;
      state.dataset = M.clone(ds); state.pristine = M.clone(ds);
      state.company = ds.defaultCompany; state.calculated = false; state.view = 'obligations'; state.obFilter = 'all'; state.obPage = 1; state.relationship = null;
      setStatus(`Generated a deterministic network: seed ${seed}, ${ds.organizations.length} companies, ${ds.obligations.length} obligations.`, 'ok');
      render(true);
    }
  });
  view.addEventListener('keydown', (e) => {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.closest('.net-node[data-org]')) {
      e.preventDefault();
      const org = e.target.closest('.net-node[data-org]').dataset.org;
      setCompany(org);
      view.querySelector('.net-node[data-org="' + CSS.escape(org) + '"]')?.focus();
    }
  });

  const dlg = $('#obDialog');
  $('#obClose').addEventListener('click', () => dlg.close());
  $('#obCancel').addEventListener('click', () => dlg.close());
  $('#obForm').addEventListener('submit', submitObligation);
}

async function boot() {
  bindGlobal();
  const q = new URLSearchParams(location.search);
  const requested = q.get('scenario');
  const scenarioId = requested && LOADERS[requested] ? requested : 'network-a';
  await loadScenario(scenarioId);
  installGuide(scenarioA);
  const co = q.get('company');
  if (co && state.dataset.organizations.some((o) => o.id === co)) {
    state.company = co;
    render(false);
  }
}
boot();

// The network uses a taller composition on narrow screens; re-render when crossing that breakpoint.
let networkResizeTimer = null;
let wasNarrow = window.innerWidth < 760;
window.addEventListener('resize', () => {
  const narrow = window.innerWidth < 760;
  if (narrow === wasNarrow) return;
  wasNarrow = narrow;
  clearTimeout(networkResizeTimer);
  networkResizeTimer = setTimeout(() => { if (state.view === 'network') renderView(false); }, 160);
});
