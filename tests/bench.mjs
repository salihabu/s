// GPU cost of every quality tier, wide shot and close-up. Usage: node tests/bench.mjs [WxH@dpr] [chrome|msedge]
import { launch, open, serve } from './browser.mjs';
const [size = '390x844@3', name = 'chrome'] = process.argv.slice(2);
const [, w, h, d] = size.match(/(\d+)x(\d+)@([\d.]+)/).map(Number);
const site = await serve(), browser = await launch(name);
for (const tier of (process.env.TIERS || 'low,low+,medium,medium+,high').split(',')) {
  const { page, context } = await open(browser, `${site.url}?quality=${encodeURIComponent(tier)}`, { viewport: { width: w, height: h }, deviceScaleFactor: d });
  const r = await page.evaluate(() => { const g = window.gift, o = {};
    for (const [k, t] of [['wide', 7], ['close', 9.5], ['idle', 20]]) { g.seek(t); g.bench(10); o[k] = +g.bench(50).toFixed(1); }
    return { ...o, drawn: g.stats().drawn, cells: `${g.stats().columns}x${g.stats().rows}` }; });
  console.log(size, name, tier, JSON.stringify(r));
  await context.close();
}
await browser.close(); site.close(); process.exit(0);
