// Captures fixed moments in a real browser. Usage: node tests/capture.mjs [folder] [times] [WxH@dpr] [quality]
import { mkdirSync } from 'node:fs';
import { launch, open, serve } from './browser.mjs';

const [folder = 'screenshots/raw', times = '1,3,5,7,9,11,13,15', size = '390x844@3', quality = 'high'] = process.argv.slice(2);
const [, w, h, d] = size.match(/(\d+)x(\d+)@([\d.]+)/).map(Number);
mkdirSync(folder, { recursive: true });
const site = await serve(), browser = await launch('chrome');
const { page, problems } = await open(browser, `${site.url}?quality=${quality}`, { viewport: { width: w, height: h }, deviceScaleFactor: d });
for (const t of times.split(',')) {
  await page.evaluate((x) => window.gift.seek(x), Number(t));
  await page.waitForTimeout(60);
  await page.evaluate((x) => window.gift.seek(x), Number(t));      // presents inside this task
  await page.screenshot({ path: `${folder}/t${t.padStart(4, '0')}.png` });
}
console.log(JSON.stringify(await page.evaluate(() => {
  const gl = document.createElement('canvas').getContext('webgl2'), x = gl.getExtension('WEBGL_debug_renderer_info');
  return { gpu: gl.getParameter(x.UNMASKED_RENDERER_WEBGL), ...window.gift.stats() };
})));
console.log(problems.length ? `PROBLEMS\n${problems.join('\n')}` : 'console clean');
await browser.close(); site.close(); process.exit(0);
