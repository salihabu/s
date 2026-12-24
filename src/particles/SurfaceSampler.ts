import { BufferAttribute, BufferGeometry } from 'three';
import type { SheetBook } from '../bouquet/SheetBook';

const R2_X = 0.7548776662466927, R2_Y = 0.5698402909980532, GOLDEN = 0.6180339887498949;

/** Area of a sheet times how densely it should be sampled. */
export const sheetWeight = (book: SheetBook, row: number): number => book.sheets[row].area * (book.sheets[row].density ?? 1);

/**
 * Scatters grains over some sheets in proportion to their area; a grain is only (s, u, sheet, random), 8 bytes.
 * Each sheet consumes its own R2 low-discrepancy sequence and sheets are interleaved with the golden ratio,
 * so any prefix of the buffer is already an even sampling: changing the detail only moves the draw range.
 */
export function sampleSheets(book: SheetBook, rows: number[], count: number): BufferGeometry {
  let sum = 0;
  const cumulative = rows.map((row) => (sum += sheetWeight(book, row)));
  const drawn = new Uint32Array(rows.length), data = new Uint16Array(count * 4);
  for (let i = 0; i < count; i++) {
    const pick = (((i + 0.5) * GOLDEN) % 1) * sum;
    let low = 0, high = rows.length - 1;                           // binary search in the cumulative areas
    while (low < high) { const mid = (low + high) >> 1; if (cumulative[mid] < pick) low = mid + 1; else high = mid; }
    const n = ++drawn[low], seed = rows[low] * 0.377;
    data[i * 4] = ((seed + n * R2_X) % 1) * 65535;
    data[i * 4 + 1] = ((seed * 1.7 + n * R2_Y) % 1) * 65535;
    data[i * 4 + 2] = rows[low];
    data[i * 4 + 3] = Math.random() * 65535;
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('aSurface', new BufferAttribute(data, 4, true));
  geometry.setAttribute('position', geometry.getAttribute('aSurface'));
  return geometry;
}
