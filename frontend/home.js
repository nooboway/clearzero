// ClearZero homepage — commercial network hero, derived from the shared simulation dataset and model.
// No wallet, no chain client, no FHE code is loaded on this page.
import scenarioA from './sim/data/scenario-a.json';
import { computePositions } from './sim/model.mjs';
import { renderNetwork } from './sim/network.mjs';

// Legacy anchors from earlier submissions: /#case -> evidence, /#live -> live testnet clearing.
function legacyHash() {
  if (location.hash === '#case') location.replace('/evidence');
  else if (location.hash === '#live') location.replace('/live');
}
legacyHash();
window.addEventListener('hashchange', legacyHash);

const $ = (s) => document.querySelector(s);
const host = $('#heroNetwork');
const figure = $('#heroFigure');
const caption = $('#heroCaption');
if (host && figure) {
  const positions = computePositions(scenarioA);
  const copy = {
    obligations:
      '<strong>Corvus Distribution</strong> owes five suppliers <b>$200,000.00</b> and is owed <b>$145,000.00</b> by three customers. Across all ten businesses, 39 invoices add up to <b>$825,000.00</b> that would have to be prefunded if each were paid in full.',
    after:
      '<strong>Every company’s obligations are offset.</strong> Corvus pays its net position of <b>$55,000.00</b> into the clearing treasury, and net receivers are credited from it. The network needs <b>$432,000.00</b> instead of $825,000.00.',
  };
  const draw = (mode) => {
    host.innerHTML = renderNetwork({ dataset: scenarioA, positions, mode, focus: 'all', edgeFilter: 'all', selected: 'corvus', lens: 'educator', width: 620, height: 430 });
    figure.dataset.view = mode;
    $('#heroObligations').setAttribute('aria-pressed', String(mode === 'obligations'));
    $('#heroAfter').setAttribute('aria-pressed', String(mode === 'after'));
    if (caption) caption.innerHTML = copy[mode];
  };
  $('#heroObligations').onclick = () => draw('obligations');
  $('#heroAfter').onclick = () => draw('after');
  host.addEventListener('click', (e) => { if (e.target.closest('.net-node, .net-edge-hit')) location.href = '/app'; });
  host.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target.closest('.net-node')) { e.preventDefault(); location.href = '/app'; } });
  draw('obligations');
}
