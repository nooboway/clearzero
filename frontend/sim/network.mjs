// Deterministic commercial-network layout + SVG rendering for ClearZero.
// Pure functions: no DOM access; the controller injects the returned markup.
//
// Visual model ("clearing atlas"):
//  - clusters emerge from obligation weights (heavy counterparties pull together), not from a ring;
//  - net funding uses separate ordered lanes through the clearing treasury;
//  - node area reflects gross volume (educator lens only); edge width reflects obligation amount;
//  - in the public-observer and selected-company lenses, anything that would reveal another party's
//    amounts (edge width, node size, pills, payer/receiver tint, aggregate figures) is neutralised.
import { formatMoney } from './model.mjs';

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

const hashStr = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

const layoutCache = new Map();

/** Default node radius for a set of ids at a given canvas size. */
export function nodeRadius(volume, maxVolume, { width = W, stress = false, compact = false } = {}) {
  const mobile = width < 700;
  const min = stress ? 5.2 : compact ? (mobile ? 12 : 10.5) : (mobile ? 15 : 12.5);
  const max = stress ? 13 : compact ? (mobile ? 26 : 25) : (mobile ? 32 : 31);
  const t = maxVolume > 0 ? Math.sqrt(Math.max(0, volume) / maxVolume) : 0;
  return min + (max - min) * clamp(t, 0, 1);
}

/**
 * Deterministic force-directed layout with weighted attraction and a central clearing hole.
 * Same nodes + edges + sizes always give the same coordinates.
 */
export function layoutNetwork(orgIds, edges, opts = {}) {
  const { width = W, height = H, sizes = null, hole = null, stress = false } = opts;
  const n = orgIds.length;
  const key = [orgIds.join(','), width, height, hole ? `${hole.hw}:${hole.hh}` : 0, stress ? 1 : 0, sizes ? [...sizes.values()].map((v) => v.toFixed(2)).join(',') : ''].join('|') + '|' + edges.map((e) => `${e.from}>${e.to}:${Math.round(e.amount)}`).join(';');
  const cached = layoutCache.get(key);
  if (cached) return new Map(cached);
  const pos = new Map();
  if (n === 1) { pos.set(orgIds[0], { x: width / 2, y: height / 2 }); return pos; }
  const rand = mulberry32(97 + n * 13 + hashStr(orgIds.join('')));
  const cx = width / 2;
  const cy = height / 2;
  const pad = stress ? 24 : width < 700 ? 50 : 58;
  const area = (width - pad * 2) * (height - pad * 2);
  const k = Math.sqrt(area / n) * (stress ? 0.78 : 0.86);
  const holeX = hole ? hole.x : cx;
  const holeY = hole ? hole.y : cy;
  const holeHw = hole ? hole.hw : 0; const holeHh = hole ? hole.hh : 0;

  // Golden-angle spiral seeding: even coverage, no visible rings after relaxation.
  const aspect = width / height;
  const spreadX = Math.min(width * 0.44, Math.sqrt(area * aspect) * 0.46);
  const spreadY = Math.min(height * 0.42, Math.sqrt(area / aspect) * 0.46);
  orgIds.forEach((id, i) => {
    const ang = i * 2.399963229728653 + 0.55 + (rand() - 0.5) * 0.22;
    const rad = Math.sqrt((i + 0.6) / n);
    pos.set(id, { x: clamp(cx + Math.cos(ang) * spreadX * rad + (rand() - 0.5) * 8, pad, width - pad), y: clamp(cy + Math.sin(ang) * spreadY * rad + (rand() - 0.5) * 8, pad, height - pad) });
  });

  // Aggregate undirected springs with weight from amount.
  const springs = new Map();
  let maxAmount = 1;
  for (const e of edges) if (e.amount > maxAmount) maxAmount = e.amount;
  for (const e of edges) {
    const a = e.from < e.to ? e.from : e.to;
    const b = e.from < e.to ? e.to : e.from;
    const kk = a + '|' + b;
    const s = springs.get(kk) || { a, b, amount: 0 };
    s.amount += e.amount; springs.set(kk, s);
  }
  const springList = [...springs.values()].map((s) => ({ ...s, w: Math.sqrt(s.amount / maxAmount) }));
  const iterations = stress ? 130 : n > 34 ? 200 : 360;
  let temp = Math.min(width, height) * (stress ? 0.06 : 0.075);
  const sizeOf = (id) => (sizes && sizes.get(id)) || (stress ? 8 : 14);

  // Reuse the same point and force objects throughout the solver. Retain iteration order.
  const points = orgIds.map(id => pos.get(id));
  const radii = orgIds.map(sizeOf);
  const deltas = orgIds.map(() => ({ x: 0, y: 0 }));
  const disp = new Map(orgIds.map((id,i) => [id,deltas[i]]));
  const links = springList.map(({a,b,w}) => ({a:pos.get(a), b:pos.get(b), da:disp.get(a), db:disp.get(b), w}));
  for (let it = 0; it < iterations; it++) {
    for (const delta of deltas) delta.x = delta.y = 0;
    // repulsion (all pairs; n <= 100 keeps this cheap)
    for (let i = 0; i < n; i++) {
      const a = points[i];
      const da = deltas[i];
      const ra = radii[i];
      for (let j = i + 1; j < n; j++) {
        const b = points[j];
        const db = deltas[j];
        let dx = a.x - b.x; let dy = a.y - b.y;
        let d2 = dx * dx + dy * dy;
        if (d2 < 0.01) { dx = (rand() - 0.5) * 0.6; dy = (rand() - 0.5) * 0.6; d2 = dx * dx + dy * dy; }
        const d = Math.sqrt(d2);
        const rb = radii[j];
        const minD = ra + rb + (stress ? 4 : 12);
        let f = ((k * k) / d) * 0.56;
        if (d < minD) f += (k * 2.1 * (minD - d)) / minD;
        const fx = (dx / d) * f; const fy = (dy / d) * f;
        da.x += fx; da.y += fy; db.x -= fx; db.y -= fy;
      }
    }
    // weighted attraction: heavier relationships have shorter rest lengths and stronger springs
    for (const s of links) {
      const {a,b,da,db} = s;
      let dx = b.x - a.x; let dy = b.y - a.y;
      const d = Math.max(0.5, Math.hypot(dx, dy));
      const rest = k * (1.02 - 0.46 * s.w);
      const f = ((d - rest) * (0.05 + 0.15 * s.w));
      const fx = (dx / d) * f; const fy = (dy / d) * f;
      da.x += fx; da.y += fy; db.x -= fx; db.y -= fy;
    }
    // gravity: pulls inward strongly enough that the graph fills the middle instead of sticking to the walls
    for (const id of orgIds) {
      const p = pos.get(id); const d = disp.get(id);
      d.x += (cx - p.x) * 0.024; d.y += (cy - p.y) * 0.027;
      if (holeHw) {
        const sz = sizeOf(id) + (stress ? 3 : 12);
        const dx = p.x - holeX; const dy = p.y - holeY;
        const ox = holeHw + sz - Math.abs(dx); const oy = holeHh + sz - Math.abs(dy);
        if (ox > 0 && oy > 0) { if (ox < oy) d.x += Math.sign(dx || 1) * ox * 0.6; else d.y += Math.sign(dy || 1) * oy * 0.6; }
      }
      const len = Math.max(0.01, Math.hypot(d.x, d.y));
      const step = Math.min(len, temp);
      p.x = p.x + (d.x / len) * step;
      p.y = p.y + (d.y / len) * step;
    }
    temp *= stress ? 0.966 : 0.976;
  }

  // Uniform fit to the canvas (up to 1.2x anisotropic stretch) so the network uses the whole field.
  {
    let minX = Infinity; let maxX = -Infinity; let minY = Infinity; let maxY = -Infinity;
    for (const p of pos.values()) { minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x); minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y); }
    const bw = Math.max(1, maxX - minX); const bh = Math.max(1, maxY - minY);
    const availW = width - pad * 2 - (hole ? 0 : 0); const availH = height - pad * 2;
    let sx = availW / bw; let sy = availH / bh;
    // keep circles round: prefer the tighter axis, allow modest horizontal stretch for wide canvases
    const base = Math.min(sx, sy);
    sx = Math.min(sx, base * 1.8); sy = Math.min(sy, base * 1.65);
    const offX = (width - bw * sx) / 2 - minX * sx; const offY = (height - bh * sy) / 2 - minY * sy;
    for (const p of pos.values()) { p.x = p.x * sx + offX; p.y = p.y * sy + offY; }
  }

  // Overlap + hole relaxation.
  for (let pass = 0; pass < (stress ? 6 : 30); pass++) {
    let moved = false;
    for (let i = 0; i < n; i++) {
      const a = pos.get(orgIds[i]);
      const ra = sizeOf(orgIds[i]);
      for (let j = i + 1; j < n; j++) {
        const b = pos.get(orgIds[j]);
        const rb = sizeOf(orgIds[j]);
        let dx = a.x - b.x; let dy = a.y - b.y;
        const d = Math.max(0.01, Math.hypot(dx, dy));
        const need = ra + rb + (stress ? 5 : width < 700 ? 49 : 74);
        if (d < need) {
          const push = (need - d) / 2;
          const ux = dx / d; const uy = dy / d;
          a.x = clamp(a.x + ux * push, pad, width - pad); a.y = clamp(a.y + uy * push, pad, height - pad);
          b.x = clamp(b.x - ux * push, pad, width - pad); b.y = clamp(b.y - uy * push, pad, height - pad);
          moved = true;
        }
      }
      if (holeHw) {
        const sz = ra + (stress ? 4 : 14);
        const dx = a.x - holeX; const dy = a.y - holeY;
        const ox = holeHw + sz - Math.abs(dx); const oy = holeHh + sz - Math.abs(dy);
        if (ox > 0 && oy > 0) {
          if (ox < oy) a.x = clamp(holeX + Math.sign(dx || 1) * (holeHw + sz), pad, width - pad);
          else a.y = clamp(holeY + Math.sign(dy || 1) * (holeHh + sz), pad, height - pad);
          moved = true;
        }
      }
    }
    if (!moved) break;
  }
  if (layoutCache.size > 24) layoutCache.clear();
  layoutCache.set(key, new Map(pos));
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

/** Curved edge between two node centres, trimmed at the node boundary. Returns path + label anchor. */
function edgePath(from, to, rFrom, rTo, bend, reverse, directional) {
  const dx = to.x - from.x; const dy = to.y - from.y;
  const len = Math.max(1, Math.hypot(dx, dy));
  const ux = dx / len; const uy = dy / len;
  const nx = -uy; const ny = ux;
  const c = reverse ? -bend : bend;
  const endPad = rTo + 5;
  const sx = from.x + ux * (rFrom + 1); const sy = from.y + uy * (rFrom + 1);
  const ex = to.x - ux * endPad; const ey = to.y - uy * endPad;
  const mx = (sx + ex) / 2 + nx * c; const my = (sy + ey) / 2 + ny * c;
  const pt = (x,y) => x.toFixed(1)+' '+y.toFixed(1);
  if (!directional) return { d: `M${pt(sx,sy)} Q${pt(mx,my)} ${pt(ex,ey)}` };
  const tx = 0.5; const ty = 0.5;
  const lx = (1 - tx) * (1 - tx) * sx + 2 * (1 - tx) * tx * mx + tx * tx * ex;
  const ly = (1 - ty) * (1 - ty) * sy + 2 * (1 - ty) * ty * my + ty * ty * ey;
  // Split the quadratic exactly at t=.5 for a directional marker away from the node.
  return { d: `M${pt(sx,sy)} Q${pt((sx+mx)/2,(sy+my)/2)} ${pt(lx,ly)} T${pt(ex,ey)}` };
}

function windowObligations(dataset, positions) {
  const settledRecord = positions.settledRecord || null;
  const settledHere = settledRecord ? new Set(settledRecord.obligationIds) : null;
  const includedNow = new Set(positions.included.map((o) => o.id));
  const excludedNow = new Set((positions.excluded || []).map((o) => o.id));
  return dataset.obligations
    .filter((o) => (settledHere ? settledHere.has(o.id) : includedNow.has(o.id)) || excludedNow.has(o.id))
    .map((o) => ({ ...o, eligible: settledHere ? settledHere.has(o.id) : includedNow.has(o.id) }));
}

function volumes(dataset, positions) {
  const map = new Map();
  for (const r of positions.rows) {
    const v = r.payable + r.receivable > 0 ? r.payable + r.receivable : (r.outAll || 0) + (r.inAll || 0);
    map.set(r.id, v);
  }
  return map;
}

/** Does the active lens let the viewer see amounts for this relationship? */
function edgeAmountVisible(lens, selected, from, to) {
  if (lens === 'educator') return true;
  if (lens === 'public') return false;
  return from === selected || to === selected;
}
function nodeAmountVisible(lens, selected, id) {
  if (lens === 'educator') return true;
  if (lens === 'public') return false;
  return id === selected;
}

let uidCounter = 0;

/**
 * Build the network figure.
 * opts: { dataset, positions, mode:'obligations'|'after', focus:'all'|'company', edgeFilter:'all'|'eligible'|'excluded',
 *         selected, lens:'educator'|'company'|'public', highlightRelation:{from,to}|null, width, height, ghost:boolean }
 */
export function renderNetwork(opts) {
  const { dataset, positions, mode = 'obligations', focus = 'all', edgeFilter = 'all', selected, lens = 'educator', highlightRelation = null, width = W, height = H } = opts;
  const stress = dataset.organizations.length > 40;
  const compact = dataset.organizations.length > 14 && !stress;
  const uid = 'net' + (++uidCounter);
  const windowObjs = windowObligations(dataset, positions);
  const source = edgeFilter === 'eligible' ? windowObjs.filter((o) => o.eligible) : edgeFilter === 'excluded' ? windowObjs.filter((o) => !o.eligible) : windowObjs;
  const edges = aggregate(source);
  // Restricted geometry must be invariant under any change to private amounts.
  const open = lens === 'educator';
  const layoutEdges = open ? edges : edges.map(e => ({ ...e, amount: 1 }));
  const vol = volumes(dataset, positions);
  const maxVol = Math.max(1, ...vol.values());
  const sizes = new Map(dataset.organizations.map(({id}) => [id, nodeRadius(open ? vol.get(id) : maxVol * .45, maxVol, {width, compact, stress})]));
  const pos = mode === 'after' ? new Map() : layoutNetwork(dataset.organizations.map(o => o.id), layoutEdges, {width, height, sizes, stress});
  const ctx = { dataset, positions, selected, lens, focus, edges, pos, sizes, windowObjs, stress, compact, highlightRelation, width, height, uid };
  const svg = mode === 'after' ? afterSvg(ctx) : beforeSvg(ctx);
  return opts.staticFigure ? svg.replaceAll('Select to inspect the relationship.', '').replaceAll('role="button" tabindex="0"', 'role="img"').replaceAll('Select ', '').replaceAll(/ aria-pressed="(true|false)"/g,'') : svg;
}

function defs(uid) {
  return `<defs>
    <marker id="${uid}-arrow" viewBox="0 0 10 10" refX="8.6" refY="5" markerWidth="6.4" markerHeight="6.4" orient="auto-start-reverse"><path d="M0 0.6 9.4 5 0 9.4 2.4 5Z" class="net-arrow-head"/></marker>
    <marker id="${uid}-arrow-strong" viewBox="0 0 10 10" refX="8.6" refY="5" markerUnits="userSpaceOnUse" markerWidth="15" markerHeight="15" orient="auto-start-reverse"><path d="M0 0.6 9.4 5 0 9.4 2.4 5Z" class="net-arrow-head net-arrow-head--strong"/></marker>
    <marker id="${uid}-arrow-dim" viewBox="0 0 10 10" refX="8.6" refY="5" markerWidth="6.4" markerHeight="6.4" orient="auto-start-reverse"><path d="M0 0.6 9.4 5 0 9.4 2.4 5Z" class="net-arrow-head net-arrow-head--dim"/></marker>
    <marker id="${uid}-arrow-flow" viewBox="0 0 10 10" refX="8.6" refY="5" markerWidth="6.6" markerHeight="6.6" orient="auto-start-reverse"><path d="M0 0.6 9.4 5 0 9.4 2.4 5Z" class="net-arrow-head net-arrow-head--flow"/></marker>
    <marker id="${uid}-arrow-ghost" viewBox="0 0 10 10" refX="8.6" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0.6 9.4 5 0 9.4 2.4 5Z" class="net-arrow-head net-arrow-head--ghost"/></marker>
  </defs>`;
}

// ---------------------------------------------------------------- label placement
function placeLabels(nodes, pos, sizes, { width, height, stress, compact, widthOf, obstacle = null }) {
  // nodes: [{id, text}] in priority order. Greedy candidate scoring against node circles and placed boxes.
  const placed = [];
  const out = new Map();
  for (const nd of nodes) {
    const p = pos.get(nd.id);
    if (!p) continue;
    const r = sizes.get(nd.id) || 12;
    const w = widthOf(nd.text); const h = nd.fontSize * 1.3;
    const em = nd.fontSize;
    const cands = [[0,r+em*1.35,'middle'], [0,-r-em*.65,'middle'], [r+14,em*.3,'start'],[-r-14,em*.3,'end']];
    // Prefer margins facing away from the dense centre.
    cands.sort(([ax,ay],[bx,by]) => (bx-ax)*(p.x-width/2)+(by-ay)*(p.y-height/2));
    let best = null;
    for (const [ox, oy, anchor] of cands) {
      const x = p.x + ox; const y = p.y + oy;
      let score = 0;
      // box
      const bx1 = anchor === 'middle' ? x - w / 2 : anchor === 'start' ? x : x - w;
      const bx2 = bx1 + w; const by1 = y - h + 2; const by2 = y + 2;
      if (bx1 < 4 || bx2 > width - 4 || by1 < 2 || by2 > height - 2) score += 60;
      if (obstacle && bx2 > obstacle.x1 && bx1 < obstacle.x2 && by2 > obstacle.y1 && by1 < obstacle.y2) score += 140;
      // overlap with node circles
      for (const [id, q] of pos) {
        const rr = (sizes.get(id) || 12) + 3;
        const nx = clamp(q.x, bx1, bx2); const ny = clamp(q.y, by1, by2);
        if (Math.hypot(q.x - nx, q.y - ny) < rr) score += id === nd.id ? 2 : 14;
      }
      // overlap with placed boxes
      for (const b of placed) {
        const ox2 = Math.max(0, Math.min(bx2, b.x2) - Math.max(bx1, b.x1));
        const oy2 = Math.max(0, Math.min(by2, b.y2) - Math.max(by1, b.y1));
        if (ox2 > 0 && oy2 > 0) score += 26 + ox2 * oy2 * 0.05;
      }
      // prefer the default "below" placement when clean
      if (score === 0) { best = { x, y, anchor, bx1, bx2, by1, by2 }; break; }
      if (!best || score < best.score) best = { x, y, anchor, bx1, bx2, by1, by2, score };
    }
    if (best.score >= 14) continue;
    placed.push(best);
    out.set(nd.id, best);
  }
  return out;
}

function networkDescription(dataset, positions, selected, lens, mode, edges, visibility) {
  const org = dataset.organizations.find((o) => o.id === selected);
  const row = positions.rows.find((r) => r.id === selected);
  if (mode === 'obligations') {
    const base = `${dataset.organizations.length} companies and ${positions.counts.included + positions.counts.excluded} obligations in the current window for ${dataset.name}. Selected arrows point from debtor to creditor. ${lens === 'educator' ? 'Thicker lines represent larger amounts.' : ''} Dashed lines include excluded obligations.`;
    if (!org || !row || !visibility.own) return base + (lens === 'public' ? ' Amounts are hidden in the public-observer lens; edge thickness is uniform.' : '');
    return base + ` Selected company ${org.name}: pays ${formatMoney(row.payable)}, is owed ${formatMoney(row.receivable)}, net ${row.netPayable > 0 ? 'pays ' + formatMoney(row.netPayable) : row.netReceivable > 0 ? 'receives ' + formatMoney(row.netReceivable) : 'balanced'}.`;
  }
  return `Net settlement view: net payers fund a central clearing treasury, which credits net receivers. No direct bilateral payments are modelled. The gross obligations remain outstanding until settlement; the faint arrows show them still in place.${org ? ' Selected company ' + org.name + '.' : ''}`;
}

function buildNode(ctx, org, { isSelected, r, dim, role, title, label, tone, labelFont }) {
  const { pos } = ctx;
  const p = pos.get(org.id);
  if (!p) return { html: '', label: null };
  const cls = ['net-node', isSelected ? 'net-node--selected' : '', tone ? 'net-node--' + tone : '', dim ? 'net-node--dim' : ''].filter(Boolean).join(' ');
  const html = `<g class="${cls}" data-org="${org.id}" role="button" tabindex="0" aria-label="${esc('Select ' + org.name)}" aria-pressed="${isSelected}" transform="translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})">${isSelected ? `<circle class="net-node__ring" r="${(r + 6).toFixed(1)}"/>` : ''}<circle class="net-node__body" r="${r.toFixed(1)}"/><title>${esc(title)}</title></g>`;
  return { html, label };
}

function beforeSvg(ctx) {
  const { dataset, positions, selected, lens, focus, edges, pos, sizes, stress, compact, highlightRelation, width, height, uid } = ctx;
  const orgs = dataset.organizations;
  const orgMap = new Map(orgs.map((o) => [o.id, o]));
  const rowMap = new Map(positions.rows.map((r) => [r.id, r]));
  const selectedRow = rowMap.get(selected);
  const neighbours = new Set(selectedRow ? selectedRow.counterparties || [] : []);
  const reciprocal = new Set(edges.map((e) => e.from + '>' + e.to));
  let maxAmount = 1;
  for (const e of edges) if (e.amount > maxAmount) maxAmount = e.amount;
  const fontSize = width < 700 ? 31 : compact ? 28 : 25;
  const edgeParts = []; const hitParts = [];
  const degree = new Map(orgs.map(o => [o.id,0]));
  for (const e of edges) for (const id of [e.from,e.to]) degree.set(id, degree.get(id)+1);
  const anchors = [...degree.keys()].sort((a,b) => degree.get(b)-degree.get(a)).slice(0,width<700?3:5);
  const ordered = [...edges].sort((a, b) => {
    const sa = (a.from === selected || a.to === selected) || (highlightRelation && a.from === highlightRelation.from && a.to === highlightRelation.to) ? 1 : 0;
    const sb = (b.from === selected || b.to === selected) || (highlightRelation && b.from === highlightRelation.from && b.to === highlightRelation.to) ? 1 : 0;
    return sa - sb;
  });
  for (const e of ordered) {
    const a = pos.get(e.from); const b = pos.get(e.to);
    if (!a || !b) continue;
    const connected = e.from === selected || e.to === selected;
    const isRelation = highlightRelation && e.from === highlightRelation.from && e.to === highlightRelation.to;
    const dim = (focus === 'company' && selected && !connected && !isRelation) || (highlightRelation && !isRelation);
    const strong = isRelation || (!highlightRelation && connected);
    const amountVisible = edgeAmountVisible(lens, selected, e.from, e.to);
    const w = lens !== 'educator' ? (stress ? 1 : 2) : (stress ? .6 : 1.2) + (stress ? 1 : 2.7) * Math.sqrt(e.amount / maxAmount);
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    const bend = (6 + Math.min(34, len * 0.075)) * (0.6 + 0.4 * ((Math.abs(hashStr(e.from + e.to)) % 100) / 100));
    const { d } = edgePath(a, b, sizes.get(e.from) || 12, sizes.get(e.to) || 12, bend, reciprocal.has(e.to + '>' + e.from), strong);
    const allExcluded = e.eligibleCount === 0;
    const mixed = e.eligibleCount && e.excludedCount;
    const cls = ['net-edge', allExcluded ? 'net-edge--excluded' : '', mixed ? 'net-edge--mixed' : '', dim ? 'net-edge--dim' : '', strong ? 'net-edge--strong' : ''].filter(Boolean).join(' ');
    const marker = dim ? `${uid}-arrow-dim` : strong ? `${uid}-arrow-strong` : `${uid}-arrow`;
    const title = amountVisible
      ? `${orgMap.get(e.from).name} → ${orgMap.get(e.to).name}. ${e.count} obligation${e.count > 1 ? 's' : ''}${e.eligibleAmount ? ', eligible ' + formatMoney(e.eligibleAmount) : ''}${e.excludedAmount ? ', excluded ' + formatMoney(e.excludedAmount) : ''}. Select to inspect the relationship.`
      : `${orgMap.get(e.from).name} → ${orgMap.get(e.to).name}. ${e.count} obligation${e.count > 1 ? 's' : ''}; amounts hidden in this lens. Select to inspect the relationship.`;
    edgeParts.push(`<path class="${cls}" d="${d}" fill="none" stroke-width="${w.toFixed(2)}" marker-mid="${strong ? `url(#${marker})` : 'none'}" pointer-events="none"/>`);
    hitParts.push(`<path class="net-edge-hit" d="${d}" fill="none" data-edge-from="${e.from}" data-edge-to="${e.to}"><title>${esc(title)}</title></path>`);
  }
  const nodeParts = [];
  const labelNodes = [];

  for (const org of orgs) {
    const p = pos.get(org.id);
    if (!p) continue;
    const row = rowMap.get(org.id);
    const isSel = org.id === selected;
    const isNeighbour = neighbours.has(org.id);
    const dim = highlightRelation ? (org.id !== highlightRelation.from && org.id !== highlightRelation.to) : focus === 'company' ? !isSel && !isNeighbour : false;
    const r = sizes.get(org.id) || 12;
    const ownVisible = nodeAmountVisible(lens, selected, org.id);
    const netPayable = row ? row.netPayable : 0; const netReceivable = row ? row.netReceivable : 0;

    const title = `${org.short || org.name}, ${org.sector}. ${ownVisible ? (row ? `Pays ${formatMoney(row.payable)}, receives ${formatMoney(row.receivable)}, net ${netPayable > 0 ? 'pays ' + formatMoney(netPayable) : netReceivable > 0 ? 'receives ' + formatMoney(netReceivable) : 'balanced'}` : '') : 'Amounts hidden in this lens'}.`;
    const node = buildNode(ctx, org, { isSelected: isSel, r, dim, title, tone: '' });
    nodeParts.push(node.html);
    const endpoint = highlightRelation && [highlightRelation.from,highlightRelation.to].includes(org.id);
    if (endpoint || (!dim && !highlightRelation && (isSel || (!stress && (!compact || (!selected && anchors.includes(org.id))))))) {
      labelNodes.push({id:org.id, text:org.short || org.name, isSelected:isSel, fontSize});
    }
  }
  labelNodes.sort((a, b) => (b.isSelected ? 1 : 0) - (a.isSelected ? 1 : 0));
  const placed = placeLabels(labelNodes, pos, sizes, { width, height, stress, compact, widthOf: (t) => (t.length * fontSize * .62) + 6 });
  const labels = labelNodes.map((nd) => {
    const b = placed.get(nd.id);
    if (!b) return '';
    const fs = nd.isSelected ? fontSize * 1.06 : fontSize;
    return `<text class="net-node__label${nd.isSelected ? ' is-selected' : ''}" x="${b.x.toFixed(1)}" y="${b.y.toFixed(1)}" text-anchor="${b.anchor}" style="font-size:${fs.toFixed(1)}px">${esc(nd.text)}</text>`;
  }).join('');
  const desc = networkDescription(dataset, positions, selected, lens, 'obligations', edges, { own: nodeAmountVisible(lens, selected, selected) });
  return `<svg class="net-svg${stress ? ' net-svg--stress' : ''}${compact ? ' net-svg--compact' : ''}" viewBox="0 0 ${width} ${height}" role="group" aria-labelledby="${uid}-title ${uid}-desc" preserveAspectRatio="xMidYMid meet">
    <title id="${uid}-title">${esc(`Commercial obligation network — ${dataset.name}`)}</title>
    <desc id="${uid}-desc">${esc(desc)}</desc>
    ${defs(uid)}
    <g class="net-edges">${edgeParts.join('')}</g>
    <g class="net-edge-hits">${hitParts.join('')}</g>

    <g class="net-nodes">${nodeParts.join('')}</g>
    <g class="net-labels">${labels}</g>
    ${edges.length === 0 ? `<text x="${width / 2}" y="${height / 2}" text-anchor="middle" class="net-empty">No obligations match this filter.</text>` : ''}

  </svg>`;
}

function afterSvg(ctx) {
  const {dataset,positions,selected,lens,width,height,uid} = ctx;
  const phone = width < 700;
  const open = lens === 'educator';
  const visible = r => nodeAmountVisible(lens, selected, r.id);
  const orgs = new Map(dataset.organizations.map(o => [o.id,o]));
  const pay = positions.rows.filter(r => visible(r) && r.netPayable);
  const receive = positions.rows.filter(r => visible(r) && r.netReceivable);
  const other = positions.rows.filter(r => !visible(r) || (!r.netPayable && !r.netReceivable));
  const cy = height * (other.length ? .39 : .5);
  const box = phone ? 122 : 96;
  const text = phone ? 31 : 28;
  const nodes = [], flows = [], labels = [];
  // Each ordered port has a distinct path. Never sort or partition hidden rows by position.
  function lane(rows, incoming) {
    if (!rows.length) return;
    const sign = incoming ? -1 : 1;
    const edge = cy + sign * box/2;
    const y = cy + sign * (cy - 62);
    const own = rows.find(row => row.id === selected);
    const ownNote = own ? ' / '+(orgs.get(selected).short || orgs.get(selected).name)+' '+formatMoney(own.netPayable || own.netReceivable).replace(/\.00$/, '') : '';
    const step = (width-72)/rows.length;
    const radius = Math.min(phone ? 29 : 22,step*.39);
    const heading = rows.length+' '+(incoming ? (rows.length===1?'payer':'payers') : (rows.length===1?'receiver':'receivers'));
    const detail = heading + ownNote;
    const caption = detail.length * text * .53 < width - 16 ? detail : heading;
    labels.push(`<text x="${width/2}" y="${y+9}" text-anchor="middle" class="lane-title" style="font-size:${text}px">${esc(caption)}</text>`);
    rows.forEach((row,i) => {
      const x = 36 + (i+.5)*step;
      const py = y - sign * (phone ? 86 : 62);
      const port = width/2 + (x-width/2)*(phone ? .83:.63);
      const start = py-sign*(radius+9), end = edge+sign*10, mid = (start+end)/2;
      const a = [x,start], b = [port,end];
      if (!incoming) [a[0],a[1],b[0],b[1]] = [...b,...a];
      const active = row.id === selected;
      const title = orgs.get(row.id).name + (incoming ? ' pays ' : ' receives ') + formatMoney(row.netPayable || row.netReceivable);
      flows.push(`<path class="net-flow net-flow--${incoming?'pay':'receive'}${active?' net-flow--selected':''}" d="M${a} C${a[0]},${mid} ${b[0]},${mid} ${b}" stroke-width="${Math.min(step*.13, active?5:3)}" style="marker-end:url(#${uid}-arrow-flow)"><title>${esc(title)}</title></path>`);
      ctx.pos.set(row.id,{x,y:py});
      nodes.push(buildNode(ctx,orgs.get(row.id),{isSelected:active,r:radius,title,tone:incoming?'payer':'receiver'}).html);
    });
  }
  lane(pay,true);
  lane(receive,false);
  const cols = Math.min(other.length,Math.ceil(Math.sqrt(other.length*width/(height*.19))));
  if (other.length) {
    labels.push(`<text x="${width/2}" y="${height*.785}" class="lane-title" text-anchor="middle" style="font-size:${text}px">${open ? 'Balanced' : 'No position displayed'}</text>`);
  }
  const rowStep = other.length ? height*.19 / Math.ceil(other.length/cols) : 0;
  other.forEach((row,i) => {
    const x = width*((i%cols)+.5)/cols, y = height-(Math.floor(i/cols)+.5)*height*.19/Math.ceil(other.length/cols);
    ctx.pos.set(row.id,{x,y});
    nodes.push(buildNode(ctx,orgs.get(row.id),{isSelected:row.id===selected,r:Math.min(18,rowStep*.36,width/cols*.32),title:orgs.get(row.id).name,tone:''}).html);
  });
  const dollars = amount => formatMoney(amount).replace(/\.00$/, '');
  const sub = open ? dollars(positions.gross)+' gross → '+dollars(positions.netLiquidity)+' net'
    : lens==='public' ? 'Positions withheld' : 'Your position only';
  const boxWidth = width * (phone ? .88 : .66);
  const subSize = Math.min(text, boxWidth / (sub.length * .49));
  return `<svg class="net-svg net-svg--after" viewBox="0 0 ${width} ${height}" role="group" aria-label="Net positions through the clearing treasury. Calculation alone does not settle invoices.">
    ${defs(uid)}${labels.join('')}${flows.join('')}${nodes.join('')}
    <g class="net-hub" transform="translate(${width/2} ${cy})">
      <rect x="${-width*(phone ? .44:.33)}" y="${-box/2}" width="${width*(phone ? .88:.66)}" height="${box}" rx="2"/>
      <text y="-7" text-anchor="middle" class="net-hub__title" style="font-size:${text*1.17}px">Clearing treasury</text>
      <text y="${text*1.12}" text-anchor="middle" class="net-hub__sub" style="font-size:${subSize}px">${esc(sub)}</text>
    </g>
  </svg>`;
}

export { W as NETWORK_WIDTH, H as NETWORK_HEIGHT };
