import { Vector3 } from 'three';
import { SheetBook, Kind } from './SheetBook';
import { buildRibbon } from './Ribbon';
import { buildWrap } from './Wrap';
import { findGaps, lilyDirections, relaxRoses } from './arrange';
import { buildRose } from '../flowers/Rose';
import { buildLily } from '../flowers/Lily';
import { buildBud, buildLeaf, buildStems } from '../flowers/Leaves';
import { seeded } from '../flowers/random';
import type { FlowerFrame } from '../flowers/Petal';
import { CUES } from '../animation/timeline';

export interface Flower extends FlowerFrame { type: 'rose' | 'lily' | 'leaf' | 'bud'; center: Vector3; radius: number; openTo: number }

/** Describes the whole bouquet as sheets; nothing here is per-particle or per-frame. */
export function composeBouquet(): { book: SheetBook; flowers: Flower[]; stats: Record<string, number> } {
  const book = new SheetBook(), flowers: Flower[] = [], random = seeded(20250214);

  const plant = (type: Flower['type'], axis: Vector3, height: number, size: number, openTo = 1): Flower => {
    const polar = Math.acos(axis.y);
    const flower: Flower = {
      id: flowers.length, type, axis, size, openTo, origin: axis.clone().multiplyScalar(height),
      spin: random() * Math.PI * 2, start: CUES.flowers + (1 - Math.min(polar / 1.6, 1)) * 0.75 + random() * 0.2,
      center: axis.clone().multiplyScalar(height + size * 0.55), radius: size * 0.72,
    };
    flowers.push(flower);
    return flower;
  };

  const lilies = lilyDirections();
  for (const axis of lilies) buildLily(book, plant('lily', axis, 1.40, 0.92 + random() * 0.08), random);

  const roses = relaxRoses(17, lilies);
  roses.forEach((axis, k) => {
    const size = 0.55 + random() * 0.09;
    buildRose(book, plant('rose', axis, 1.26, size), 22 + Math.floor(random() * 12), random, k);
  });

  const gaps = findGaps(27, [...roses, ...lilies], 0.3, 1.35, random);
  for (const axis of gaps.slice(7)) buildLeaf(book, plant('leaf', axis, 1.34, 0.56 + random() * 0.2), random);
  for (const axis of gaps.slice(0, 7)) {
    buildBud(book, plant('bud', axis, 1.52, 0.26, 0.42), random);
  }

  buildStems(book, flowers.filter((f) => f.type === 'rose').slice(0, 14).map((f) => f.axis), CUES.flowers - 0.2);
  buildWrap(book, random, CUES.wrap);
  buildRibbon(book, CUES.wrap + 0.3);

  const of = (type: Flower['type']) => flowers.filter((f) => f.type === type).length;
  return {
    book, flowers,
    stats: {
      roses: of('rose'), lilies: of('lily'), buds: of('bud'), leaves: of('leaf'),
      rosePetals: book.count(Kind.Rose), lilyPetals: book.count(Kind.Lily), sheets: book.sheets.length,
    },
  };
}
