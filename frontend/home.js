// ClearZero homepage — interactive clearing demonstration, hero transformation and confidentiality comparison.
// Netting uses the same deterministic reference model exercised by the repository tests.
import { guarded } from '../reference/model.mjs';

// Legacy anchors from earlier submissions: /#case -> evidence, /#live -> workspace.
function legacyHash() {
  if (location.hash === '#case') location.replace('/evidence');
  else if (location.hash === '#live') location.replace('/app');
}
legacyHash();
window.addEventListener('hashchange', legacyHash);

const $ = (s, root = document) => root.querySelector(s);
const $$ = (s, root = document) => [...root.querySelectorAll(s)];
const names = ['A', 'B', 'C'];
const defaults = [100, 90, 80];
const fmt = (n) => Number(n).toLocaleString('en-US');
const points = [[280, 58], [444, 232], [116, 232]];
const money = (d) => (d > 0n ? 'Receives ' + fmt(d) : d < 0n ? 'Pays ' + fmt(-d) : 'Balanced');

function network(amounts, delta, net) {
  const svg = $('#cycle');
  if (!svg) return;
  const routes = net
    ? delta.flatMap((d, i) =>
        d < 0n
          ? delta.flatMap((r, j) => (r > 0n ? [[i, j, r < -d ? r : -d]] : []))
          : [],
      )
    : amounts.map((v, i) => [i, (i + 1) % 3, v]);
  svg.setAttribute(
    'aria-label',
    routes.map(([a, b, n]) => names[a] + ' to ' + names[b] + ' ' + fmt(n)).join(', ') || 'All positions balance',
  );
  svg.innerHTML =
    '<defs><marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path fill="var(--forest)" d="M0 0 10 5 0 10 2 5Z"/></marker></defs>' +
    routes
      .map(([a, b, n]) => {
        const [x, y] = points[a];
        const [u, v] = points[b];
        const dir = (a + 1) % 3 === b ? 1 : -1;
        const dx = u - x;
        const dy = v - y;
        const length = Math.hypot(dx, dy);
        const cx = (x + u) / 2 + (dir * dy * 84) / length;
        const cy = (y + v) / 2 - (dir * dx * 84) / length;
        const near = (X, Y, r) => [
          X + ((cx - X) * r) / Math.hypot(cx - X, cy - Y),
          Y + ((cy - Y) * r) / Math.hypot(cx - X, cy - Y),
        ];
        const start = near(x, y, 42);
        const end = near(u, v, 47);
        const tx = (start[0] + end[0] + 2 * cx) / 4;
        const ty = (start[1] + end[1] + 2 * cy) / 4;
        return (
          '<path d="M' + start + ' Q' + cx + ' ' + cy + ' ' + end + '" fill="none" stroke="var(--forest)" stroke-width="2.2" marker-end="url(#arrow)"/>' +
          '<g transform="translate(' + tx + ' ' + ty + ')"><rect x="-40" y="-17" width="80" height="34" rx="3" fill="var(--ink)"/><text y="6" fill="#fff" font-size="19">' + fmt(n) + '</text></g>'
        );
      })
      .join('') +
    points
      .map(
        ([x, y], i) =>
          '<g transform="translate(' + x + ' ' + y + ')"><circle r="42" fill="none" stroke="var(--rule-strong)" stroke-width="1"/><circle r="34" fill="' +
          (delta[i] < 0n ? 'var(--forest)' : 'var(--surface)') + '" stroke="' + (delta[i] < 0n ? 'var(--forest)' : 'var(--ink)') + '" stroke-width="1.4"/><text y="9" font-size="26" fill="' +
          (delta[i] < 0n ? '#fff' : 'var(--ink)') + '" font-family="Newsreader, serif" font-weight="400">' + names[i] + '</text></g>',
      )
      .join('') +
    (net && !routes.length ? '<text x="280" y="164" fill="var(--ink)" font-size="16">All positions balance</text>' : '');
}

function simulator() {
  const inputs = $('#inputs');
  if (!inputs) return;
  inputs.innerHTML = names
    .map(
      (n, i) =>
        '<label class="field">' + n + ' owes ' + names[(i + 1) % 3] +
        '<input inputmode="numeric" type="text" maxlength="5" autocomplete="off" aria-describedby="invalid" value="' + defaults[i] +
        '" aria-label="Invoice from ' + n + ' to ' + names[(i + 1) % 3] + ' in whole cUSDCMock">' +
        '<small>cUSDCMock</small></label>',
    )
    .join('');
  const fields = $$('#inputs input');
  let funded = false;
  let settled = false;
  let net = false;

  function update() {
    fields.forEach((x) => x.setAttribute('aria-invalid', String(!/^\d{1,4}$/.test(x.value) || Number(x.value) > 4294)));
    const invalid = fields.some((x) => !/^\d{1,4}$/.test(x.value) || Number(x.value) > 4294);
    $('#invalid').textContent = invalid ? 'Enter whole amounts from 0 to 4,294 cUSDCMock.' : '';
    $('.demo__result').hidden = $('.positions').hidden = invalid;
    const cycle = $('#cycle');
    if (cycle) cycle.style.visibility = invalid ? 'hidden' : 'visible';
    if (invalid) {
      $('#overview').textContent = 'Check the invoice amounts above.';
      return;
    }
    const amounts = fields.map((x) => BigInt(x.value));
    const edges = amounts.map((v, i) => ['demo' + i, i, (i + 1) % 3, v]);
    const zero = [0n, 0n, 0n];
    const { delta } = guarded(zero, edges, zero);
    // Reserve the initial 12 in participant order, capped at each payable.
    let left = 12n;
    const held = delta.map((d) => {
      const pay = d < 0n ? -d : 0n;
      const amount = funded || pay < left ? pay : left;
      left -= amount;
      return amount;
    });
    const result = guarded(held, edges, held);
    const { gross, net: required, ok } = result;
    const available = held.reduce((a, b) => a + b, 0n);
    const gap = required - available;
    network(amounts, delta, net);
    $('#overview').textContent = fmt(gross) + ' in invoices requires ' + fmt(required) + ' cUSDCMock after netting.';
    const gv = $('#grossView');
    const nv = $('#netView');
    if (gv) gv.setAttribute('aria-pressed', String(!net));
    if (nv) nv.setAttribute('aria-pressed', String(net));
    $('#grossValue').textContent = fmt(gross);
    $('#netValue').textContent = $('#netLabel').textContent = fmt(required);
    $('#saving').textContent = gross ? '↓ ' + (100 * (1 - Number(required) / Number(gross))).toFixed(2) + '% less than gross prefunding' : 'No invoices to fund';
    $('#grossBar').style.width = gross ? '100%' : '0';
    $('#netBar').style.width = (gross ? (Number(required) * 100) / Number(gross) : 0) + '%';
    const phase = $('#phase');
    phase.textContent = settled ? 'Settled' : ok ? 'Ready' : 'Short by ' + fmt(gap);
    phase.className = settled ? 'ok' : ok ? 'ready' : 'short';
    $('#explainFund').textContent = settled
      ? 'All three invoices cleared locally. Final balances are shown below.'
      : fmt(available) + ' of ' + fmt(required) + ' cUSDCMock reserved. ' + (ok ? 'All positions are covered.' : 'Settlement stays on hold until the gap is covered.');
    const button = $('#advance');
    button.textContent = settled ? 'Reset simulation ↺' : ok ? 'Simulate settlement →' : 'Add ' + fmt(gap) + ' and recheck →';
    $('#positions').innerHTML =
      '<table class="ledger"><thead><tr><th scope="col">Participant</th><th scope="col">Incoming</th><th scope="col">Outgoing</th><th scope="col">Net position</th><th scope="col">' +
      (settled ? 'Final balance' : 'Reserved') +
      '</th></tr></thead><tbody>' +
      names
        .map(
          (n, i) =>
            '<tr><th scope="row">' + n + '</th><td>' + fmt(amounts[(i + 2) % 3]) + '</td><td>' + fmt(amounts[i]) + '</td><td class="' +
            (delta[i] < 0n ? 'neg' : delta[i] > 0n ? 'pos' : '') + '">' + money(delta[i]) + '</td><td>' + fmt(settled ? result.balances[i] : held[i]) + '</td></tr>',
        )
        .join('') +
      '</tbody></table>';
    button.onclick = () => {
      if (settled) return reset();
      if (ok) settled = true;
      else funded = true;
      net = true;
      update();
    };
  }

  function reset() {
    fields.forEach((x, i) => (x.value = defaults[i]));
    net = settled = funded = false;
    update();
  }
  fields.forEach((x) => (x.oninput = () => { settled = funded = false; update(); }));
  const resetBtn = $('#reset');
  if (resetBtn) resetBtn.onclick = reset;
  const nv = $('#netView');
  const gv = $('#grossView');
  if (nv) nv.onclick = () => { net = true; update(); };
  if (gv) gv.onclick = () => { net = false; update(); };
  $$('[data-preset]').forEach((b) => {
    b.onclick = () => {
      const values = b.dataset.preset.split(',');
      fields.forEach((x, i) => (x.value = values[i]));
      net = settled = funded = false;
      update();
    };
  });
  update();
}

function hero() {
  const figure = $('#heroFigure');
  if (!figure) return;
  const gross = $('#heroGross');
  const net = $('#heroNet');
  const caption = $('#heroCaption');
  const copy = {
    gross: '<strong>The problem:</strong> A owes B 100, B owes C 90 and C owes A 80. Paying every invoice in full would tie up <b>270 cUSDCMock</b> across the group — much of that cash simply circulates.',
    net: '<strong>After netting:</strong> the same three obligations offset to <b>20 cUSDCMock</b>. A pays 20; B and C each receive 10. Only the difference has to be funded.',
  };
  const set = (view) => {
    figure.dataset.view = view;
    gross.setAttribute('aria-pressed', String(view === 'gross'));
    net.setAttribute('aria-pressed', String(view === 'net'));
    if (caption) caption.innerHTML = copy[view];
  };
  gross.onclick = () => set('gross');
  net.onclick = () => set('net');
  // Reduced-motion visitors see the netted outcome immediately with no animated transition.
  // Other visitors start on gross obligations and switch with the toggle, so page load stays free of
  // animation work (measurably lowers blocking time on throttled mobile devices).
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) set('net');
}

function confidentiality() {
  const panels = $('.conf__panels');
  if (!panels) return;
  const pub = $('#confPublic');
  const auth = $('#confAuth');
  const pubBtn = $('#confPublicBtn');
  const authBtn = $('#confAuthBtn');
  const show = (which) => {
    const publicView = which === 'public';
    pub.hidden = !publicView;
    auth.hidden = publicView;
    panels.classList.add('is-single');
    pubBtn.setAttribute('aria-pressed', String(publicView));
    authBtn.setAttribute('aria-pressed', String(!publicView));
  };
  pubBtn.onclick = () => show('public');
  authBtn.onclick = () => show('auth');
  show('public');
}

hero();
simulator();
confidentiality();
