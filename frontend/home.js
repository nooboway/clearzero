// ClearZero homepage — the clearing atlas, derived from the shared simulation dataset and model.
// No wallet, no chain client, no FHE code is loaded on this page.
import scenarioB from './sim/data/scenario-b.json';
import { computePositions, formatMoney, formatCompact, formatBps } from './sim/model.mjs';
import { renderNetwork } from './sim/network.mjs';

// Legacy anchors from earlier submissions: /#case -> evidence, /#live -> live testnet clearing.
function legacyHash() {
  if (location.hash === '#case') location.replace('/evidence');
  else if (location.hash === '#live') location.replace('/live');
}
legacyHash();
window.addEventListener('hashchange', legacyHash);

const $ = (s) => document.querySelector(s);
const ds = scenarioB;
const positions = computePositions(ds);
const orgs = new Map(ds.organizations.map((o) => [o.id, o]));
const rows = new Map(positions.rows.map((r) => [r.id, r]));
const selectedDefault = 'org-014';

const state = { heroMode: 'obligations', transMode: 'obligations', company: selectedDefault, mobile: null };

function dims() {
  const mobile = window.innerWidth < 760;
  state.mobile = mobile;
  return mobile ? { width: 640, height: 840 } : { width: 1240, height: 740 };
}

// ------------------------------------------------------------------ hero
const heroHost = $('#heroNetwork');
const heroFigure = $('#heroFigure');
const heroCaption = $('#heroCaption');
const heroCopy = {
  obligations:
    `102 eligible invoices add up to <b>${formatMoney(positions.gross)}</b> across <strong>27 companies</strong>. Paid one by one, the network would need to find that whole amount.`,
  after:
    `Payables are offset against receivables: 17 net payers fund <b>${formatMoney(positions.netLiquidity)}</b> into the clearing treasury, which credits 10 net receivers. That is <b>${formatBps(positions.reductionBps)}</b> less than the <b>${formatMoney(positions.gross)}</b> owed gross.`,
};
function drawHero() {
  if (!heroHost || !heroFigure) return;
  const { width, height } = dims();
  heroHost.innerHTML = renderNetwork({ dataset: ds, positions, mode: state.heroMode, focus: 'all', selected: '', lens: 'educator', width, height });
  heroFigure.dataset.view = state.heroMode;
  const grossBtn = $('#heroObligations'); const afterBtn = $('#heroAfter');
  if (grossBtn) grossBtn.setAttribute('aria-pressed', String(state.heroMode === 'obligations'));
  if (afterBtn) afterBtn.setAttribute('aria-pressed', String(state.heroMode === 'after'));
  if (heroCaption) heroCaption.innerHTML = heroCopy[state.heroMode];
}

// ------------------------------------------------------------------ section 2: the network, selectable
const noteHost = $('#homeNetNote');
const netHost = $('#homeNetwork');
const netTag = $('#homeNetTag');
function renderNote() {
  if (!noteHost) return;
  const org = orgs.get(state.company) || orgs.get(selectedDefault);
  const row = rows.get(org.id);
  const pays = row.netPayable > 0;
  const recv = row.netReceivable > 0;
  const net = pays ? 'Pays ' + formatMoney(row.netPayable) : recv ? 'Receives ' + formatMoney(row.netReceivable) : 'Balanced';
  const explanation = pays
    ? `${org.short || org.name} is a net payer in this window: once what it is owed is offset against what it owes, it funds ${formatMoney(row.netPayable)} into the clearing treasury.`
    : recv
      ? `${org.short || org.name} is a net receiver in this window: once what it owes is offset against what it is owed, the clearing treasury credits it ${formatMoney(row.netReceivable)}.`
      : `${org.short || org.name}’s payables and receivables match exactly, so it neither funds nor draws on the treasury.`;
  noteHost.innerHTML = `
    <div class="h-net-note__name"><h3>${esc(org.name)}</h3><span>${esc(org.sector)}</span></div>
    <div class="h-net-note__ledger">
      <div><span>Pays</span><b>${formatMoney(row.payable)}</b><small>${row.outCount} eligible invoice${row.outCount === 1 ? '' : 's'}</small></div>
      <div><span>Is owed</span><b>${formatMoney(row.receivable)}</b><small>${row.inCount} eligible invoice${row.inCount === 1 ? '' : 's'}</small></div>
    </div>
    <div class="h-net-note__net ${pays ? 'is-pay' : ''}"><span>Net position</span><b>${net}</b><small>${row.counterparties.length} counterparties in the network</small></div>
    <p>${esc(explanation)}</p>
    <div class="h-net-pick"><label for="homeCompany">View another company</label><select id="homeCompany">${ds.organizations.map((o) => `<option value="${o.id}"${o.id === org.id ? ' selected' : ''}>${esc(o.name)}</option>`).join('')}</select></div>
    <a class="link-arrow" style="color:var(--forest)" href="/app?scenario=network-b&company=${encodeURIComponent(org.id)}">Open ${esc(org.short || org.name)} in the workspace <span class="arr" aria-hidden="true">→</span></a>`;
}
function drawHomeNetwork() {
  if (!netHost) return;
  const { width, height } = dims();
  netHost.innerHTML = renderNetwork({ dataset: ds, positions, mode: 'obligations', focus: 'all', selected: state.company, lens: 'educator', width, height });
  if (netTag) netTag.textContent = `Gross obligations · ${orgs.get(state.company).name} highlighted`;
  renderNote();
}
function esc(s) { return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }

// ------------------------------------------------------------------ section 3: transformation
const transHost = $('#transformNetwork');
const transCaption = $('#transformCaption');
const transState = $('#transState');
const transCopy = {
  obligations: `Every eligible invoice is still in place. 102 obligations add up to <b>${formatMoney(positions.gross)}</b> — the cash the network would need if each company paid what it owes without offsetting.`,
  after: `Eligible payables are now offset against receivables for all 27 companies. 17 net payers fund <b>${formatMoney(positions.netLiquidity)}</b> through the clearing treasury; 10 net receivers are credited. The gross obligations remain outstanding — and are discharged in full when the round settles.`,
};
function drawTransform() {
  if (!transHost) return;
  const { width, height } = dims();
  transHost.innerHTML = renderNetwork({ dataset: ds, positions, mode: state.transMode, focus: 'all', selected: '', lens: 'educator', width, height });
  const g = $('#transGross'); const a = $('#transAfter');
  if (g) g.setAttribute('aria-pressed', String(state.transMode === 'obligations'));
  if (a) a.setAttribute('aria-pressed', String(state.transMode === 'after'));
  if (transCaption) transCaption.innerHTML = transCopy[state.transMode];
  if (transState) transState.innerHTML = state.transMode === 'obligations'
    ? '<b>Gross obligations.</b> Every eligible invoice, debtor to creditor, before any offset.'
    : '<b>Net settlement positions.</b> Each company’s offset position; arrows are funding flows via the clearing treasury.';
}

// ------------------------------------------------------------------ wiring
if ($('#heroObligations')) $('#heroObligations').onclick = () => { state.heroMode = 'obligations'; drawHero(); };
if ($('#heroAfter')) $('#heroAfter').onclick = () => { state.heroMode = 'after'; drawHero(); };
if ($('#transGross')) $('#transGross').onclick = () => { state.transMode = 'obligations'; drawTransform(); };
if ($('#transAfter')) $('#transAfter').onclick = () => { state.transMode = 'after'; drawTransform(); };

if (netHost) {
  netHost.addEventListener('click', (e) => {
    const node = e.target.closest('.net-node[data-org]');
    if (!node) return;
    state.company = node.dataset.org;
    drawHomeNetwork();
    const h = noteHost?.querySelector('h3'); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); }
  });
  netHost.addEventListener('keydown', (e) => {
    const node = e.target.closest('.net-node[data-org]');
    if (node && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); node.dispatchEvent(new MouseEvent('click', { bubbles: true })); }
  });
  noteHost?.addEventListener('change', (e) => {
    if (e.target.id === 'homeCompany') {
      state.company = e.target.value;
      drawHomeNetwork();
      const sel = noteHost.querySelector('#homeCompany'); if (sel) sel.focus({ preventScroll: true });
    }
  });
}

let resizeTimer = null;
window.addEventListener('resize', () => {
  const mobile = window.innerWidth < 760;
  if (mobile === state.mobile) return;
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => { drawHero(); drawHomeNetwork(); drawTransform(); }, 140);
});

drawHero();
drawHomeNetwork();
drawTransform();
