// Proves that what the code panel shows is byte-for-byte what is in src/, and that nothing forbidden ships.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { launch, open, serve } from './browser.mjs';

const walk = (dir) => readdirSync(dir).flatMap((n) => { const p = join(dir, n); return statSync(p).isDirectory() ? walk(p) : [p]; });
const failures = [], check = (ok, text) => { if (!ok) failures.push(text); };
const disk = Object.fromEntries(walk('src').filter((f) => /\.(ts|glsl|css)$/.test(f))
  .map((f) => [relative('src', f).replaceAll('\\', '/'), readFileSync(f, 'utf8')]));

for (const [name, text] of Object.entries(disk)) {
  check(!/[\w.]+@[\w-]+\.\w{2,}|api[_-]?key|secret|bearer |C:\\Users/i.test(text), `private-looking text in ${name}`);
}
const built = walk('dist');
check(!built.some((f) => /\.(mp4|webm|gif|mov)$/i.test(f)), 'video file in dist');

const site = await serve(), browser = await launch('chrome');
const { page, problems } = await open(browser, `${site.url}?quality=low`);
const shown = await page.evaluate(() => window.gift.sources);
check(Object.keys(shown).sort().join() === Object.keys(disk).sort().join(), 'file list differs from src/');
for (const name of Object.keys(disk)) check(shown[name] === disk[name], `bundled text differs: ${name}`);

// What is painted in the panel, after tokenising, for every file.
const painted = await page.evaluate(() => {
  const select = document.querySelector('#code select'), result = {};
  for (const option of [...select.options]) {
    select.value = option.value;
    select.dispatchEvent(new Event('change'));
    result[option.value] = [...document.querySelectorAll('#code .body code')].map((c) => c.textContent).join('\n');
  }
  return result;
});
for (const name of Object.keys(disk)) check(painted[name] === disk[name], `panel text differs: ${name}`);

// Every scripted cue must land on a real declaration at its true line number.
await page.reload();
await page.waitForFunction(() => window.gift);
const seen = [];
for (const t of [0.5, 1.5, 2.5, 3.6, 5, 6.5, 8, 9.8, 11.5, 13, 16, 30, 44, 58, 72, 86]) {
  const cue = await page.evaluate((x) => {
    window.gift.seek(x);
    const row = document.querySelector('#code .active');
    return { file: document.querySelector('#code select').value, line: +row.firstChild.textContent, text: row.lastChild.textContent };
  }, t);
  check(disk[cue.file].split('\n')[cue.line - 1].startsWith(cue.text) && cue.text.length > 8, `cue mismatch at ${t}s: ${JSON.stringify(cue)}`);
  seen.push(`${t}s ${cue.file}:${cue.line}`);
}
check(!problems.length, `console: ${problems.join(' | ')}`);
console.log(seen.join('\n'));
console.log(`${Object.keys(disk).length} files, ${Object.values(disk).join('\n').split('\n').length} lines compared`);
console.log(failures.length ? `FAILED\n${failures.join('\n')}` : 'PASSED: panel text is identical to src/');
await browser.close(); site.close(); process.exit(failures.length ? 1 : 0);
