import {product} from './product.js'
import {requireGuarded,onboard,deadlineGate,reviewInvoice} from './guard.mjs'

import {
  createWalletClient,
  createPublicClient,
  http,
  custom,
  parseAbi,
  parseUnits,
  formatUnits,
  isAddress,
  zeroHash,
} from 'viem';
import { bscTestnet } from 'viem/chains';
import { abi } from '../artifacts/contracts/GuardedClearing.sol/GuardedClearing.json';

const $ = (s) => document.querySelector(s);
import rounds from '../evidence/benchmarks.json';
const names = ['Circular', 'Residual', 'Shortfall', 'Recovery', 'Five parties'];
const rows = [
  [100, 100, 100],
  [100, 90, 80],
  [100, 90, 80],
  [100, 90, 80],
  [100, 95, 90, 85, 80],
];
const notes = [
  'All liabilities cancel. No liquidity changes hands.',
  'A pays 20. B and C receive 10 each.',
  'A reserved 12 of 20 required. All obligations remained open.',
  'A reserved another 8 in the same round. The new proof released settlement.',
  'A pays 20. Four recipients receive 5 each.',
];
function show(i) {
  const r = rounds[i],
    v = rows[i],
    n = v.length,
    gross = v.reduce((a, b) => a + b);
  document.querySelectorAll('#archive nav button').forEach((b, j) => b.classList.toggle('active', i === j));
  $('#name').textContent = names[i];
  $('#status').textContent = r.ok ? 'Settled' : 'Withheld';
  $('#explain').textContent = notes[i];
  $('#headline').textContent =
    (r.ok ? gross + ' cleared' : '270 withheld') + ' · ' + (i && r.ok ? 20 : 0) + ' transferred';
  $('#summary').textContent = r.ok
    ? ((1 - (i ? 20 : 0) / gross) * 100).toFixed(1) + '% less payer liquidity vs. gross funding'
    : '8 cUSDCMock funding gap';
  $('#archive tbody').innerHTML = v
    .map((out, j) => {
      const inc = v[(j + n - 1) % n];
      return (
        '<tr><td>Institution ' +
        'ABCDE'[j] +
        '</td><td>' +
        inc +
        '</td><td>' +
        out +
        '</td><td>' +
        (inc > out ? '+' : '') +
        (inc - out) +
        '</td></tr>'
      );
    })
    .join('');
  const pts = v.map((_, j) => [
    210 + 140 * Math.sin((j * 2 * Math.PI) / n),
    155 - 112 * Math.cos((j * 2 * Math.PI) / n),
  ]);
  $('#graph').innerHTML =
    '<svg viewBox="0 0 420 310" aria-label="Directed obligations"><defs><marker id="tip" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0 0L8 4L0 8Z" fill="#bde594"/></marker></defs>' +
    pts
      .map(([x, y], j) => {
        const [a, b] = pts[(j + 1) % n],
          m = (a + x) / 2,
          l = (y + b) / 2,
          d = Math.hypot(a - x, b - y);
        return `<path d="M${x} ${y} L${a - (30 * (a - x)) / d} ${b - (30 * (b - y)) / d}" stroke="#bde594" stroke-width="2" marker-end="url(#tip)"/><rect x="${m - 21}" y="${l - 14}" width="42" height="28" fill="#103e34"/><text x="${m}" y="${l + 6}" fill="white" text-anchor="middle">${v[j]}</text>`;
      })
      .join('') +
    pts
      .map(
        ([x, y], j) =>
          `<circle cx="${x}" cy="${y}" r="24" fill="#d7f4ad"/><text x="${x}" y="${y + 6}" text-anchor="middle" font-weight="650">${'ABCDE'[j]}</text>`,
      )
      .join('') +
    '</svg>';
  $('#proof').innerHTML =
    '<a target="_blank" rel="noopener" href="https://testnet.bscscan.com/tx/' +
    r.hash +
    '">Block ' +
    r.block +
    ' · View receipt ↗</a>';
  $('#metrics').textContent =
    r.transactions + ' transactions · ' + r.gas.toLocaleString() + ' gas · ' + r.ms / 1000 + 's proof retrieval';
}
names.forEach((n, i) => {
  let b = document.createElement('button');
  b.textContent = '0' + (i + 1) + '  ' + n;
  b.onclick = () => show(i);
  $('#archive nav').append(b);
});
show(1);
import tideVault from '../evidence/phase3/vault.json';
import tideWrapper from '../evidence/phase3/wrapper.json';
import short from '../evidence/phase3/short.json';
const tide=new URLSearchParams(location.search).get('asset')==='tidepool';
if(tide){
 $('#trial').hidden=true;
 $('#workspace').textContent='Phase III · Tidepool ctUSDC';

}
const z = tide?tideVault.address:'0xf6DE803c23E7fFc563dcA42Bf389CF573a6758CD',
  t = tide?tideWrapper.address:'0xbD875FBC6048461f703691793049Da082CeF9e78';

const mode=tide?'tidepool':'official'
const unit=tide?'ctUSDC':'cUSDCMock'
requireGuarded(mode,z,t)
$('#selected').textContent=tide?'Experimental · Tidepool ctUSDC (unsupported wrapper dependency pairing)':'Phase II · official cUSDCMock'
$('#addresses').textContent='Vault '+z+' · Settlement asset '+t
$('#source').href='https://repo.sourcify.dev/97/'+z
$('#roundId').value=tide?short.id:'0x32722aa5d78bf41438d102075dd00cac554786de0ad27c11f782f40409748e3b'
const c = createPublicClient({ chain: bscTestnet, transport: http('https://bsc-testnet-rpc.publicnode.com') });
const message = (x) => ($('#out').textContent = x);
let account, w, f;
async function connect() {
  if (!window.ethereum) throw Error('Open this demo in a browser with an EVM wallet.');
  await onboard(window.ethereum);
  [account] = await ethereum.request({ method: 'eth_requestAccounts' });
  w = createWalletClient({ account, chain: bscTestnet, transport: custom(ethereum) });
  $('#walletState').textContent = 'Wallet connected · chain 97';
  $('#connect').textContent = account.slice(0, 6) + '…' + account.slice(-4);
}
$('#connect').onclick = () => connect().catch((e) => message(e.code===4001?'Request rejected. Reconnect when ready.':e.message));
window.ethereum?.on?.('chainChanged',()=>{account=w=undefined;$('#walletState').textContent='Wallet disconnected';$('#connect').textContent='Connect wallet';message('Network changed. Reconnect before signing.')});
window.ethereum?.on?.('accountsChanged', () => location.reload());
import {shared,prepare,bounded} from './parameters.mjs'
const state=document.querySelector('#parameters')
const notify=s=>{state.textContent=s}
const runtimeStats={}
const resume={} // Temporary public ranges only. Never persisted or trusted.
const engine=shared(async()=>{
 const start=performance.now()
 // Fetch only the two pinned single-thread modules once the user requests encryption.
 if(new URLSearchParams(location.search).get('wasm')!=='external'){
 for(const href of document.querySelector('meta[name="fhe-modules"]')?.content.split(',')??[]){
 if(document.querySelector('link[href="'+href+'"]'))continue
 const link=document.createElement('link')
 link.rel='modulepreload'
 link.href=href
 document.head.append(link)
 }
 }
 const runtime=await bounded(import('./crypto.js'),120000,'SDK import')
 runtimeStats.importMs=Math.round(performance.now()-start)
 runtime.setFhevmRuntimeConfig({singleThread:true,...new URLSearchParams(location.search).get('wasm')==='external'?{locateFile:name=>new URL('/'+name,location.origin)}:{}})
 const init=performance.now()
 await bounded(runtime.initFhevmRuntime(),300000,'WASM initialization')
 runtimeStats.initMs=Math.round(performance.now()-init)
 return runtime
})
async function manifest(signal){
 const res=await fetch('/fhe-manifest.json',{cache:'no-store',signal:AbortSignal.any([signal,AbortSignal.timeout(45000)])})
 if(!res.ok)throw Error('Manifest unavailable. Retry.')
 return res.json()
}
const makeClient=({createFhevmClient,chain,sepolia},fheEncryptionKey)=>createFhevmClient({
 chain,publicClient:c,options:{fheEncryptionKey,keyVerification:{chain:sepolia,client:createPublicClient({transport:http('https://ethereum-sepolia-rpc.publicnode.com',{timeout:12000,retryCount:1})})}}
})
let readyUntil=0,inFlight
function invalidate(){f=undefined;readyUntil=0}
async function sdk(){
 if(f&&Date.now()<readyUntil)return f
 if(inFlight)return inFlight
 $('#prime').disabled=true;$('#stop').hidden=false
 delete state.dataset.metrics
 const started=Date.now()
 const timer=setInterval(()=>{$('#elapsed').textContent=Math.floor((Date.now()-started)/1000)+'s elapsed · public downloads can take several minutes on slow links.'},1000)
 inFlight=prepare({resume,engine,makeClient,notify,manifest,store:async()=>caches.open('clearzero-public-v1')}).then(({client,source,saved,timings})=>{
 state.dataset.metrics=JSON.stringify({source,saved,...runtimeStats,...timings})
 readyUntil=Date.now()+300000
 f=client
 return client
 }).catch(error=>{
 invalidate()
 notify((error.message||'Preparation failed').slice(0,165)+' · Check connectivity. Retry here to resume public downloads. Reload if the engine failed.')
 throw error
 }).finally(()=>{clearInterval(timer);document.querySelector('#elapsed').textContent='';inFlight=undefined;$('#stop').hidden=true;$('#prime').disabled=false;$('#prime').textContent=f?'Refresh and verify':'Retry preparation'})
 return inFlight
}
$('#stop').onclick=()=>{if(confirm('Stop by reloading this page? Unsaved edits and disposable trial wallets will be lost. This cannot cancel a submitted transaction.'))location.reload()}
$('#startLive').onclick=event=>{
 if(event.isTrusted&&event.button===0&&!event.ctrlKey&&!event.metaKey&&!event.altKey&&!event.shiftKey){
  sdk().catch(()=>{}) // Preparation errors are displayed in the engine panel.
 }
}
$('#prime').onclick=()=>{invalidate();sdk().catch(()=>{})}
async function encrypted(params){
 const client=await sdk()
 const begin=performance.now()
 notify('Encrypting locally · generating input proof')
 let relayer
 try{
 const result=await bounded(client.encryptValue({...params,options:{signal:AbortSignal.timeout(90000),onProgress:()=>{
 relayer??=performance.now()
 notify('Requesting Zama input proof')
 }}}),95000,'Input proof')
 state.dataset.proof=JSON.stringify({totalMs:Math.round(performance.now()-begin),firstProgressMs:relayer?Math.round(relayer-begin):null})
 notify('Input proof received')
 return result
 }catch(error){invalidate();notify('Input proof failed. Refresh parameters and retry before signing.');throw error}
}
const actions = {
  ...(tide ? {
    allowWrap: 'Approve the exact test USDC amount for the Tidepool wrapper. This is public.',
    wrap: 'Wrap approved Tidepool test USDC into ctUSDC. Then authorize the vault and deposit.'
  } : {}),
  balance: 'Sign a one-day permit to decrypt your available vault balance.',
  operator: 'Authorize this vault for one hour.',
  deposit: 'Enter amount after authorizing the vault.',
  withdraw: 'Enter an amount from your available balance.',
  open: 'Round ID followed by 2–5 addresses including yours, separated by spaces.',
  propose: 'Round ID, creditor address and agreed 0x-prefixed 32-byte invoice commitment, then enter amount.',
  inspect: 'Round ID and obligation index to decrypt before approving.',
  approve: 'Round ID, obligation index and agreed invoice commitment. Inspect the amount first.',
  freeze: 'Round ID. Requires all approvals.',
  aggregate: 'Round ID and number of edges to process.',
  net: 'Round ID and participant address. Repeat for each participant.',
  reserve: 'Round ID and amount to lock from your available funds.',
  check: 'Round ID. Publishes the feasibility bit.',
  finish: 'Round ID. Retrieve and verify a signed feasibility proof.',
  reconcile: 'Round ID. Decrypt your incoming, outgoing, payable and receivable amounts.',
  routes: 'Read-only Tidepool catalog for a short round. No transfer or confidential NEAR order.',
  cancel: 'Round ID. Releases funds after the 24-hour deadline.',
};

const roles={Owner:['open','freeze','check'],Participant:['balance','allowWrap','wrap','operator','deposit','withdraw','propose','inspect','approve','reserve','reconcile'],Relay:['aggregate','net','finish','cancel'],Preview:['routes']}
for(const [role,ops] of Object.entries(roles)){
 const group=document.createElement('optgroup');group.label=role
 for(const name of ops.filter(n=>n in actions))group.append(new Option(({allowWrap:'Approve test USDC',operator:'Authorize vault',routes:'Check catalog only',approve:'Review and approve'})[name]||name,name))
 $('#action').append(group)
}
$('#action').value='balance'
$('#action').onchange = () => {
  const n = $('#action').value;
  $('#help').textContent = actions[n] + (['operator','balance','deposit','withdraw','wrap','allowWrap'].includes(n)?'':' Round IDs are 32-byte hex values.');
  $('#extra').hidden = ['operator', 'balance', 'deposit', 'withdraw','wrap','allowWrap'].includes(n);
  $('#amount').hidden = !['propose', 'reserve', 'withdraw', 'deposit','wrap','allowWrap'].includes(n);
  $('#extra').value=$('#extra').hidden?'':$('#roundId').value+' ';
  message('');
};
$('#action').onchange();
$('form').onsubmit = async (e) => {
  e.preventDefault();
  const controls=[...document.querySelectorAll('form input,form select,#roundId,#submit,#connect')]
  controls.forEach(el=>el.disabled=true)
  try {
    await connect();
    if ((await w.getChainId()) !== 97) throw Error('Switch to BSC testnet');
    const op = $('#action').value,
      [id, ...rest] = $('#extra').value.trim().split(/[ ,]+/);
    if (!$('#extra').hidden && !/^0x[0-9a-f]{64}$/i.test(id)) throw Error('Use a 32-byte hex round ID');
    message('Waiting for network or wallet…');
    const read = (functionName, args) => c.readContract({ address: z, abi, functionName, args });

    requireGuarded(mode,z,await read('asset',[]))
    if(!$('#extra').hidden){
      if(id.toLowerCase()!==$('#roundId').value.trim().toLowerCase())throw Error('Round mismatch. Select the same ID above and in the action.')
      if(op!=='open')deadlineGate(op,await read('rounds',[id]),(await c.getBlock()).timestamp)
    }
    if(op==='routes') {
      const [round,position]=await Promise.all([read('rounds',[id]),read('positions',[id,account])]);
      if (!position[0] || round[1] !== 4) throw Error('Select a short round you participate in.');
      const get=async path=>{
        const response=await fetch('https://www.usetidepool.tech/v0/'+path,{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(12000)});
        if(!response.ok) throw Error('Tidepool discovery unavailable');
        return response.json();
      };
      const [tee,tokens]=await Promise.all([get('confidential'),get('tokens')]);
      if(!tee.enabled || tee.outlayerContract!=='outlayer.testnet' || !tee.modes.includes('basic')) throw Error('Confidential test service unavailable');
      const bsc=tokens.filter(t=>t.blockchain==='bsc' && t.decimals===6);
      const compatible=bsc.some(t=>t.contractAddress?.toLowerCase()===(tide?short.token.toLowerCase():'0xf468c93b4f9c5fc72698d0674b7c5c61ced124dc'));
      return message(compatible?'Asset listed in Tidepool sandbox. Discovery only. No payment initiated.':'No matching route for '+unit+'. No payment initiated.');
    }
    let args = [id];
    if (['balance', 'inspect', 'approve', 'reconcile'].includes(op)) {

      const edge=['inspect','approve'].includes(op)?await read('obligations',[id,BigInt(rest[0])]):null
      const handles =
        op === 'balance'
          ? [await read('free', [account])]
          : edge
            ? [edge[2]]
            : (await read('positions', [id, account])).slice(2, 6);
      if (handles.includes(zeroHash)) return message('No initialized record for this wallet.');
      const client = await sdk(),
        transportKeyPair = await client.generateTransportKeyPair();
      const signedPermit = await client.signLegacyDecryptionPermit({
        contractAddresses: [z],
        startTimestamp: Number((await c.getBlock()).timestamp) - 180,
        durationSeconds: 86400,
        signerAddress: account,
        signer: { signTypedData: (data) => w.signTypedData({ ...data, account }) },
        transportKeyPair,
      });
      const values = await bounded(client.decryptValues({
        contractAddress: z,
        encryptedValues: handles,
        transportKeyPair,
        signedPermit,
      }),90000,'Authorized decryption');

      const amount=values.map(v=>formatUnits(BigInt(v.value??v),6)).join(' · ')
      if(!edge)return message(amount+' '+unit)
      const invoice=await read('invoiceCommitment',[id,BigInt(rest[0])])
      if(op==='inspect')return message('Debtor '+edge[0]+' → creditor '+edge[1]+'\nInvoice '+invoice+'\n'+amount+' '+unit)
      const review=reviewInvoice(edge,invoice,rest[1],account,amount,unit)
      if(!confirm('Approve obligation '+rest[0]+' in '+id+'?\n'+review+'\nCancel rejects locally without signing.'))return message('Rejected locally. No transaction sent.')

    }
    if (!$('#amount').hidden) {
      const raw = $('#amount').value;
      if (!/^\d+(\.\d{1,6})?$/.test(raw)) throw Error('Enter a positive amount with up to six decimal places');
      const value = parseUnits(raw, 6);
      if (!value && op!=='propose') throw Error('Amount cannot be zero');
      if(tide && ['allowWrap','wrap'].includes(op)){
        const underlying='0x38d81431B9f76d9699AF7517040D5221D9dEA252'
        const wrapperAbi=parseAbi(['function underlying() view returns (address)','function wrap(address,uint256)'])
        const tokenAbi=parseAbi(['function approve(address,uint256) returns (bool)','function balanceOf(address) view returns (uint256)'])
        const balance=(who)=>c.readContract({address:underlying,abi:tokenAbi,functionName:'balanceOf',args:[who]})
        if(await c.readContract({address:t,abi:wrapperAbi,functionName:'underlying'})!==underlying || value>await balance(account))throw Error('Check Tidepool asset and available balance.')
        const call=op==='wrap'?{address:t,abi:wrapperAbi,functionName:'wrap',args:[account,value]}:{address:underlying,abi:tokenAbi,functionName:'approve',args:[t,value]}
        const {request}=await c.simulateContract({...call,account})
        if(await w.getChainId()!==97)throw Error('Reconnect on BSC testnet.')
        const hash=await w.writeContract(request)
        message('Submitted '+hash)
        const r=await c.waitForTransactionReceipt({hash})
        return message('Receipt '+r.status+' · '+hash+' · Public test USDC remaining '+formatUnits(await balance(account),6))
      }
      if(op==='propose'&&(!isAddress(rest[0])||!/^0x[0-9a-f]{64}$/i.test(rest[1])||value>0xffffffffn))throw Error('Check creditor, salted commitment and uint32 amount.')
      const input = await encrypted({
        contractAddress: z,
        userAddress: account,
        value: { type: op === 'propose' ? 'euint32' : 'euint64', value },
      });
      args = [
        ...(op === 'propose' ? [id, rest[0], rest[1]] : op === 'reserve' ? [id] : []),
        input.encryptedValue,
        input.inputProof,
      ];
    }
    if (op === 'open') args = [id, rest];
    if (op === 'approve' && (await read('invoiceCommitment',[id,BigInt(rest[0])])) !== rest[1]?.toLowerCase()) throw Error('Invoice commitment mismatch');
    if (op === 'approve' || op === 'aggregate') args = [id, BigInt(rest[0])];
    if (op === 'net') args = [id, rest[0]];
    if (op === 'finish') {
      const r = await read('rounds', [id]);
      if (r[1] !== 3) throw Error('Round is not pending');
      const { checkSignaturesArgs: p } = await bounded((
        await sdk()
      ).decryptPublicValuesWithSignatures({ encryptedValues: [r[8]] }),90000,'Feasibility proof');
      args = [id, BigInt(p.abiEncodedCleartexts) === 1n, p.decryptionProof];
    }
    const call =
      op === 'operator'
        ? {
            abi: parseAbi(['function setOperator(address,uint48)']),
            address: t,
            functionName: 'setOperator',
            args: [z, Number((await c.getBlock()).timestamp) + 3600],
          }
        : { abi, address: z, functionName: op, args };
    const { request } = await c.simulateContract({ ...call, account });
    if(!$('#extra').hidden&&op!=='open')deadlineGate(op,await read('rounds',[id]),(await c.getBlock()).timestamp)
    if(await w.getChainId()!==97)throw Error('Reconnect on BSC testnet.')
    message('Awaiting wallet signature')
    const hash = await w.writeContract(request);

    message('Submitted · '+hash+' · Waiting for chain 97 confirmation. Do not resubmit.')
    const receipt = await c.waitForTransactionReceipt({ hash,timeout:90000 });
    if(!$('#extra').hidden)await refreshFunding()
    message('Receipt ' + receipt.status + ' · ' + hash + ' · Decrypt your balance to confirm any movement.');
  } catch (e) {
    message(e.code===4001?'Wallet request declined. Reconnect when ready.':(e.shortMessage || e.message).slice(0, 180)+' Check chain 97 RPC and wallet, then retry.');
  } finally {
    controls.forEach(el=>el.disabled=false)
  }
};
$('#prepare').onclick=async()=>{
 $('#prepare').disabled=true
 $('#trace').textContent='Preparing local test wallets…'
 try{await (await import('./trial.js')).prepare({sdk,c,z,t,abi})}
 catch(e){$('#trace').textContent=(e.shortMessage||e.message).slice(0,250);$('#prepare').disabled=false}
}




let sequence=0
async function refreshFunding(){
 const status=$('#fundingStatus'),id=$('#roundId').value.trim(),seq=++sequence
 status.textContent='Querying BSC testnet…'
 try{
 if(!/^0x[a-fA-F0-9]{64}$/.test(id))throw Error('Enter a 32-byte round ID.')
 const block=await c.getBlock()
 const read=(functionName,args)=>c.readContract({address:z,abi,functionName,args,blockNumber:block.number})
 const [network,asset,r]=await Promise.all([c.getChainId(),read('asset',[]),read('rounds',[id])])
 if(network!==97)throw Error('RPC network mismatch')
 requireGuarded(mode,z,asset)
 if(seq!==sequence)return
 const expired=block.timestamp>=r[2]&&r[1]>0&&r[1]<5
 $('#next').textContent=expired?'Cancel the expired round to release reservations.':[
 'Connect a chain 97 wallet and create a round with your counterparties.',
 'Debtors propose encrypted invoices. Creditors review and approve each invoice before freezing.',
 'Aggregate the frozen invoices, then calculate each member’s net position.',
 'Check feasibility and submit the verified result. Wait for the receipt before retrying.',
 'Debtors deposit and reserve the missing liquidity, then check feasibility again.',
 'Settled. Participants can decrypt their own balances. To start a new round, connect a wallet and choose Create.',
 'Cancelled. Select a different round or create a new one.'
 ][r[1]]
 const stage=['Missing','Open','Frozen','Checking','Underfunded','Settled','Cancelled'][r[1]]

 status.textContent='Block '+block.number+' · '+unit+' · '+stage+(r[1]?' · '+r[4]+'/'+r[3]+' approvals · version '+r[7]+' · deadline '+new Date(Number(r[2])*1000).toUTCString():'')+(expired?' · Expired. Cancel to release reservations.':'')
 }catch{if(seq===sequence)status.textContent='Cannot verify round. Check the ID and chain 97 RPC, then retry.'}
}
$('#roundId').oninput=()=>{sequence++;$('#next').textContent='';$('#fundingStatus').textContent='Selection changed. Read this round.';$('#action').onchange()}
$('#refreshFunding').onclick=refreshFunding
product({c,abi})
if(!$('#live').hidden)refreshFunding()
window.addEventListener('hashchange',()=>{if(location.hash==='#live')refreshFunding()})