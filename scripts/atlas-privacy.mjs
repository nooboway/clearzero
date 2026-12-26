import {readFileSync} from 'node:fs';
import {computePositions} from '../frontend/sim/model.mjs';
import {renderNetwork} from '../frontend/sim/network.mjs';
import assert from 'node:assert/strict';
for(const name of ['scenario-a','scenario-b','scenario-c','scenario-d','custom','stress']){
  const original = JSON.parse(readFileSync(new URL('../frontend/sim/data/'+name+'.json',import.meta.url)));
  const selected = original.organizations[0].id;
  for(const lens of ['company','public']){
    const changed = structuredClone(original);
    for (const o of changed.obligations) {
      if (lens === 'public' || ![o.debtor,o.creditor].includes(selected)) o.amount = 100+(o.amount%719);
    }
    for (const mode of ['obligations','after']) for(const width of [640,1120]){
      const svg = dataset => renderNetwork({dataset,selected,lens,width,height:width===640?840:700,mode,positions:computePositions(dataset)}).replace(/net\d+-/g,'net-');
      const a=svg(original), b=svg(changed);
      assert(a===b, name+' '+lens+' '+mode+' '+width+' hidden amounts changed rendered content');
      if(lens==='public') assert(!a.includes('$'));
    }
  }
  console.log('PASS',name,original.organizations.length,original.obligations.length,'both lenses, gross and net, mobile and desktop');
}
