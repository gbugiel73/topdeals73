#!/usr/bin/env node
// Browser QA for the first live pair. Reads links; never follows an affiliate CTA.
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const date = process.argv[2];
const baseUrl = process.env.TOPDEALS_BASE_URL || 'https://gbugiel73.github.io/topdeals73/';
const queue = JSON.parse(fs.readFileSync(path.join(__dirname, 'queue.json'), 'utf8'));
const pair = queue.products.filter(product => product.publishDate === date);
if (date !== '2026-12-11' || pair.length !== 2) throw new Error('This visual check is reserved for the first two-product publication.');
fs.mkdirSync('artifacts', { recursive: true });

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    for (const viewport of [{ name: 'desktop', width: 1280, height: 900 }, { name: 'mobile', width: 390, height: 844 }]) {
      const page = await browser.newPage({ viewport: { width: viewport.width, height: viewport.height }, deviceScaleFactor: 1 });
      await page.goto(baseUrl, { waitUntil: 'networkidle' });
      const cards = page.locator('#product-grid article.product-card');
      assert(await cards.count() === 6, `${viewport.name}: expected four existing plus two new cards, got ${await cards.count()}`);
      for (const product of pair) {
        const card = page.locator(`#${product.id}`);
        assert(await card.count() === 1, `${viewport.name}: missing ${product.id}`);
        const href = await card.locator('a.card-cta').getAttribute('href');
        const link = new URL(href);
        assert(link.searchParams.get('tag') === 'handyhomefb-21', `${viewport.name}: incorrect tag for ${product.id}`);
        assert(await card.locator('.art-credit').innerText() === 'Illustration, not a product photo', `${viewport.name}: missing illustration credit`);
        assert(await card.locator('a.card-cta').isVisible(), `${viewport.name}: offer button not visible`);
      }
      assert((await page.locator('body').innerText()).includes('As an Amazon Associate I earn from qualifying purchases.'), `${viewport.name}: affiliate disclosure missing`);

      if (viewport.name === 'mobile') {
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        assert(overflow <= 1, `mobile: horizontal overflow is ${overflow}px`);
        const menu = page.locator('.menu-toggle');
        await menu.click();
        assert(await menu.getAttribute('aria-expanded') === 'true', 'mobile: menu did not open');
        await page.locator('#primary-nav a[href="#picks"]').click();
        assert(await menu.getAttribute('aria-expanded') === 'false', 'mobile: menu did not close after navigation');
        for (const category of [...new Set(pair.map(product => product.category))]) {
          await page.locator(`[data-filter="${category}"]`).click();
          for (const product of pair) {
            const expectedVisible = product.category === category;
            assert(await page.locator(`#${product.id}`).count() === (expectedVisible ? 1 : 0), `mobile: ${category} filter behaved unexpectedly for ${product.id}`);
          }
        }
        await page.locator('[data-filter="all"]').click();
      }
      await page.screenshot({ path: `artifacts/topdeals-${viewport.name}-2026-12-11.png`, fullPage: true });
      await page.close();
    }
    console.log(JSON.stringify({ result: 'first-publish-visual-pass', date, viewports: ['1280x900', '390x844'], cards: 6, affiliateClicks: 0, screenshots: ['artifacts/topdeals-desktop-2026-12-11.png', 'artifacts/topdeals-mobile-2026-12-11.png'] }, null, 2));
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });

