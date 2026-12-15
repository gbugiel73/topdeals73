const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const plan = JSON.parse(fs.readFileSync('.github/topdeals-weekly/run-plan.json','utf8'));
const base = process.env.TOPDEALS_BASE_URL || 'https://gbugiel73.github.io/topdeals73/';
const pause = ms => new Promise(r=>setTimeout(r,ms));
async function verify() {
  const get = async route => {
    const response = await fetch(new URL(route,base), {cache:'no-store'});
    assert.ok(response.ok, route + ': HTTP ' + response.status);
    return response.text();
  };
  const html = await get('');
  assert.match(html, /<title>Top Deals \|/);
  assert.ok(html.includes('Affiliate disclosure') && html.includes('As an Amazon Associate I earn from qualifying purchases.'));
  const ctx={window:{}};
  vm.runInNewContext(await get('products.js'),ctx,{timeout:1000});
  const products=ctx.window.HHP_PRODUCTS;
  assert.equal(products.length,plan.catalogueCount);
  const ids=new Set(), asins=new Set();
  for(const p of products) {
    const url=new URL(p.url);
    assert.equal(url.hostname,'www.amazon.co.uk');
    assert.match(url.pathname,/^\/dp\/[A-Z0-9]{10}$/);
    assert.deepEqual(url.searchParams.getAll('tag'),['handyhomefb-21']);
    assert.ok(!ids.has(p.id) && !asins.has(url.pathname));
    ids.add(p.id); asins.add(url.pathname);
  }
  for(const p of plan.selected) assert.ok(ids.has(p.id) && asins.has('/dp/'+p.asin), 'Missing '+p.id);
  for(const file of ['styles.css','site.js','privacy.html','guides/kitchen-organisation/index.html',
      'assets/logo.svg','assets/photos/hero-kitchen-1600.jpg','assets/photos/hero-kitchen-640.jpg',
      'assets/photos/hero-kitchen-960.jpg','assets/photos/step-01-sort-kitchen.jpg',
      'assets/photos/step-02-measure-drawer.jpg','assets/photos/step-03-compare-organisers.jpg',
      'assets/photos/step-04-organised-drawer.jpg']) await get(file);
  console.log(JSON.stringify({result:'live-verified',catalogueCount:products.length,selected:plan.selected.map(p=>p.id),affiliateClicksMade:false}));
}
(async()=>{
  for(let i=0;i<12;i++) {
    try { await verify(); return; }
    catch(e) { if(i===11) throw e; console.log('Waiting for Pages: '+e.message); await pause(10000); }
  }
})().catch(e=>{console.error(e);process.exitCode=1;});
