const fs=require('node:fs'), path=require('node:path'), os=require('node:os');
const vm=require('node:vm');
const {spawnSync}=require('node:child_process'), assert=require('node:assert/strict');
const base=process.cwd(), source=path.join(base,'.github','topdeals-weekly');
function fixture(reachable=true) {
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'topdeals-test-'));
  const dir=path.join(root,'.github','topdeals-weekly');
  fs.mkdirSync(dir,{recursive:true});
  for(const f of ['select.cjs','report.cjs','queue.json','selection-evidence.json','publication-log.json'])
    fs.copyFileSync(path.join(source,f),path.join(dir,f));
  const queue=JSON.parse(fs.readFileSync(path.join(dir,'queue.json')));
  const evidence=JSON.parse(fs.readFileSync(path.join(dir,'selection-evidence.json')));
  const context={window:{}};
  vm.runInNewContext(fs.readFileSync(path.join(base,'products.js'),'utf8'),context);
  const futureIds=new Set([...queue.products.filter(p=>p.publishDate>='2026-12-16'),
    ...evidence.additionalCandidates].map(p=>p.id));
  const baseline=context.window.HHP_PRODUCTS.filter(p=>!futureIds.has(p.id));
  fs.writeFileSync(path.join(root,'products.js'),'window.HHP_PRODUCTS = '+JSON.stringify(baseline)+';');
  fs.writeFileSync(path.join(dir,'listing-check.json'),JSON.stringify(Object.fromEntries(
    [...queue.products,...evidence.additionalCandidates].map(p=>[p.id,{reachable,invalid:!reachable}]))));
  return root;
}
function select(root,mode,date) {
  const r=spawnSync(process.execPath,['.github/topdeals-weekly/select.cjs','--mode='+mode,'--date='+date],{cwd:root,encoding:'utf8'});
  assert.equal(r.status,0,r.stderr);
  return JSON.parse(fs.readFileSync(path.join(root,'.github/topdeals-weekly/run-plan.json')));
}
let root=fixture();
assert.equal(select(root,'deploy','2026-12-15').selected.length,0);
assert.equal(select(root,'scheduled','2026-12-15').selected.length,0);
let plan=select(root,'scheduled','2026-12-16');
assert.equal(plan.selected.length,2); assert.ok(plan.catalogueCount>=2);
assert.ok(plan.selected.every(p=>p.score.total>=80));
assert.equal(select(root,'scheduled','2026-12-16').selected.length,0);
assert.equal(select(root,'scheduled','2026-12-17').selected.length,2);
assert.equal(select(root,'scheduled','2026-12-18').selected.length,2);
assert.equal(select(root,'scheduled','2027-02-01').selected.length,0);
root=fixture(false);
assert.equal(select(root,'scheduled','2026-12-16').selected.length,0);
console.log('PASS: deploy-only, no early publication, score gate, two/day, idempotence, next date, unreachable listing');
