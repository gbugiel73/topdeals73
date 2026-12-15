const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const assert = require('node:assert/strict');
const dir = path.join('.github', 'topdeals-weekly');
const read = name => JSON.parse(fs.readFileSync(path.join(dir, name), 'utf8'));
const write = (name, value) => fs.writeFileSync(path.join(dir, name), JSON.stringify(value, null, 2) + '\n');
const arg = (key, fallback) => process.argv.find(x => x.startsWith('--' + key + '='))?.split('=').slice(1).join('=') ?? fallback;
const date = arg('date', new Intl.DateTimeFormat('en-CA', {timeZone:'Europe/London'}).format(new Date()));
const mode = arg('mode', 'deploy');
assert.match(date, /^\d{4}-\d\d-\d\d$/);
assert.ok(['deploy','scheduled'].includes(mode));
const context = {window:{}};
vm.runInNewContext(fs.readFileSync('products.js','utf8'), context, {timeout:1000});
const catalog = Array.from(context.window.HHP_PRODUCTS, p => ({...p}));
const queue = read('queue.json');
const reviews = read('selection-evidence.json');
const listingChecks = read('listing-check.json');
const ids = new Set(), asins = new Set();
function validateLink(p) {
  const u = new URL(p.url);
  assert.equal(u.protocol, 'https:');
  assert.equal(u.hostname, 'www.amazon.co.uk');
  assert.match(u.pathname, /^\/dp\/[A-Z0-9]{10}$/);
  assert.deepEqual(u.searchParams.getAll('tag'), ['handyhomefb-21']);
  return u.pathname.slice(4);
}
for (const p of catalog) {
  const a = validateLink(p);
  assert.ok(p.id && !ids.has(p.id) && !asins.has(a), 'Duplicate catalogue entry');
  ids.add(p.id); asins.add(a);
}
function ageDays(when) {
  return (Date.parse(date + 'T12:00:00Z') - Date.parse(when + 'T12:00:00Z')) / 86400000;
}
function score(e, product) {
  if (!e || !e.problemReason || !e.promotionReason || !e.rights || !e.sources ||
      !e.sources.rating || !e.sources.price || !e.sources.commission ||
      e.sources.listing !== 'https://www.amazon.co.uk/dp/' + product.asin ||
      !e.ukListingCheckedAt || ageDays(e.ukListingCheckedAt) < 0 || ageDays(e.ukListingCheckedAt) > 14 ||
      ageDays(e.observedAt) < 0 || ageDays(e.observedAt) > 30 ||
      !Number.isFinite(ageDays(e.observedAt)) || !Number.isFinite(ageDays(e.ukListingCheckedAt))) return null;
  const demand = e.ratingCount >= 1000 ? 25 : e.ratingCount >= 100 ? 18 : e.ratingCount >= 10 ? 10 : 0;
  // Aggregates provide limited evidence about opinion quality. Full points require a separate review audit.
  const reviews = e.ratingCount >= 100 && e.rating >= 4 ? (e.reviewAudit ? 15 : 8) : 0;
  const price = e.ukPriceGbp > 0 && e.ukPriceGbp <= 20 ? 10 : e.ukPriceGbp <= 40 && e.ukPriceGbp > 0 ? 7 : 0;
  const commission = e.standardRate >= 5 ? 10 : e.standardRate >= 2.5 ? 5 : 0;
  const parts = {problem:Math.min(25, e.problemPoints || 0), demand, reviews,
    promotion:Math.min(15, e.promotionPoints || 0), price, commission};
  if (Object.values(parts).some(n => !Number.isFinite(n) || n < 0)) return null;
  return {parts, total:Object.values(parts).reduce((a,b)=>a+b,0)};
}
const candidates = [
  ...queue.products.filter(p => p.publishDate === date),
  ...(reviews.additionalCandidates || []).filter(p => !p.notBefore || p.notBefore <= date)
];
const considered = [], selected = [];
const alreadyToday = catalog.filter(p => p.factoryPublishedOn === date ||
  queue.products.some(q => q.id === p.id && q.publishDate === date)).length;
if (mode === 'scheduled' && date >= '2026-12-16') {
  const ranked = candidates.map(p => ({p, score:score(reviews.evidence[p.id],p)}))
    .sort((a,b) => (b.score?.total || 0) - (a.score?.total || 0) || a.p.id.localeCompare(b.p.id));
  for (const item of ranked) {
    const p = item.p, s = item.score, evidence = reviews.evidence[p.id];
    let reason = '';
    try {
      const asin = validateLink(p);
      if (asin !== p.asin || !p.name || !p.usefulFor || !p.benefit || !p.limitation ||
          !['organising','walls','draughts','cleaning','kitchen','tools'].includes(p.category)) reason = 'invalid-product';
      else if (ids.has(p.id) || asins.has(asin)) reason = 'duplicate';
      else if (!listingChecks[p.id] || listingChecks[p.id].invalid) reason = 'uk-listing-missing';
      else if (!s || s.total < 80) reason = 'insufficient-evidence-or-score';
      else if (selected.length + alreadyToday >= 2) reason = 'daily-limit';
      else {
        selected.push({...p, score:s});
        ids.add(p.id); asins.add(asin);
      }
    } catch { reason = 'invalid-link'; }
    considered.push({id:p.id, score:s, reason:reason || 'selected',
      linkCheck:listingChecks[p.id] || null, evidenceObservedAt:evidence?.observedAt || null});
  }
}
for (const p of selected) {
  catalog.push({id:p.id,name:p.name,category:p.category,label:p.label,
    description:p.usefulFor + ' ' + p.benefit,check:p.limitation,url:p.url,
    factoryPublishedOn:date});
}
if (selected.length) {
  fs.writeFileSync('products.js', '/* Top Deals catalogue. */\nwindow.HHP_PRODUCTS = ' + JSON.stringify(catalog,null,2) + ';\n');
}
const base = 'https://gbugiel73.github.io/topdeals73/';
const promotions = catalog.map(p => {
  const url = base + '#product-' + encodeURIComponent(p.id);
  const copy = p.description + ' Check the current listing and fit before buying.';
  return {id:p.id, destination:url, disclosure:'Ad / affiliate link. As an Amazon Associate I earn from qualifying purchases.',
    imageNote:'Use original editorial illustration labelled as such. Do not imply hands-on testing.',
    pinterest:{title:p.name + ' | Practical home ideas', description:copy, keywords:[p.category,'UK home ideas','practical storage']},
    facebook:{draft:'Ad | ' + p.name + '. ' + copy + ' ' + url},
    tiktok:{hook:'A practical idea for ' + (p.label || p.category), script:p.name + '. ' + p.check, cta:'Read the guide on TopDeals73.'},
    youtubeShorts:{title:p.name + ' | Home idea', script:copy + ' ' + p.check, cta:'Explore the TopDeals73 product page.'}};
});
write('promotion-library.json', promotions);
write('run-plan.json', {date,mode,selected:selected.map(p=>({id:p.id,asin:p.asin,name:p.name,score:p.score})),considered,catalogueCount:catalog.length});
console.log(JSON.stringify({date,mode,selected:selected.map(p=>p.id),considered,catalogueCount:catalog.length}));
