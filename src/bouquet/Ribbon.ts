import { Kind, rgb, type SheetBook } from './SheetBook';

const SATIN = { deep: rgb('#CFC6C8'), light: rgb('#FFFCFA') };
const KNOT = [0, -2.36, 0.47];

/** White satin: a band round the neck, two pairs of loops, two tails with notched ends and the knot. */
export function buildRibbon(book: SheetBook, start: number): void {
  const satin = { ...SATIN, density: 1.5 };
  book.add({ ...satin, kind: Kind.Band, seed: 0.2, start, span: 0.35, area: 0.5 });
  for (const q of [0, 1]) {
    book.add({ ...satin, kind: Kind.Loop, q, seed: 0.3 + q * 0.3, origin: KNOT, reach: 0.74, spread: 0.165, lean: 0.12, start: start + 0.25, span: 0.5, area: 0.6 });
    book.add({ ...satin, kind: Kind.Loop, q, seed: 0.5 + q * 0.2, origin: [0, -2.38, 0.42], reach: 0.55, spread: 0.135, lean: -0.13, start: start + 0.2, span: 0.5, area: 0.36 });
    book.add({ ...satin, kind: Kind.Tail, q, seed: 0.1 + q * 0.6, origin: KNOT, reach: 0.72 + 0.12 * q, spread: 0.090, lean: 0.28 + 0.1 * q, start: start + 0.3, span: 0.5, area: 0.13 });
  }
  book.add({ ...satin, kind: Kind.Knot, seed: 0.9, origin: [0, -2.36, 0.50], start: start + 0.45, span: 0.25, area: 0.1 });
}
