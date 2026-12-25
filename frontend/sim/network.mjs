// Deterministic commercial-network layout + SVG rendering for ClearZero.
// Pure functions: no DOM access; the controller injects the returned markup.
//
// Visual model ("clearing atlas"):
//  - clusters emerge from obligation weights (heavy counterparties pull together), not from a ring;
//  - a reserved clearing hole sits at the centre so gross and net states share one stable composition;
//  - node area reflects gross volume (educator lens only); edge width reflects obligation amount;
//  - in the public-observer and selected-company lenses, anything that would reveal another party's
//    amounts (edge width, node size, pills, payer/receiver tint, aggregate figures) is neutralised.
import { formatCompact, formatMoney } from './model.mjs';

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
  const pad = stress ? 22 : width < 700 ? 34 : 40;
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

  for (let it = 0; it < iterations; it++) {
    const disp = new Map(orgIds.map((id) => [id, { x: 0, y: 0 }]));
    // repulsion (all pairs; n <= 100 keeps this cheap)
    for (let i = 0; i < n; i++) {
      const a = pos.get(orgIds[i]);
      const da = disp.get(orgIds[i]);
      const ra = sizeOf(orgIds[i]);
      for (let j = i + 1; j < n; j++) {
        const b = pos.get(orgIds[j]);
        const db = disp.get(orgIds[j]);
        let dx = a.x - b.x; let dy = a.y - b.y;
        let d2 = dx * dx + dy * dy;
        if (d2 < 0.01) { dx = (rand() - 0.5) * 0.6; dy = (rand() - 0.5) * 0.6; d2 = dx * dx + dy * dy; }
        const d = Math.sqrt(d2);
        const rb = sizeOf(orgIds[j]);
        const minD = ra + rb + (stress ? 4 : 12);
        let f = ((k * k) / d) * 0.56;
        if (d < minD) f += (k * 2.1 * (minD - d)) / minD;
        const fx = (dx / d) * f; const fy = (dy / d) * f;
        da.x += fx; da.y += fy; db.x -= fx; db.y -= fy;
      }
    }
    // weighted attraction: heavier relationships have shorter rest lengths and stronger springs
    for (const s of springList) {
      const a = pos.get(s.a); const b = pos.get(s.b);
      let dx = b.x - a.x; let dy = b.y - a.y;
      const d = Math.max(0.5, Math.hypot(dx, dy));
      const rest = k * (1.02 - 0.46 * s.w);
      const f = ((d - rest) * (0.05 + 0.15 * s.w));
      const fx = (dx / d) * f; const fy = (dy / d) * f;
      const da = disp.get(s.a); const db = disp.get(s.b);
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
    sx = Math.min(sx, base * 1.18); sy = Math.min(sy, base * 1.08);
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
        const need = ra + rb + (stress ? 3 : 14);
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
function edgePath(from, to, rFrom, rTo, bend, reverse) {
  const dx = to.x - from.x; const dy = to.y - from.y;
  const len = Math.max(1, Math.hypot(dx, dy));
  const ux = dx / len; const uy = dy / len;
  const nx = -uy; const ny = ux;
  const c = reverse ? -bend : bend;
  const endPad = rTo + 5;
  const sx = from.x + ux * (rFrom + 1); const sy = from.y + uy * (rFrom + 1);
  const ex = to.x - ux * endPad; const ey = to.y - uy * endPad;
  const mx = (sx + ex) / 2 + nx * c; const my = (sy + ey) / 2 + ny * c;
  const tx = 0.5; const ty = 0.5;
  const lx = (1 - tx) * (1 - tx) * sx + 2 * (1 - tx) * tx * mx + tx * tx * ex;
  const ly = (1 - ty) * (1 - ty) * sy + 2 * (1 - ty) * ty * my + ty * ty * ey;
  return { d: `M${sx.toFixed(1)} ${sy.toFixed(1)} Q${mx.toFixed(1)} ${my.toFixed(1)} ${ex.toFixed(1)} ${ey.toFixed(1)}`, label: { x: lx, y: ly } };
}

function pill(x, y, text, cls = '', k = 1) {
  const w = Math.max(40 * k, text.length * 6.3 * k + 14 * k);
  const h = 19 * k;
  return `<g class="net-pill ${cls}" transform="translate(${x.toFixed(1)} ${y.toFixed(1)})"><rect x="${(-w / 2).toFixed(1)}" y="${(-h / 2).toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" rx="2"/><text y="${(3.6 * k).toFixed(1)}" text-anchor="middle" style="font-size:${(11 * k).toFixed(1)}px">${esc(text)}</text></g>`;
}

/** Which obligations belong to the current window picture for layout stability. */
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
  const layoutEdges = aggregate(windowObjs);
  const vol = volumes(dataset, positions);
  const maxVol = Math.max(1, ...vol.values());
  const sizes = new Map();
  for (const org of dataset.organizations) {
    // Size only reflects volume where amounts are visible for that company.
    const visible = nodeAmountVisible(lens, selected, org.id);
    const r = stress ? nodeRadius(visible ? vol.get(org.id) : maxVol, maxVol, { width, stress: true })
      : nodeRadius(visible ? vol.get(org.id) : compact ? maxVol * 0.42 : maxVol * 0.55, maxVol, { width, compact });
    sizes.set(org.id, r);
  }
  const hubW = stress ? 150 : width < 700 ? 168 : compact ? 196 : 188; const hubH = stress ? 44 : width < 700 ? 52 : compact ? 58 : 54;
  const hole = { x: width / 2, y: height / 2, hw: hubW / 2 + (stress ? 10 : 24), hh: hubH / 2 + (stress ? 8 : 18) };
  const pos = layoutNetwork(dataset.organizations.map((o) => o.id), layoutEdges, { width, height, sizes, hole, stress });
  // On phone canvases there is room for names around the outside of the network, not the dense middle; the selected company is always named.
  let mobileLabelIds = null;
  if (width < 700 && dataset.organizations.length > 14) {
    const mx = width / 2; const my = height / 2;
    const far = (id) => { const q = pos.get(id); return Math.hypot(q.x - mx, (q.y - my) * 0.78); };
    mobileLabelIds = new Set([...dataset.organizations].sort((x, y) => far(y.id) - far(x.id)).slice(0, 11).map((o) => o.id));
  }
  const ctx = { dataset, positions, selected, lens, focus, edges, pos, sizes, windowObjs, stress, compact, highlightRelation, width, height, uid, mobileLabelIds };
  return mode === 'after' ? afterSvg(ctx) : beforeSvg(ctx);
}

function defs(uid) {
  return `<defs>
    <marker id="${uid}-arrow" viewBox="0 0 10 10" refX="8.6" refY="5" markerWidth="6.4" markerHeight="6.4" orient="auto-start-reverse"><path d="M0 0.6 9.4 5 0 9.4 2.4 5Z" class="net-arrow-head"/></marker>
    <marker id="${uid}-arrow-strong" viewBox="0 0 10 10" refX="8.6" refY="5" markerWidth="6.8" markerHeight="6.8" orient="auto-start-reverse"><path d="M0 0.6 9.4 5 0 9.4 2.4 5Z" class="net-arrow-head net-arrow-head--strong"/></marker>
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
    const w = widthOf(nd.text); const h = nd.fontSize + 4;
    const cands = nd.isSelected
      ? [[0, r + 16, 'middle'], [0, -(r + 12), 'middle'], [r + 12, 4, 'start'], [-(r + 12), 4, 'end']]
      : [[0, r + 13, 'middle'], [r + 9, 4, 'start'], [-(r + 9), 4, 'end'], [0, -(r + 8), 'middle'], [r * 0.7, r + 12, 'start'], [-(r * 0.7), r + 12, 'end']];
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
    placed.push(best);
    out.set(nd.id, best);
  }
  return out;
}

function networkDescription(dataset, positions, selected, lens, mode, edges, visibility) {
  const org = dataset.organizations.find((o) => o.id === selected);
  const row = positions.rows.find((r) => r.id === selected);
  if (mode === 'obligations') {
    const base = `${dataset.organizations.length} companies and ${positions.counts.included + positions.counts.excluded} obligations in the current window for ${dataset.name}. Arrows point from debtor to creditor; thicker arrows are larger amounts; dashed arrows are excluded from this window.`;
    if (!org || !row || !visibility.own) return base + (lens === 'public' ? ' Amounts are hidden in the public-observer lens; edge thickness is uniform.' : '');
    return base + ` Selected company ${org.name}: pays ${formatMoney(row.payable)}, is owed ${formatMoney(row.receivable)}, net ${row.netPayable > 0 ? 'pays ' + formatMoney(row.netPayable) : row.netReceivable > 0 ? 'receives ' + formatMoney(row.netReceivable) : 'balanced'}.`;
  }
  return `Net settlement view: net payers fund a central clearing treasury, which credits net receivers. No direct bilateral payments are modelled. The gross obligations remain outstanding until settlement; the faint arrows show them still in place.${org ? ' Selected company ' + org.name + '.' : ''}`;
}

function buildNode(ctx, org, { isSelected, r, dim, role, title, label, tone, labelFont }) {
  const { pos, stress, uid } = ctx;
  const p = pos.get(org.id);
  if (!p) return { html: '', label: null };
  const letter = (org.short || org.name).slice(0, 2).toUpperCase();
  const cls = ['net-node', isSelected ? 'net-node--selected' : '', tone ? 'net-node--' + tone : '', dim ? 'net-node--dim' : ''].filter(Boolean).join(' ');
  const html = `<g class="${cls}" data-org="${org.id}" role="button" tabindex="0" aria-label="${esc('Select ' + org.name)}" aria-pressed="${isSelected}" transform="translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})">${isSelected ? `<circle class="net-node__ring" r="${(r + 6).toFixed(1)}"/>` : ''}<circle class="net-node__body" r="${r.toFixed(1)}"/>${stress ? '' : `<text class="net-node__letter" aria-hidden="true" y="${(r * 0.34).toFixed(1)}" text-anchor="middle">${esc(letter)}</text>`}<title>${esc(title)}</title></g>`;
  return { html, label };
}

function beforeSvg(ctx) {
  const { dataset, positions, selected, lens, focus, edges, pos, sizes, stress, compact, highlightRelation, width, height, uid, mobileLabelIds } = ctx;
  const pk = width < 700 ? 1.6 : 1;
  const orgs = dataset.organizations;
  const orgMap = new Map(orgs.map((o) => [o.id, o]));
  const rowMap = new Map(positions.rows.map((r) => [r.id, r]));
  const selectedRow = rowMap.get(selected);
  const neighbours = new Set(selectedRow ? selectedRow.counterparties || [] : []);
  const reciprocal = new Set(edges.map((e) => e.from + '>' + e.to));
  let maxAmount = 1;
  for (const e of edges) if (e.amount > maxAmount) maxAmount = e.amount;
  const fontSize = width < 700 ? 21 : stress ? 10 : compact ? 12.5 : 14;
  const letterSize = width < 700 ? 19 : stress ? 0 : compact ? 11.5 : 12.5;
  const edgeParts = []; const hitParts = []; const pillParts = [];
  const pillBoxes = [];
  const placePill = (label, text, a, b, cls) => {
    const w = Math.max(40 * pk, text.length * 6.3 * pk + 14 * pk); const h = 19 * pk;
    const dx = b.x - a.x; const dy = b.y - a.y; const len = Math.hypot(dx, dy) || 1; const nx = -dy / len; const ny = dx / len;
    const cands = [[0, 0], [0, -18], [0, 18], [nx * 16, ny * 16], [-nx * 16, -ny * 16], [0, -34], [0, 34], [nx * 30, ny * 30], [-nx * 30, -ny * 30]];
    let pick = null;
    for (const [ox, oy] of cands) {
      const x = label.x + ox; const y = label.y + oy;
      const box = { x1: x - w / 2 - 3, x2: x + w / 2 + 3, y1: y - h / 2 - 2, y2: y + h / 2 + 2 };
      if (box.x1 < 2 || box.x2 > width - 2 || box.y1 < 2 || box.y2 > height - 2) continue;
      let hit = pillBoxes.some((q) => box.x2 > q.x1 && box.x1 < q.x2 && box.y2 > q.y1 && box.y1 < q.y2);
      if (!hit) { for (const [id, q] of pos) { const rr = (sizes.get(id) || 12) + 4; const cx2 = Math.max(box.x1, Math.min(q.x, box.x2)); const cy2 = Math.max(box.y1, Math.min(q.y, box.y2)); if (Math.hypot(q.x - cx2, q.y - cy2) < rr) { hit = true; break; } } }
      if (!hit) { pick = { x, y, box }; break; }
    }
    if (!pick) { pick = { x: label.x, y: label.y, box: { x1: label.x - w / 2, x2: label.x + w / 2, y1: label.y - h / 2, y2: label.y + h / 2 } }; }
    pillBoxes.push(pick.box);
    pillParts.push(pill(pick.x, pick.y, text, cls, pk));
  };
  // Draw non-focused edges first so the selected company's obligations sit on top.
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
    const dim = (focus === 'company' && !connected && !isRelation) || (highlightRelation && !isRelation);
    const strong = isRelation || connected;
    const amountVisible = edgeAmountVisible(lens, selected, e.from, e.to);
    const w = amountVisible ? 0.9 + 4.2 * Math.sqrt(e.amount / maxAmount) : (stress ? 0.7 : 1.3);
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    const bend = (6 + Math.min(34, len * 0.075)) * (0.6 + 0.4 * ((Math.abs(hashStr(e.from + e.to)) % 100) / 100));
    const { d, label } = edgePath(a, b, sizes.get(e.from) || 12, sizes.get(e.to) || 12, bend, reciprocal.has(e.to + '>' + e.from));
    const allExcluded = e.eligibleCount === 0;
    const mixed = e.eligibleCount && e.excludedCount;
    const cls = ['net-edge', allExcluded ? 'net-edge--excluded' : '', mixed ? 'net-edge--mixed' : '', dim ? 'net-edge--dim' : '', strong ? 'net-edge--strong' : ''].filter(Boolean).join(' ');
    const marker = dim ? `${uid}-arrow-dim` : strong ? `${uid}-arrow-strong` : `${uid}-arrow`;
    const title = amountVisible
      ? `${orgMap.get(e.from).name} → ${orgMap.get(e.to).name}. ${e.count} obligation${e.count > 1 ? 's' : ''}${e.eligibleAmount ? ', eligible ' + formatMoney(e.eligibleAmount) : ''}${e.excludedAmount ? ', excluded ' + formatMoney(e.excludedAmount) : ''}. Select to inspect the relationship.`
      : `${orgMap.get(e.from).name} → ${orgMap.get(e.to).name}. ${e.count} obligation${e.count > 1 ? 's' : ''}; amounts hidden in this lens. Select to inspect the relationship.`;
    edgeParts.push(`<path class="${cls}" d="${d}" fill="none" stroke-width="${w.toFixed(2)}" marker-end="url(#${marker})" pointer-events="none"/>`);
    hitParts.push(`<path class="net-edge-hit" d="${d}" fill="none" data-edge-from="${e.from}" data-edge-to="${e.to}"><title>${esc(title)}</title></path>`);
    if ((connected || isRelation) && !stress && lens !== 'public' && lens !== 'company') {
      placePill(label, formatCompact(e.amount), a, b, 'net-pill--edge' + (dim ? ' net-pill--dim' : ''));
    }
  }
  const nodeParts = [];
  const labelNodes = [];
  const showAllLabels = !stress;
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
    const payer = ownVisible && netPayable > 0; const receiver = ownVisible && netReceivable > 0;
    const title = `${org.short || org.name}, ${org.sector}. ${ownVisible ? (row ? `Pays ${formatMoney(row.payable)}, receives ${formatMoney(row.receivable)}, net ${netPayable > 0 ? 'pays ' + formatMoney(netPayable) : netReceivable > 0 ? 'receives ' + formatMoney(netReceivable) : 'balanced'}` : '') : 'Amounts hidden in this lens'}.`;
    const node = buildNode(ctx, org, { isSelected: isSel, r, dim, title, tone: isSel ? 'selected' : payer ? 'payer' : receiver ? 'receiver' : '' });
    nodeParts.push(node.html);
    const labelVisible = isSel || (showAllLabels && (!mobileLabelIds || mobileLabelIds.has(org.id))) || (focus === 'company' && isNeighbour && !stress);
    if (labelVisible) {
      const row2 = rowMap.get(org.id);
      let text = org.short || org.name;
      // Selected company also gets its net position in the atlas; others are named only.
      labelNodes.push({ id: org.id, text, isSelected: isSel });
    }
  }
  // Selected first, then node volume order for the rest.
  labelNodes.sort((a, b) => (b.isSelected ? 1 : 0) - (a.isSelected ? 1 : 0));
  const placed = placeLabels(labelNodes, pos, sizes, { width, height, stress, compact, widthOf: (t) => (t.length * fontSize * 0.52) + 6 });
  const labels = labelNodes.map((nd) => {
    const b = placed.get(nd.id);
    if (!b) return '';
    const fs = nd.isSelected ? fontSize * 1.06 : fontSize;
    return `<text class="net-node__label${nd.isSelected ? ' is-selected' : ''}" x="${b.x.toFixed(1)}" y="${b.y.toFixed(1)}" text-anchor="${b.anchor}" style="font-size:${fs.toFixed(1)}px">${esc(nd.text)}</text>`;
  }).join('');
  const desc = networkDescription(dataset, positions, selected, lens, 'obligations', edges, { own: nodeAmountVisible(lens, selected, selected) });
  return `<svg class="net-svg${stress ? ' net-svg--stress' : ''}${compact ? ' net-svg--compact' : ''}" viewBox="0 0 ${width} ${height}" role="img" aria-labelledby="${uid}-title ${uid}-desc" preserveAspectRatio="xMidYMid meet">
    <title id="${uid}-title">${esc(`Commercial obligation network — ${dataset.name}`)}</title>
    <desc id="${uid}-desc">${esc(desc)}</desc>
    ${defs(uid)}
    <g class="net-edges">${edgeParts.join('')}</g>
    <g class="net-edge-hits">${hitParts.join('')}</g>
    <g class="net-edge-labels">${pillParts.join('')}</g>
    <g class="net-nodes">${nodeParts.join('')}</g>
    <g class="net-labels">${labels}</g>
    ${edges.length === 0 ? `<text x="${width / 2}" y="${height / 2}" text-anchor="middle" class="net-empty">No obligations match this filter.</text>` : ''}
    <style>.net-node__letter{font-size:${letterSize}px}</style>
  </svg>`;
}

function afterSvg(ctx) {
  const { dataset, positions, selected, lens, edges, pos, sizes, stress, compact, highlightRelation, width, height, uid, mobileLabelIds } = ctx;
  const pk = width < 700 ? 1.6 : 1;
  const orgs = dataset.organizations;
  const orgMap = new Map(orgs.map((o) => [o.id, o]));
  const rowMap = new Map(positions.rows.map((r) => [r.id, r]));
  const hub = { x: width / 2, y: height / 2 };
  const fontSize = width < 700 ? 21 : stress ? 10 : compact ? 12.5 : 14;
  const letterSize = width < 700 ? 19 : stress ? 0 : compact ? 11.5 : 12.5;
  const hubW = stress ? 150 : width < 700 ? 168 : compact ? 196 : 188; const hubH = stress ? 44 : width < 700 ? 52 : compact ? 58 : 54;

  // Ghost of the gross network stays visible at low contrast: netting calculates offsets; it does not erase debts.
  const ghostParts = [];
  let maxAmount = 1;
  for (const e of edges) if (e.amount > maxAmount) maxAmount = e.amount;
  for (const e of edges) {
    const a = pos.get(e.from); const b = pos.get(e.to);
    if (!a || !b) continue;
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    const bend = (6 + Math.min(34, len * 0.075)) * (0.6 + 0.4 * ((Math.abs(hashStr(e.from + e.to)) % 100) / 100));
    const { d } = edgePath(a, b, sizes.get(e.from) || 12, sizes.get(e.to) || 12, bend, edges.some((x) => x.from === e.to && x.to === e.from));
    ghostParts.push(`<path class="net-ghost" d="${d}" fill="none" stroke-width="1" marker-end="url(#${uid}-arrow-ghost)"/>`);
  }

  const visibility = (id) => nodeAmountVisible(lens, selected, id);
  const payers = positions.rows.filter((r) => r.netPayable > 0);
  const receivers = positions.rows.filter((r) => r.netReceivable > 0);
  let maxFlow = 1;
  for (const r of [...payers, ...receivers]) maxFlow = Math.max(maxFlow, r.netPayable, r.netReceivable);
  const flows = []; const flowPills = [];
  const flowPath = (p, r, inward) => {
    const dx = hub.x - p.x; const dy = hub.y - p.y; const len = Math.hypot(dx, dy) || 1;
    let sx, sy, ex, ey;
    if (inward) {
      sx = p.x + (dx / len) * (r + 2); sy = p.y + (dy / len) * (r + 2);
      { const t = Math.min((hubW * 0.5 + 5) / Math.max(0.001, Math.abs(dx / len)), (hubH * 0.5 + 5) / Math.max(0.001, Math.abs(dy / len))); ex = hub.x - (dx / len) * t; ey = hub.y - (dy / len) * t; }
    } else {
      { const t = Math.min((hubW * 0.5 + 5) / Math.max(0.001, Math.abs(dx / len)), (hubH * 0.5 + 5) / Math.max(0.001, Math.abs(dy / len))); sx = hub.x + (dx / len) * t; sy = hub.y + (dy / len) * t; }
      ex = p.x - (dx / len) * (r + 5); ey = p.y - (dy / len) * (r + 5);
    }
    const mx = (sx + ex) / 2 + (-(dy / len)) * (inward ? -10 : 10);
    const my = (sy + ey) / 2 + ((dx / len)) * (inward ? -10 : 10);
    return { d: `M${sx.toFixed(1)} ${sy.toFixed(1)} Q${mx.toFixed(1)} ${my.toFixed(1)} ${ex.toFixed(1)} ${ey.toFixed(1)}`, p0: { x: sx, y: sy }, c: { x: mx, y: my }, p1: { x: ex, y: ey } };
  };
  const flowPill = (flow, text, cls) => {
    const halfW = Math.max(40 * pk, text.length * 6.3 * pk + 14 * pk) / 2 + 6; const halfH = (19 * pk) / 2 + 6;
    const hx1 = hub.x - hubW / 2 - 4; const hx2 = hub.x + hubW / 2 + 4; const hy1 = hub.y - hubH / 2 - 4; const hy2 = hub.y + hubH / 2 + 4;
    for (const t of [0.5, 0.4, 0.62, 0.3, 0.7, 0.24, 0.78]) {
      const x = (1 - t) * (1 - t) * flow.p0.x + 2 * (1 - t) * t * flow.c.x + t * t * flow.p1.x;
      const y = (1 - t) * (1 - t) * flow.p0.y + 2 * (1 - t) * t * flow.c.y + t * t * flow.p1.y;
      if (x + halfW > hx1 && x - halfW < hx2 && y + halfH > hy1 && y - halfH < hy2) continue;
      let blocked = false;
      for (const [id, q] of pos) {
        const r = sizes.get(id) || 12;
        // keep clear of the node body and of the strip below it where its label sits
        if (Math.abs(q.x - x) < r + halfW + 10 && y + halfH > q.y - r - 2 && y - halfH < q.y + r + 34) { blocked = true; break; }
      }
      if (!blocked) { flowPills.push(pill(x, y, text, cls, pk)); return; }
    }
    // no clean position: the amount stays available in the inspector and the flow tooltip
  };
  for (const r of payers) {
    const p = pos.get(r.id); if (!p) continue;
    const isSel = r.id === selected;
    const dim = !!selected && !isSel && !(r.counterparties || []).includes(selected);
    const visible = visibility(r.id);
    const w = visible ? 1.3 + 4.4 * Math.sqrt(r.netPayable / maxFlow) : (stress ? 0.8 : 1.5);
    const flow = flowPath(p, sizes.get(r.id) || 12, true); const d = flow.d;
    const cls = ['net-flow', 'net-flow--pay', isSel ? 'net-flow--selected' : '', dim ? 'net-flow--dim' : ''].filter(Boolean).join(' ');
    flows.push(`<path class="${cls}" d="${d}" fill="none" stroke-width="${w.toFixed(2)}" marker-end="url(#${uid}-arrow-flow)" pathLength="1"><title>${esc(orgMap.get(r.id).name + (visible ? ' pays ' + formatMoney(r.netPayable) + ' into the clearing treasury' : ' funds its net position into the clearing treasury (amount hidden in this lens)'))}</title></path>`);
    if (!stress && visible && (orgs.length <= 14 || isSel)) flowPill(flow, formatCompact(r.netPayable), 'net-pill--flow');
  }
  for (const r of receivers) {
    const p = pos.get(r.id); if (!p) continue;
    const isSel = r.id === selected;
    const dim = !!selected && !isSel && !(r.counterparties || []).includes(selected);
    const visible = visibility(r.id);
    const w = visible ? 1.3 + 4.4 * Math.sqrt(r.netReceivable / maxFlow) : (stress ? 0.8 : 1.5);
    const flow = flowPath(p, sizes.get(r.id) || 12, false); const d = flow.d;
    const cls = ['net-flow', 'net-flow--receive', isSel ? 'net-flow--selected' : '', dim ? 'net-flow--dim' : ''].filter(Boolean).join(' ');
    flows.push(`<path class="${cls}" d="${d}" fill="none" stroke-width="${w.toFixed(2)}" marker-end="url(#${uid}-arrow-flow)" pathLength="1"><title>${esc('Clearing treasury credits ' + orgMap.get(r.id).name + (visible ? ' ' + formatMoney(r.netReceivable) : ' (amount hidden in this lens)'))}</title></path>`);
    if (!stress && visible && (orgs.length <= 14 || isSel)) flowPill(flow, formatCompact(r.netReceivable), 'net-pill--flow net-pill--receive');
  }

  const nodeParts = [];
  const labelNodes = [];
  const showAllLabels = !stress;
  for (const org of orgs) {
    const p = pos.get(org.id); if (!p) continue;
    const row = rowMap.get(org.id);
    const isSel = org.id === selected;
    const visible = visibility(org.id);
    const payer = visible && row && row.netPayable > 0; const receiver = visible && row && row.netReceivable > 0;
    const r = sizes.get(org.id) || 12;
    const dim = highlightRelation ? (org.id !== highlightRelation.from && org.id !== highlightRelation.to) : false;
    const title = org.name + ': ' + (visible ? (payer ? 'net payer ' + formatMoney(row.netPayable) : receiver ? 'net receiver ' + formatMoney(row.netReceivable) : 'balanced') : 'net position hidden in this lens');
    nodeParts.push(buildNode(ctx, org, { isSelected: isSel, r, dim, title, tone: payer ? 'payer' : receiver ? 'receiver' : 'balanced' }).html);
    // In a large network's net view, names within the clearing bay are omitted so the treasury label and
    // its immediate neighbours never collide; the nodes stay hoverable, focusable and selectable.
    const nearBay = compact && Math.abs(p.x - hub.x) < hubW / 2 + 58 && Math.abs(p.y - hub.y) < hubH / 2 + 84;
    const labelVisible = isSel || (showAllLabels && !nearBay && (!mobileLabelIds || mobileLabelIds.has(org.id)));
    if (labelVisible) {
      let text = org.short || org.name;
      labelNodes.push({ id: org.id, text, isSelected: isSel });
    }
  }
  labelNodes.sort((a, b) => (b.isSelected ? 1 : 0) - (a.isSelected ? 1 : 0));
  const placed = placeLabels(labelNodes, pos, sizes, { width, height, stress, compact, widthOf: (t) => (t.length * fontSize * 0.52) + 6, obstacle: { x1: hub.x - hubW / 2 - 8, x2: hub.x + hubW / 2 + 8, y1: hub.y - hubH / 2 - 10, y2: hub.y + hubH / 2 + 10 } });
  const labels = labelNodes.map((nd) => { const b = placed.get(nd.id); if (!b) return ''; const fs = nd.isSelected ? fontSize * 1.06 : fontSize; return `<text class="net-node__label${nd.isSelected ? ' is-selected' : ''}" x="${b.x.toFixed(1)}" y="${b.y.toFixed(1)}" text-anchor="${b.anchor}" style="font-size:${fs.toFixed(1)}px">${esc(nd.text)}</text>`; }).join('');

  const lensHidden = lens !== 'educator';
  const hubSub = lensHidden
    ? (lens === 'public' ? 'Simulated · amounts confidential' : `Simulated · ${selected && rowMap.get(selected) ? (rowMap.get(selected).netPayable > 0 ? 'you pay ' + formatCompact(rowMap.get(selected).netPayable) : rowMap.get(selected).netReceivable > 0 ? 'you receive ' + formatCompact(rowMap.get(selected).netReceivable) : 'balanced') : 'amounts confidential'}`)
    : 'Simulated · ' + formatCompact(positions.netLiquidity) + ' in, ' + formatCompact(positions.netLiquidity) + ' out';
  const desc = `Net settlement view with ${payers.length} net payers funding the clearing treasury and ${receivers.length} net receivers being credited.${lens === 'educator' ? ' Total net payers fund ' + formatMoney(positions.netLiquidity) + '.' : ' Amounts are hidden in this lens.'} No direct payments between companies are modelled. Faint arrows show the gross obligations that remain outstanding until settlement.`;
  return `<svg class="net-svg net-svg--after${stress ? ' net-svg--stress' : ''}${compact ? ' net-svg--compact' : ''}" viewBox="0 0 ${width} ${height}" role="img" aria-labelledby="${uid}-title ${uid}-desc" preserveAspectRatio="xMidYMid meet">
    <title id="${uid}-title">${esc(`Net settlement positions relative to the clearing treasury — ${dataset.name}`)}</title>
    <desc id="${uid}-desc">${esc(desc)}</desc>
    ${defs(uid)}
    <g class="net-ghosts">${ghostParts.join('')}</g>
    <g class="net-flows">${flows.join('')}</g>
    <g class="net-edge-labels">${flowPills.join('')}</g>
    <g class="net-nodes">${nodeParts.join('')}</g>
    <g class="net-labels">${labels}</g>
    <g class="net-hub" transform="translate(${hub.x} ${hub.y})">
      <rect x="${(-hubW / 2).toFixed(1)}" y="${(-hubH / 2).toFixed(1)}" width="${hubW}" height="${hubH}" rx="2"/>
      <text y="${stress ? -3 : width < 700 ? -4 : -6}" text-anchor="middle" class="net-hub__title">Clearing treasury</text>
      <text y="${stress ? 12 : width < 700 ? 15 : 17}" text-anchor="middle" class="net-hub__sub">${esc(hubSub)}</text>
    </g>
    <style>.net-node__letter{font-size:${letterSize}px}</style>
  </svg>`;
}

export { W as NETWORK_WIDTH, H as NETWORK_HEIGHT };
