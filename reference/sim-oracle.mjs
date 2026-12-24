// Independent reference implementation of the clearing arithmetic for simulation datasets.
// Deliberately written separately from frontend/sim/model.mjs (plain loops, own eligibility rule,
// no shared helpers) so tests compare two implementations rather than the model against itself.
export function oraclePositions(dataset) {
  const cutoff = dataset.window.cutoffDate;
  const ids = dataset.organizations.map((o) => o.id);
  const payable = {}, receivable = {};
  for (const id of ids) { payable[id] = 0; receivable[id] = 0; }
  let gross = 0, included = 0, excluded = 0, outstanding = 0;
  for (const ob of dataset.obligations) {
    if (!Number.isInteger(ob.amount) || ob.amount <= 0) throw new Error('amount');
    if (!ob.settled) outstanding += ob.amount;
    const ok = !ob.settled && ob.approval === 'approved' && ob.excluded !== true && ob.dueDate <= cutoff;
    if (!ok) { excluded++; continue; }
    included++;
    gross += ob.amount;
    payable[ob.debtor] += ob.amount;
    receivable[ob.creditor] += ob.amount;
  }
  let netLiquidity = 0, sumNet = 0;
  const rows = {};
  for (const id of ids) {
    const net = receivable[id] - payable[id];
    const netPayable = net < 0 ? -net : 0;
    const netReceivable = net > 0 ? net : 0;
    rows[id] = { payable: payable[id], receivable: receivable[id], net, netPayable, netReceivable };
    netLiquidity += netPayable;
    sumNet += net;
  }
  return { gross, included, excluded, netLiquidity, sumNet, outstanding, rows, reduction: gross - netLiquidity };
}
