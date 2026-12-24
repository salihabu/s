// Layout, console and interaction checks in simulated viewports. Usage: node tests/devices.mjs [chrome|msedge|webkit] [layout|touch]
import { mkdirSync } from 'node:fs';
import { launch, open, serve } from './browser.mjs';
const [name = 'chrome', only = ''] = process.argv.slice(2);
const SIZES = [[375, 667, 2], [390, 844, 3], [393, 852, 3], [430, 932, 3], [440, 956, 3], [1920, 1080, 1]];
mkdirSync('screenshots/devices', { recursive: true });
const site = await serve(), browser = await launch(name), failures = [];
const check = (ok, text) => { if (!ok) failures.push(text); };

if (only !== 'touch') for (const [w, h, d] of SIZES) {
  const { page, problems, context } = await open(browser, `${site.url}?quality=medium`, { viewport: { width: w, height: h }, deviceScaleFactor: d, hasTouch: w < 1000, ...(name !== 'firefox' && { isMobile: w < 1000 }) });
  const r = await page.evaluate(() => {
    window.gift.seek(16);
    const c = document.getElementById('scene'), gl = c.getContext('webgl2');
    window.gift.bench(1);
    const px = new Uint8Array(c.width * c.height * 4);
    gl.readPixels(0, 0, c.width, c.height, gl.RGBA, gl.UNSIGNED_BYTE, px);
    let lit = 0, edge = 0;
    for (let y = 0; y < c.height; y += 4) for (let x = 0; x < c.width; x += 4) {
      const i = (y * c.width + x) * 4, on = px[i] + px[i + 1] + px[i + 2] > 90;
      lit += on; if (on && (y < 4 || y > c.height - 8)) edge++;
    }
    const s = document.getElementById('stage').getBoundingClientRect(), p = document.getElementById('code').getBoundingClientRect();
    return { stage: +(s.height / innerHeight).toFixed(3), code: +(p.height / innerHeight).toFixed(3), lit: +(lit * 16 / (c.width * c.height)).toFixed(3), edge,
      overflow: document.documentElement.scrollWidth > innerWidth, ...(({ columns, rows, pitch, drawn }) => ({ columns, rows, pitch, drawn }))(window.gift.stats()) };
  });
  check(r.stage >= 0.65 && r.stage <= 0.70 && r.code >= 0.30 && r.code <= 0.35, `split at ${w}x${h}`);
  check(r.lit > 0.05 && r.edge === 0 && !r.overflow, `scene at ${w}x${h}`);
  check(!problems.length, `console at ${w}x${h}: ${problems.join(' | ')}`);
  await page.evaluate(() => window.gift.resume());                   // WebKit only shows frames drawn by the running loop
  await page.waitForTimeout(1900);
  await page.screenshot({ path: `screenshots/devices/${name}-${w}x${h}.png` });
  console.log(name, `${w}x${h}@${d}`, JSON.stringify(r));
  await context.close();
}

if (only !== 'layout') {
  const { page, problems } = await open(browser, `${site.url}?quality=low`, { hasTouch: true });
  const stats = () => page.evaluate(() => window.gift.stats());
  await page.evaluate(() => { window.gift.seek(16, false); });
  const at = await page.evaluate(() => window.gift.probe());
  await page.mouse.click(at.flower.x, at.flower.y); await page.waitForTimeout(700);
  const touched = await page.evaluate(() => window.gift.probe());
  check(touched.touches.flower === 1, 'tap on a flower'); check(touched.opening > at.opening + 0.08, `flower opens further: ${at.opening} -> ${touched.opening}`);
  await page.mouse.click(12, 40); await page.waitForTimeout(400);
  check((await page.evaluate(() => window.gift.probe())).touches.wave === 1, 'tap on the background');
  const wing = (await page.evaluate(() => window.gift.probe())).butterfly;
  await page.mouse.click(wing.x, wing.y); await page.waitForTimeout(250);
  check((await page.evaluate(() => window.gift.probe())).touches.butterfly === 1, 'tap on the butterfly');
  const yaw = (await page.evaluate(() => window.gift.probe())).view.yaw;
  await page.mouse.move(120, 300); await page.mouse.down(); await page.mouse.move(260, 310, { steps: 6 }); await page.mouse.up(); await page.waitForTimeout(100);
  check((await page.evaluate(() => window.gift.probe())).view.yaw > yaw + 0.5, 'drag turns the bouquet');
  await page.evaluate(() => {                                      // two-finger pinch
    const c = document.getElementById('scene'), send = (type, id, x) => c.dispatchEvent(new PointerEvent(type, { pointerId: id, clientX: x, clientY: 300, bubbles: true, pointerType: 'touch' }));
    c.setPointerCapture = () => {};
    send('pointerdown', 11, 150); send('pointerdown', 12, 240);
    for (let i = 1; i <= 8; i++) { send('pointermove', 11, 150 - i * 6); send('pointermove', 12, 240 + i * 6); }
    send('pointerup', 11, 100); send('pointerup', 12, 290);
  });
  await page.waitForTimeout(700);
  check((await page.evaluate(() => window.gift.probe())).view.zoom > 1.6, 'pinch zooms');
  await page.screenshot({ path: `screenshots/devices/${name}-pinch.png` });
  await page.getByLabel('Expand or shrink').click(); await page.waitForTimeout(500);
  check(await page.evaluate(() => document.getElementById('code').offsetHeight / innerHeight > 0.7), 'panel expands');
  const before = (await stats()).time; await page.waitForTimeout(400);
  check((await stats()).time > before + 0.1, 'scene keeps moving behind the expanded panel');
  await page.getByLabel('Expand or shrink').click();
  await page.getByLabel('Hide code').click(); await page.waitForTimeout(500);
  check(await page.evaluate(() => document.getElementById('stage').offsetHeight === innerHeight), 'panel hides');
  await page.screenshot({ path: `screenshots/devices/${name}-full.png` });
  await page.getByLabel('Show code').click(); await page.waitForTimeout(500);
  await page.locator('#code .body').hover(); await page.mouse.wheel(0, 300); await page.waitForTimeout(200);
  check(await page.getByLabel('Follow the scene').isVisible(), 'manual scroll pauses following');
  await page.getByLabel('Copy this file').click(); await page.waitForTimeout(100);
  check(await page.evaluate(() => document.querySelector('[aria-label="Copy this file"] path').getAttribute('d').startsWith('M5 13')), 'copy confirms');
  await page.getByLabel('Follow the scene').click(); await page.waitForTimeout(300);
  check(!(await page.getByLabel('Follow the scene').isVisible()), 'following resumes');
  await page.mouse.dblclick(200, 200); await page.waitForTimeout(200);
  check((await stats()).time < 1.5, 'double tap replays');
  const lost = await page.evaluate(async () => {                   // context loss and recovery
    const gl = document.getElementById('scene').getContext('webgl2'), x = gl.getExtension('WEBGL_lose_context');
    window.gift.seek(16, false); x.loseContext(); await new Promise((r) => setTimeout(r, 300)); x.restoreContext(); await new Promise((r) => setTimeout(r, 900));
    const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, px = new Uint8Array(w * h * 4);
    window.gift.bench(1); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
    let lit = 0; for (let i = 0; i < px.length; i += 64) lit += px[i] > 60; return lit / (px.length / 64);
  });
  check(lost > 0.05, `context recovery: ${lost}`);
  const real = problems.filter((p) => !/context lost|context restored|CONTEXT_LOST/i.test(p));
  check(!real.length, `console: ${real.join(' | ')}`);
}
console.log(failures.length ? `FAILED ${name}\n${failures.join('\n')}` : `PASSED ${name} ${only}`);
await browser.close(); site.close(); process.exit(failures.length ? 1 : 0);
