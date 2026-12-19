// Antigravity assessment b11a7ad. INDEP-03 demonstrates a historical defect.
const hex32 = (b: string) => ('0x' + b.repeat(32)) as `0x${string}`
// Independent assessment tests. These tests are additions to the disposable
// ClearZero checkout; they do not modify the implementation under review.
import assert from 'node:assert/strict'
import {it} from 'node:test'
import {network} from 'hardhat'
import {toHex} from 'viem'

const enc64 = async (h: any, contractAddress: `0x${string}`, userAddress: `0x${string}`, value: bigint) => {
  const e = await h.encryptUint64({value, contractAddress, userAddress})
  return [e.externalEuint64, e.inputProof] as const
}
const enc32 = async (h: any, contractAddress: `0x${string}`, userAddress: `0x${string}`, value: number) => {
  const e = await h.encryptUint32({value, contractAddress, userAddress})
  return [e.externalEuint32, e.inputProof] as const
}

it('INDEP-01: three-party unequal cycle settles once, conserves funds, and isolates decryption ACLs', async () => {
  const {fhevm, viem} = await network.create()
  const wallets = await viem.getWalletClients()
  const [a, b, c, d, outsider] = wallets.map((w) => w.account.address)
  const token = await viem.deployContract('FixtureToken')
  const z = await viem.deployContract('GuardedClearing', [token.address])
  const h = fhevm.helpers
  const ca = z.address
  const id = toHex(501, {size: 32})
  await z.write.open([id, [a, b, c]], {account: a})
  // A -> B 10, A -> C 15, B -> C 5. Net: A pays 25; B receives 5; C receives 20.
  for (const [from, to, value, invoice] of [
    [a, b, 10, hex32('11')],
    [a, c, 15, hex32('22')],
    [b, c, 5, hex32('33')],
  ] as const) {
    const [ext, proof] = await enc32(h, ca, from, value)
    await z.write.propose([id, to, invoice, ext, proof], {account: from})
  }
  // Debtor and creditor can decrypt the edge amount; a third member and outsider cannot.
  const edge0 = await z.read.obligations([id, 0n])
  const edgeHandle = edge0[2]
  assert.equal(await h.decryptUint64({euint64: edgeHandle, contractAddress: ca, userAddress: a}), 10n)
  assert.equal(await h.decryptUint64({euint64: edgeHandle, contractAddress: ca, userAddress: b}), 10n)
  await assert.rejects(h.decryptUint64({euint64: edgeHandle, contractAddress: ca, userAddress: c}))
  await assert.rejects(h.decryptUint64({euint64: edgeHandle, contractAddress: ca, userAddress: outsider}))
  // Non-creditor cannot approve.
  await assert.rejects(z.write.approve([id, 0n], {account: c}))
  await z.write.approve([id, 0n], {account: b})
  await z.write.approve([id, 1n], {account: c})
  await z.write.approve([id, 2n], {account: c})
  // Non-owner cannot freeze.
  await assert.rejects(z.write.freeze([id], {account: b}))
  await z.write.freeze([id], {account: a})
  await z.write.aggregate([id, 3n], {account: outsider})
  await assert.rejects(z.write.aggregate([id, 1n], {account: outsider}))
  await z.write.net([id, a], {account: outsider})
  await z.write.net([id, b], {account: outsider})
  await z.write.net([id, c], {account: outsider})
  await assert.rejects(z.write.net([id, a], {account: outsider}))
  // Positions are private to each member.
  const posB = await z.read.positions([id, b])
  assert.equal(await h.decryptUint64({euint64: posB[4], contractAddress: ca, userAddress: b}), 0n) // pay
  assert.equal(await h.decryptUint64({euint64: posB[5], contractAddress: ca, userAddress: b}), 5n) // receive
  await assert.rejects(h.decryptUint64({euint64: posB[4], contractAddress: ca, userAddress: a}))
  await assert.rejects(h.decryptUint64({euint64: posB[4], contractAddress: ca, userAddress: outsider}))
  // Fund only the net payer; a request larger than the free balance must cap at free.
  const dep = await enc64(h, ca, a, 25n)
  await z.write.deposit(dep)
  assert.equal(await h.decryptUint64({euint64: await z.read.free([a]), contractAddress: ca, userAddress: a}), 25n)
  const reserve = await enc64(h, ca, a, 1000n)
  await z.write.reserve([id, ...reserve], {account: a})
  assert.equal(await h.decryptUint64({euint64: await z.read.free([a]), contractAddress: ca, userAddress: a}), 0n)
  assert.equal(await h.decryptUint64({euint64: (await z.read.positions([id, a]))[6], contractAddress: ca, userAddress: a}), 25n)
  await assert.rejects(z.write.check([id], {account: b}))
  await z.write.check([id], {account: a})
  const pub = await h.decryptPublicBoolWithSignatures({ebool: (await z.read.rounds([id]))[8]})
  assert.equal(pub.clearValue, true)
  await z.write.finish([id, true, pub.checkSignaturesArgs.decryptionProof], {account: outsider})
  await assert.rejects(z.write.finish([id, true, pub.checkSignaturesArgs.decryptionProof]))
  assert.equal((await z.read.rounds([id]))[1], 5) // Settled
  for (const [who, expected] of [[a, 0n], [b, 5n], [c, 20n]] as const) {
    const free = await h.decryptUint64({euint64: await z.read.free([who]), contractAddress: ca, userAddress: who})
    assert.equal(free, expected)
  }
  assert.equal(await z.read.discharged([id, 2n]), true)
  // ACL isolation of free balances: B cannot decrypt A's free handle.
  await assert.rejects(h.decryptUint64({euint64: await z.read.free([a]), contractAddress: ca, userAddress: b}))
})

it('INDEP-02: three-party shortfall holds reservation, recovers after top-up, and pending round cancels after deadline', async () => {
  const {fhevm, viem} = await network.create()
  const wallets = await viem.getWalletClients()
  const [a, b, c, outsider] = wallets.map((w) => w.account.address)
  const token = await viem.deployContract('FixtureToken')
  const z = await viem.deployContract('GuardedClearing', [token.address])
  const h = fhevm.helpers
  const ca = z.address
  const id = toHex(502, {size: 32})
  await z.write.open([id, [a, b, c]], {account: a})
  const edges = [
    [a, b, 10, hex32('44')],
    [a, c, 15, hex32('55')],
    [b, c, 5, hex32('66')],
  ] as const
  for (const [from, to, value, invoice] of edges) {
    const [ext, proof] = await enc32(h, ca, from, value)
    await z.write.propose([id, to, invoice, ext, proof], {account: from})
  }
  await z.write.approve([id, 0n], {account: b})
  await z.write.approve([id, 1n], {account: c})
  await z.write.approve([id, 2n], {account: c})
  await z.write.freeze([id], {account: a})
  await z.write.aggregate([id, 3n])
  for (const u of [a, b, c]) await z.write.net([id, u])
  // Deposit 20 of 25 required, reserve all 20.
  let dep = await enc64(h, ca, a, 20n)
  await z.write.deposit(dep)
  let res = await enc64(h, ca, a, 10n ** 12n)
  await z.write.reserve([id, ...res], {account: a})
  await z.write.check([id], {account: a})
  let pub = await h.decryptPublicBoolWithSignatures({ebool: (await z.read.rounds([id]))[8]})
  assert.equal(pub.clearValue, false)
  // Pending cannot reserve or check again.
  const extra = await enc64(h, ca, a, 5n)
  await assert.rejects(z.write.reserve([id, ...extra], {account: a}))
  await assert.rejects(z.write.check([id], {account: a}))
  await z.write.finish([id, false, pub.checkSignaturesArgs.decryptionProof])
  assert.equal((await z.read.rounds([id]))[1], 4) // Short
  assert.equal(await z.read.discharged([id, 0n]), false)
  // Top up 5 and reserve it; recheck succeeds without releasing old reservation.
  dep = await enc64(h, ca, a, 5n)
  await z.write.deposit(dep)
  res = await enc64(h, ca, a, 5n)
  await z.write.reserve([id, ...res], {account: a})
  await z.write.check([id], {account: a})
  pub = await h.decryptPublicBoolWithSignatures({ebool: (await z.read.rounds([id]))[8]})
  assert.equal(pub.clearValue, true)
  await z.write.finish([id, true, pub.checkSignaturesArgs.decryptionProof])
  assert.equal((await z.read.rounds([id]))[1], 5)
  assert.equal(await h.decryptUint64({euint64: await z.read.free([b]), contractAddress: ca, userAddress: b}), 5n)
  assert.equal(await h.decryptUint64({euint64: await z.read.free([c]), contractAddress: ca, userAddress: c}), 20n)

  // A fresh round that reaches Pending and then expires can be cancelled by anyone;
  // held funds return once and terminal Pending cancels are rejected.
  const id2 = toHex(503, {size: 32})
  await z.write.open([id2, [a, b]], {account: a})
  // A still has 75 underlying tokens; deposit 10 then reserve 10 for a 4-unit debt.
  const dep2 = await enc64(h, ca, a, 10n)
  await z.write.deposit(dep2)
  const e2 = await enc32(h, ca, a, 4)
  await z.write.propose([id2, b, hex32('77'), ...e2], {account: a})
  await z.write.approve([id2, 0n], {account: b})
  await z.write.freeze([id2], {account: a})
  await z.write.aggregate([id2, 1n])
  await z.write.net([id2, a])
  await z.write.net([id2, b])
  const r2 = await enc64(h, ca, a, 10n)
  await z.write.reserve([id2, ...r2], {account: a})
  await z.write.check([id2], {account: a})
  assert.equal((await z.read.rounds([id2]))[1], 3) // Pending
  const clock = await viem.getTestClient()
  await clock.increaseTime({seconds: 86401})
  await assert.rejects(z.write.finish([id2, false, '0x']))
  assert.equal(await h.decryptUint64({euint64: await z.read.free([a]), contractAddress: ca, userAddress: a}), 0n)
  await z.write.cancel([id2], {account: outsider})
  assert.equal((await z.read.rounds([id2]))[1], 6) // Cancelled
  assert.equal(await h.decryptUint64({euint64: await z.read.free([a]), contractAddress: ca, userAddress: a}), 10n)
  await assert.rejects(z.write.cancel([id2], {account: outsider}))

  // Failed/zero-actual deposits credit exactly what the token reports: A's remaining
  // public balance is 70 tokens (100 - 20 - 5 - 10 = 65? initial 100; deposits 20+5+10=35).
  // Requesting 1000 from the fixture yields actual 0 because remaining token balance is 65.
  const before = await h.decryptUint64({euint64: await z.read.free([a]), contractAddress: ca, userAddress: a})
  const tooMuch = await enc64(h, ca, a, 1000n)
  await z.write.deposit(tooMuch)
  const after = await h.decryptUint64({euint64: await z.read.free([a]), contractAddress: ca, userAddress: a})
  assert.equal(after, before)
  assert.equal(await h.decryptUint64({euint64: await z.read.moved([a]), contractAddress: ca, userAddress: a}), 0n)
})

it('INDEP-03: Phase I ClearZero accepts the same encrypted input across two independently settled rounds; GuardedClearing rejects it permanently', async () => {
  const {fhevm, viem} = await network.create()
  const [a, b] = (await viem.getWalletClients()).map((w) => w.account.address)
  const h = fhevm.helpers

  // Phase I cross-round replay.
  const t1 = await viem.deployContract('FixtureToken')
  const old = await viem.deployContract('ClearZero', [t1.address])
  const id1 = toHex(701, {size: 32})
  const id2 = toHex(702, {size: 32})
  await old.write.open([id1, [a, b]], {account: a})
  await old.write.open([id2, [a, b]], {account: a})
  const shared = await enc32(h, old.address, a, 12)
  await old.write.propose([id1, b, ...shared], {account: a})
  await old.write.propose([id2, b, ...shared], {account: a})
  for (const [id, roundId] of [[id1, id1], [id2, id2]] as const) {
    void id
    await old.write.approve([roundId, 0n], {account: b})
    await old.write.freeze([roundId], {account: a})
    await old.write.aggregate([roundId, 1n])
    await old.write.net([roundId, a])
    await old.write.net([roundId, b])
  }
  // Deposit 24 and reserve 12 per round.
  const d1 = await enc64(h, old.address, a, 24n)
  await old.write.deposit(d1)
  for (const roundId of [id1, id2]) {
    const r = await enc64(h, old.address, a, 12n)
    await old.write.reserve([roundId, ...r], {account: a})
    await old.write.check([roundId], {account: a})
    const pub = await h.decryptPublicBoolWithSignatures({ebool: (await old.read.rounds([roundId]))[8]})
    assert.equal(pub.clearValue, true)
    await old.write.finish([roundId, true, pub.checkSignaturesArgs.decryptionProof])
    assert.equal((await old.read.rounds([roundId]))[1], 5)
  }
  assert.equal(await h.decryptUint64({euint64: await old.read.free([b]), contractAddress: old.address, userAddress: b}), 24n)

  // GuardedClearing rejects the same handle even in a different round after cancellation.
  const t2 = await viem.deployContract('FixtureToken')
  const guarded = await viem.deployContract('GuardedClearing', [t2.address])
  const g1 = toHex(801, {size: 32})
  const g2 = toHex(802, {size: 32})
  await guarded.write.open([g1, [a, b]], {account: a})
  await guarded.write.open([g2, [a, b]], {account: a})
  const gEnc = await enc32(h, guarded.address, a, 12)
  await guarded.write.propose([g1, b, hex32('88'), ...gEnc], {account: a})
  // No duplicate in another round while first is open.
  await assert.rejects(guarded.write.propose([g2, b, hex32('99'), ...gEnc], {account: a}), /DuplicateInput/)
  // After cancellation of the first round, the raw handle is still burned; fresh encryption works.
  // Cancel requires deadline; advance time past both rounds' deadlines first.
  const clock = await viem.getTestClient()
  await clock.increaseTime({seconds: 86401})
  await guarded.write.cancel([g1], {account: a})
  await assert.rejects(guarded.write.propose([g2, b, hex32('99'), ...gEnc], {account: a}), /DuplicateInput/)
  // Round g2 is also past deadline; open a fresh round g3 for fresh encryption.
  const g3 = toHex(803, {size: 32})
  await guarded.write.open([g3, [a, b]], {account: a})
  const fresh = await enc32(h, guarded.address, a, 12)
  await guarded.write.propose([g3, b, hex32('88'), ...fresh], {account: a})
  assert.equal(await guarded.read.invoiceCommitment([g3, 0n]), hex32('88'))
})

it('INDEP-04: GuardedClearing allows the same invoice commitment only within the documented debtor-creditor pair scope', async () => {
  const {fhevm, viem} = await network.create()
  const [a, b, c] = (await viem.getWalletClients()).map((w) => w.account.address)
  const t = await viem.deployContract('FixtureToken')
  const z = await viem.deployContract('GuardedClearing', [t.address])
  const h = fhevm.helpers
  const id = toHex(901, {size: 32})
  await z.write.open([id, [a, b, c]], {account: a})
  const invoice = hex32('ab')
  const e1 = await enc32(h, z.address, a, 7)
  await z.write.propose([id, b, invoice, ...e1], {account: a})
  const e2 = await enc32(h, z.address, a, 7)
  // Same debtor, same invoice commitment, different creditor: accepted (documented pair scoping).
  await z.write.propose([id, c, invoice, ...e2], {account: a})
  assert.equal(await z.read.invoiceCommitment([id, 0n]), invoice)
  assert.equal(await z.read.invoiceCommitment([id, 1n]), invoice)
  // Same pair, second use of same commitment in a second open round: rejected.
  const id2 = toHex(902, {size: 32})
  await z.write.open([id2, [a, b, c]], {account: a})
  const e3 = await enc32(h, z.address, a, 7)
  await assert.rejects(z.write.propose([id2, b, invoice, ...e3], {account: a}), /DuplicateInvoice/)
  // And the duplicate handle path is independent of invoice: same handle, new invoice revoked.
  const e4 = await enc32(h, z.address, a, 8)
  await z.write.propose([id2, c, hex32('cd'), ...e4], {account: a})
  await assert.rejects(z.write.propose([id2, b, hex32('ef'), ...e4], {account: a}), /DuplicateInput/)
})
