// Run a normal headless Chrome session against an isolated, read-only site server.
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const http = require('node:http');
const { spawn } = require('node:child_process');
const assert = require('node:assert/strict');
const root = path.resolve(process.argv[2]);
const output = path.resolve(process.argv[3]);
const chrome = process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const mime = { '.html':'text/html; charset=utf-8', '.js':'text/javascript', '.css':'text/css', '.svg':'image/svg+xml', '.jpg':'image/jpeg', '.png':'image/png', '.webp':'image/webp' };
const server = http.createServer((req, res) => {
  let file;
  try {
    const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    file = path.resolve(root, '.' + pathname);
    if (!file.startsWith(root + path.sep) && file !== root) throw Error('outside root');
    if (fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
    res.writeHead(200, { 'Content-Type': mime[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  } catch { res.writeHead(404); res.end('Not found'); }
});
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
let browser, ws, profile;
async function main() {
  fs.mkdirSync(output, { recursive: true });
  profile = fs.mkdtempSync(path.join(os.tmpdir(), 'topdeals-qa-'));
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}/`;
  let browserLog = '';
  browser = spawn(chrome, ['--headless=new', '--no-first-run', '--no-default-browser-check', '--remote-debugging-port=0', '--user-data-dir=' + profile, 'about:blank'], { windowsHide: true, stdio: ['ignore','ignore','pipe'] });
  browser.stderr.on('data', data => { browserLog = (browserLog + data.toString()).slice(-3000); });
  browser.on('error', error => { browserLog += error.message; });
  let portFile = path.join(profile, 'DevToolsActivePort');
  for (let n = 0; n < 150 && !fs.existsSync(portFile); n++) await delay(100);
  if (!fs.existsSync(portFile)) throw Error('Chrome did not expose its local debugging endpoint. ' + browserLog + ' exit=' + browser.exitCode);
  const port = fs.readFileSync(portFile, 'utf8').split('\n')[0];
  const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  const target = targets.find(t => t.type === 'page');
  ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
  let id = 0;
  const pending = new Map(), errors = [];
  ws.onmessage = event => {
    const msg = JSON.parse(event.data);
    if (msg.id) { const p = pending.get(msg.id); if (p) { pending.delete(msg.id); msg.error ? p.reject(Error(msg.error.message)) : p.resolve(msg.result); } }
    else if (msg.method === 'Runtime.exceptionThrown') errors.push(msg.params.exceptionDetails.text);
    else if (msg.method === 'Network.loadingFailed' && !msg.params.canceled) errors.push(msg.params.errorText);
  };
  const send = (method, params = {}) => new Promise((resolve, reject) => { const n = ++id; pending.set(n, {resolve,reject}); ws.send(JSON.stringify({ id:n, method, params })); });
  const evaluate = async expression => { const r = await send('Runtime.evaluate', { expression, returnByValue:true, awaitPromise:true }); if (r.exceptionDetails) throw Error(r.exceptionDetails.text); return r.result.value; };
  await send('Page.enable'); await send('Runtime.enable'); await send('Network.enable');
  const results = [];
  for (const viewport of [{name:'desktop',width:1440,height:900,mobile:false},{name:'mobile',width:390,height:844,mobile:true}]) {
    await send('Emulation.setDeviceMetricsOverride', { width:viewport.width, height:viewport.height, deviceScaleFactor:1, mobile:viewport.mobile });
    await send('Page.navigate', {url:base});
    for (let n=0; n<100; n++) { if (await evaluate(`document.readyState === 'complete' && !!document.querySelector('#featured-products .product-card')`)) break; await delay(100); }
    await evaluate(`Promise.all(Array.from(document.images, i => { i.loading='eager'; return i.decode().catch(()=>null); }))`);
    const state = await evaluate(`({ title:document.title, cards:document.querySelectorAll('#featured-products .product-card').length, brokenImages:Array.from(document.images).filter(i=>!i.complete || !i.naturalWidth).map(i=>i.src), width:document.documentElement.clientWidth, scrollWidth:document.documentElement.scrollWidth, menu:!!document.querySelector('.menu-toggle'), css:getComputedStyle(document.querySelector('.hero')).position })`);
    assert.ok(state.cards >= 14, 'Missing catalogue cards');
    const editorial = await evaluate(`({ spotlight:[...document.querySelectorAll('#spotlight .wow-card')].map(c=>({id:c.id,url:c.querySelector('a.amazon-button').href,ready:c.querySelector('img').naturalWidth>0})), retired:["td-vonhaus-92-piece-tool-set","td-stanley-5m-tape-measure","td-oxo-kitchen-herb-scissors","td-scrub-daddy-damp-duster","td-oxo-jar-opener"].filter(id=>document.getElementById('product-'+id)), visible:document.querySelectorAll('#featured-products .product-card').length, expected:window.HHP_PRODUCTS.filter(p=>!["td-vonhaus-92-piece-tool-set","td-stanley-5m-tape-measure","td-oxo-kitchen-herb-scissors","td-scrub-daddy-damp-duster","td-oxo-jar-opener"].includes(p.id)).length })`);
    assert.equal(editorial.spotlight.length,10,'Expected ten spotlight picks');
    assert.deepEqual(editorial.spotlight.map(c=>new URL(c.url).pathname),["/dp/B09RZPB79W","/dp/B0F4KGVW8P","/dp/B0FQTB3PC8","/dp/B073XNK45P","/dp/B0FDWQRBVB","/dp/B0F2J4S6CD","/dp/B01N39HGLD","/dp/B0FSQ2LYV2","/dp/B0CNPMFV35","/dp/B0FGY45H19"]);
    assert.ok(editorial.spotlight.every(c=>c.ready && new URL(c.url).hostname==='www.amazon.co.uk' && new URL(c.url).searchParams.get('tag')==='handyhomefb-21'),'Spotlight image or affiliate link failed');
    assert.deepEqual(editorial.retired,[],'Retired product is visible');
    assert.equal(editorial.visible,editorial.expected,'Unexpected accessory count'); assert.equal(state.brokenImages.length, 0, 'Broken images'); assert.ok(state.scrollWidth <= state.width, 'Horizontal overflow');
    const shot = await send('Page.captureScreenshot', { format:'png', captureBeyondViewport:false });
    fs.writeFileSync(path.join(output, viewport.name + '.png'), Buffer.from(shot.data, 'base64'));
    const interactions = await evaluate(`(() => {const filter=document.querySelector('.filters button[data-filter]:not([data-filter="all"])'); if (!filter) return false; filter.click(); const visible=Array.from(document.querySelectorAll('#featured-products .product-card')).filter(e=>!e.hidden); const ok=visible.length>0 && visible.every(e=>e.dataset.tags.split(' ').includes(filter.dataset.filter)) && visible.length===window.HHP_PRODUCTS.filter(p=>!["td-vonhaus-92-piece-tool-set","td-stanley-5m-tape-measure","td-oxo-kitchen-herb-scissors","td-scrub-daddy-damp-duster","td-oxo-jar-opener"].includes(p.id)&&(p.tags||[p.category]).includes(filter.dataset.filter)).length; document.querySelector('.filters button[data-filter="all"]').click(); const toggle=document.querySelector('.menu-toggle'); if (${viewport.mobile} && toggle) {toggle.click(); if(toggle.getAttribute('aria-expanded')!=='true') return false; toggle.click();} return ok;})()`);
    assert.equal(interactions, true, 'Filter or menu failed');
    results.push({viewport:viewport.name,...state,interactions});
  }
  for (const route of ['privacy.html','guides/kitchen-organisation/index.html','guides/small-kitchen-organisation/index.html','guides/spice-storage-ideas/index.html','guides/under-sink-storage/index.html']) {
    await send('Page.navigate', {url:base+route});
    for(let n=0;n<100;n++){if(await evaluate(`document.readyState==='complete' && location.pathname.endsWith(${JSON.stringify(route)})`)) break; await delay(100);}
    const state=await evaluate(`({title:document.title, brokenImages:Array.from(document.images).filter(i=>i.complete&&!i.naturalWidth).map(i=>i.src)})`);
    assert.ok(state.title); assert.equal(state.brokenImages.length,0); results.push({route,...state});
  }
  // Pilot guide: retired the rejected animation; three corrected static scenes and two CTAs.
  for (const viewport of [{name:'desktop',width:1440,height:900,mobile:false},{name:'mobile',width:390,height:844,mobile:true}]) {
    await send('Emulation.setDeviceMetricsOverride', {width:viewport.width,height:viewport.height,deviceScaleFactor:1,mobile:viewport.mobile});
    await send('Page.navigate',{url:base+'guides/vax-spotwash-duo/'});
    for(let n=0;n<100;n++){if(await evaluate("document.readyState==='complete' && !!document.getElementById('vax-title')")) break; await delay(100);}
    await evaluate(`Promise.race([Promise.all(Array.from(document.images, i=>{i.loading='eager';return i.decode().catch(()=>null)})),new Promise(resolve=>setTimeout(resolve,15000))])`);
    const vax=await evaluate(`({heading:document.querySelector('h1').innerText,photos:document.querySelectorAll('.vax-tile img').length,animations:document.querySelectorAll('#vax-play, #vax-demo, video').length,ctaAfterPhotos:!!document.querySelector('#everyday-use .vax-buttons a[rel~="sponsored"]'),ctaAtBottom:!!document.querySelector('.vax-bottom a[rel~="sponsored"]'),ctaFont:[...document.querySelectorAll('.vax-main a[rel~="sponsored"]')].map(a=>getComputedStyle(a).fontSize),links:[...document.querySelectorAll('.vax-main a[rel~="sponsored"]')].map(a=>({asin:new URL(a.href).pathname,tag:new URL(a.href).searchParams.get('tag')})),width:document.documentElement.clientWidth,scrollWidth:document.documentElement.scrollWidth,brokenImages:[...document.images].filter(i=>!i.complete||!i.naturalWidth).length})`);
    assert.ok(vax.heading.includes('Sofa stains and spills.'),'Pilot heading missing');
    assert.equal(vax.photos,3,'Three scenario images missing'); assert.equal(vax.animations,0,'Rejected animation must be removed');
    assert.equal(vax.links.length,2); assert.ok(vax.ctaFont.every(x=>x==='16px'),'Pilot CTA font'); assert.ok(vax.ctaAfterPhotos&&vax.ctaAtBottom,'Pilot CTA positions');
    assert.ok(vax.links.every(a=>a.asin==='/dp/B09RZPB79W'&&a.tag==='handyhomefb-21'),'Pilot affiliate link failed');
    assert.equal(vax.brokenImages,0,'Pilot broken image');
    assert.ok(vax.scrollWidth<=vax.width,'Pilot horizontal overflow');
    results.push({route:'guides/vax-spotwash-duo/',viewport:viewport.name,...vax});
    const shot=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});
    fs.writeFileSync(path.join(output,'vax-'+viewport.name+'.png'),Buffer.from(shot.data,'base64'));
  }

  // Product buying guides: every route, 3 photographs, correct affiliate links, mobile/desktop.
  const guideTargets = [["ninja-dual-zone-76l","ninja-dual-zone","B0F4KGVW8P"],["oneisall-pg08","oneisall-pg08","B0FQTB3PC8"],["pro-breeze-12l-dehumidifier","probreeze-12l","B073XNK45P"],["lamicall-tyre-inflator","lamicall-inflator","B0FDWQRBVB"],["tefal-aerosteam","tefal-aerosteam","B0F2J4S6CD"],["nutribullet-900","nutribullet-900","B01N39HGLD"],["bonsenkitchen-sealer","bonsenkitchen-sealer","B0FSQ2LYV2"],["karcher-k2-classic","karcher-k2","B0CNPMFV35"],["tefal-ingenio-serenity","tefal-ingenio","B0FGY45H19"],["shark-lift-away","shark-lift-away","B08CKWG1L9"],["vax-rapid-power-revive","vax-revive","B07KBLRTGB"],["jbl-charge-6","jbl-charge-6","B0DXKNBQS6"],["kindle-colorsoft","kindle-colorsoft","B0CX8MQF7R"],["apple-airpods-5","airpods-5","B0HJB781TY"],["karcher-wv1","product-karcher-wv1","B0CH3JRYX1"],["tomorotec-roll-up-dish-drying-rack","product-td-v5-roll","B0DJ6YN15T"],["songmics-glora-under-sink-organiser","product-td-v5-rack","B0H6KNK9S4"],["copco-three-tier-spice-rack","product-td-v5-copco","B07DR34Q8C"],["joseph-joseph-drawerstore-cookware","product-td-v5-trays","B08QGZTXNR"],["lifewit-spice-drawer-organiser","product-td-v5-lifewit","B0B3X3TLVM"],["tesamoll-e-profile","product-tesamoll-e-profile","B000NDKV8U"],["command-medium-picture-hanging-strips","product-command-medium-strips","B00LW1APOC"],["vileda-petpro-electrostatic-brush","product-td-vileda-petpro-brush","B0CQ5CDGNC"],["scrub-daddy-dish-wand","product-td-scrub-daddy-dish-wand","B09WW4J6NM"],["oxo-stainless-steel-squeegee","product-td-oxo-stainless-squeegee","B000NZKHKU"],["spontex-scrub-wipe-cleaning-pad","product-td-spontex-scrub-wipe-pad","B08CBKDVZM"],["oxo-compact-dustpan-brush","product-td-oxo-compact-dustpan-brush","B00940DUEK"],["oxo-deep-clean-brush-set","product-td-oxo-deep-clean-brush-set","B003M8GMS6"],["joseph-joseph-film-foil-bag-organiser","product-td-v5-wrap","B08QH3QBCR"],["joseph-joseph-rotating-organiser","product-td-v5-turn","B08QH4Z8ZM"],["yicen-cupboard-hinge-repair-plates","product-td-yicen-hinge-repair-plates","B09MLF9Y6G"],["joseph-joseph-sinkstore-tiered-sink-tidy","product-td-v5-tidy","B0CQTGJ3J8"],["joseph-joseph-food-packet-organiser","product-td-v5-packet","B0H467FNKK"],["joseph-joseph-duo-lid-holders","product-td-joseph-joseph-lid-holders","B0C61Y7RPB"],["joseph-joseph-under-sink-caddy","product-td-joseph-joseph-under-sink-caddy","B08QH23M2P"],["joseph-joseph-under-shelf-spice-rack","product-td-joseph-joseph-cupboardstore-spice-rack","B07R4P8JT6"],["oxo-pop-small-square-short-1l","product-td-oxo-pop-square-short-1l","B077VLKNW6"],["oxo-easy-pour-chopper","product-td-oxo-easy-pour-591","B01BKWJ86I"],["oxo-garlic-press-built-in-cleaner","product-td-oxo-garlic-built-in","B00HEZ888K"],["josmimic-cupboard-door-baskets","product-td-v5-baskets","B0H111ZJ57"],["depstech-ds300-dual-lens","product-td-depstech-ds300-dual-lens","B0928Q3T42"],["songmics-vacuum-storage-bags","product-td-songmics-vacuum-storage-bags","B0GC556ND9"],["leebein-electric-spin-scrubber","product-td-leebein-ans8050-spin-scrubber","B0GF1V16L4"],["snowpea-basic-shoe-dryer","product-td-snowpea-basic-shoe-dryer","B08MFDHJ1J"]];
  for (const viewport of [{name:'desktop',width:1440,height:900,mobile:false},{name:'mobile',width:390,height:844,mobile:true}]) {
    await send('Emulation.setDeviceMetricsOverride',{width:viewport.width,height:viewport.height,deviceScaleFactor:1,mobile:viewport.mobile});
    await send('Page.navigate',{url:base});
    for(let n=0;n<100;n++){if(await evaluate("document.readyState==='complete' && !!document.querySelector('#spotlight .wow-card')"))break;await delay(100);}
    for (const [slug,cardId,asin] of guideTargets) {
      const count=await evaluate("Array.from(document.getElementById("+JSON.stringify(cardId)+").querySelectorAll('a')).filter(a=>new URL(a.href).pathname.endsWith('/guides/"+slug+"/')).length");
      assert.equal(count,3,cardId+' must have photo, heading and guide links');
    }
    for (const [slug,cardId,asin] of guideTargets) {
      const route='guides/'+slug+'/';
      await send('Page.navigate',{url:base+route});
      for(let n=0;n<100;n++){if(await evaluate("document.readyState==='complete' && location.pathname.endsWith("+JSON.stringify('/'+route)+") && !!document.getElementById('product-title')"))break;await delay(100);}
      await evaluate("Promise.race([Promise.all(Array.from(document.images,i=>{i.loading='eager';return i.decode().catch(()=>null)})),new Promise(resolve=>setTimeout(resolve,15000))])");
      const state=await evaluate("(()=>{const f=document.querySelector('.vax-faq details');f.querySelector('summary').click();return {heading:document.querySelector('h1').innerText,canonical:document.querySelector('link[rel=canonical]').href,faqOpened:f.open,photos:document.querySelectorAll('.vax-tile img').length,ctaAfterPhotos:!!document.querySelector('#everyday-use .vax-three + .vax-buttons a[rel~=sponsored]'),ctaAtBottom:!!document.querySelector('.vax-bottom a[rel~=sponsored]'),labels:document.querySelectorAll('.vax-art-label').length,ctaFont:[...document.querySelectorAll('main a[rel~=sponsored]')].map(a=>getComputedStyle(a).fontSize),links:[...document.querySelectorAll('main a[rel~=sponsored]')].map(a=>({asin:new URL(a.href).pathname,tag:new URL(a.href).searchParams.get('tag')})),width:document.documentElement.clientWidth,scrollWidth:document.documentElement.scrollWidth,brokenImages:[...document.images].filter(i=>!i.complete||!i.naturalWidth).length,videos:document.querySelectorAll('video').length};})()");
      assert.ok(state.heading.length>10,slug+' missing heading');
      assert.equal(state.canonical,'https://gbugiel73.github.io/topdeals73/'+route,slug+' canonical');
      assert.ok(state.faqOpened,slug+' FAQ failed');assert.equal(state.photos,3);assert.equal(state.labels,3);assert.equal(state.videos,0);
      assert.equal(state.links.length,2);assert.ok(state.ctaFont.every(x=>x==='16px'),slug+' CTA font');assert.ok(state.ctaAfterPhotos && state.ctaAtBottom,slug+' CTA positions');assert.ok(state.links.every(a=>a.asin==='/dp/'+asin&&a.tag==='handyhomefb-21'),slug+' affiliate links');
      assert.ok(state.scrollWidth<=state.width,slug+' horizontal overflow');assert.equal(state.brokenImages,0,slug+' broken images');
      results.push({route,viewport:viewport.name,...state});
      await evaluate("document.getElementById('everyday-use').scrollIntoView({block:'start'});true");
      const shot=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});
      fs.writeFileSync(path.join(output,slug+'-'+viewport.name+'.png'),Buffer.from(shot.data,'base64'));
    }
  }

  // TOPDON winter guide uses five photos and two featured scenarios.
  for (const viewport of [{name:'desktop',width:1440,height:900,mobile:false},{name:'mobile',width:390,height:844,mobile:true}]) {
    await send('Emulation.setDeviceMetricsOverride',{width:viewport.width,height:viewport.height,deviceScaleFactor:1,mobile:viewport.mobile});
    await send('Page.navigate',{url:base});
    for(let n=0;n<100;n++){if(await evaluate("document.readyState==='complete' && !!document.getElementById('product-td-topdon-tc004-mini')"))break;await delay(100);}
    assert.equal(await evaluate("Array.from(document.getElementById('product-td-topdon-tc004-mini').querySelectorAll('a')).filter(a=>a.href.endsWith('/guides/topdon-tc004-mini/')).length"),3);
    await send('Page.navigate',{url:base+'guides/topdon-tc004-mini/'});
    for(let n=0;n<100;n++){if(await evaluate("document.readyState==='complete' && !!document.getElementById('product-title') && location.pathname.endsWith('/topdon-tc004-mini/')"))break;await delay(100);}
    await evaluate("Promise.race([Promise.all(Array.from(document.images,i=>{i.loading='eager';return i.decode().catch(()=>null)})),new Promise(resolve=>setTimeout(resolve,15000))])");
    const state=await evaluate("({ heading:document.querySelector('h1').innerText,photos:[...document.images].map(i=>({src:i.src,loaded:!!i.naturalWidth})),insets:document.querySelectorAll('.thermal-inset').length,links:[...document.querySelectorAll('main a[rel~=sponsored]')].map(a=>({href:a.href,font:getComputedStyle(a).fontSize})),first:!!document.querySelector('#everyday-use a[rel~=sponsored]'),last:!!document.querySelector('.vax-bottom a[rel~=sponsored]'),width:document.documentElement.clientWidth,scrollWidth:document.documentElement.scrollWidth,canonical:document.querySelector('link[rel=canonical]').href,video:document.querySelectorAll('video').length})");
    assert.ok(state.heading.includes('Where Is Your Home Losing Heat?'));
    assert.equal(state.photos.length,5);assert.ok(state.photos.every(p=>p.loaded));assert.ok(state.photos[0].src.endsWith('topdon-radiator.jpg')&&state.photos[1].src.endsWith('topdon-loft.jpg'));
    assert.equal(state.insets,5);assert.equal(state.links.length,2);assert.ok(state.links.every(a=>a.href==='https://www.amazon.co.uk/dp/B0DJD2P3FF?tag=handyhomefb-21'&&a.font==='16px'));assert.ok(state.first&&state.last);
    assert.equal(state.canonical,'https://gbugiel73.github.io/topdeals73/guides/topdon-tc004-mini/');assert.ok(state.scrollWidth<=state.width);assert.equal(state.video,0);
    results.push({route:'guides/topdon-tc004-mini/',viewport:viewport.name,...state});
    const shot=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});fs.writeFileSync(path.join(output,'topdon-'+viewport.name+'.png'),Buffer.from(shot.data,'base64'));
  }

  // Validate optional analytics preferences locally without sending tracker requests.
  await send('Page.navigate',{url:base});
  for(let n=0;n<100;n++){if(await evaluate("document.readyState==='complete' && !!document.getElementById('td-analytics-notice')"))break;await delay(100);}
  const analyticsChoice=await evaluate("(()=>{const n=document.getElementById('td-analytics-notice');const f=document.getElementById('td-analytics-settings');if(!n||!f)return null;const b=[...n.querySelectorAll('button')];b[1].click();const denied=localStorage.getItem('topdeals73_analytics_choice_v1')==='deny'&&n.hidden;f.click();const reopened=!n.hidden;b[0].click();const allowed=localStorage.getItem('topdeals73_analytics_choice_v1')==='allow';f.click();b[1].click();return {denied,reopened,allowed,externalScript:!!document.querySelector('script[src*=\"cloud.umami.is\"]')};})()");
  assert.ok(analyticsChoice && analyticsChoice.denied && analyticsChoice.reopened && analyticsChoice.allowed && !analyticsChoice.externalScript,'Analytics choice/local no-tracking test failed');
  results.push({route:'analytics-consent-local',...analyticsChoice});
  assert.deepEqual(errors, []);
  fs.writeFileSync(path.join(output,'results.json'), JSON.stringify({result:'pass',results,errors},null,2));
  console.log(JSON.stringify({result:'pass',results,errors}));
}
main().catch(e => { console.error(e.stack); process.exitCode=1; }).finally(() => {
  if(ws) ws.close(); if(browser) browser.kill(); server.close();
});
