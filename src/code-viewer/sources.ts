import self from './sources.ts?raw';                               // a glob never returns the file it is written in

/** The project's own files, read as text by the bundler at build time. */
const modules = import.meta.glob('/src/**/*.{ts,glsl,css}', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
modules['/src/code-viewer/sources.ts'] = self;

export const SOURCES: Record<string, string> = Object.fromEntries(
  Object.entries(modules).map(([path, text]) => [path.replace('/src/', ''), text]).sort(([a], [b]) => (a < b ? -1 : 1)),
);

/** Finds a declaration and the line where its block closes. Lines are zero-based. */
export function locate(file: string, symbol: string): { from: number; to: number } {
  const lines = SOURCES[file].split('\n');
  const declares = new RegExp(
    `^(export )?(async )?(function|const|class) ${symbol}\\b` +
    `|^  (private |readonly |async )*${symbol}(\\(| = \\()` +
    `|^(void|int|float|vec2|vec3|vec4|Sheet) ${symbol}\\(`);
  const from = lines.findIndex((l) => declares.test(l));
  if (from < 0) throw new Error(`${symbol} not found in ${file}`);
  let depth = 0, opened = false;
  for (let i = from; i < lines.length; i++) {
    for (const c of lines[i]) {
      if (c === '{' || c === '(' || c === '[') { depth++; opened = true; }
      if (c === '}' || c === ')' || c === ']') depth--;
    }
    if (opened && depth === 0 && /[;}]\s*(\/\/.*)?$/.test(lines[i])) return { from, to: i };
  }
  return { from, to: lines.length - 1 };
}
