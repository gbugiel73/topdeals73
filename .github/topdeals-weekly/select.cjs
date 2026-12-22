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
const MAX_STOCK_AGE_DAYS = 2;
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
function ageDays(when, onDate=date) {
  return (Date.parse(onDate + 'T12:00:00Z') - Date.parse(when + 'T12:00:00Z')) / 86400000;
}
// A successful HTTP HEAD is not proof of current UK stock or exact variant.
function validStockProof(e, product, onDate = date) {
  const proof = e?.stockProof;
  const age = proof && (Date.parse(onDate+'T12:00:00Z') - Date.parse(proof.observedAt+'T12:00:00Z')) / 86400000;
  return proof?.asin === product.asin && proof.marketplace === 'UK' &&
    proof.condition === 'new' && proof.available === true &&
    typeof proof.variant === 'string' && proof.variant.trim().length > 0 &&
    proof.source === 'https://www.amazon.co.uk/dp/' + product.asin &&
    /^\d{4}-\d\d-\d\d$/.test(proof.observedAt || '') &&
    Number.isFinite(age) && age >= 0 && age <= MAX_STOCK_AGE_DAYS;
}
function score(e, product, onDate=date) {
  if (!e || !e.problemReason || !e.promotionReason || !e.rights || !e.sources ||
      !e.sources.rating || !e.sources.price || !e.sources.commission ||
      e.sources.listing !== 'https://www.amazon.co.uk/dp/' + product.asin ||
      !e.ukListingCheckedAt || ageDays(e.ukListingCheckedAt,onDate) < 0 || ageDays(e.ukListingCheckedAt,onDate) > 14 ||
      ageDays(e.observedAt,onDate) < 0 || ageDays(e.observedAt,onDate) > 30 ||
      !Number.isFinite(ageDays(e.observedAt,onDate)) || !Number.isFinite(ageDays(e.ukListingCheckedAt,onDate))) return null;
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
      if (asin !== p.asin || !p.name || !p.label || !p.usefulFor || !p.benefit || !p.limitation ||
          !['organising','walls','draughts','cleaning','kitchen','tools'].includes(p.category)) reason = 'invalid-product';
      else if (ids.has(p.id) || asins.has(asin)) reason = 'duplicate';
      else if (!listingChecks[p.id] || listingChecks[p.id].status !== 200 || listingChecks[p.id].reachable !== true || listingChecks[p.id].invalid) reason = 'uk-listing-unverified';
      else if (!validStockProof(evidence,p)) reason = 'uk-new-stock-or-variant-unverified';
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
// Count only distinct unpublished candidates which could pass the recorded-evidence gate.
// For future dates no live HEAD is attempted today; call this a PREVERIFIED pool,
// not guaranteed inventory. A listing must still pass its own publication-day check.
const poolIds = new Set(ids), poolAsins = new Set(asins);
const preverifiedRemaining = [];
const missedDated = queue.products.filter(p => p.publishDate < date && !ids.has(p.id) && !asins.has(p.asin)).map(p => p.id);
for (const p of [...queue.products.filter(p => p.publishDate >= date), ...(reviews.additionalCandidates || [])]) {
  try {
    const asin = validateLink(p);
    if (asin !== p.asin || poolIds.has(p.id) || poolAsins.has(asin) || !p.name || !p.label || !p.usefulFor || !p.benefit || !p.limitation ||
      !['organising','walls','draughts','cleaning','kitchen','tools'].includes(p.category)) continue;
    const futureDate = p.publishDate || (p.notBefore && p.notBefore > date ? p.notBefore : date);
    if (!/^\d{4}-\d\d-\d\d$/.test(futureDate)) continue;
    const e=reviews.evidence[p.id];
    if (!validStockProof(e,p,futureDate) || (score(e,p,futureDate)?.total || 0) < 80) continue;
    if (futureDate === date && mode === 'scheduled' && (listingChecks[p.id]?.status !== 200 || listingChecks[p.id]?.reachable !== true || listingChecks[p.id]?.invalid)) continue;
    poolIds.add(p.id); poolAsins.add(asin);
    preverifiedRemaining.push({id:p.id,asin,eligibleFrom:futureDate});
  } catch { /* malformed data never count towards supply */ }
}
const queueStatus = {
  requestedToday:mode==='scheduled' ? Math.max(0,2-alreadyToday) : 0,
  alreadyToday, addedToday:selected.length,
  preverifiedRemaining:preverifiedRemaining.length,
  remainingCandidates:preverifiedRemaining,
  lowPool:preverifiedRemaining.length<6,
  missedDated,
  status: mode!=='scheduled' ? 'NOT_SCHEDULED' :
    alreadyToday+selected.length>=2 ? 'DAILY_TARGET_MET' :
    selected.length ? 'PARTIAL_DAILY_TARGET' : 'BLOCKED_NO_ELIGIBLE_CANDIDATES'
};
if (mode==='scheduled' && queueStatus.lowPool) console.warn('::warning::TopDeals73 verified supply below six; remaining '+queueStatus.preverifiedRemaining+'. Replenishment needed.');
if (mode==='scheduled' && queueStatus.status==='BLOCKED_NO_ELIGIBLE_CANDIDATES') console.warn('::warning::TopDeals73 added zero products; publication target blocked, see considered reasons and missed dates.');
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
write('run-plan.json', {date,mode,selected:selected.map(p=>({id:p.id,asin:p.asin,name:p.name,score:p.score})),considered,catalogueCount:catalog.length,queueStatus});
console.log(JSON.stringify({date,mode,selected:selected.map(p=>p.id),considered,catalogueCount:catalog.length,queueStatus}));
