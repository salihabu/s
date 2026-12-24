import { Kind, rgb, type SheetBook } from '../bouquet/SheetBook';
import { flowerTurn, mix, type FlowerFrame } from './Petal';

const DEEP = rgb('#780012'), BODY = rgb('#D90429'), SEPAL = rgb('#B80020');
const FILAMENT_LOW = rgb('#8FA05A'), FILAMENT_TOP = rgb('#ECEFC4');
const RUST = rgb('#8E2A08'), POLLEN = rgb('#E0661A');

/** Two whorls of three recurved petals, six stamens with swinging anthers and one pistil. */
export function buildLily(book: SheetBook, frame: FlowerFrame, random: () => number): void {
  const base = {
    flower: frame.id, origin: frame.origin.toArray(), size: frame.size,
    turn: flowerTurn(frame.axis, frame.spin), start: frame.start,
  };
  for (let k = 0; k < 6; k++) {
    const inner = k % 2 === 1;
    const spread = (inner ? 0.335 : 0.235) * mix(0.94, 1.06, random());
    const reach = (inner ? 1.08 : 1.10) * mix(0.94, 1.05, random());
    book.add({
      ...base, kind: Kind.Lily, q: inner ? 0.75 : 1, seed: random(),
      azimuth: (k * Math.PI) / 3 + (random() - 0.5) * 0.16,
      lean: (inner ? 1.08 : 1.18) + (random() - 0.5) * 0.16, closed: 0.06,
      spread, reach, curl: 0.55 + 0.5 * random(), ruffle: inner ? 0.032 : 0.016,
      deep: DEEP, light: inner ? BODY : SEPAL, span: 0.7,
      area: 1.35 * spread * reach * frame.size ** 2, density: 1.7,
    });
  }
  for (let k = 0; k < 7; k++) {
    const pistil = k === 6, azimuth = (k * Math.PI) / 3 + 0.5 + (random() - 0.5) * 0.3;
    const stalk = {
      ...base, start: frame.start + 0.45, span: 0.45, seed: random(), azimuth,
      lean: pistil ? 0.10 : 0.62 + 0.18 * random(), reach: pistil ? 0.74 : 0.60 + 0.08 * random(),
    };
    book.add({
      ...stalk, kind: Kind.Filament, radius: pistil ? 0.019 : 0.0125, deep: FILAMENT_LOW, light: FILAMENT_TOP,
      area: 0.055 * frame.size ** 2, density: 4,
    });
    book.add({
      ...stalk, kind: Kind.Anther, radius: pistil ? 0.042 : 0.027, spread: pistil ? 0.036 : 0.080,
      curl: (random() - 0.5) * 1.2, ruffle: (random() - 0.5) * 0.8,
      deep: pistil ? rgb('#58000B') : RUST, light: pistil ? rgb('#B80020') : POLLEN,
      area: 0.022 * frame.size ** 2, density: 5,
    });
  }
}
