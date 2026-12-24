// ClearZero commercial clearing simulator — deterministic financial model.
// Pure ESM, no DOM, no network. Used by the /app demonstration (browser) and by node tests.
//
// Money is held as integer minor units (US cents) in plain numbers. Every amount is validated as a safe
// integer and all sums stay far below Number.MAX_SAFE_INTEGER (1,000 obligations x $4,000,000 = 4e11 cents),
// so arithmetic is exact. Amounts are never derived through floating point.

export const CURRENCY = 'USD';
export const MAX_AMOUNT_MINOR = 400_000_000_000; // $4bn per obligation, still a safe integer

export const REASONS = {
  eligible: 'Eligible for this window',
  settled: 'Settled',
  disputed: 'Disputed — excluded',
  pending: 'Pending approval — excluded',
  excluded: 'Ring-fenced — excluded from clearing',
  not_due: 'Not yet due — excluded',
  settled_other: 'Settled in an earlier window',
};

// ------------------------------------------------------------------ basic helpers
export function addDays(iso, days) {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

export function formatDate(iso) {
  if (!iso) return '—';
  const [y, m, d] = iso.split('-').map(Number);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return d + ' ' + months[m - 1] + ' ' + y;
}

export function isValidDate(iso) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(iso || ''))) return false;
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

const moneyFmt = (abs) => {
  const dollars = Math.floor(abs / 100);
  const cents = abs % 100;
  const grouped = String(dollars).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return grouped + '.' + String(cents).padStart(2, '0');
};

/** Format integer cents as e.g. "$1,234,567.89" or with a leading minus. */
export function formatMoney(minor, { sign = true, symbol = true } = {}) {
  if (typeof minor !== 'number' || !Number.isSafeInteger(minor)) return '—';
  const neg = minor < 0;
  const body = (symbol ? '$' : '') + moneyFmt(Math.abs(minor));
  return (neg ? '−' : '') + body;
}

/** Compact label for graph edges: "$125k", "$1.24m". */
export function formatCompact(minor) {
  const abs = Math.abs(minor);
  const sign = minor < 0 ? '−' : '';
  const dollars = abs / 100;
  if (dollars >= 1_000_000) return sign + '$' + (Math.round(dollars / 10_000) / 100).toFixed(2).replace(/\.?0+$/, '') + 'm';
  if (dollars >= 1_000) return sign + '$' + Math.round(dollars / 1_000) + 'k';
  return sign + '$' + Math.round(dollars);
}

/** Parse a user-entered dollar string ("125000", "125,000.50") into integer cents. Returns null if invalid. */
export function parseAmountToMinor(input) {
  const s = String(input ?? '').trim().replace(/[$,]/g, '');
  if (!/^\d{1,10}(\.\d{1,2})?$/.test(s)) return null;
  const [whole, frac = ''] = s.split('.');
  const minor = Number(whole) * 100 + Number((frac + '00').slice(0, 2));
  if (!Number.isSafeInteger(minor) || minor <= 0 || minor > MAX_AMOUNT_MINOR) return null;
  return minor;
}

/** Round half up of a fractional reduction in basis points (integer 0..10000). */
export function reductionBps(gross, netLiquidity) {
  if (gross <= 0) return null;
  return Math.round(((gross - netLiquidity) * 10000) / gross);
}

export function formatBps(bps) {
  if (bps === null || bps === undefined) return '—';
  return (bps / 100).toFixed(2) + '%';
}

const isMinor = (v) => typeof v === 'number' && Number.isSafeInteger(v) && v >= 0;
const check = (cond, message) => { if (!cond) throw Error(message); };

// ------------------------------------------------------------------ eligibility & positions
export function eligibilityOf(ob, window) {
  if (ob.settled) return { eligible: false, reason: ob.settledWindow && ob.settledWindow !== window.id ? 'settled_other' : 'settled' };
  if (ob.approval === 'disputed') return { eligible: false, reason: 'disputed' };
  if (ob.approval === 'pending') return { eligible: false, reason: 'pending' };
  if (ob.excluded) return { eligible: false, reason: 'excluded' };
  if (ob.dueDate > window.cutoffDate) return { eligible: false, reason: 'not_due' };
  return { eligible: true, reason: 'eligible' };
}

export function orgIndex(dataset) {
  const map = new Map();
  for (const org of dataset.organizations) map.set(org.id, org);
  return map;
}

/**
 * Compute the clearing statement for the dataset's current window from the underlying obligations.
 * Nothing is cached or hardcoded: gross, positions, net liquidity and reduction are all derived here.
 */
export function computePositions(dataset) {
  const window = dataset.window;
  const orgs = orgIndex(dataset);
  const rows = new Map();
  for (const org of dataset.organizations) {
    rows.set(org.id, {
      id: org.id, name: org.name, short: org.short || org.name, sector: org.sector,
      payable: 0, receivable: 0, net: 0, netPayable: 0, netReceivable: 0,
      outCount: 0, inCount: 0, outAll: 0, inAll: 0, counterparties: new Set(),
    });
  }
  const annotated = [];
  const included = [];
  const excluded = [];
  let gross = 0;
  let grossIn = 0;
  let outstandingGross = 0;
  let outstandingCount = 0;
  const seen = new Set();
  for (const ob of dataset.obligations) {
    check(!seen.has(ob.id), 'Duplicate obligation id ' + ob.id);
    seen.add(ob.id);
    check(orgs.has(ob.debtor) && orgs.has(ob.creditor), 'Unknown organization in ' + ob.id);
    check(ob.debtor !== ob.creditor, 'Self obligation ' + ob.id);
    check(isMinor(ob.amount) && ob.amount > 0, 'Invalid amount in ' + ob.id);
    const e = eligibilityOf(ob, window);
    const a = { ...ob, eligible: e.eligible, reason: e.reason };
    annotated.push(a);
    if (!ob.settled) { outstandingGross += ob.amount; outstandingCount++; }
    if (e.eligible) {
      included.push(a);
      gross += ob.amount;
      grossIn += ob.amount;
      const d = rows.get(ob.debtor);
      const c = rows.get(ob.creditor);
      d.payable += ob.amount; d.outCount++; d.outAll += ob.amount;
      c.receivable += ob.amount; c.inCount++; c.inAll += ob.amount;
      d.counterparties.add(ob.creditor); c.counterparties.add(ob.debtor);
    } else {
      excluded.push(a);
      if (!ob.settled) {
        const d = rows.get(ob.debtor);
        const c = rows.get(ob.creditor);
        d.outAll += ob.amount; c.inAll += ob.amount;
      }
    }
  }
  let netLiquidity = 0;
  let netReceivableTotal = 0;
  let sumNet = 0;
  let payableTotal = 0;
  let receivableTotal = 0;
  for (const r of rows.values()) {
    r.net = r.receivable - r.payable;
    r.netPayable = r.net < 0 ? -r.net : 0;
    r.netReceivable = r.net > 0 ? r.net : 0;
    r.counterparties = [...r.counterparties];
    r.eligibleCount = r.outCount + r.inCount;
    netLiquidity += r.netPayable;
    netReceivableTotal += r.netReceivable;
    sumNet += r.net;
    payableTotal += r.payable;
    receivableTotal += r.receivable;
  }
  const bps = reductionBps(gross, netLiquidity);
  const invariants = {
    grossPayEqualsRecv: payableTotal === receivableTotal,
    grossBalanced: gross === grossIn,
    netSumsToZero: sumNet === 0,
    netPayEqualsNetRecv: netLiquidity === netReceivableTotal,
    ok: payableTotal === receivableTotal && gross === grossIn && sumNet === 0 && netLiquidity === netReceivableTotal,
  };
  check(invariants.ok, 'Clearing invariants violated');
  return {
    window: { ...window },
    rows: [...rows.values()],
    members: dataset.organizations.map((o) => ({ id: o.id, name: o.name, short: o.short || o.name, sector: o.sector })),
    obligations: annotated,
    included,
    excluded,
    gross,
    netLiquidity,
    netReceivableTotal,
    reduction: gross - netLiquidity,
    reductionBps: bps,
    counts: { total: annotated.length, included: included.length, excluded: excluded.length },
    outstandingGross,
    outstandingCount,
    eligibleGrossPayable: payableTotal,
    eligibleGrossReceivable: receivableTotal,
    invariants,
  };
}

// ------------------------------------------------------------------ treasury readiness
export function treasuryReadiness(dataset, positions = computePositions(dataset)) {
  const rows = positions.rows.map((r) => {
    const available = dataset.treasury?.[r.id] ?? 0;
    const required = r.netPayable;
    const shortfall = required > available ? required - available : 0;
    return { id: r.id, name: r.name, short: r.short, required, available, shortfall, receivable: r.netReceivable, net: r.net };
  });
  const required = rows.reduce((a, r) => a + r.required, 0);
  const available = rows.reduce((a, r) => a + r.available, 0);
  const totalShortfall = rows.reduce((a, r) => a + r.shortfall, 0);
  const payers = rows.filter((r) => r.required > 0);
  const receivers = rows.filter((r) => r.receivable > 0);
  return { rows, payers, receivers, required, available, totalShortfall, ready: totalShortfall === 0 };
}

/** Add simulated treasury funding to one organization. Returns a new dataset. */
export function addFunding(dataset, orgId, amountMinor) {
  check(isMinor(amountMinor) && amountMinor > 0, 'Enter a positive funding amount');
  check(dataset.organizations.some((o) => o.id === orgId), 'Unknown organization');
  const next = clone(dataset);
  next.treasury = { ...next.treasury, [orgId]: (next.treasury[orgId] ?? 0) + amountMinor };
  return next;
}

export function clone(dataset) {
  return typeof structuredClone === 'function' ? structuredClone(dataset) : JSON.parse(JSON.stringify(dataset));
}

// ------------------------------------------------------------------ settlement & lifecycle
/**
 * Settle the current window. Preconditions are re-derived from the dataset:
 * obligations must be eligible, the window must not already be settled, and every net payer must hold
 * enough simulated treasury balance. Payers' balances fall by their net payable, receivers' rise by
 * their net receivable (the clearing treasury is the intermediary; no bilateral transfers are modelled).
 */
export function settleWindow(dataset) {
  const positions = computePositions(dataset);
  check(!dataset.settlements.some((s) => s.windowId === dataset.window.id), 'This clearing window is already settled');
  const tr = treasuryReadiness(dataset, positions);
  if (!tr.ready) {
    const err = Error('Funding shortfall of ' + formatMoney(tr.totalShortfall) + ' must be resolved before settlement');
    err.code = 'SHORTFALL';
    throw err;
  }
  const next = clone(dataset);
  const window = next.window;
  const ids = new Set(positions.included.map((o) => o.id));
  for (const ob of next.obligations) {
    if (ids.has(ob.id)) { ob.settled = true; ob.settledWindow = window.id; }
  }
  const movements = [];
  for (const r of positions.rows) {
    const before = next.treasury?.[r.id] ?? 0;
    const after = before - r.netPayable + r.netReceivable;
    check(after >= 0, 'Negative treasury after settlement for ' + r.id);
    next.treasury = { ...next.treasury, [r.id]: after };
    if (r.netPayable > 0 || r.netReceivable > 0) {
      movements.push({ id: r.id, paid: r.netPayable, received: r.netReceivable, net: r.net, before, after });
    }
  }
  const record = {
    id: 'SET-' + window.id,
    windowId: window.id,
    label: window.label,
    cutoffDate: window.cutoffDate,
    settlementDate: window.settlementDate,
    gross: positions.gross,
    netLiquidity: positions.netLiquidity,
    reduction: positions.reduction,
    reductionBps: positions.reductionBps,
    obligationCount: positions.included.length,
    obligationIds: positions.included.map((o) => o.id),
    excludedCount: positions.excluded.length,
    // Snapshot of every participant's position at settlement so reconciliation and the network view
    // remain accurate after included obligations are marked settled.
    positions: positions.rows.map((r) => ({ id: r.id, payable: r.payable, receivable: r.receivable, net: r.net, netPayable: r.netPayable, netReceivable: r.netReceivable, outCount: r.outCount, inCount: r.inCount })),
    movements,
    totals: {
      paid: movements.reduce((a, m) => a + m.paid, 0),
      received: movements.reduce((a, m) => a + m.received, 0),
    },
  };
  next.settlements = [...(next.settlements || []), record];
  next.window = { ...window, status: 'settled', settledBy: record.id };
  return { dataset: next, record };
}

/** Open the next weekly clearing window. Settled obligations stay settled; outstanding ones re-enter eligibility. */
export function openNextWindow(dataset) {
  check(dataset.window && dataset.window.status === 'settled', 'Settle the current window before opening the next one');
  const next = clone(dataset);
  const cutoffDate = addDays(next.window.cutoffDate, 7);
  const settlementDate = addDays(next.window.settlementDate, 7);
  next.window = {
    id: 'W-' + cutoffDate,
    label: 'Clearing window ending ' + formatDate(cutoffDate),
    cutoffDate,
    settlementDate,
    status: 'open',
  };
  return next;
}

/** Reconcile the most recent settlement for the current (settled) window, or the current outstanding state. */
export function reconcile(dataset) {
  const window = dataset.window;
  const record = [...(dataset.settlements || [])].reverse().find((s) => s.windowId === window.id) || null;
  const positions = computePositions(dataset);
  const obligations = dataset.obligations.map((ob) => {
    const e = eligibilityOf(ob, window);
    let state;
    if (ob.settled && ob.settledWindow === window.id) state = 'Settled in this window';
    else if (ob.settled) state = 'Settled earlier';
    else if (e.eligible) state = 'Eligible — outstanding';
    else state = 'Outstanding — ' + REASONS[e.reason].toLowerCase();
    return { ...ob, state, eligibleNow: e.eligible, reason: e.reason };
  });
  const settledHere = obligations.filter((o) => o.settled && o.settledWindow === window.id);
  const settledEarlier = obligations.filter((o) => o.settled && o.settledWindow !== window.id);
  const outstanding = obligations.filter((o) => !o.settled);
  const sums = (arr) => arr.reduce((a, o) => a + o.amount, 0);
  return {
    window, record, positions, treasury: treasuryReadiness(dataset, positions),
    obligations,
    settledHere, settledEarlier, outstanding,
    totals: {
      settledHereCount: settledHere.length, settledHereAmount: sums(settledHere),
      settledEarlierCount: settledEarlier.length, settledEarlierAmount: sums(settledEarlier),
      outstandingCount: outstanding.length, outstandingAmount: sums(outstanding),
      allCount: obligations.length, allAmount: sums(obligations),
    },
  };
}

// ------------------------------------------------------------------ obligation editing (synthetic data only)
const APPROVALS = ['approved', 'pending', 'disputed'];

export function validateObligation(ob, orgIds) {
  const errors = [];
  if (!ob || typeof ob !== 'object') return ['Obligation is missing'];
  if (!ob.id || !/^[A-Za-z0-9][A-Za-z0-9_-]{2,23}$/.test(ob.id)) errors.push('Reference id must be 3–24 letters, digits, dashes or underscores');
  if (!orgIds.has(ob.debtor)) errors.push('Choose a debtor');
  if (!orgIds.has(ob.creditor)) errors.push('Choose a creditor');
  if (ob.debtor && ob.debtor === ob.creditor) errors.push('Debtor and creditor must be different companies');
  if (!isMinor(ob.amount) || ob.amount <= 0 || ob.amount > MAX_AMOUNT_MINOR) errors.push('Amount must be a positive value with at most two decimals');
  if (ob.currency !== CURRENCY) errors.push('Currency must be USD');
  if (!isValidDate(ob.issueDate)) errors.push('Issue date must be a valid date');
  if (!isValidDate(ob.dueDate)) errors.push('Due date must be a valid date');
  if (isValidDate(ob.issueDate) && isValidDate(ob.dueDate) && ob.dueDate < ob.issueDate) errors.push('Due date cannot be before issue date');
  if (!APPROVALS.includes(ob.approval)) errors.push('Approval status is not recognised');
  if (!ob.description || String(ob.description).trim().length < 3) errors.push('Add a short commercial description');
  return errors;
}

export function addObligation(dataset, input) {
  const next = clone(dataset);
  const orgIds = new Set(next.organizations.map((o) => o.id));
  const errors = validateObligation(input, orgIds);
  if (errors.length) { const e = Error(errors.join('. ')); e.errors = errors; throw e; }
  if (next.obligations.some((o) => o.id.toLowerCase() === String(input.id).toLowerCase())) {
    const e = Error('An obligation with reference ' + input.id + ' already exists'); e.errors = [e.message]; throw e;
  }
  const ob = {
    id: input.id, debtor: input.debtor, creditor: input.creditor, amount: input.amount, currency: CURRENCY,
    issueDate: input.issueDate, dueDate: input.dueDate, reference: input.reference || input.id,
    description: String(input.description).trim(), approval: input.approval || 'approved',
    excluded: !!input.excluded, settled: false,
  };
  if (input.reference && String(input.reference).length > 40) throw Error('Reference must be 40 characters or fewer');
  next.obligations = [...next.obligations, ob];
  return next;
}

export function updateObligation(dataset, id, patch) {
  const next = clone(dataset);
  const idx = next.obligations.findIndex((o) => o.id === id);
  check(idx >= 0, 'Obligation not found');
  const current = next.obligations[idx];
  if (current.settled) throw Error('Settled obligations cannot be edited');
  const merged = { ...current, ...patch };
  const orgIds = new Set(next.organizations.map((o) => o.id));
  const errors = validateObligation(merged, orgIds);
  if (Object.prototype.hasOwnProperty.call(patch, 'id') && patch.id !== id) errors.push('Obligation reference ids are fixed once created');
  if (errors.length) { const e = Error(errors.join('. ')); e.errors = errors; throw e; }
  next.obligations[idx] = { ...current, ...patch };
  return next;
}

export function removeObligation(dataset, id) {
  const next = clone(dataset);
  const ob = next.obligations.find((o) => o.id === id);
  check(ob, 'Obligation not found');
  if (ob.settled) throw Error('Settled obligations cannot be removed');
  next.obligations = next.obligations.filter((o) => o.id !== id);
  return next;
}

// ------------------------------------------------------------------ deterministic network generator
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

const PREFIX = ['Alder', 'Barrow', 'Cedar', 'Dunmore', 'Eastgate', 'Fenwick', 'Glenbrook', 'Harrow', 'Ironwood', 'Juniper', 'Kestrel', 'Linden', 'Marchmont', 'Northfield', 'Oakhaven', 'Pemberton', 'Quarry', 'Redwood', 'Sable', 'Thornbury', 'Upland', 'Vesper', 'Westmere', 'Yarrow', 'Zephyr', 'Ashby', 'Brookmere', 'Calder', 'Drayton', 'Elmsworth', 'Fairhaven', 'Greyfriars', 'Hollin', 'Inglewood', 'Jessamine', 'Kilnsey', 'Larchmont', 'Marlowe', 'Nettlefold', 'Oakhurst', 'Pinecrest', 'Quillon', 'Ravensworth', 'Stonebridge', 'Tarnwell', 'Underhill', 'Vale', 'Whitlock', 'Yewfield', 'Zennor'];
const MID = ['', 'Group', 'Partners', 'Holdings'];
export const SECTORS = {
  Manufacturer: { short: 'Manufacturers', suffix: ['Therapeutics', 'BioLabs', 'Pharma', 'Formulations'], buy: ['Logistics', 'Packaging', 'Laboratory', 'Equipment', 'Business services', 'Manufacturer'] },
  Distributor: { short: 'Distributors', suffix: ['Distribution', 'Wholesale', 'Supply Chain', 'Medical Distribution'], buy: ['Manufacturer', 'Packaging', 'Logistics', 'Business services'] },
  'Pharmacy group': { short: 'Pharmacy groups', suffix: ['Pharmacies', 'Rx Group', 'Community Pharmacy', 'Health Mart'], buy: ['Distributor', 'Manufacturer', 'Equipment', 'Business services', 'Logistics'] },
  'Hospital network': { short: 'Hospital networks', suffix: ['Health Network', 'Hospitals', 'Care Partners', 'Medical Center'], buy: ['Distributor', 'Manufacturer', 'Equipment', 'Laboratory', 'Business services', 'Logistics'] },
  Logistics: { short: 'Logistics', suffix: ['Freight', 'Logistics', 'Cold Chain', 'Transport'], buy: ['Equipment', 'Business services', 'Packaging'] },
  Packaging: { short: 'Packaging', suffix: ['Packaging', 'Carton & Seal', 'Packaging Works', 'Print & Pack'], buy: ['Logistics', 'Business services'] },
  Laboratory: { short: 'Laboratories', suffix: ['Path Labs', 'Diagnostics', 'Laboratory Services', 'Clinical Labs'], buy: ['Equipment', 'Business services', 'Logistics', 'Distributor'] },
  Equipment: { short: 'Equipment suppliers', suffix: ['Clinical Equipment', 'MedTech Supply', 'Equipment Partners', 'Device Supply'], buy: ['Logistics', 'Business services', 'Packaging'] },
  'Business services': { short: 'Business services', suffix: ['Facility Services', 'Business Services', 'Advisory', 'Support Services'], buy: ['Logistics', 'Equipment'] },
};
const SECTOR_ORDER = ['Manufacturer', 'Distributor', 'Pharmacy group', 'Hospital network', 'Logistics', 'Packaging', 'Laboratory', 'Equipment', 'Business services'];
const DESCRIPTIONS = {
  'Manufacturer>Distributor': ['Finished goods lot', 'Quarterly stock allocation', 'Cold-chain shipment'],
  'Manufacturer>Pharmacy group': ['Direct generic order', 'Specialty product supply'],
  'Manufacturer>Hospital network': ['Hospital formulary order', 'Sterile product supply'],
  'Manufacturer>Manufacturer': ['Contract manufacturing lot', 'Fill-finish services'],
  'Distributor>Pharmacy group': ['Pharmacy replenishment', 'Seasonal stock order'],
  'Distributor>Hospital network': ['Hospital supply order', 'Ward stock replenishment'],
  'Distributor>Laboratory': ['Reagent distribution'],
  'Distributor>Distributor': ['Inter-branch transfer', 'Overflow stock allocation'],
  'Logistics>Distributor': ['Freight services'], 'Logistics>Manufacturer': ['Freight services'], 'Logistics>Packaging': ['Freight services'],
  'Packaging>Manufacturer': ['Carton and label supply', 'Primary packaging lot'], 'Packaging>Distributor': ['Secondary packaging lot'],
  'Laboratory>Manufacturer': ['Release testing', 'Stability study'],
  'Laboratory>Hospital network': ['Reference testing'],
  'Equipment>Manufacturer': ['Cleanroom equipment lease', 'Production line upgrade'],
  'Equipment>Distributor': ['Warehouse equipment'],
  'Equipment>Pharmacy group': ['Dispensing equipment'],
  'Equipment>Hospital network': ['Imaging equipment service'], 'Equipment>Laboratory': ['Analyser maintenance'],
  'Business services>Manufacturer': ['Facility services'], 'Business services>Distributor': ['Facility services'],
  'Business services>Pharmacy group': ['Payroll services'], 'Business services>Hospital network': ['Catering and facilities'],
};
function descriptionFor(buyer, seller) {
  const key = seller + '>' + buyer;
  const list = DESCRIPTIONS[key];
  if (list) return list[0];
  return seller + ' services to ' + buyer.toLowerCase();
}

function newWindow(cutoffDate) {
  return {
    id: 'W-' + cutoffDate,
    label: 'Clearing window ending ' + formatDate(cutoffDate),
    cutoffDate,
    settlementDate: addDays(cutoffDate, 2),
    status: 'open',
  };
}

/**
 * Deterministically generate a commercial network. Same options always produce an identical dataset.
 * options: { seed, orgCount, obligationCount, id, name, description, cutoffDate }
 */
export function generateNetwork(options = {}) {
  const seed = (options.seed ?? 7) >>> 0;
  const orgCount = Math.max(3, Math.min(100, options.orgCount ?? 10));
  const obligationCount = Math.max(1, Math.min(1500, options.obligationCount ?? 20));
  const cutoffDate = options.cutoffDate || '2026-12-31';
  const rand = mulberry32(seed);
  const pick = (arr) => arr[Math.floor(rand() * arr.length)];
  const randInt = (a, b) => a + Math.floor(rand() * (b - a + 1));

  // organizations: deterministic sector allocation that always includes enough buyers and suppliers
  const organizations = [];
  const bySector = new Map();
  for (let i = 0; i < orgCount; i++) {
    const sector = orgCount >= 9 ? SECTOR_ORDER[i % SECTOR_ORDER.length] : ['Manufacturer', 'Distributor', 'Pharmacy group', 'Hospital network', 'Logistics', 'Packaging'][i % 6];
    const prefixes = [...PREFIX];
    // deterministic shuffle of prefixes per generation to vary names while staying unique
    for (let k = prefixes.length - 1; k > 0; k--) { const j = Math.floor(rand() * (k + 1)); [prefixes[k], prefixes[j]] = [prefixes[j], prefixes[k]]; }
    let name;
    let n = 0;
    do {
      const token = (options.prefix || '') + prefixes[(i + n) % prefixes.length] + (n >= PREFIX.length ? ' ' + MID[Math.floor(n / PREFIX.length) % MID.length] : '');
      name = token + ' ' + SECTORS[sector].suffix[Math.floor(i / SECTOR_ORDER.length) % SECTORS[sector].suffix.length];
      n++;
    } while (organizations.some((o) => o.name === name));
    const id = 'org-' + String(i + 1).padStart(3, '0');
    const org = { id, name, short: name.split(' ')[0] + (name.split(' ').length > 2 ? ' ' + name.split(' ')[1] : ''), sector };
    organizations.push(org);
    if (!bySector.has(sector)) bySector.set(sector, []);
    bySector.get(sector).push(org);
  }

  const obligations = [];
  const used = new Set();
  const buyers = organizations.slice();
  // pass 1: commercial relationship templates — each buyer buys from suppliers allowed for its sector
  let guard = 0;
  while (obligations.length < obligationCount && guard++ < obligationCount * 40) {
    const buyer = guard <= organizations.length * 3 ? buyers[(guard - 1) % buyers.length] : pick(buyers);
    const allowed = SECTORS[buyer.sector].buy;
    const pool = organizations.filter((o) => o.id !== buyer.id && allowed.includes(o.sector));
    const fallback = organizations.filter((o) => o.id !== buyer.id);
    const sellers = pool.length ? pool : fallback;
    const seller = pick(sellers);
    const amountDollars = randInt(4, 240) * 500; // $2,000 – $120,000 in $500 steps
    const issueOffset = -randInt(12, 42);
    const dueOffset = randInt(-24, 9); // some future-dated
    let approval = 'approved';
    const r = rand();
    if (r > 0.97) approval = 'disputed'; else if (r > 0.92) approval = 'pending';
    const excluded = rand() < 0.025;
    const n = obligations.length + 1;
    const id = 'INV-' + String(1000 + n);
    if (used.has(id)) continue;
    used.add(id);
    obligations.push({
      id, debtor: buyer.id, creditor: seller.id, amount: amountDollars * 100, currency: 'USD',
      issueDate: addDays(cutoffDate, issueOffset), dueDate: addDays(cutoffDate, dueOffset),
      reference: 'PO-' + String(20000 + n), description: descriptionFor(buyer.name, seller.name),
      approval, excluded, settled: false,
    });
  }
  // pass 2: make sure every organization has at least one payable and one receivable relationship
  for (const org of organizations) {
    if (!obligations.some((o) => o.debtor === org.id)) {
      const supplier = pick(organizations.filter((o) => o.id !== org.id));
      const n = obligations.length + 1;
      obligations.push({ id: 'INV-' + (1000 + n), debtor: org.id, creditor: supplier.id, amount: randInt(6, 80) * 500 * 100, currency: 'USD', issueDate: addDays(cutoffDate, -20), dueDate: addDays(cutoffDate, randInt(-10, 2)), reference: 'PO-' + (20000 + n), description: descriptionFor(org.name, supplier.name), approval: 'approved', excluded: false, settled: false });
    }
    if (!obligations.some((o) => o.creditor === org.id)) {
      const buyer = pick(organizations.filter((o) => o.id !== org.id));
      const n = obligations.length + 1;
      obligations.push({ id: 'INV-' + (1000 + n), debtor: buyer.id, creditor: org.id, amount: randInt(6, 80) * 500 * 100, currency: 'USD', issueDate: addDays(cutoffDate, -20), dueDate: addDays(cutoffDate, randInt(-10, 2)), reference: 'PO-' + (20000 + n), description: descriptionFor(buyer.name, org.name), approval: 'approved', excluded: false, settled: false });
    }
  }
  const dataset = {
    id: options.id || 'generated',
    name: options.name || 'Generated network',
    description: options.description || 'Deterministic synthetic commercial network.',
    currency: 'USD',
    fictional: true,
    generator: { seed, orgCount, obligationCount, cutoffDate },
    window: newWindow(cutoffDate),
    organizations,
    obligations,
    treasury: {},
    settlements: [],
  };
  // treasury: fund every net payer above its requirement so the default flow settles without a shortfall
  const probe = computePositions(dataset);
  for (const row of probe.rows) {
    const bufferDollars = randInt(40, 180) * 500;
    dataset.treasury[row.id] = row.netPayable > 0 ? row.netPayable + bufferDollars * 100 : randInt(40, 160) * 500 * 100;
  }
  return dataset;
}

export { mulberry32, newWindow };
