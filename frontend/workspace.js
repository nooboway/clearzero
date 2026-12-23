// ClearZero clearing workspace — wallet-authorized operations on BNB Smart Chain testnet 97.
// All state-changing calls keep the original guards: guarded deployment allowlist, deadline checks,
// invoice commitment checks, simulate-before-sign, receipt confirmation before reporting success.
import { guarded, requireGuarded, onboard, deadlineGate, reviewInvoice } from './guard.mjs';
import { shared, prepare, bounded } from './parameters.mjs';
import short from '../evidence/phase3/short.json';

// viem and the contract ABI are loaded on demand — only when the visitor reads a round, connects a wallet
// or submits an action. The workspace shell, area guidance and encryption preparation button render with
// no blockchain client loaded at all.
let chainPromise;
let C;
async function loadChain() {
  if (chainPromise) return chainPromise;
  chainPromise = import('./chain.js').then((chain) => {
    C = { v: chain, c: chain.c, abi: chain.abi, bscTestnet: chain.bscTestnet };
    return C;
  }).catch((error) => { chainPromise = undefined; throw error; });
  return chainPromise;
}

const $ = (s) => document.querySelector(s);
const qs = new URLSearchParams(location.search);
const tide = qs.get('asset') === 'tidepool';
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------------------------------------------------------------- deployment binding
const mode = tide ? 'tidepool' : 'official';
const z = guarded[mode].vault;
const t = guarded[mode].asset;
const unit = tide ? 'ctUSDC' : 'cUSDCMock';
requireGuarded(mode, z, t);

$('#selected').textContent = tide ? 'Experimental / Tidepool ctUSDC (unsupported wrapper dependency pairing)' : 'Official cUSDCMock';
$('#addresses').textContent = 'Vault ' + z + ' / Settlement asset ' + t;
$('#source').href = 'https://repo.sourcify.dev/97/' + z;
$('#roundId').value = tide ? short.id : '0x32722aa5d78bf41438d102075dd00cac554786de0ad27c11f782f40409748e3b';
for (const el of document.querySelectorAll('[data-tidepool]')) el.hidden = !tide;

// ---------------------------------------------------------------- wallet states
let account;
let w;
let f;
const topState = $('#walletState');
const sideState = $('#walletSummary');
function wallet(text, state = 'idle') {
  topState.textContent = text;
  topState.dataset.state = state;
  sideState.textContent = text;
}
const shortAddress = (a) => a.slice(0, 6) + '…' + a.slice(-4);
$('#connect').onclick = () => connect().catch((e) => message(e.code === 4001 ? 'Request declined in wallet. Reconnect when ready.' : (e.shortMessage || e.message), 'err'));
$('#connectWallet').onclick = () => connect().catch((e) => message(e.code === 4001 ? 'Request declined in wallet. Reconnect when ready.' : (e.shortMessage || e.message), 'err'));
async function connect() {
  if (!window.ethereum) {
    wallet('Wallet unavailable · open this page in a browser with an EVM wallet', 'err');
    throw Error('Open this workspace in a browser with an EVM wallet.');
  }
  wallet('Loading the chain client and checking wallet…', 'warn');
  let chain;
  try { chain = await loadChain(); } catch { wallet('Could not load the chain client · check connectivity and retry', 'err'); throw Error('Could not load the wallet/chain client. Check connectivity and retry.'); }
  const { v, c, bscTestnet } = chain;
  wallet('Checking wallet and network…', 'warn');
  try {
    await onboard(window.ethereum);
  } catch (e) {
    wallet('Not connected · switch to BSC Testnet 97 to continue', 'warn');
    throw e;
  }
  [account] = await window.ethereum.request({ method: 'eth_requestAccounts' });
  const chainId = await window.ethereum.request({ method: 'eth_chainId' });
  if (BigInt(chainId) !== 97n) {
    wallet('Wrong network · switch to BSC Testnet 97 and reconnect', 'warn');
    throw Error('Wrong network. Switch to BSC Testnet 97 and retry.');
  }
  w = v.createWalletClient({ account, chain: bscTestnet, transport: v.custom(window.ethereum) });
  $('#connect').textContent = shortAddress(account);
  $('#connectWallet').textContent = shortAddress(account);
  let gas = 0n;
  try { gas = await c.getBalance({ address: account }); } catch { /* RPC read is advisory */ }
  if (gas < 500000000000000n) wallet('Connected · low test gas (' + v.formatUnits(gas, 18) + ' tBNB) · top up before writing', 'warn');
  else wallet('Connected · ' + shortAddress(account) + ' · BSC Testnet 97', 'ok');
}
function disconnectWallet(reason) {
  account = undefined;
  w = undefined;
  $('#connect').textContent = 'Connect wallet';
  $('#connectWallet').textContent = 'Connect wallet';
  wallet(reason, 'warn');
}
window.ethereum?.on?.('chainChanged', (id) => disconnectWallet(BigInt(id) === 97n ? 'Network changed back to 97. Reconnect before signing.' : 'Wrong network — switch to BSC Testnet 97, then reconnect.'));
window.ethereum?.on?.('accountsChanged', () => disconnectWallet('Wallet account changed. Reconnect before signing.'));

// ---------------------------------------------------------------- encryption preparation (lazy)
const state = $('#parameters');
const notify = (s) => { state.textContent = s; };
const runtimeStats = {};
const resume = {}; // Temporary public ranges only. Never persisted or trusted.
const engine = shared(async () => {
  const start = performance.now();
  if (qs.get('wasm') !== 'external') {
    for (const href of document.querySelector('meta[name="fhe-modules"]')?.content.split(',') ?? []) {
      if (document.querySelector('link[href="' + href + '"]')) continue;
      const link = document.createElement('link');
      link.rel = 'modulepreload';
      link.href = href;
      document.head.append(link);
    }
  }
  const runtime = await bounded(import('./crypto.js'), 120000, 'SDK import');
  runtimeStats.importMs = Math.round(performance.now() - start);
  runtime.setFhevmRuntimeConfig({ singleThread: true, ...(qs.get('wasm') === 'external' ? { locateFile: (name) => new URL('/' + name, location.origin) } : {}) });
  const init = performance.now();
  await bounded(runtime.initFhevmRuntime(), 300000, 'WASM initialization');
  runtimeStats.initMs = Math.round(performance.now() - init);
  return runtime;
});
async function manifest(signal) {
  const res = await fetch('/fhe-manifest.json', { cache: 'no-store', signal: AbortSignal.any([signal, AbortSignal.timeout(45000)]) });
  if (!res.ok) throw Error('Manifest unavailable. Retry.');
  return res.json();
}
const makeClient = ({ createFhevmClient, chain, sepolia }, fheEncryptionKey) => createFhevmClient({
  chain,
  publicClient: C.c,
  options: { fheEncryptionKey, keyVerification: { chain: sepolia, client: C.v.sepoliaClient() } },
});
let readyUntil = 0;
let inFlight;
function invalidate() { f = undefined; readyUntil = 0; }
async function sdk() {
  if (f && Date.now() < readyUntil) return f;
  if (inFlight) return inFlight;
  $('#prime').disabled = true;
  $('#stop').hidden = false;
  delete state.dataset.metrics;
  const started = Date.now();
  const timer = setInterval(() => { $('#elapsed').textContent = Math.floor((Date.now() - started) / 1000) + 's elapsed · public downloads can take several minutes on slow links.'; }, 1000);
  inFlight = loadChain().then(() => prepare({
    resume, engine, makeClient, notify, manifest,
    store: async () => caches.open('clearzero-public-v1'),
  })).then(({ client, source, saved, timings }) => {
    state.dataset.metrics = JSON.stringify({ source, saved, ...runtimeStats, ...timings });
    readyUntil = Date.now() + 300000;
    f = client;
    return client;
  }).catch((error) => {
    invalidate();
    notify((error.message || 'Preparation failed').slice(0, 165) + ' / Check connectivity. Retry here to resume public downloads. Reload if the engine failed.');
    throw error;
  }).finally(() => {
    clearInterval(timer);
    document.querySelector('#elapsed').textContent = '';
    inFlight = undefined;
    $('#stop').hidden = true;
    $('#prime').disabled = false;
    $('#prime').textContent = f ? 'Refresh and verify' : 'Retry preparation';
  });
  return inFlight;
}
$('#stop').onclick = () => { if (confirm('Stop by reloading this page? Unsaved edits and disposable trial wallets will be lost. This cannot cancel a submitted transaction.')) location.reload(); };
$('#prime').onclick = () => { invalidate(); sdk().catch(() => {}); };

async function encrypted(params) {
  const client = await sdk();
  const begin = performance.now();
  notify('Encrypting locally · generating input proof');
  let relayer;
  try {
    const result = await bounded(client.encryptValue({
      ...params,
      options: {
        signal: AbortSignal.timeout(90000),
        onProgress: () => { relayer ??= performance.now(); notify('Requesting Zama input proof'); },
      },
    }), 95000, 'Input proof');
    state.dataset.proof = JSON.stringify({ totalMs: Math.round(performance.now() - begin), firstProgressMs: relayer ? Math.round(relayer - begin) : null });
    notify('Input proof received');
    return result;
  } catch (error) {
    invalidate();
    notify('Input proof failed. Refresh parameters and retry before signing.');
    throw error;
  }
}

// ---------------------------------------------------------------- operations
const actions = {
  ...(tide ? {
    allowWrap: 'Approve the exact test USDC amount for the Tidepool wrapper. This is public.',
    wrap: 'Wrap approved Tidepool test USDC into ctUSDC. Then authorize the vault and deposit.',
  } : {}),
  balance: 'Sign a one-day permit to decrypt your available vault balance.',
  operator: 'Authorize this vault for one hour.',
  deposit: 'Enter the amount to deposit after authorizing the vault.',
  withdraw: 'Enter an amount from your available free balance. Held funds are excluded.',
  open: 'Round ID followed by 2–5 addresses including yours, separated by spaces.',
  propose: 'Round ID, creditor address and agreed 0x-prefixed 32-byte invoice commitment, then enter the encrypted amount.',
  inspect: 'Round ID and obligation index to decrypt before approving.',
  approve: 'Round ID, obligation index and agreed invoice commitment. Inspect the amount first.',
  freeze: 'Round ID. Requires all approvals.',
  aggregate: 'Round ID and number of edges to process.',
  net: 'Round ID and participant address. Repeat for each participant.',
  reserve: 'Round ID, then enter the amount to lock from your available funds.',
  check: 'Round ID. Publishes the feasibility bit.',
  finish: 'Round ID. Retrieve and verify a signed feasibility proof and submit it to the round.',
  reconcile: 'Round ID. Decrypt your incoming, outgoing, payable and receivable amounts.',
  routes: 'Read-only Tidepool catalog for a short round. No transfer or confidential NEAR order.',
  cancel: 'Round ID. Releases held funds after the 24-hour deadline.',
};
const roles = {
  Owner: ['open', 'freeze', 'check'],
  Participant: ['balance', 'allowWrap', 'wrap', 'operator', 'deposit', 'withdraw', 'propose', 'inspect', 'approve', 'reserve', 'reconcile'],
  Relay: ['aggregate', 'net', 'finish', 'cancel'],
  Preview: ['routes'],
};
const pretty = { allowWrap: 'Approve test USDC', operator: 'Authorize vault', routes: 'Check catalog only', approve: 'Review and approve' };
for (const [role, ops] of Object.entries(roles)) {
  const group = document.createElement('optgroup');
  group.label = role;
  for (const name of ops.filter((n) => n in actions)) group.append(new Option(pretty[name] || name, name));
  $('#action').append(group);
}
$('#action').value = 'balance';
const out = $('#out');
function message(text, stateName = 'idle') {
  out.textContent = text;
  out.dataset.state = stateName;
}
const extraOnly = ['operator', 'balance', 'deposit', 'withdraw', 'wrap', 'allowWrap'];
const amountOps = ['propose', 'reserve', 'withdraw', 'deposit', 'wrap', 'allowWrap'];
$('#action').onchange = () => {
  const n = $('#action').value;
  const noRound = extraOnly.includes(n);
  $('#help').textContent = actions[n] + (noRound ? '' : ' Round identifiers are 32-byte hex values.');
  $('#extra').hidden = noRound;
  $('#amount').hidden = !amountOps.includes(n);
  $('#extra').value = noRound ? '' : $('#roundId').value.trim() + ' ';
  message('');
};
$('#action').onchange();

// Area buttons select the operation in the action panel and bring it into view.
for (const btn of document.querySelectorAll('.ws-action[data-op]')) {
  btn.addEventListener('click', () => {
    const op = btn.dataset.op;
    $('#action').value = op;
    $('#action').onchange();
    const panel = $('#action-panel');
    const target = !$('#extra').hidden ? $('#extra') : !$('#amount').hidden ? $('#amount') : $('#submit');
    panel.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
    setTimeout(() => target.focus({ preventScroll: true }), reduceMotion ? 0 : 320);
  });
}

// ---------------------------------------------------------------- transaction status
$('#action-form').onsubmit = async (e) => {
  e.preventDefault();
  const controls = [...document.querySelectorAll('#action-form input, #action-form select, #submit, #connect, #connectWallet')];
  controls.forEach((el) => (el.disabled = true));
  try {
    await connect();
    if ((await w.getChainId()) !== 97) throw Error('Switch to BSC testnet');
    const { v, c, abi } = await loadChain();
    const { parseAbi, parseUnits, formatUnits, isAddress, zeroHash } = v;
    const op = $('#action').value;
    const [id, ...rest] = $('#extra').value.trim().split(/[ ,]+/);
    if (!$('#extra').hidden && !/^0x[0-9a-f]{64}$/i.test(id)) throw Error('Use a 32-byte hex round ID');
    message('Reading round and simulating the operation…', 'pending');
    const read = (functionName, args) => c.readContract({ address: z, abi, functionName, args });

    requireGuarded(mode, z, await read('asset', []));
    if (!$('#extra').hidden) {
      if (id.toLowerCase() !== $('#roundId').value.trim().toLowerCase()) throw Error('Round mismatch. Select the same ID above and in the action.');
      if (op !== 'open') deadlineGate(op, await read('rounds', [id]), (await c.getBlock()).timestamp);
    }
    if (op === 'routes') {
      const [round, position] = await Promise.all([read('rounds', [id]), read('positions', [id, account])]);
      if (!position[0] || round[1] !== 4) throw Error('Select a short round you participate in.');
      const get = async (path) => {
        const response = await fetch('https://www.usetidepool.tech/v0/' + path, { credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(12000) });
        if (!response.ok) throw Error('Tidepool discovery unavailable');
        return response.json();
      };
      const [tee, tokens] = await Promise.all([get('confidential'), get('tokens')]);
      if (!tee.enabled || tee.outlayerContract !== 'outlayer.testnet' || !tee.modes.includes('basic')) throw Error('Confidential test service unavailable');
      const bsc = tokens.filter((token) => token.blockchain === 'bsc' && token.decimals === 6);
      const compatible = bsc.some((token) => token.contractAddress?.toLowerCase() === (tide ? short.token.toLowerCase() : '0xf468c93b4f9c5fc72698d0674b7c5c61ced124dc'));
      return message(compatible ? 'Asset listed in Tidepool sandbox. Discovery only. No payment initiated.' : 'No matching route for ' + unit + '. No payment initiated.', compatible ? 'ok' : 'idle');
    }
    let args = [id];
    if (['balance', 'inspect', 'approve', 'reconcile'].includes(op)) {
      const edge = ['inspect', 'approve'].includes(op) ? await read('obligations', [id, BigInt(rest[0])]) : null;
      const handles = op === 'balance'
        ? [await read('free', [account])]
        : edge ? [edge[2]] : (await read('positions', [id, account])).slice(2, 6);
      if (handles.includes(zeroHash)) return message('No initialized record for this wallet.', 'idle');
      const client = await sdk();
      const transportKeyPair = await client.generateTransportKeyPair();
      message('Awaiting wallet signature for a one-day decryption permit…', 'signing');
      const signedPermit = await client.signLegacyDecryptionPermit({
        contractAddresses: [z],
        startTimestamp: Number((await c.getBlock()).timestamp) - 180,
        durationSeconds: 86400,
        signerAddress: account,
        signer: { signTypedData: (data) => w.signTypedData({ ...data, account }) },
        transportKeyPair,
      });
      message('Decrypting authorized values…', 'pending');
      const values = await bounded(client.decryptValues({ contractAddress: z, encryptedValues: handles, transportKeyPair, signedPermit }), 90000, 'Authorized decryption');
      const amount = values.map((v) => formatUnits(BigInt(v.value ?? v), 6)).join(' / ');
      if (!edge) return message(amount + ' ' + unit, 'ok');
      const invoice = await read('invoiceCommitment', [id, BigInt(rest[0])]);
      if (op === 'inspect') return message('Debtor ' + edge[0] + ' → creditor ' + edge[1] + '\nInvoice ' + invoice + '\n' + amount + ' ' + unit, 'ok');
      const review = reviewInvoice(edge, invoice, rest[1], account, amount, unit);
      if (!confirm('Approve obligation ' + rest[0] + ' in ' + id + '?\n' + review + '\nCancel rejects locally without signing.')) return message('Rejected locally. No transaction sent.', 'idle');
    }
    if (!$('#amount').hidden) {
      const raw = $('#amount').value;
      if (!/^\d+(\.\d{1,6})?$/.test(raw)) throw Error('Enter a positive amount with up to six decimal places');
      const value = parseUnits(raw, 6);
      if (!value && op !== 'propose') throw Error('Amount cannot be zero');
      if (tide && ['allowWrap', 'wrap'].includes(op)) {
        const underlying = '0x38d81431B9f76d9699AF7517040D5221D9dEA252';
        const wrapperAbi = parseAbi(['function underlying() view returns (address)', 'function wrap(address,uint256)']);
        const tokenAbi = parseAbi(['function approve(address,uint256) returns (bool)', 'function balanceOf(address) view returns (uint256)']);
        const balance = (who) => c.readContract({ address: underlying, abi: tokenAbi, functionName: 'balanceOf', args: [who] });
        if (await c.readContract({ address: t, abi: wrapperAbi, functionName: 'underlying' }) !== underlying || value > await balance(account)) throw Error('Check Tidepool asset and available balance.');
        const call = op === 'wrap' ? { address: t, abi: wrapperAbi, functionName: 'wrap', args: [account, value] } : { address: underlying, abi: tokenAbi, functionName: 'approve', args: [t, value] };
        const { request } = await c.simulateContract({ ...call, account });
        if (await w.getChainId() !== 97) throw Error('Reconnect on BSC testnet.');
        message('Awaiting wallet signature…', 'signing');
        const hash = await w.writeContract(request);
        message('Transaction submitted · pending confirmation\n' + hash, 'pending');
        const r = await c.waitForTransactionReceipt({ hash });
        return message((r.status === 'success' ? 'Confirmed in block ' + r.blockNumber : 'Transaction failed on chain') + ' · ' + hash + ' · Public test USDC remaining ' + formatUnits(await balance(account), 6), r.status === 'success' ? 'ok' : 'err');
      }
      if (op === 'propose' && (!isAddress(rest[0]) || !/^0x[0-9a-f]{64}$/i.test(rest[1]) || value > 0xffffffffn)) throw Error('Check creditor, salted commitment and uint32 amount.');
      const input = await encrypted({ contractAddress: z, userAddress: account, value: { type: op === 'propose' ? 'euint32' : 'euint64', value } });
      args = [
        ...(op === 'propose' ? [id, rest[0], rest[1]] : op === 'reserve' ? [id] : []),
        input.encryptedValue,
        input.inputProof,
      ];
    }
    if (op === 'open') args = [id, rest];
    if (op === 'approve' && (await read('invoiceCommitment', [id, BigInt(rest[0])])) !== rest[1]?.toLowerCase()) throw Error('Invoice commitment mismatch');
    if (op === 'approve' || op === 'aggregate') args = [id, BigInt(rest[0])];
    if (op === 'net') args = [id, rest[0]];
    if (op === 'finish') {
      const r = await read('rounds', [id]);
      if (r[1] !== 3) throw Error('Round is not pending');
      const { checkSignaturesArgs: p } = await bounded((await sdk()).decryptPublicValuesWithSignatures({ encryptedValues: [r[8]] }), 90000, 'Feasibility proof');
      args = [id, BigInt(p.abiEncodedCleartexts) === 1n, p.decryptionProof];
    }
    const call = op === 'operator'
      ? { abi: parseAbi(['function setOperator(address,uint48)']), address: t, functionName: 'setOperator', args: [z, Number((await c.getBlock()).timestamp) + 3600] }
      : { abi, address: z, functionName: op, args };
    const { request } = await c.simulateContract({ ...call, account });
    if (!$('#extra').hidden && op !== 'open') deadlineGate(op, await read('rounds', [id]), (await c.getBlock()).timestamp);
    if (await w.getChainId() !== 97) throw Error('Reconnect on BSC testnet.');
    message('Awaiting wallet signature…', 'signing');
    const hash = await w.writeContract(request);
    message('Transaction submitted · pending confirmation\n' + hash, 'pending');
    const receipt = await c.waitForTransactionReceipt({ hash, timeout: 90000 });
    if (!$('#extra').hidden) await refreshFunding();
    message((receipt.status === 'success' ? 'Confirmed in block ' + receipt.blockNumber : 'Transaction failed on chain') + ' · ' + hash + ' · Decrypt your balance to confirm any movement.', receipt.status === 'success' ? 'ok' : 'err');
  } catch (e) {
    message(e.code === 4001 ? 'Request declined in wallet. No transaction was sent. Reconnect when ready.' : (e.shortMessage || e.message).slice(0, 180) + ' · Check chain 97 RPC and wallet, then retry.', 'err');
  } finally {
    controls.forEach((el) => (el.disabled = false));
  }
};

$('#prepare').onclick = async () => {
  $('#prepare').disabled = true;
  $('#trace').textContent = 'Preparing local test wallets…';
  try { const { c, abi } = await loadChain(); await (await import('./trial.js')).prepare({ sdk, c, z, t, abi }); }
  catch (e) { $('#trace').textContent = (e.shortMessage || e.message).slice(0, 250); $('#prepare').disabled = false; }
};

// ---------------------------------------------------------------- selected round
let sequence = 0;
async function refreshFunding() {
  const status = $('#fundingStatus');
  const chip = $('#roundStage');
  const id = $('#roundId').value.trim();
  const seq = ++sequence;
  try {
    if (!/^0x[a-fA-F0-9]{64}$/.test(id)) throw Error('Enter a 32-byte round ID.');
    status.textContent = 'Loading the read-only chain client…';
    const { c, abi } = await loadChain();
    if (seq !== sequence) return;
    status.textContent = 'Querying BSC testnet…';
    const block = await c.getBlock();
    const read = (functionName, args) => c.readContract({ address: z, abi, functionName, args, blockNumber: block.number });
    const [network, asset, r] = await Promise.all([c.getChainId(), read('asset', []), read('rounds', [id])]);
    if (network !== 97) throw Error('RPC network mismatch');
    requireGuarded(mode, z, asset);
    if (seq !== sequence) return;
    const expired = block.timestamp >= r[2] && r[1] > 0 && r[1] < 5;
    $('#next').textContent = expired ? 'Cancel the expired round to release reservations.' : [
      'Connect a chain 97 wallet and create a round with your counterparties.',
      'Debtors propose encrypted invoices. Creditors review and approve each invoice before freezing.',
      'Aggregate the frozen invoices, then calculate each member’s net position.',
      'Check feasibility and submit the verified result. Wait for the receipt before retrying.',
      'Debtors deposit and reserve the missing liquidity, then check feasibility again.',
      'Settled. Participants can decrypt their own balances. To start a new round, connect a wallet and choose Open a round.',
      'Cancelled. Select a different round or create a new one.',
    ][r[1]];
    const stage = ['Missing', 'Open', 'Frozen', 'Checking', 'Underfunded', 'Settled', 'Cancelled'][r[1]] || 'Unknown';
    const chipStage = r[1] === 4 ? 'short' : r[1] === 5 ? 'settled' : r[1] === 6 ? 'cancelled' : (r[1] === 1 || r[1] === 2 || r[1] === 3) ? 'ok' : 'pending';
    chip.textContent = expired ? 'Expired · open' : stage;
    chip.dataset.stage = expired ? 'cancelled' : chipStage;
    $('#roundStageValue').textContent = stage;
    $('#roundApprovals').textContent = r[1] ? r[4] + ' / ' + r[3] + ' obligations' : '—';
    $('#roundDeadline').textContent = r[1] ? new Date(Number(r[2]) * 1000).toISOString().slice(0, 16).replace('T', ' ') + ' UTC' : '—';
    $('#roundVersion').textContent = r[1] ? 'v' + r[7] : '—';
    status.textContent = 'Block ' + block.number + ' / ' + unit + ' / ' + stage + (r[1] ? ' / ' + r[4] + '/' + r[3] + ' approvals / version ' + r[7] + ' / deadline ' + new Date(Number(r[2]) * 1000).toUTCString() : '') + (expired ? ' / Expired. Cancel to release reservations.' : '');
  } catch {
    if (seq !== sequence) return;
    chip.textContent = 'Round not found';
    chip.dataset.stage = 'pending';
    $('#roundStageValue').textContent = '—';
    $('#roundApprovals').textContent = '—';
    $('#roundDeadline').textContent = '—';
    $('#roundVersion').textContent = '—';
    $('#next').textContent = '';
    status.textContent = 'Cannot verify round. Check the ID and chain 97 RPC, then retry.';
  }
}
$('#roundId').oninput = () => {
  sequence++;
  $('#next').textContent = '';
  $('#fundingStatus').textContent = 'Selection changed. Read this round.';
  $('#action').onchange();
};
$('#refreshFunding').onclick = refreshFunding;
// The initial view is wallet-free and client-free. Reading a round is one explicit, read-only action;
// no viem chunk, RPC request or FHE material is fetched until the visitor asks for it.
$('#fundingStatus').textContent = 'Not read yet. Choose Read round to query the public BSC Testnet RPC — no wallet needed.';
$('#roundStage').textContent = 'Round not read';
$('#roundStage').dataset.stage = 'pending';

// ---------------------------------------------------------------- area navigation highlight
const navLinks = [...document.querySelectorAll('.ws-nav a')];
const sections = navLinks.map((a) => document.querySelector(a.getAttribute('href'))).filter(Boolean);
function markCurrent() {
  let current = sections[0];
  for (const s of sections) if (s.getBoundingClientRect().top <= 140) current = s;
  for (const a of navLinks) a.classList.toggle('is-current', a.getAttribute('href') === '#' + current.id);
}
window.addEventListener('scroll', markCurrent, { passive: true });
markCurrent();
