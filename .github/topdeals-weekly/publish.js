#!/usr/bin/env node
/* Idempotent, fail-closed publisher for the Top Deals static catalogue. */
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function arg(name, fallback = '') {
  const prefix = `--${name}=`;
  const found = process.argv.find(value => value.startsWith(prefix));
  return found ? found.slice(prefix.length) : fallback;
}

function fail(message) {
  console.error(`PUBLISH BLOCKED: ${message}`);
  process.exit(1);
}

const queuePath = path.resolve(process.cwd(), arg('queue', 'modules/affiliate-website/weekly-launch/queue.json'));
const catalogPath = path.resolve(process.cwd(), arg('catalog', 'modules/affiliate-website/products.js'));
const requestedDate = arg('date', new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/London' }).format(new Date()));
const dryRun = arg('dry-run', 'false').toLowerCase() === 'true';

let queue;
let catalogSource;
try {
  queue = JSON.parse(fs.readFileSync(queuePath, 'utf8'));
  catalogSource = fs.readFileSync(catalogPath, 'utf8');
} catch (error) {
  fail(`Could not read queue/catalogue: ${error.message}`);
}

if (!/^2026-12-(1[1-7])$/.test(requestedDate)) {
  if (requestedDate > queue.window.end) {
    console.log(JSON.stringify({ result: 'no-op', date: requestedDate, reason: 'The seven-day queue has ended.' }));
    process.exit(0);
  }
  fail(`Date ${requestedDate} is outside the authorised 11-17 December 2026 publication window.`);
}

const context = { window: {} };
try {
  vm.runInNewContext(catalogSource, context, { timeout: 1000, filename: 'products.js' });
} catch (error) {
  fail(`Could not parse existing product catalogue: ${error.message}`);
}
const current = context.window.HHP_PRODUCTS;
if (!Array.isArray(current)) fail('Existing catalogue did not expose window.HHP_PRODUCTS.');

const expectedOriginals = new Set(queue.existingAsins);
const currentAsins = new Set(current.map(product => new URL(product.url).pathname.split('/').filter(Boolean).pop()));
for (const asin of expectedOriginals) {
  if (!currentAsins.has(asin)) fail(`Existing product ${asin} is missing; preserve the previous catalogue.`);
}

const due = queue.products.filter(product => product.publishDate === requestedDate);
if (due.length === 0) {
  console.log(JSON.stringify({ result: 'no-op', date: requestedDate, reason: 'No queued products for this date.' }));
  process.exit(0);
}
if (due.length !== 2) fail(`${requestedDate} has ${due.length} queued items; exactly two are required.`);

const already = due.filter(product => current.some(item => item.id === product.id && new URL(item.url).pathname.endsWith(product.asin)));
if (already.length === due.length) {
  console.log(JSON.stringify({ result: 'idempotent-no-op', date: requestedDate, productIds: due.map(item => item.id) }));
  process.exit(0);
}
if (already.length !== 0) fail('Only part of today\'s pair is present. No write or deployment will occur.');

const queuedIds = new Set();
const queuedAsins = new Set();
for (const product of due) {
  if (queuedIds.has(product.id) || queuedAsins.has(product.asin)) fail('The daily queue contains a duplicate product ID or ASIN.');
  queuedIds.add(product.id);
  queuedAsins.add(product.asin);
  if (expectedOriginals.has(product.asin) || currentAsins.has(product.asin)) fail(`ASIN ${product.asin} duplicates a live item; refusing to publish.`);
  const url = new URL(product.url);
  if (url.hostname !== 'www.amazon.co.uk' || url.pathname !== `/dp/${product.asin}` || url.searchParams.getAll('tag').length !== 1 || url.searchParams.get('tag') !== queue.trackingTag) {
    fail(`Affiliate URL for ${product.id} is malformed or has the wrong tag.`);
  }
  if (!product.usefulFor || !product.benefit || !product.limitation || !product.sourceUrl || !product.art) {
    fail(`Product ${product.id} is missing editorial, limitation, source, or artwork-rights data.`);
  }
}

const additions = due.map(product => ({
  id: product.id,
  name: product.name,
  category: product.category,
  label: product.label,
  description: `${product.usefulFor} ${product.benefit}`,
  check: product.limitation,
  url: product.url,
  art: product.art
}));

console.log(JSON.stringify({ result: dryRun ? 'dry-run-pass' : 'published-to-catalogue', date: requestedDate, productIds: due.map(item => item.id), asins: due.map(item => item.asin), tag: queue.trackingTag, noAffiliateClicksMade: true }, null, 2));
if (!dryRun) {
  const output = `/* Existing catalogue plus dated, idempotently published weekly picks. */\nwindow.HHP_PRODUCTS = ${JSON.stringify([...current, ...additions], null, 2)};\n`;
  fs.writeFileSync(catalogPath, output, 'utf8');
}

