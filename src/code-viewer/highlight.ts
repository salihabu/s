export type Token = [cls: string, text: string];

const WORDS = 'const|let|function|return|if|else|for|while|of|in|new|class|export|import|from|type|interface|extends|private|readonly|this|as|satisfies|async|await|null|true|false|undefined|uniform|out|inout|flat|precision|highp|struct|discard|break|continue';
const TYPES = 'void|int|float|bool|vec[234]|ivec2|mat[34]|sampler2D|number|string|boolean|Sheet';
const RULES = new RegExp([
  '(\\/\\*[\\s\\S]*?\\*\\/|\\/\\/[^\\n]*)',                          // 1 comment
  '(`(?:\\\\.|[^`\\\\])*`|\'(?:\\\\.|[^\'\\\\\\n])*\'|"(?:\\\\.|[^"\\\\\\n])*")', // 2 string
  '(\\b\\d[\\d_]*(?:\\.\\d*)?(?:e[+-]?\\d+)?\\b|\\.\\d+)',           // 3 number
  `\\b(${WORDS})\\b`,                                               // 4 keyword
  `\\b(${TYPES}|[A-Z][a-z]\\w*)\\b`,                                // 5 type
  '([A-Za-z_$][\\w$]*)(?=\\()',                                     // 6 call
].join('|'), 'g');
const CLASSES = ['c', 's', 'n', 'k', 't', 'f'];

/** Splits a file into coloured tokens per line. Joining every token gives back the exact text. */
export function tokenize(text: string): Token[][] {
  const lines: Token[][] = [[]];
  const push = (cls: string, chunk: string) => chunk.split('\n').forEach((part, i) => {
    if (i) lines.push([]);
    if (part) lines[lines.length - 1].push([cls, part]);
  });
  let last = 0;
  for (const m of text.matchAll(RULES)) {
    push('', text.slice(last, m.index));
    push(CLASSES[m.slice(1).findIndex((g) => g !== undefined)], m[0]);
    last = m.index! + m[0].length;
  }
  push('', text.slice(last));
  return lines;
}
