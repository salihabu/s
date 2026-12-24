import { Kind, rgb, type RGB, type SheetBook } from '../bouquet/SheetBook';
import { flowerTurn, GOLDEN_ANGLE, mix, type FlowerFrame } from './Petal';

/** Deep / light velvet pairs: every rose is red, no two neighbours share a shade. */
const VELVETS: [RGB, RGB][] = [
  [rgb('#58000B'), rgb('#B80020')], [rgb('#780012'), rgb('#D90429')], [rgb('#58000B'), rgb('#960018')],
  [rgb('#780012'), rgb('#ED153B')], [rgb('#58000B'), rgb('#D90429')],
];

/** Petals follow the golden angle; q goes from the wrapped heart (0) to the open outer whorl (1). */
export function buildRose(book: SheetBook, frame: FlowerFrame, petals: number, random: () => number, shade: number): void {
  const [deep, light] = VELVETS[shade % VELVETS.length];
  const turn = flowerTurn(frame.axis, frame.spin);
  for (let k = 0; k < petals; k++) {
    const q = k / (petals - 1);
    const lean = ((3 + 64 * q ** 1.12) * Math.PI) / 180;
    const reach = (0.92 + 0.26 * q) * mix(0.95, 1.05, random());
    const spread = 1.38 - 0.52 * q;
    const radius = 0.12 + reach * Math.sin(lean) * 0.8;
    book.add({
      kind: Kind.Rose, flower: frame.id, q, seed: random(),
      origin: frame.origin.toArray(), size: frame.size, turn,
      azimuth: GOLDEN_ANGLE * k + (random() - 0.5) * 0.25,
      lean: lean + (random() - 0.5) * 0.12, closed: lean * 0.16, spread, reach,
      curl: 0.25 + 0.95 * q, ruffle: 0.015 + 0.03 * random() * q,
      start: frame.start + 0.25 * (1 - q), span: 0.62,
      deep, light,
      area: 1.08 * spread * radius * reach * frame.size ** 2, density: 1.12,
    });
  }
}
