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
const mime = { '.html':'text/html; charset=utf-8', '.js':'text/javascript', '.css':'text/css', '.svg':'image/svg+xml', '.jpg':'image/jpeg', '.png':'image/png' };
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
    assert.ok(state.cards >= 14, 'Missing catalogue cards'); assert.equal(state.brokenImages.length, 0, 'Broken images'); assert.ok(state.scrollWidth <= state.width, 'Horizontal overflow');
    const shot = await send('Page.captureScreenshot', { format:'png', captureBeyondViewport:false });
    fs.writeFileSync(path.join(output, viewport.name + '.png'), Buffer.from(shot.data, 'base64'));
    const interactions = await evaluate(`(() => {const filter=document.querySelector('.filters button[data-filter]:not([data-filter="all"])'); if (!filter) return false; filter.click(); const visible=Array.from(document.querySelectorAll('#featured-products .product-card')).filter(e=>!e.hidden); const ok=visible.length>0 && visible.every(e=>e.dataset.tags.split(' ').includes(filter.dataset.filter)) && visible.length===window.HHP_PRODUCTS.filter(p=>(p.tags||[p.category]).includes(filter.dataset.filter)).length; document.querySelector('.filters button[data-filter="all"]').click(); const toggle=document.querySelector('.menu-toggle'); if (${viewport.mobile} && toggle) {toggle.click(); if(toggle.getAttribute('aria-expanded')!=='true') return false; toggle.click();} return ok;})()`);
    assert.equal(interactions, true, 'Filter or menu failed');
    results.push({viewport:viewport.name,...state,interactions});
  }
  for (const route of ['privacy.html','guides/kitchen-organisation/index.html','guides/small-kitchen-organisation/index.html','guides/spice-storage-ideas/index.html','guides/under-sink-storage/index.html']) {
    await send('Page.navigate', {url:base+route});
    for(let n=0;n<100;n++){if(await evaluate(`document.readyState==='complete' && location.pathname.endsWith(${JSON.stringify(route)})`)) break; await delay(100);}
    const state=await evaluate(`({title:document.title, brokenImages:Array.from(document.images).filter(i=>i.complete&&!i.naturalWidth).map(i=>i.src)})`);
    assert.ok(state.title); assert.equal(state.brokenImages.length,0); results.push({route,...state});
  }
  assert.deepEqual(errors, []);
  fs.writeFileSync(path.join(output,'results.json'), JSON.stringify({result:'pass',results,errors},null,2));
  console.log(JSON.stringify({result:'pass',results,errors}));
}
main().catch(e => { console.error(e.stack); process.exitCode=1; }).finally(() => {
  if(ws) ws.close(); if(browser) browser.kill(); server.close();
});
