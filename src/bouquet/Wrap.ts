import { Kind, rgb, type SheetBook } from './SheetBook';

const PINK_DEEP = rgb('#C9708B'), PINK = rgb('#FBC3D1');

/** Overlapping squares of paper round the flowers, a liner cone inside them and the pleated skirt below the ribbon. */
export function buildWrap(book: SheetBook, random: () => number, start: number): void {
  const sheets = 6;
  for (let k = 0; k < sheets; k++) {
    const outer = k % 2;
    book.add({
      kind: Kind.Paper, seed: random(), azimuth: 1.45 + (k / sheets) * Math.PI * 2 + (random() - 0.5) * 0.16,
      spread: 0.98 + 0.1 * random(), reach: 1.02 + 0.09 * random(), curl: 0.10 + 0.12 * random(),
      radius: 0.05 + 0.085 * outer + 0.012 * k, tone: (random() - 0.5) * 0.12,
      deep: PINK_DEEP, light: PINK, start: start + 0.55, span: 1.55, area: 6.2, density: 0.85,
    });
  }
  const pink = { deep: PINK_DEEP, light: PINK };
  book.add({ ...pink, kind: Kind.Liner, tone: -0.12, seed: 0.4, start: start + 0.5, span: 1.35, area: 16, density: 0.42 });
  book.add({ ...pink, kind: Kind.Skirt, tone: 0.06, seed: 0.7, start, span: 0.55, area: 5.2, density: 1.1 });
}
