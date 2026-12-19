// Antigravity assessment b11a7ad. INDEP-03 demonstrates a historical defect.
import assert from 'node:assert/strict'
import {it} from 'node:test'
import {network} from 'hardhat'
import {toHex} from 'viem'

it('INDEP-05: GuardedClearing accepts and settles a zero-valued encrypted edge (contradicted the historical reference oracle)', async () => {
  const {fhevm, viem} = await network.create()
  const [a, b] = (await viem.getWalletClients()).map((w) => w.account.address)
  const t = await viem.deployContract('FixtureToken')
  const z = await viem.deployContract('GuardedClearing', [t.address])
  const h = fhevm.helpers
  const id = toHex(1001, {size: 32})
  await z.write.open([id, [a, b]], {account: a})
  const zero = await h.encryptUint32({value: 0, contractAddress: z.address, userAddress: a})
  await z.write.propose([id, b, ('0x' + '12'.repeat(32)) as `0x${string}`, zero.externalEuint32, zero.inputProof], {account: a})
  await z.write.approve([id, 0n], {account: b})
  await z.write.freeze([id], {account: a})
  await z.write.aggregate([id, 1n])
  for (const u of [a, b]) await z.write.net([id, u])
  await z.write.check([id], {account: a})
  const pub = await h.decryptPublicBoolWithSignatures({ebool: (await z.read.rounds([id]))[8]})
  assert.equal(pub.clearValue, true)
  await z.write.finish([id, true, pub.checkSignaturesArgs.decryptionProof])
  assert.equal((await z.read.rounds([id]))[1], 5)
  assert.equal(await z.read.discharged([id, 0n]), true)
})
