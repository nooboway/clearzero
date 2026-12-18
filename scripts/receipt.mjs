import { createPublicClient, http } from 'viem';
import { readFileSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const { rows, addresses } = JSON.parse(readFileSync('preflight.json'));
const hash = process.argv[2] ?? '0x5e6fa35e794e6deaef4a291e18f2565cf184c3585a5b0c842c563569f1b6566f';
const address = '0xF492901B114b035677E55D2C1142dEd6ce7D151b';
const records = await Promise.all(
  rows.map(async ({ url }) => {
    const c = createPublicClient({ transport: http(url) });
    const [chain, tx, receipt, balance] = await Promise.all([
      c.getChainId(),
      c.getTransaction({ hash }),
      c.getTransactionReceipt({ hash }),
      c.getBalance({ address }),
    ]);
    assert.equal(chain, 97);
    assert.equal(receipt.status, 'success');
    if (!process.argv[2]) {
      assert.equal(tx.to.toLowerCase(), address.toLowerCase());
      assert.equal(tx.value, 10n ** 17n);
    }
    console.log(url, chain, balance, receipt.blockNumber, receipt.gasUsed);
    return { url, chain, balance, receipt, value: tx.value };
  }),
);
assert.equal(records[0].receipt.blockHash, records[1].receipt.blockHash);
writeFileSync(
  'evidence/' + hash + '.json',
  JSON.stringify(records, (_, x) => (typeof x === 'bigint' ? String(x) : x), 2),
);
