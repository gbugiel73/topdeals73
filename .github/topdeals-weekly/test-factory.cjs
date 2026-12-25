// Run: node .github/topdeals-weekly/test-factory.cjs
// In-memory fixture runner. Nothing is written to the real catalogue or network.
const fs = require('node:fs'), vm = require('node:vm'), assert = require('node:assert/strict');
const dir = '.github/topdeals-weekly';
const read = f => fs.readFileSync(dir+'/'+f,'utf8');
async function main() {
  const sources = Object.fromEntries(['check-listings.cjs','select.cjs','report.cjs'].map(f=>[f,read(f)]));
  const files0 = {'products.js':fs.readFileSync('products.js','utf8'),
    [dir+'/queue.json']:read('queue.json'),[dir+'/selection-evidence.json']:read('selection-evidence.json'),
    [dir+'/publication-log.json']:read('publication-log.json')};
  function get(files,f) { return JSON.parse(files[dir+'/'+f]); }
  function makeRunner(files) {
    const calls=[];
    let warnings=[];
    const fakeFs={readFileSync(f){assert.ok(f in files,'Unexpected read '+f);return files[f];},
      writeFileSync(f,x){files[f]=String(x);}};
    async function run(name,args=[],env={},status={}) {
      const proc={argv:['node',name,...args],env,exitCode:0};
      const fakeRequire=n=>n==='node:fs'?fakeFs:require(n);
      const fakeFetch=async (url,opts)=>{
        assert.match(url,/^https:\/\/www\.amazon\.co\.uk\/dp\/[A-Z0-9]{10}$/);
        assert.equal(opts.method,'HEAD'); calls.push(url);
        if(status[url.slice(-10)]==='TIMEOUT') throw new Error('Fixture timeout');
        return {status:status[url.slice(-10)] ?? 200};
      };
      const fakeConsole={log(){},warn(s){warnings.push(s);},error(e){throw e;}};
      new Function('require','process','console','fetch','URL','AbortSignal',sources[name])(fakeRequire,proc,fakeConsole,fakeFetch,URL,AbortSignal);
      // HEAD-check promises settle before the next event-loop turn.
      await new Promise(setImmediate);
      assert.equal(proc.exitCode,0);
    }
    async function cycle(date,status={}) {
      warnings=[];
      await run('check-listings.cjs',[date,'scheduled'],{},status);
      await run('select.cjs',['--date='+date,'--mode=scheduled']);
      return get(files,'run-plan.json');
    }
    return {calls,cycle,run,warnings:()=>warnings};
  }
  const baselineCtx={window:{}};
  vm.runInNewContext(files0['products.js'],baselineCtx,{timeout:1000});
  const baseCount=baselineCtx.window.HHP_PRODUCTS.length;
  let files={...files0}, runner=makeRunner(files);
  // Historical 22 Dec snapshot: no approved future products, both fallbacks in catalogue.
  const actualQueue=get(files,'queue.json'), actualEvidence=get(files,'selection-evidence.json');
  const historicalSnapshot=baseCount===30 && actualQueue.products.every(p=>p.publishDate<='2026-12-17') &&
    (actualEvidence.additionalCandidates||[]).length===2 && (actualEvidence.additionalCandidates||[]).every(p=>baselineCtx.window.HHP_PRODUCTS.some(x=>x.id===p.id));
  if(historicalSnapshot) {
  const current=await runner.cycle('2026-12-22');
  assert.equal(current.catalogueCount,30);
  assert.equal(current.selected.length,0);
  assert.equal(current.queueStatus.status,'BLOCKED_NO_ELIGIBLE_CANDIDATES');
  assert.equal(current.queueStatus.preverifiedRemaining,0);
  assert.ok(runner.warnings().length>=2);
  assert.equal(runner.calls.length,0,'No redundant HEAD requests for published products');
  await runner.run('report.cjs',[],{STEP_OUTCOMES:'{"live":"success"}',GITHUB_RUN_ID:'fixture-current'});
  const logged=get(files,'publication-log.json').find(r=>r.runId==='fixture-current');
  assert.equal(logged.deliveryStatus,'BLOCKED_NO_ELIGIBLE_CANDIDATES');
  assert.equal(logged.publishedProducts.length,0);
  console.log('PASS: real 22 December snapshot, no duplicate probes, truthful zero-add report');
  } else console.log('SKIP: historical snapshot changed; general fixtures still run');
  // Exact 25 Dec live catalogue/evidence snapshot; replay the failed HEAD status in memory,
  // never call Amazon and never alter actual products. Date guard stays intact.
  const liveSnapshotIds=['td-vileda-turbo-deep','td-philips-gc026-00','td-oxo-easy-pour-591','td-oxo-garlic-built-in','td-oxo-julienne-719812003665','td-oxo-avocado-white'];
  const actualSix=actualEvidence.additionalCandidates.filter(x=>liveSnapshotIds.includes(x.id));
  if(baseCount===30 && actualSix.length===6 && actualSix.every(p=>actualEvidence.evidence[p.id]?.stockProof?.observedAt==='2026-12-25') &&
     actualSix.filter(p=>p.notBefore==='2026-12-28').length===2) {
    files={...files0};runner=makeRunner(files);
    const code405=Object.fromEntries(actualSix.map(x=>[x.asin,405]));
    let plan=await runner.cycle('2026-12-25',code405);
    assert.deepEqual(plan.selected.map(p=>p.id).sort(),['td-philips-gc026-00','td-vileda-turbo-deep']);
    assert.equal(plan.catalogueCount,32);
    assert.ok(plan.selected.every(p=>p.verificationBasis==='approved-manual-stock-proof-head-405'));
    assert.ok(plan.considered.filter(x=>plan.selected.some(p=>p.id===x.id)).every(x=>x.linkCheck.status===405 && x.linkCheck.reachable===false));
    let ctx={window:{}};vm.runInNewContext(files['products.js'],ctx,{timeout:1000});
    let cards=ctx.window.HHP_PRODUCTS.filter(x=>plan.selected.some(p=>p.id===x.id));
    assert.ok(cards.every(p=>p.assetMode==='text-only' && !p.scene && !Object.hasOwn(p,'stockProof') && !Object.hasOwn(p,'score') && !Object.hasOwn(p,'ukPriceGbp')));
    assert.ok(get(files,'promotion-library.json').every(x=>!cards.some(p=>p.id===x.id)));
    plan=await runner.cycle('2026-12-25',code405);
    assert.equal(plan.selected.length,0);
    plan=await runner.cycle('2026-12-26',code405);
    assert.deepEqual(plan.selected.map(p=>p.id).sort(),['td-oxo-easy-pour-591','td-oxo-garlic-built-in']);
    assert.equal(plan.catalogueCount,34);
    plan=await runner.cycle('2026-12-27',code405);
    assert.equal(plan.selected.length,0,'27 Dec release guard remains closed');
    assert.equal(plan.queueStatus.preverifiedRemaining,0);
    plan=await runner.cycle('2026-12-28',code405);
    assert.equal(plan.selected.length,0,'25 Dec stock evidence expired for 28 Dec');
    console.log('PASS: exact 25 Dec snapshot, 2 with recorded 405, same-day zero, 2 on 26 Dec, 27 guard and stale 28 blocked; text-only no channel drafts or public proof');
  } else console.log('SKIP: 25 Dec snapshot changed; general fixtures still run');
  // Fake products solely to exercise code, never written to actual files.
  files={...files0};
  const q=get(files,'queue.json'), e=get(files,'selection-evidence.json');
  q.products=[]; e.additionalCandidates=[]; e.evidence={};
  // Clear delivery dates only in the test copy, making future regression dates independent of real deployments.
  files['products.js']='window.HHP_PRODUCTS='+JSON.stringify(Array.from(baselineCtx.window.HHP_PRODUCTS,p=>{const copy={...p};delete copy.factoryPublishedOn;return copy;}))+';';
  function candidate(n,overrides={},proof={}) {
    const asin='ZZ'+String(n).padStart(8,'0'), id='fixture-'+String(n).padStart(2,'0');
    const p={id,asin,name:'TEST ONLY '+n,category:'kitchen',label:'Test',usefulFor:'Fixture',
      benefit:'Fixture',limitation:'Not real',url:'https://www.amazon.co.uk/dp/'+asin+'?tag=handyhomefb-21',
      notBefore:'2026-12-23',...overrides};
    e.evidence[id]={observedAt:'2026-12-22',ukListingCheckedAt:'2026-12-22',
      problemReason:'Fixture',promotionReason:'Fixture',rights:'Test only',
      problemPoints:25,promotionPoints:15,ratingCount:1000,rating:4.5,ukPriceGbp:10,standardRate:5,
      sources:{listing:'https://www.amazon.co.uk/dp/'+asin,rating:'fixture',price:'fixture',commission:'fixture'},
      stockProof:{asin,marketplace:'UK',condition:'new',available:true,variant:'Fixture',
        source:'https://www.amazon.co.uk/dp/'+asin,observedAt:'2026-12-22',...proof}};
    return p;
  }
  const candidates=[candidate(1),candidate(2),candidate(3),candidate(4),
    candidate(5,{}, {available:false}),candidate(6,{}, {condition:'used'}),
    candidate(7,{}, {observedAt:'2026-12-19'}),candidate(8),candidate(9),
    candidate(10),candidate(11,{notBefore:'2026-12-25'}),
    candidate(12,{url:'https://www.amazon.co.uk/dp/ZZ00000012?tag=wrong'})];
  // Candidate 8 gets HTTP 503, 9 a redirect. 10 uses same ASIN as 1 but distinct id.
  candidates[9].asin=candidates[0].asin;candidates[9].url=candidates[0].url;
  const expired=candidate(13,{publishDate:'2026-12-22'});delete expired.notBefore;
  q.products.push(expired);
  e.additionalCandidates.push(...candidates);
  files[dir+'/queue.json']=JSON.stringify(q);files[dir+'/selection-evidence.json']=JSON.stringify(e);
  runner=makeRunner(files);
  const status={ZZ00000008:503,ZZ00000009:302};
  let p=await runner.cycle('2026-12-23',status);
  assert.equal(p.selected.length,2);
  assert.deepEqual(p.selected.map(x=>x.id),['fixture-01','fixture-02']);
  assert.equal(p.catalogueCount,baseCount+2);
  assert.equal(p.queueStatus.status,'DAILY_TARGET_MET');
  assert.equal(p.queueStatus.missedDated.includes('fixture-13'),true);
  assert.equal(p.considered.find(x=>x.id==='fixture-05').reason,'uk-new-stock-or-variant-unverified');
  assert.equal(p.considered.find(x=>x.id==='fixture-06').reason,'uk-new-stock-or-variant-unverified');
  assert.equal(p.considered.find(x=>x.id==='fixture-07').reason,'uk-new-stock-or-variant-unverified');
  assert.equal(p.considered.find(x=>x.id==='fixture-08').reason,'uk-listing-unverified');
  assert.equal(p.considered.find(x=>x.id==='fixture-09').reason,'uk-listing-unverified');
  assert.equal(p.considered.find(x=>x.id==='fixture-10').reason,'duplicate');
  assert.equal(p.considered.find(x=>x.id==='fixture-12').reason,'invalid-link');
  assert.equal(p.queueStatus.preverifiedRemaining,2);
  assert.equal(p.queueStatus.lowPool,true);
  p=await runner.cycle('2026-12-23',status);
  assert.equal(p.selected.length,0,'Same-date rerun must not add anything');
  assert.equal(p.queueStatus.status,'DAILY_TARGET_MET','Existing two already count');
  assert.equal(p.catalogueCount,baseCount+2);
  p=await runner.cycle('2026-12-24',status);
  assert.deepEqual(p.selected.map(x=>x.id),['fixture-03','fixture-04']);
  assert.equal(p.catalogueCount,baseCount+4);
  assert.equal(p.queueStatus.preverifiedRemaining,0);
  p=await runner.cycle('2026-12-25',status);
  assert.equal(p.selected.length,0,'Proof is stale on 25 Dec; no auto-publish');
  assert.equal(p.queueStatus.status,'BLOCKED_NO_ELIGIBLE_CANDIDATES');
  console.log('PASS: 2 on day A, 0 same-day rerun, 2 on day B, stale/used/stock/503/redirect/malformed tag rejected, expired day surfaced');
  await runner.run('select.cjs',['--date=2026-12-25','--mode=deploy']);
  assert.equal(get(files,'run-plan.json').selected.length,0);
  console.log('PASS: non-scheduled selector does not publish');
  // Exact manual approval path with statuses that must never be mistaken for 200.
  files={...files0};q.products=[];e.additionalCandidates=[];e.evidence={};
  files['products.js']='window.HHP_PRODUCTS='+JSON.stringify(Array.from(baselineCtx.window.HHP_PRODUCTS,p=>{const copy={...p};delete copy.factoryPublishedOn;return copy;}))+';';
  function approved(n,overrides={},evidenceOverrides={}) {
    const p=candidate(n,{variant:'Exact fixture variant',...overrides},{variant:'Exact fixture variant',availabilityEvidence:'Direct observation: exact fixture variant'});
    const proof=e.evidence[p.id];
    proof.editorial={profile:'website',approved:true,approvedBy:'TopDeals73 owner',approvedAt:'2026-12-22',
      evidenceChecked:true,approvalScope:'Fixture exact website-only card',
      websiteRights:{assetMode:'text-only',originalText:true,thirdPartyImages:false,thirdPartyVideos:false,publicPriceOrStockClaims:false,
        reviewedBy:'Fixture reviewer',date:'2026-12-22',scope:'Fixture only',sources:[proof.stockProof.source]}};
    Object.assign(proof,evidenceOverrides);
    return p;
  }
  const a=[approved(21),approved(22),approved(23,{variant:'Wrong model'}),approved(24),approved(25),approved(26),approved(27),approved(28),
    approved(29),approved(30),approved(31,{url:'https://www.amazon.co.uk/dp/ZZ00000031?tag=wrong'}),approved(32),candidate(33),approved(34),approved(35),approved(36,{benefit:'Only £9 now'}),approved(37),approved(38),approved(39),approved(40)];
  e.evidence['fixture-24'].editorial.approved=false;
  e.evidence['fixture-25'].stockProof.observedAt='2026-12-19';
  e.evidence['fixture-32'].editorial.websiteRights.publicPriceOrStockClaims=true;
  // 34 lacks approval entirely even when HTTP 200; 35 lacks source attribution.
  delete e.evidence['fixture-34'].editorial;
  delete e.evidence['fixture-35'].stockProof.availabilityEvidence;
  e.evidence['fixture-38'].stockProof.asin='ZZ99999999';
  e.evidence['fixture-39'].stockProof.condition='used';
  e.evidence['fixture-40'].stockProof.available=false;
  e.additionalCandidates=a;
  files[dir+'/queue.json']=JSON.stringify(q);files[dir+'/selection-evidence.json']=JSON.stringify(e);
  runner=makeRunner(files);
  const statuses={ZZ00000021:405,ZZ00000022:405,ZZ00000023:405,ZZ00000024:405,ZZ00000025:405,
    ZZ00000026:404,ZZ00000027:410,ZZ00000028:503,ZZ00000029:302,ZZ00000030:403,ZZ00000031:405,ZZ00000032:405,ZZ00000033:405,ZZ00000035:405,ZZ00000036:405,ZZ00000037:'TIMEOUT',ZZ00000038:405,ZZ00000039:405,ZZ00000040:405};
  p=await runner.cycle('2026-12-23',statuses);
  assert.deepEqual(p.selected.map(x=>x.id),['fixture-21','fixture-22']);
  assert.ok(p.selected.every(x=>x.verificationBasis==='approved-manual-stock-proof-head-405'));
  for(const id of [23,24,25,32,34,35,36,38,39,40])assert.equal(p.considered.find(x=>x.id==='fixture-'+id).reason,'website-approval-or-manual-proof-unverified');
  for(const id of [26,27,28,29,30,33,37])assert.equal(p.considered.find(x=>x.id==='fixture-'+id).reason,'uk-listing-unverified');
  assert.equal(p.considered.find(x=>x.id==='fixture-31').reason,'invalid-link');
  assert.equal(p.queueStatus.preverifiedRemaining,0);
  assert.equal(p.catalogueCount,baseCount+2);
  assert.ok(get(files,'promotion-library.json').every(x=>!p.selected.some(y=>x.id===y.id)));
  console.log('PASS: 405 only with strict owner-approved exact variant evidence; no approval, stale, wrong variant, bad tag, 403/404/410/503/302 and unscoped 405 fail closed');
}
main().catch(e=>{console.error(e);process.exitCode=1;});
