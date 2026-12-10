#!/usr/bin/env node
/* Read-only post-deployment verification; never opens an affiliate destination. */
const vm = require('node:vm');

async function main() {
  const date = process.argv[2] || '';
  const dryRun = process.argv[3] === 'true';
  const base = process.env.TOPDEALS_BASE_URL || 'https://gbugiel73.github.io/topdeals73/';
  const response = await fetch(base, { redirect: 'follow' });
  if (!response.ok) throw new Error(`Homepage returned HTTP ${response.status}`);
  const html = await response.text();
  if (!html.includes('<title>Top Deals |') || !html.includes('Affiliate disclosure')) throw new Error('Live homepage is missing the title or affiliate disclosure.');

  const productsResponse = await fetch(new URL('products.js', base), { redirect: 'follow' });
  if (!productsResponse.ok) throw new Error(`Live catalogue returned HTTP ${productsResponse.status}`);
  const context = { window: {} };
  vm.runInNewContext(await productsResponse.text(), context, { timeout: 1000 });
  const products = context.window.HHP_PRODUCTS;
  const original = ['B072R6CLRC', 'B00LW1APOC', 'B000NDKV8U', 'B0CH3JRYX1'];
  const asins = products.map(item => new URL(item.url).pathname.split('/').filter(Boolean).pop());
  if (new Set(products.map(item => item.id)).size !== products.length || new Set(asins).size !== asins.length) {
    throw new Error('The live catalogue contains duplicate product IDs or ASINs.');
  }
  for (const item of products) {
    const url = new URL(item.url);
    if (url.hostname !== 'www.amazon.co.uk' || url.searchParams.getAll('tag').length !== 1 || url.searchParams.get('tag') !== 'handyhomefb-21') {
      throw new Error(`Live CTA for ${item.id} has an incorrect destination or tag.`);
    }
  }
  for (const asin of original) if (!asins.includes(asin)) throw new Error(`An original product ${asin} is missing.`);

  if (/^2026-12-(1[1-7])$/.test(date)) {
    const queue = require('./queue.json');
    const expected = queue.products.filter(item => item.publishDate === date);
    const dueThroughToday = queue.products.filter(item => item.publishDate <= date);
    const published = products.filter(item => expected.some(q => q.id === item.id));
    if (dryRun) {
      if (published.length !== 0) throw new Error('Dry-run deployed queued products prematurely.');
      if (products.length !== original.length) throw new Error('Dry-run changed the existing four-product catalogue.');
    } else {
      if (expected.length !== 2 || published.length !== 2) throw new Error('The public catalogue does not contain the expected pair.');
      if (products.length !== original.length + dueThroughToday.length) {
        throw new Error(`Expected ${original.length + dueThroughToday.length} total catalogue entries after ${date}; found ${products.length}.`);
      }
      const expectedIds = new Set(dueThroughToday.map(item => item.id));
      for (const item of queue.products.filter(item => item.publishDate <= date)) {
        if (!products.some(product => product.id === item.id)) throw new Error(`An earlier scheduled product ${item.id} is missing.`);
      }
      if (products.some(item => item.id.startsWith('td-') && !expectedIds.has(item.id))) {
        throw new Error('The live catalogue contains an item outside the authorised queue dates.');
      }
      for (const item of expected) {
        const live = published.find(product => product.id === item.id);
        const url = new URL(live.url);
        if (url.hostname !== 'www.amazon.co.uk' || url.pathname !== `/dp/${item.asin}` || url.searchParams.getAll('tag').length !== 1 || url.searchParams.get('tag') !== 'handyhomefb-21') {
          throw new Error(`Live CTA for ${item.id} has an incorrect destination or tag.`);
        }
      }
    }
  }
  console.log(JSON.stringify({ result: 'live-check-pass', homepage: response.url, productCount: products.length, date, dryRun, noAffiliateClicks: true }, null, 2));
}

main().catch(error => { console.error(`LIVE CHECK FAILED: ${error.message}`); process.exit(1); });

