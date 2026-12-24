// Deterministic network layout + SVG rendering for the commercial clearing simulation.
// Pure functions: no DOM access; the controller injects the returned markup.
import { formatCompact, formatMoney, formatDate, REASONS } from './model.mjs';

const W = 960;
const H = 580;

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Deterministic force-directed layout. Same nodes + edges always give the same coordinates. */
export function layoutNetwork(orgIds, edges, { width = W, height = H } = {}) {
  const n = orgIds.length;
  const rand = mulberry32(97 + n);
  const pad = n > 60 ? 34 : 54;
  const pos = new Map();
  const cx = width / 2;
  const cy = height / 2;
  orgIds.forEach((id, i) => {
    const ang = (i / Math.max(1, n)) * Math.PI * 2 + 0.35;
    const radius = n === 1 ? 0 : Math.min(width, height) * (n > 60 ? 0.40 : 0.33);
    pos.set(id, { x: cx + Math.cos(ang) * radius + (rand() - 0.5) * 24, y: cy + Math.sin(ang) * radius * (height / width) * 1.35 + (rand() - 0.5) * 24 });
  });
  if (n < 2) return pos;
  const k = Math.sqrt(((width - pad * 2) * (height - pad * 2)) / n) * 0.98;
  const iterations = n > 60 ? 150 : 260;
  const uniqueEdges = new Map();
  for (const e of edges) {
    const key = e.from < e.to ? e.from + '|' + e.to : e.to + '|' + e.from;
    uniqueEdges.set(key, [e.from, e.to]);
  }
  const list = [...uniqueEdges.values()];
  let temp = width / 7;
  for (let it = 0; it < iterations; it++) {
    const disp = new Map(orgIds.map((id) => [id, { x: 0, y: 0 }]));
    for (let i = 0; i < n; i++) {
      const a = pos.get(orgIds[i]);
      const da = disp.get(orgIds[i]);
      for (let j = i + 1; j < n; j++) {
        const b = pos.get(orgIds[j]);
        const db = disp.get(orgIds[j]);
        let dx = a.x - b.x;
        let dy = a.y - b.y;
        let d2 = dx * dx + dy * dy;
        if (d2 < 0.01) { dx = (rand() - 0.5) * 0.4; dy = (rand() - 0.5) * 0.4; d2 = dx * dx + dy * dy; }
        const d = Math.sqrt(d2);
        const f = (k * k) / d;
        const fx = (dx / d) * f;
        const fy = (dy / d) * f;
        da.x += fx; da.y += fy;
        db.x -= fx; db.y -= fy;
      }
    }
    for (const [aId, bId] of list) {
      const a = pos.get(aId);
      const b = pos.get(bId);
      const dx = a.x - b.x;
      const dy = a.y - b.y;
      const d = Math.max(0.5, Math.sqrt(dx * dx + dy * dy));
      const f = (d * d) / k * 0.34;
      const fx = (dx / d) * f;
      const fy = (dy / d) * f;
      const da = disp.get(aId);
      const db = disp.get(bId);
      da.x -= fx; da.y -= fy;
      db.x += fx; db.y += fy;
    }
    for (const id of orgIds) {
      const p = pos.get(id);
      const d = disp.get(id);
      // weak gravity keeps disconnected components on the canvas
      d.x += (cx - p.x) * 0.016;
      d.y += (cy - p.y) * 0.016;
      const len = Math.max(0.01, Math.sqrt(d.x * d.x + d.y * d.y));
      const step = Math.min(len, temp);
      p.x = Math.max(pad, Math.min(width - pad, p.x + (d.x / len) * step));
      p.y = Math.max(pad, Math.min(height - pad, p.y + (d.y / len) * step));
    }
    temp *= 0.975;
  }
  return pos;
}

/** Aggregate obligations into directed relationships (debtor -> creditor). */
export function aggregate(obligations) {
  const map = new Map();
  for (const o of obligations) {
    const key = o.debtor + '>' + o.creditor;
    let e = map.get(key);
    if (!e) { e = { from: o.debtor, to: o.creditor, amount: 0, count: 0, eligibleAmount: 0, eligibleCount: 0, excludedAmount: 0, excludedCount: 0 }; map.set(key, e); }
    e.amount += o.amount; e.count++;
    if (o.eligible) { e.eligibleAmount += o.amount; e.eligibleCount++; } else { e.excludedAmount += o.amount; e.excludedCount++; }
  }
  return [...map.values()];
}

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function curve(from, to, reciprocal, fromId, toId) {
  const mx = (from.x + to.x) / 2;
  const my = (from.y + to.y) / 2;
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const len = Math.max(1, Math.hypot(dx, dy));
  const dir = reciprocal ? (fromId < toId ? 1 : -1) : 0;
  const bend = dir * Math.min(46, len * 0.16);
  const cx = mx + (-dy / len) * bend;
  const cy = my + (dx / len) * bend;
  const t = 0.5;
  const label = { x: (1 - t) * (1 - t) * from.x + 2 * (1 - t) * t * cx + t * t * to.x, y: (1 - t) * (1 - t) * from.y + 2 * (1 - t) * t * cy + t * t * to.y };
  return { d: `M${from.x.toFixed(1)} ${from.y.toFixed(1)} Q${cx.toFixed(1)} ${cy.toFixed(1)} ${to.x.toFixed(1)} ${to.y.toFixed(1)}`, label };
}

function pill(x, y, text, cls = '') {
  const w = Math.max(38, text.length * 6.4 + 14);
  return `<g class="net-pill ${cls}" transform="translate(${x.toFixed(1)} ${y.toFixed(1)})"><rect x="${(-w / 2).toFixed(1)}" y="-10" width="${w.toFixed(1)}" height="20" rx="3"/><text y="4" text-anchor="middle">${esc(text)}</text></g>`;
}

/**
 * Build the network figure.
 * opts: { dataset, positions, mode:'obligations'|'after', focus:'all'|'company', edgeFilter:'all'|'eligible'|'excluded',
 *         selected, lens:'educator'|'company'|'public', highlightRelation:{from,to}|null }
 */
export function renderNetwork(opts) {
  const { dataset, positions, mode = 'obligations', focus = 'all', edgeFilter = 'all', selected, lens = 'educator', highlightRelation = null, width = W, height = H } = opts;
  const orgs = dataset.organizations;
  const orgMap = new Map(orgs.map((o) => [o.id, o]));
  const rowMap = new Map(positions.rows.map((r) => [r.id, r]));
  const stress = orgs.length > 40;
  const compact = orgs.length > 14;
  const settledRecord = positions.settledRecord || null;

  // Which obligations belong to the current window's picture (included now or settled in this window, plus excluded/open)
  const includedNow = new Set(positions.included.map((o) => o.id));
  const windowIncludedIds = new Set(settledRecord ? settledRecord.obligationIds : [...includedNow]);
  const windowObjs = dataset.obligations
    .filter((o) => windowIncludedIds.has(o.id) || (!o.settled && (positions.excluded || []).some((x) => x.id === o.id)))
    .map((o) => ({ ...o, eligible: windowIncludedIds.has(o.id) }));
  const source = edgeFilter === 'eligible' ? windowObjs.filter((o) => o.eligible) : edgeFilter === 'excluded' ? windowObjs.filter((o) => !o.eligible) : windowObjs;
  const allEdges = aggregate(source);
  const layoutEdges = aggregate(windowObjs);

  if (mode === 'after') return afterSvg({ dataset, positions, selected, lens, orgMap, rowMap, compact, stress, width, height });
  return beforeSvg({ dataset, positions, selected, lens, focus, edges: allEdges, layoutEdges, orgMap, rowMap, stress, compact, highlightRelation, width, height });
}

function nodeLabelMode(orgs, selected, focus, stress) {
  // label visibility: all for small networks; for medium only selected+neighbours; for stress only the selected company
  if (!stress) return 'all';
  return 'selected';
}

function beforeSvg({ dataset, positions, selected, lens, focus, edges, layoutEdges, orgMap, rowMap, stress, compact, highlightRelation, width, height }) {
  const pos = layoutNetwork(dataset.organizations.map((o) => o.id), layoutEdges, { width, height });
  const reciprocal = new Set(edges.map((e) => e.from + '>' + e.to));
  const selectedRow = rowMap.get(selected);
  const neighbours = new Set();
  if (selectedRow) { for (const c of selectedRow.counterparties || []) neighbours.add(c); }
  const maxAmount = Math.max(1, ...edges.map((e) => e.amount));
  const parts = [];
  const edgeParts = [];
  const hitParts = [];
  for (const e of edges) {
    const a = pos.get(e.from);
    const b = pos.get(e.to);
    if (!a || !b) continue;
    const connected = e.from === selected || e.to === selected;
    const isRelation = highlightRelation && e.from === highlightRelation.from && e.to === highlightRelation.to;
    const dim = (focus === 'company' && !connected && !isRelation) || (highlightRelation && !isRelation);
    const strong = isRelation || (focus === 'company' && connected) || connected;
    // In the public-observer lens all arrows share one width so relative amounts cannot be inferred from stroke size.
    const width = lens === 'public' ? 2 : 1.1 + 3.4 * Math.sqrt(e.amount / maxAmount);
    const { d, label } = curve(a, b, reciprocal.has(e.to + '>' + e.from), e.from, e.to);
    const cls = ['net-edge', e.eligibleCount === 0 ? 'net-edge--excluded' : e.eligibleCount && e.excludedCount ? 'net-edge--mixed' : '', dim ? 'net-edge--dim' : '', strong ? 'net-edge--strong' : ''].join(' ');
    const title = `${orgMap.get(e.from).name} → ${orgMap.get(e.to).name}. ${e.count} obligation${e.count > 1 ? 's' : ''}${e.eligibleAmount ? ', eligible ' + formatMoney(e.eligibleAmount) : ''}${e.excludedAmount ? ', excluded ' + formatMoney(e.excludedAmount) : ''}. Select to inspect the relationship.`;
    edgeParts.push(`<path class="${cls}" d="${d}" fill="none" stroke-width="${width.toFixed(2)}" marker-end="url(#net-arrow${dim ? '-dim' : ''})" pointer-events="none"/>`);
    // Wide invisible hit target so a one-pixel arrow is easy to select with a mouse or finger.
    hitParts.push(`<path class="net-edge-hit" d="${d}" fill="none" data-edge-from="${e.from}" data-edge-to="${e.to}"><title>${esc(title)}</title></path>`);
    const showLabel = (connected || isRelation) && !stress && lens !== 'public' && (focus === 'company' || isRelation || !compact || true);
    if (showLabel) {
      const txt = lens === 'company' && !connected ? 'Confidential' : formatCompact(e.amount);
      edgeParts.push(pill(label.x, label.y, txt, 'net-pill--edge'));
    }
  }
  const nodeParts = [];
  const showAllLabels = !stress && (!compact || focus === 'all') && dataset.organizations.length <= 30;
  for (const org of dataset.organizations) {
    const p = pos.get(org.id);
    if (!p) continue;
    const row = rowMap.get(org.id);
    const isSel = org.id === selected;
    const isNeighbour = neighbours.has(org.id);
    const r = isSel ? 25 : stress ? 11 : compact ? 16 : 20;
    const dim = highlightRelation ? (org.id !== highlightRelation.from && org.id !== highlightRelation.to) : focus === 'company' ? !isSel && !isNeighbour : false;
    const labelVisible = isSel || showAllLabels || (focus === 'company' && isNeighbour && !stress) || (stress && isSel);
    const netPayable = row ? row.netPayable : 0;
    const netReceivable = row ? row.netReceivable : 0;
    const title = `${org.name} (${org.sector}). ${lens === 'public' ? 'Amounts confidential' : 'Pays ' + formatMoney(row ? row.payable : 0) + ', receives ' + formatMoney(row ? row.receivable : 0) + ', net ' + (netPayable > 0 ? 'pays ' + formatMoney(netPayable) : netReceivable > 0 ? 'receives ' + formatMoney(netReceivable) : 'balanced')}.`;
    nodeParts.push(`<g class="net-node${isSel ? ' net-node--selected' : ''}${isNeighbour && !isSel ? ' net-neighbour' : ''}${dim ? ' net-node--dim' : ''}${netPayable > 0 ? ' net-node--payer' : netReceivable > 0 ? ' net-node--receiver' : ''}" data-org="${org.id}" role="button" tabindex="0" aria-label="Select ${esc(org.name)}" aria-pressed="${isSel}" transform="translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})"><circle r="${r}"/><text class="net-node__letter" aria-hidden="true" y="${isSel || !stress ? 4 : 3.5}" text-anchor="middle">${esc((org.short || org.name).slice(0, 2).toUpperCase())}</text><title>${esc(title)}</title></g>`);
    if (labelVisible) {
      const short = org.short || org.name;
      const caption = modeCaption(row, org, focus === 'company' && dataset.organizations.length <= 14 && lens !== 'public', lens);
      nodeParts.push(`<text class="net-node__label${isSel ? ' is-selected' : ''}${dim ? ' is-dim' : ''}" x="${p.x.toFixed(1)}" y="${(p.y + r + 15).toFixed(1)}" text-anchor="middle">${esc(short)}${caption ? ' — ' + esc(caption) : ''}</text>`);
    }
  }
  const desc = networkDescription(dataset, positions, selected, lens, 'obligations');
  return `<svg class="net-svg${stress ? ' net-svg--stress' : ''}" viewBox="0 0 ${width} ${height}" role="img" aria-labelledby="netTitle netDesc" preserveAspectRatio="xMidYMid meet">
    <title id="netTitle">${esc(describeTitle(dataset, 'obligations'))}</title>
    <desc id="netDesc">${esc(desc)}</desc>
    ${defs()}
    <g class="net-edges">${edgeParts.join('')}</g>
    <g class="net-edge-hits">${hitParts.join('')}</g>
    <g class="net-nodes">${nodeParts.join('')}</g>
    ${edges.length === 0 ? `<text x="${width / 2}" y="${height / 2}" text-anchor="middle" class="net-empty">No obligations match this filter.</text>` : ''}
  </svg>`;
}

function modeCaption(row, org, withAmounts, lens) {
  if (!row) return '';
  if (lens === 'public') return '';
  if (withAmounts) {
    if (row.netPayable > 0) return 'pays ' + formatCompact(row.netPayable);
    if (row.netReceivable > 0) return 'receives ' + formatCompact(row.netReceivable);
    return 'balanced';
  }
  return '';
}

function describeTitle(dataset, mode) {
  return mode === 'after' ? `Net settlement positions relative to the clearing treasury — ${dataset.name}` : `Commercial obligation network — ${dataset.name}`;
}

function networkDescription(dataset, positions, selected, lens, mode) {
  const org = dataset.organizations.find((o) => o.id === selected);
  const row = positions.rows.find((r) => r.id === selected);
  if (mode === 'obligations') {
    const base = `${dataset.organizations.length} companies and ${positions.counts.included + positions.counts.excluded} obligations in the current window for ${dataset.name}. Arrows point from debtor to creditor; thicker arrows are larger amounts; dashed arrows are excluded from this window.`;
    if (!org || !row) return base;
    return base + ` Selected company ${org.name}: ${lens === 'public' ? 'amounts are hidden in the public-observer lens.' : `pays ${formatMoney(row.payable)}, is owed ${formatMoney(row.receivable)}, net ${row.netPayable > 0 ? 'pays ' + formatMoney(row.netPayable) : row.netReceivable > 0 ? 'receives ' + formatMoney(row.netReceivable) : 'balanced'}.`}`;
  }
  return `Net settlement view: net payers fund a central clearing treasury, which credits net receivers. No direct bilateral payments are modelled. ${org ? 'Selected company ' + org.name + '.' : ''}`;
}

function defs() {
  return `<defs>
    <marker id="net-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 10 5 0 10 2 5Z" class="net-arrow-head"/></marker>
    <marker id="net-arrow-dim" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 10 5 0 10 2 5Z" class="net-arrow-head net-arrow-head--dim"/></marker>
    <marker id="net-flow-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 10 5 0 10 2 5Z" class="net-arrow-head net-arrow-head--flow"/></marker>
  </defs>`;
}

function afterSvg({ dataset, positions, selected, lens, orgMap, rowMap, compact, stress, width, height }) {
  const orgs = dataset.organizations;
  // Reuse the same layout as the obligations view so the transformation reads as before -> after.
  const windowEdges = aggregate(dataset.obligations.filter((o) => !o.settled || o.settledWindow === dataset.window.id));
  const layoutEdges = stress ? aggregate(dataset.obligations) : windowEdges;
  const pos = layoutNetwork(orgs.map((o) => o.id), layoutEdges, { width, height });
  const hub = { x: width / 2, y: height / 2 };
  // Keep nodes out of the clearing-treasury hub so no company is hidden behind it.
  for (const p of pos.values()) {
    const dx = p.x - hub.x; const dy = p.y - hub.y; const d = Math.hypot(dx, dy);
    if (d < 125) {
      const ux = d < 1 ? 0 : dx / d; const uy = d < 1 ? -1 : dy / d;
      p.x = Math.max(40, Math.min(width - 40, hub.x + ux * 132));
      p.y = Math.max(40, Math.min(height - 40, hub.y + uy * 96));
    }
  }
  const payers = positions.rows.filter((r) => r.netPayable > 0);
  const receivers = positions.rows.filter((r) => r.netReceivable > 0);
  const maxFlow = Math.max(1, ...payers.map((r) => r.netPayable), ...receivers.map((r) => r.netReceivable));
  const flows = [];
  for (const r of payers) {
    const p = pos.get(r.id);
    if (!p) continue;
    const isSel = r.id === selected;
    const dim = !isSel && selected && selected !== r.id;
    const dx = hub.x - p.x; const dy = hub.y - p.y; const len = Math.hypot(dx, dy) || 1;
    const sx = p.x + (dx / len) * (stress ? 12 : 20); const sy = p.y + (dy / len) * (stress ? 12 : 20);
    const ex = hub.x - (dx / len) * 46; const ey = hub.y - (dy / len) * 22;
    const w = lens === 'public' ? 2 : 1.4 + 4 * Math.sqrt(r.netPayable / maxFlow);
    flows.push(`<path class="net-flow${isSel ? ' net-flow--selected' : ''}${dim ? ' net-flow--dim' : ''}" d="M${sx.toFixed(1)} ${sy.toFixed(1)} L${ex.toFixed(1)} ${ey.toFixed(1)}" stroke-width="${w.toFixed(2)}" marker-end="url(#net-flow-arrow)"><title>${esc(orgMap.get(r.id).name + ' pays ' + formatMoney(r.netPayable) + ' into the clearing treasury')}</title></path>`);
    if ((!stress && orgs.length <= 12) || (isSel && lens !== 'public')) flows.push(pill((sx + ex) / 2, (sy + ey) / 2, lens === 'public' && !isSel ? 'Confidential' : formatCompact(r.netPayable), 'net-pill--flow'));
  }
  for (const r of receivers) {
    const p = pos.get(r.id);
    if (!p) continue;
    const isSel = r.id === selected;
    const dim = !isSel && selected && selected !== r.id;
    const dx = p.x - hub.x; const dy = p.y - hub.y; const len = Math.hypot(dx, dy) || 1;
    const sx = hub.x + (dx / len) * 50; const sy = hub.y + (dy / len) * 24;
    const ex = p.x - (dx / len) * (stress ? 12 : 20); const ey = p.y - (dy / len) * (stress ? 12 : 20);
    const w = lens === 'public' ? 2 : 1.4 + 4 * Math.sqrt(r.netReceivable / maxFlow);
    flows.push(`<path class="net-flow net-flow--receive${isSel ? ' net-flow--selected' : ''}${dim ? ' net-flow--dim' : ''}" d="M${sx.toFixed(1)} ${sy.toFixed(1)} L${ex.toFixed(1)} ${ey.toFixed(1)}" stroke-width="${w.toFixed(2)}" marker-end="url(#net-flow-arrow)"><title>${esc('Clearing treasury credits ' + orgMap.get(r.id).name + ' ' + formatMoney(r.netReceivable))}</title></path>`);
    if ((!stress && orgs.length <= 12) || (isSel && lens !== 'public')) flows.push(pill((sx + ex) / 2, (sy + ey) / 2, lens === 'public' && !isSel ? 'Confidential' : formatCompact(r.netReceivable), 'net-pill--flow net-pill--receive'));
  }
  const nodeParts = [];
  const showAllLabels = !stress && orgs.length <= 30;
  for (const org of orgs) {
    const p = pos.get(org.id);
    if (!p) continue;
    const row = rowMap.get(org.id);
    const isSel = org.id === selected;
    const payer = row && row.netPayable > 0; const receiver = row && row.netReceivable > 0;
    const r = isSel ? 24 : stress ? 11 : 18;
    const dim = (selected && !isSel && !payer && !receiver) ? true : false;
    const labelVisible = isSel || showAllLabels;
    nodeParts.push(`<g class="net-node net-node--after${isSel ? ' net-node--selected' : ''}${payer ? ' net-node--payer' : ''}${receiver ? ' net-node--receiver' : ''}${!payer && !receiver ? ' net-node--balanced' : ''}${dim ? ' net-node--dim' : ''}" data-org="${org.id}" role="button" tabindex="0" aria-label="Select ${esc(org.name)}" aria-pressed="${isSel}" transform="translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})"><circle r="${r}"/><text class="net-node__letter" aria-hidden="true" y="4" text-anchor="middle">${esc((org.short || org.name).slice(0, 2).toUpperCase())}</text><title>${esc(org.name + ': ' + (payer ? 'net payer ' + formatMoney(row.netPayable) : receiver ? 'net receiver ' + formatMoney(row.netReceivable) : 'balanced'))}</title></g>`);
    if (labelVisible) nodeParts.push(`<text class="net-node__label${isSel ? ' is-selected' : ''}" x="${p.x.toFixed(1)}" y="${(p.y + r + 15).toFixed(1)}" text-anchor="middle">${esc(org.short || org.name)}</text>`);
  }
  const desc = `Net settlement view with ${payers.length} net payers funding the clearing treasury and ${receivers.length} net receivers being credited. Total net payers owe ${formatMoney(positions.netLiquidity)}. No direct payments between companies are modelled.`;
  return `<svg class="net-svg net-svg--after${stress ? ' net-svg--stress' : ''}" viewBox="0 0 ${width} ${height}" role="img" aria-labelledby="netTitle netDesc" preserveAspectRatio="xMidYMid meet">
    <title id="netTitle">${esc(describeTitle(dataset, 'after'))}</title>
    <desc id="netDesc">${esc(desc)}</desc>
    ${defs()}
    <g class="net-flows">${flows.join('')}</g>
    <g class="net-nodes">${nodeParts.join('')}</g>
    <g class="net-hub" transform="translate(${hub.x} ${hub.y})">
      <rect x="-92" y="-30" width="184" height="60" rx="4"/>
      <text y="-4" text-anchor="middle" class="net-hub__title">Clearing treasury</text>
      <text y="14" text-anchor="middle" class="net-hub__sub">${lens === 'public' ? 'Simulated · amounts confidential' : 'Simulated · ' + formatCompact(positions.netLiquidity) + ' in, ' + formatCompact(positions.netLiquidity) + ' out'}</text>
    </g>
  </svg>`;
}

export { W as NETWORK_WIDTH, H as NETWORK_HEIGHT };
