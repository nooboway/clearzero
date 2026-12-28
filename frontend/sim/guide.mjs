import { clone, computePositions, settleWindow, reconcile } from './model.mjs';

// Run a fresh fictional example. Never take data from the editable workspace.
export function installGuide(example) {
  const dialog = document.querySelector('#guide');
  const find = id => dialog.querySelector('#' + id);
  const start = document.querySelector('#startGuide');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const money = cents => (cents / 100).toLocaleString('en-US', {
    style: 'currency', currency: 'USD', minimumFractionDigits: 0,
  });
  const calc = computePositions(example);
  const co = calc.rows.find(r => r.id === 'corvus');
  const names = new Map(calc.rows.map(r => [r.id, r.short]));
  const savings = money(calc.gross - calc.netLiquidity);
  const percent = (calc.reductionBps / 100).toFixed(2) + '%';
  let step, timer, settled, masked;
  const slides = [
    ['Who owes whom?', 'Start with a smaller example. ' + calc.rows.length + ' businesses have ' + calc.included.length + ' approved invoices. Paying each one separately would move ' + money(calc.gross) + '. Follow one distributor, Corvus.', 'Follow Corvus'],
    ['Corvus pays the difference', 'Customers owe Corvus money, too. Subtract incoming payments from outgoing ones. Corvus only needs to pay the remainder.', 'Compare the totals'],
    ['Less cash, same invoices', 'Repeat that calculation for every business. The network needs ' + savings + ' less cash (' + percent + ' less). Every invoice still counts in full.', 'See who pays'],
    ['Who pays into the pool?', 'Each business either pays its difference into a shared pool or receives what it is due. Both sides must match before settlement.', 'Simulate settlement'],
    ['Did it balance?', 'Corvus paid ' + money(co.netPayable) + ' instead of sending ' + money(co.payable) + ' and collecting ' + money(co.receivable) + '. Across the network, that freed up ' + savings + ' in cash.', 'Explore workspace'],
  ];
  const row = (label, value) => '<div class="tour-row"><span>' + label + '</span><b>' + value + '</b></div>';
  const bar = (label, value, max) => row(label, money(value)) +
    '<div class="tour-track" aria-hidden="true"><i style="width:' + (100 * value / max) + '%"></i></div>';

  function illustration() {
    if (step === 0) return row('Customers owe Corvus', money(co.receivable)) +
      '<div class="tour-arrow" aria-hidden="true">↓</div><strong>Corvus Distribution</strong><div class="tour-arrow" aria-hidden="true">↓</div>' +
      row('Corvus owes suppliers', money(co.payable));
    if (step === 1) {
      const amount = n => masked ? 'Hidden' : money(n);
      return row('Owes suppliers', amount(co.payable)) + row('Less incoming payments', amount(co.receivable)) +
        row('Corvus pays', amount(co.netPayable)) + '<p>' + (masked ?
          'Public view · People can see who owes whom. Amounts are hidden.' :
          'Company view · Corvus can see its own amounts.') + '</p>';
    }
    if (step === 2) return bar('Pay separately', calc.gross, calc.gross) +
      bar('Pay the differences', calc.netLiquidity, calc.gross) + row('Cash no longer needed', savings);
    if (step === 3) return row(calc.rows.filter(r => r.netPayable).length + ' businesses pay in', money(calc.netLiquidity)) +
      row(calc.rows.filter(r => r.netReceivable).length + ' businesses receive', money(calc.netReceivableTotal)) +
      row('Difference', money(calc.netLiquidity - calc.netReceivableTotal));
    if (!settled) settled = settleWindow(clone(example));
    const {record, totals} = reconcile(settled.dataset);
    const ok = record.totals.paid === record.totals.received &&
      record.totals.paid === calc.netLiquidity && totals.settledHereAmount === calc.gross &&
      totals.settledHereCount === calc.included.length &&
      calc.rows.every(r => record.movements.some(m => m.id === r.id && m.after - m.before === r.net));
    if (!ok) throw Error('Unbalanced example');
    return '<strong>Balanced · ' + totals.settledHereCount + ' invoices settled</strong>' +
      row('Paid in', money(record.totals.paid)) + row('Received', money(record.totals.received)) +
      row('Left in the pool', money(record.totals.paid - record.totals.received)) +
      '<details><summary>Check each business</summary>' + record.movements.map(m =>
        row(names.get(m.id), m.paid ? 'Paid ' + money(m.paid) : 'Received ' + money(m.received))).join('') + '</details>';
  }

  function play(on) {
    clearTimeout(timer);
    timer = null;
    if (on && step < 4 && dialog.open && !document.hidden) {
      timer = setTimeout(() => show(step + 1, true), 10500);
    }
    find('tourPlay').textContent = step === 4 ? 'Replay' : timer ? 'Pause' : 'Play';
  }
  function show(index, auto = false) {
    step = index;
    masked = false;
    const [title, copy, action] = slides[step];
    find('tourNumber').textContent = 'Step ' + (step + 1) + ' of 5';
    find('tourTitle').textContent = title;
    find('tourCopy').textContent = copy;
    find('tourPrivacy').hidden = step !== 1;
    find('tourPrivacy').textContent = 'See public view';
    find('tourBack').disabled = step === 0;
    find('tourNext').textContent = action;
    find('tourProgress').value = step + 1;
    try {
      find('tourExample').innerHTML = illustration();
      if (step === 4) find('tourTitle').textContent = 'Every dollar accounted for';
    } catch {
      find('tourTitle').textContent = 'Could not verify settlement';
      find('tourCopy').textContent = 'The example stopped. Your workspace is unchanged.';
      find('tourExample').textContent = 'Please restart the demo.';
      auto = false;
    }
    play(auto);
    dialog.scrollTop = 0;
  }
  function open(auto) {
    settled = null;
    dialog.showModal();
    show(0, auto && !motion.matches);
    find('tourNext').focus({preventScroll:true});
    dialog.scrollTop = 0;
  }
  start.onclick = () => open(false);
  find('tourPlay').onclick = () => step === 4 ? show(0, !motion.matches) : play(!timer);
  find('tourNext').onclick = () => step === 4 ? dialog.close() : show(step + 1);
  find('tourBack').onclick = () => {
    show(step - 1);
    if (!step) find('tourNext').focus({preventScroll:true});
  };
  find('tourPrivacy').onclick = () => {
    play(false);
    masked = !masked;
    find('tourExample').innerHTML = illustration();
    find('tourPrivacy').textContent = masked ? 'See company view' : 'See public view';
  };
  find('tourClose').onclick = () => dialog.close();
  dialog.onclose = () => {
    play(false);
    find('tourExample').replaceChildren();
    const url = new URL(location.href);
    if (url.searchParams.has('guide')) {
      url.searchParams.delete('guide');
      history.replaceState(history.state, '', url);
    }
    start.focus();
  };
  dialog.addEventListener('keydown', e => { if (e.key === 'Tab') play(false); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) play(false); });
  motion.addEventListener('change', () => play(false));
  if (new URLSearchParams(location.search).get('guide') === '1') open(true);
}
