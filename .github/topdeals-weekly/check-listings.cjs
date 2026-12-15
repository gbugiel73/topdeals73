const fs = require('node:fs');
const dir = '.github/topdeals-weekly';
const read = f => JSON.parse(fs.readFileSync(dir+'/'+f,'utf8'));
const date=process.argv[2], mode=process.argv[3];
const results={};
async function main() {
  if(mode==='scheduled' && /^\d{4}-\d\d-\d\d$/.test(date) && date>='2026-12-16') {
    const queue=read('queue.json'), evidence=read('selection-evidence.json');
    const candidates=[...queue.products.filter(p=>p.publishDate===date),
      ...(evidence.additionalCandidates||[]).filter(p=>!p.notBefore||p.notBefore<=date)];
    for(const p of candidates) {
      if(!/^[A-Z0-9]{10}$/.test(p.asin)) {results[p.id]={reachable:false};continue;}
      // No affiliate tag, no page extraction, no retries around access controls.
      try {
        const r=await fetch('https://www.amazon.co.uk/dp/'+p.asin,
          {method:'HEAD',redirect:'manual',signal:AbortSignal.timeout(15000)});
        results[p.id]={reachable:r.status===200,invalid:[404,410].includes(r.status),status:r.status};
      } catch(e) {results[p.id]={reachable:false,invalid:false,error:e.name};}
    }
  }
  fs.writeFileSync(dir+'/listing-check.json',JSON.stringify(results,null,2)+'\n');
  console.log(JSON.stringify({listingChecks:results}));
}
main().catch(e=>{console.error(e);process.exitCode=1;});
