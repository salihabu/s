import { chromium, webkit } from 'playwright-core';
import { preview } from 'vite';

export async function serve() {
  const server = await preview({ preview: { port: Number(process.env.PORT || 4199), host: '127.0.0.1' }, logLevel: 'error' });
  return { url: server.resolvedUrls.local[0], close: () => server.httpServer.close() };
}
const GPU = [`--use-angle=${process.env.ANGLE || 'd3d11'}`, '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader=false'];
export const launch = (name) => name === 'webkit' ? webkit.launch()
  : chromium.launch({ channel: name, args: GPU, headless: true });

/** Opens the page and collects every console problem. */
export async function open(browser, url, options = {}) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, ...options });
  const page = await context.newPage(), problems = [];
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) problems.push(m.text().slice(0, 1500)); });
  page.on('pageerror', (e) => problems.push(String(e)));
  await page.goto(url);
  await page.waitForFunction(() => window.gift, null, { timeout: 15000 }).catch(() => problems.push('page did not start'));
  return { page, problems, context };
}
