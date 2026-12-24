import { Vector3 } from 'three';
import { Kind, rgb, type SheetBook } from '../bouquet/SheetBook';
import { buildRose } from './Rose';
import { flowerTurn, mix, type FlowerFrame } from './Petal';

const SHADE = rgb('#0B2A14'), LEAF = rgb('#2F6B34');

export function buildLeaf(book: SheetBook, frame: FlowerFrame, random: () => number): void {
  const spread = mix(0.17, 0.24, random());
  book.add({
    kind: Kind.Leaf, flower: frame.id, q: 1, seed: random(),
    origin: frame.origin.toArray(), size: frame.size, turn: flowerTurn(frame.axis, frame.spin),
    lean: mix(0.25, 0.85, random()), closed: 0.05, spread, reach: 1, curl: mix(0.2, 0.8, random()), ruffle: 0.015,
    start: frame.start, span: 0.6, deep: SHADE, light: LEAF, area: 1.3 * spread * frame.size ** 2, density: 1.1,
  });
}

/** A bud is a small rose with few petals that barely opens, held by three narrow sepals. */
export function buildBud(book: SheetBook, frame: FlowerFrame, random: () => number): void {
  buildRose(book, frame, 9, random, 3);
  for (let k = 0; k < 3; k++) {
    book.add({
      kind: Kind.Leaf, flower: frame.id, q: 1, seed: random(),
      origin: frame.origin.toArray(), size: frame.size, turn: flowerTurn(frame.axis, frame.spin + (k * Math.PI * 2) / 3),
      lean: 1.0, closed: 0.5, spread: 0.2, reach: 0.85, curl: 0.4, start: frame.start, span: 0.5,
      deep: SHADE, light: LEAF, area: 0.26 * frame.size ** 2, density: 1.2,
    });
  }
}

/** Inner stems from below each flower through the neck, and the dark foliage that closes the gaps. */
export function buildStems(book: SheetBook, tops: Vector3[], start: number): void {
  for (const top of tops) {
    book.add({
      kind: Kind.Stem, origin: top.clone().multiplyScalar(0.8).toArray(), radius: 0.028, start, span: 0.9,
      deep: SHADE, light: rgb('#5C8A45'), area: 0.6, density: 0.8,
    });
  }
  book.add({
    kind: Kind.Foliage, radius: 1.26, start: start + 0.5, span: 0.9,
    deep: rgb('#04140A'), light: rgb('#24522A'), area: 13.5, density: 0.42, cover: 1.75,
  });
}
