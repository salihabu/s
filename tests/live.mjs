// Plays the film in real time with automatic quality and reports real frame intervals. Usage: node tests/live.mjs [WxH@dpr] [browser] [seconds] [headed]
import { chromium } from 'playwright-core';
import { launch, open, serve } from './browser.mjs';
const [size = '390x844@3', name = 'chrome', seconds = '20', headed] = process.argv.slice(2);
const [, w, h, d] = size.match(/(\d+)x(\d+)@([\d.]+)/).map(Number);
const site = await serve(), browser = headed ? await chromium.launch({ channel: name, headless: false }) : await launch(name);
const { page, problems } = await open(browser, site.url, { viewport: { width: w, height: h }, deviceScaleFactor: d });
const log = await page.evaluate((s) => new Promise((done) => {
  const out = [], begin = performance.now();
  let last = begin, mark = begin, gaps = [];
  const tick = (now) => {
    gaps.push(now - last); last = now;
    if (now - mark > 2500) {
      gaps.sort((a, b) => a - b);
      const x = window.gift.stats();
      out.push(`${x.time.toFixed(1).padStart(5)}s ${x.tier.padEnd(8)} drawn ${String(x.drawn).padStart(6)}  median ${(1000 / gaps[gaps.length >> 1]).toFixed(0)} fps  p95 ${gaps[Math.floor(gaps.length * 0.95)].toFixed(0)} ms`);
      gaps = []; mark = now;
    }
    if (now - begin < s * 1000) requestAnimationFrame(tick); else done(out);
  };
  requestAnimationFrame(tick);
}), Number(seconds));
console.log(`${size} ${name}${headed ? ' (window)' : ' (headless)'}\n${log.join('\n')}`);
console.log(problems.join('\n') || 'console clean');
await browser.close(); site.close(); process.exit(0);
