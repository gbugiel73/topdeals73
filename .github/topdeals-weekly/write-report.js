#!/usr/bin/env node
/* Append one run record and, on the final date, build a seven-day summary. */
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function arg(name, fallback = '') {
  const prefix = `--${name}=`;
  const found = process.argv.find(value => value.startsWith(prefix));
  return found ? found.slice(prefix.length) : fallback;
}
function readCatalogue(file) {
  const context = { window: {} };
  vm.runInNewContext(fs.readFileSync(file, 'utf8'), context, { timeout: 1000, filename: 'products.js' });
  if (!Array.isArray(context.window.HHP_PRODUCTS)) throw new Error('Catalogue is missing window.HHP_PRODUCTS.');
  return context.window.HHP_PRODUCTS;
}

const date = arg('date');
if (!/^2026-12-(1[1-7])$/.test(date)) throw new Error(`Refusing to report outside the authorised window: ${date}`);
const queue = JSON.parse(fs.readFileSync(path.resolve(arg('queue', '.github/topdeals-weekly/queue.json')), 'utf8'));
const products = readCatalogue(path.resolve(arg('catalog', 'products.js')));
const logPath = path.resolve(arg('log', '.github/topdeals-weekly/publication-log.json'));
const summaryPath = path.resolve(arg('summary', '.github/topdeals-weekly/weekly-summary.md'));
let records = [];
if (fs.existsSync(logPath)) records = JSON.parse(fs.readFileSync(logPath, 'utf8'));
if (!Array.isArray(records)) throw new Error('Publication log must be a JSON array.');
const dryRun = arg('dry-run', 'false') === 'true';
const due = queue.products.filter(item => item.publishDate === date);
const catalogued = new Set(products.map(item => item.id));
const stepNames = ['checkout', 'publish', 'catalogueCommit', 'pagesBuild', 'deployment', 'liveVerification', 'browserInstall', 'visualReview', 'screenshots'];
const outcomes = Object.fromEntries(stepNames.map(name => [name, arg(name, 'skipped')]));
const errors = stepNames.filter(name => ['failure', 'cancelled'].includes(outcomes[name])).map(name => `${name}: ${outcomes[name]}`);
const sameRun = records.findIndex(item => item.runId === arg('run-id', 'local-test') && item.runAttempt === Number(arg('run-attempt', '1')));
const priorRecords = sameRun >= 0 ? records.filter((_, index) => index !== sameRun) : records;
const priorPubliclyConfirmed = new Set(priorRecords
  .filter(item => item.mode === 'scheduled-publication' && item.stepOutcomes?.deployment === 'success' && item.stepOutcomes?.liveVerification === 'success')
  .flatMap(item => item.publishedProducts.map(product => product.id)));
const publiclyConfirmed = new Set(priorPubliclyConfirmed);
const liveVerificationPassed = !dryRun && outcomes.deployment === 'success' && outcomes.liveVerification === 'success';
if (liveVerificationPassed) {
  for (const item of queue.products.filter(item => item.publishDate <= date && catalogued.has(item.id))) publiclyConfirmed.add(item.id);
}
const published = liveVerificationPassed ? due.filter(item => publiclyConfirmed.has(item.id) && !priorPubliclyConfirmed.has(item.id)) : [];
const publicationAndLivePass = !dryRun && due.length === 2 && published.length === 2 && outcomes.publish === 'success' && outcomes.deployment === 'success' && outcomes.liveVerification === 'success';
const firstDayVisualIncomplete = date === '2026-12-11' && !dryRun && outcomes.visualReview !== 'success';
const result = dryRun ? 'dry_run_only' : publicationAndLivePass && firstDayVisualIncomplete ? 'published_live_verified_visual_review_incomplete' : publicationAndLivePass ? 'published_and_live_verified' : published.length === 2 ? 'pair_present_but_run_incomplete' : 'publication_incomplete';
const remainingCount = queue.products.filter(item => !publiclyConfirmed.has(item.id)).length;
const record = {
  runId: arg('run-id', 'local-test'),
  runAttempt: Number(arg('run-attempt', '1')),
  runUrl: arg('run-url', ''),
  date,
  mode: dryRun ? 'dry-run' : 'scheduled-publication',
  plannedProducts: due.map(({ id, name, asin }) => ({ id, name, asin })),
  catalogueProducts: due.filter(item => catalogued.has(item.id)).map(({ id, name, asin }) => ({ id, name, asin })),
  publishedProducts: published.map(({ id, name, asin }) => ({ id, name, asin })),
  deploymentResult: result,
  stepOutcomes: outcomes,
  errors,
  queueRemaining: remainingCount,
  affiliateClicks: 'not_measured'
};

fs.mkdirSync(path.dirname(logPath), { recursive: true });
if (sameRun >= 0) records[sameRun] = record;
else records.push(record);
fs.writeFileSync(logPath, `${JSON.stringify(records, null, 2)}\n`, 'utf8');

if (date === queue.window.end) {
  const dated = records.filter(item => item.mode === 'scheduled-publication' && item.date >= queue.window.start && item.date <= queue.window.end);
  const byDate = new Map();
  for (const item of dated) {
    const previous = byDate.get(item.date);
    const liveVerified = item.stepOutcomes?.deployment === 'success' && item.stepOutcomes?.liveVerification === 'success';
    if (!previous || liveVerified) byDate.set(item.date, item);
  }
  const daily = [];
  for (const day of Array.from(new Set(queue.products.map(item => item.publishDate))).sort()) {
    const item = byDate.get(day);
    daily.push(`| ${day} | ${item ? item.publishedProducts.map(product => product.name).join('; ') || 'None' : 'None'} | ${item?.deploymentResult ?? 'not_run'} | ${item?.errors.join(', ') || 'None recorded'} | ${item?.queueRemaining ?? 'not measured'} |`);
  }
  const summary = [
    '# Top Deals weekly publication summary',
    '',
    `Window: ${queue.window.start} to ${queue.window.end}, 10:00 Europe/London.`,
    '',
    '| Date | Published products | Deployment result | Errors | Products remaining |',
    '|---|---|---|---|---:|',
    ...daily,
    '',
    `Verified product IDs published: ${new Set(dated.flatMap(item => item.publishedProducts.map(product => product.id))).size} of ${queue.products.length}.`,
    '',
    '## Traffic and affiliate clicks',
    '',
    'Traffic: not measured. Affiliate clicks: not measured. The static site has no analytics or outbound-click tracking; no zero count is inferred. Amazon account reporting was not queried by this workflow.',
    '',
    'No test affiliate clicks or purchases were made.',
    ''
  ].join('\n');
  fs.writeFileSync(summaryPath, summary, 'utf8');
}

console.log(JSON.stringify({ result, date, publishedProducts: published.length, queueRemaining: remainingCount, errors }, null, 2));

