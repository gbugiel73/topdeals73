const fs = require('node:fs');
const vm = require('node:vm');
const dir = '.github/topdeals-weekly';
const read = f => JSON.parse(fs.readFileSync(dir+'/'+f,'utf8'));
const date=process.argv[2], mode=process.argv[3];
const results={};
async function main() {
  if(mode==='scheduled' && /^\d{4}-\d\d-\d\d$/.test(date) && date>='2026-12-16') {
    const queue=read('queue.json'), evidence=read('selection-evidence.json');
    const candidates=[...queue.products.filter(p=>p.publishDate===date),
      ...(evidence.additionalCandidates||[]).filter(p=>!p.notBefore||p.notBefore<=date)];
    const ctx={window:{}};
    vm.runInNewContext(fs.readFileSync('products.js','utf8'),ctx,{timeout:1000});
    const liveIds=new Set(ctx.window.HHP_PRODUCTS.map(p=>p.id));
    const liveAsins=new Set(ctx.window.HHP_PRODUCTS.map(p=>new URL(p.url).pathname.slice(4)));
    const seen=new Map();
    for(const p of candidates) {
      if (liveIds.has(p.id) || liveAsins.has(p.asin)) {
        results[p.id]={reachable:false,skipped:'already-in-catalogue'};
        continue;
      }
      if (seen.has(p.asin)) { results[p.id]=seen.get(p.asin); continue; }
      if(!/^[A-Z0-9]{10}$/.test(p.asin)) {results[p.id]={reachable:false};continue;}
      // No affiliate tag, no page extraction, no retries around access controls.
      try {
        const r=await fetch('https://www.amazon.co.uk/dp/'+p.asin,
          {method:'HEAD',redirect:'manual',signal:AbortSignal.timeout(15000)});
        results[p.id]={reachable:r.status===200,invalid:[404,410].includes(r.status),status:r.status};
      } catch(e) {results[p.id]={reachable:false,invalid:false,error:e.name};}
      seen.set(p.asin,results[p.id]);
    }
  }
  fs.writeFileSync(dir+'/listing-check.json',JSON.stringify(results,null,2)+'\n');
  console.log(JSON.stringify({listingChecks:results}));
}
main().catch(e=>{console.error(e);process.exitCode=1;});
