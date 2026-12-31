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
  for(const file of ['styles.css','site.js','analytics.js','privacy.html','guides/kitchen-organisation/index.html',
      'assets/logo.svg','assets/photos/hero-kitchen-1600.jpg','assets/photos/hero-kitchen-640.jpg',
      'assets/photos/hero-kitchen-960.jpg','assets/photos/step-01-sort-kitchen.jpg',
      'assets/photos/step-02-measure-drawer.jpg','assets/photos/step-03-compare-organisers.jpg',
      'assets/photos/step-04-organised-drawer.jpg']) await get(file);
  // Verify published buying guides, sitemap and the 15 scene images.
  const sitemap=await get('sitemap.xml');
  const pilot = await get('guides/vax-spotwash-duo/');
  assert.equal((pilot.match(/class="vax-tile"/g)||[]).length,3,'Vax scene count');
  assert.ok(!pilot.includes('id="vax-demo"') && !pilot.includes('id="vax-play"') && !pilot.includes('<video') && pilot.includes('id="everyday-use"') && (pilot.match(/https:\/\/www\.amazon\.co\.uk\/dp\/B09RZPB79W\?tag=handyhomefb-21/g)||[]).length===2,'Vax static guide and links');
  for(const [slug,id,asin] of [["ninja-dual-zone-76l","ninja-dual-zone","B0F4KGVW8P"],["oneisall-pg08","oneisall-pg08","B0FQTB3PC8"],["pro-breeze-12l-dehumidifier","probreeze-12l","B073XNK45P"],["lamicall-tyre-inflator","lamicall-inflator","B0FDWQRBVB"],["tefal-aerosteam","tefal-aerosteam","B0F2J4S6CD"],["nutribullet-900","nutribullet-900","B01N39HGLD"],["bonsenkitchen-sealer","bonsenkitchen-sealer","B0FSQ2LYV2"],["karcher-k2-classic","karcher-k2","B0CNPMFV35"],["tefal-ingenio-serenity","tefal-ingenio","B0FGY45H19"],["shark-lift-away","shark-lift-away","B08CKWG1L9"],["vax-rapid-power-revive","vax-revive","B07KBLRTGB"],["jbl-charge-6","jbl-charge-6","B0DXKNBQS6"],["kindle-colorsoft","kindle-colorsoft","B0CX8MQF7R"],["apple-airpods-5","airpods-5","B0HJB781TY"],["karcher-wv1","product-karcher-wv1","B0CH3JRYX1"],["tomorotec-roll-up-dish-drying-rack","product-td-v5-roll","B0DJ6YN15T"],["songmics-glora-under-sink-organiser","product-td-v5-rack","B0H6KNK9S4"],["copco-three-tier-spice-rack","product-td-v5-copco","B07DR34Q8C"],["joseph-joseph-drawerstore-cookware","product-td-v5-trays","B08QGZTXNR"],["lifewit-spice-drawer-organiser","product-td-v5-lifewit","B0B3X3TLVM"],["tesamoll-e-profile","product-tesamoll-e-profile","B000NDKV8U"],["command-medium-picture-hanging-strips","product-command-medium-strips","B00LW1APOC"],["vileda-petpro-electrostatic-brush","product-td-vileda-petpro-brush","B0CQ5CDGNC"],["scrub-daddy-dish-wand","product-td-scrub-daddy-dish-wand","B09WW4J6NM"],["oxo-stainless-steel-squeegee","product-td-oxo-stainless-squeegee","B000NZKHKU"],["spontex-scrub-wipe-cleaning-pad","product-td-spontex-scrub-wipe-pad","B08CBKDVZM"],["oxo-compact-dustpan-brush","product-td-oxo-compact-dustpan-brush","B00940DUEK"],["oxo-deep-clean-brush-set","product-td-oxo-deep-clean-brush-set","B003M8GMS6"],["joseph-joseph-film-foil-bag-organiser","product-td-v5-wrap","B08QH3QBCR"],["joseph-joseph-rotating-organiser","product-td-v5-turn","B08QH4Z8ZM"],["yicen-cupboard-hinge-repair-plates","product-td-yicen-hinge-repair-plates","B09MLF9Y6G"],["joseph-joseph-sinkstore-tiered-sink-tidy","product-td-v5-tidy","B0CQTGJ3J8"],["joseph-joseph-food-packet-organiser","product-td-v5-packet","B0H467FNKK"],["joseph-joseph-duo-lid-holders","product-td-joseph-joseph-lid-holders","B0C61Y7RPB"],["joseph-joseph-under-sink-caddy","product-td-joseph-joseph-under-sink-caddy","B08QH23M2P"],["joseph-joseph-under-shelf-spice-rack","product-td-joseph-joseph-cupboardstore-spice-rack","B07R4P8JT6"],["oxo-pop-small-square-short-1l","product-td-oxo-pop-square-short-1l","B077VLKNW6"],["oxo-easy-pour-chopper","product-td-oxo-easy-pour-591","B01BKWJ86I"],["oxo-garlic-press-built-in-cleaner","product-td-oxo-garlic-built-in","B00HEZ888K"],["josmimic-cupboard-door-baskets","product-td-v5-baskets","B0H111ZJ57"]]) {
    const route='guides/'+slug+'/';
    const guide=await get(route);
    assert.ok(id.startsWith('product-') ? products.some(p=>'product-'+p.id===id && p.guideSlug===slug) : html.includes('href="'+route+'"'), 'Homepage guide link missing '+slug);
    assert.ok(sitemap.includes('https://gbugiel73.github.io/topdeals73/'+route), 'Sitemap route missing '+slug);
    assert.ok(guide.includes('id="product-title"')&&guide.includes('https://www.amazon.co.uk/dp/'+asin+'?tag=handyhomefb-21'), 'Guide or affiliate link missing '+slug);
    assert.equal((guide.match(/class="vax-tile"/g)||[]).length,3,slug+' scene count');
  }
  for(const file of ["assets/photos/vax-spotwash-sofa-v2.jpg","assets/photos/vax-spotwash-rug-v2.jpg","assets/photos/ninja-guide-prepare.jpg","assets/photos/ninja-guide-sync.jpg","assets/photos/ninja-guide-serve.jpg","assets/photos/oneisall-pg08-intro.jpg","assets/photos/oneisall-pg08-brush.jpg","assets/photos/oneisall-pg08-sofa.jpg","assets/photos/guide-probreeze-condensation.jpg","assets/photos/guide-probreeze-laundry.jpg","assets/photos/guide-probreeze-controls.jpg","assets/photos/guide-lamicall-car.jpg","assets/photos/guide-lamicall-bicycle.jpg","assets/photos/guide-lamicall-gauge.jpg","assets/photos/guide-tefal-shirt.jpg","assets/photos/guide-tefal-blouse.jpg","assets/photos/guide-tefal-jacket.jpg","assets/photos/nutribullet-guide-prepare.jpg","assets/photos/nutribullet-guide-blend.jpg","assets/photos/nutribullet-guide-pour.jpg","assets/photos/bonsenkitchen-sealer-place.jpg","assets/photos/bonsenkitchen-sealer-pulse.jpg","assets/photos/bonsenkitchen-sealer-freezer.jpg","assets/photos/guide-karcher-patio.jpg","assets/photos/guide-karcher-furniture.jpg","assets/photos/guide-karcher-tools.jpg","assets/photos/guide-ingenio-stack.jpg","assets/photos/guide-ingenio-hob.jpg","assets/photos/guide-ingenio-serve.jpg","assets/photos/guide-shark-rug.jpg","assets/photos/guide-shark-stairs.jpg","assets/photos/guide-shark-sofa.jpg","assets/photos/vax-revive-guide-carpet.jpg","assets/photos/vax-revive-guide-stairs.jpg","assets/photos/vax-revive-guide-upholstery.jpg","assets/photos/jbl-charge-6-garden.jpg","assets/photos/jbl-charge-6-pair.jpg","assets/photos/jbl-charge-6-charge.jpg","assets/photos/guide-kindle-illustrations.jpg","assets/photos/guide-kindle-highlights.jpg","assets/photos/guide-kindle-evening.jpg","assets/photos/guide-airpods-listen.jpg","assets/photos/guide-airpods-work.jpg","assets/photos/guide-airpods-charge.jpg","assets/photos/guide-wv1-window.jpg","assets/photos/guide-wv1-shower.jpg","assets/photos/guide-wv1-mirror.jpg","assets/photos/tomorotec-dishes.jpg","assets/photos/tomorotec-produce.jpg","assets/photos/tomorotec-storage-v2.jpg","assets/photos/songmics-glora-measure.jpg","assets/photos/songmics-glora-fit.jpg","assets/photos/songmics-glora-access.jpg","assets/photos/guide-copco-visible.jpg","assets/photos/guide-copco-fit.jpg","assets/photos/guide-copco-reach.jpg","assets/photos/guide-drawcook-loaded.jpg","assets/photos/guide-drawcook-expand.jpg","assets/photos/guide-drawcook-trays.jpg","assets/photos/guide-lifewit-drawer.jpg","assets/photos/guide-lifewit-measure.jpg","assets/photos/guide-lifewit-load.jpg","assets/photos/guide-tesamoll-gap.jpg","assets/photos/guide-tesamoll-draught.jpg","assets/photos/guide-tesamoll-fit.jpg","assets/photos/guide-command-picture-wall.jpg","assets/photos/guide-command-strip-removal.jpg","assets/photos/guide-command-wall-prep.jpg","assets/photos/guide-vileda-petpro-stairs.jpg","assets/photos/guide-vileda-petpro-rinse.jpg","assets/photos/guide-vileda-petpro-sofa.jpg","assets/photos/guide-dish-daddy-rinse.jpg","assets/photos/guide-dish-daddy-pan.jpg","assets/photos/guide-dish-daddy-wash.jpg","assets/photos/guide-oxo-squeegee-tiles.jpg","assets/photos/guide-oxo-squeegee-glass.jpg","assets/photos/guide-oxo-squeegee-store.jpg","assets/photos/guide-spontex-worktop-spill.jpg","assets/photos/guide-spontex-washing-up.jpg","assets/photos/guide-spontex-bathroom-basin.jpg","assets/photos/guide-oxo-dustpan-desk.jpg","assets/photos/guide-oxo-dustpan-crumbs.jpg","assets/photos/guide-oxo-dustpan-storage.jpg","assets/photos/guide-oxo-deep-clean-wiper.jpg","assets/photos/guide-oxo-deep-clean-tap.jpg","assets/photos/guide-oxo-deep-clean-grout.jpg","assets/photos/guide-joseph-filmfoil-use.jpg","assets/photos/guide-joseph-filmfoil-problem.jpg","assets/photos/guide-joseph-filmfoil-measure.jpg","assets/photos/guide-jj-rotating-jars.jpg","assets/photos/guide-jj-rotating-measure.jpg","assets/photos/guide-jj-rotating-turn.jpg","assets/photos/guide-yicen-hinge-damage.jpg","assets/photos/guide-yicen-hinge-fit-plate.jpg","assets/photos/guide-yicen-hinge-refit.jpg","assets/photos/guide-sinkstore-empty-reservoir.jpg","assets/photos/guide-sinkstore-measure-worktop.jpg","assets/photos/guide-sinkstore-organised-tools.jpg","assets/photos/guide-jj-foodpacket-fit.jpg","assets/photos/guide-jj-foodpacket-sachets.jpg","assets/photos/guide-jj-foodpacket-seeds.jpg","assets/photos/guide-duo-lids-door.jpg","assets/photos/guide-duo-lids-drawer.jpg","assets/photos/guide-duo-lids-problem.jpg","assets/photos/guide-jj-under-sink-caddy-clearance.jpg","assets/photos/guide-jj-under-sink-caddy-pull.jpg","assets/photos/guide-jj-under-sink-caddy-sort.jpg","assets/photos/guide-jj-under-shelf-spice-access.jpg","assets/photos/guide-jj-under-shelf-spice-fit.jpg","assets/photos/guide-jj-under-shelf-spice-measure.jpg","assets/photos/guide-oxo-pop-1l-button.jpg","assets/photos/guide-oxo-pop-1l-packets.jpg","assets/photos/guide-oxo-pop-1l-shelf.jpg","assets/photos/guide-oxo-easy-pour-chopper-pour.jpg","assets/photos/guide-oxo-easy-pour-chopper-prep.jpg","assets/photos/guide-oxo-easy-pour-chopper-press.jpg","assets/photos/guide-oxo-garlic-press-clean.jpg","assets/photos/guide-oxo-garlic-press-press.jpg","assets/photos/guide-oxo-garlic-press-setup.jpg","assets/photos/guide-josmimic-door-baskets-clearance.jpg","assets/photos/guide-josmimic-door-baskets-cloths.jpg","assets/photos/guide-josmimic-door-baskets-utility.jpg"]){
    const response=await fetch(new URL(file,base),{cache:'no-store'});assert.ok(response.ok&&response.headers.get('content-type')?.includes('image/jpeg'),file+' image unavailable');
    const size=(await response.arrayBuffer()).byteLength;assert.ok(size>20000&&size<500000,file+' size unexpected');
  }
  const hero=await fetch(new URL('assets/photos/yicen-hinge-repair-card.webp',base),{cache:'no-store'}); assert.ok(hero.ok&&hero.headers.get('content-type')?.includes('image/webp'),'YICEN hero asset unavailable');
  const topdon=await get('guides/topdon-tc004-mini/');
  assert.ok(products.some(p=>p.id==='td-topdon-tc004-mini'&&p.guideSlug==='topdon-tc004-mini'&&p.url==='https://www.amazon.co.uk/dp/B0DJD2P3FF?tag=handyhomefb-21'));
  assert.ok(sitemap.includes('https://gbugiel73.github.io/topdeals73/guides/topdon-tc004-mini/'));
  assert.ok(topdon.includes('Where Is Your Home Losing Heat?')&&(topdon.match(/tag=handyhomefb-21/g)||[]).length===2);
  for (const scene of ['radiator','loft','window','door','wall']) {const res=await fetch(new URL('assets/photos/topdon-'+scene+'.jpg',base),{cache:'no-store'});assert.ok(res.ok&&res.headers.get('content-type')?.includes('image/jpeg'));}
  console.log(JSON.stringify({result:'live-verified',catalogueCount:products.length,selected:plan.selected.map(p=>p.id),affiliateClicksMade:false}));
}
(async()=>{
  for(let i=0;i<12;i++) {
    try { await verify(); return; }
    catch(e) { if(i===11) throw e; console.log('Waiting for Pages: '+e.message); await pause(10000); }
  }
})().catch(e=>{console.error(e);process.exitCode=1;});
