import { Vector3 } from 'three';
import { GOLDEN_ANGLE } from '../flowers/Petal';

export const onDome = (polar: number, azimuth: number): Vector3 =>
  new Vector3(Math.sin(polar) * Math.sin(azimuth), Math.cos(polar), Math.sin(polar) * Math.cos(azimuth));

/** Lilies are placed by hand in two staggered rings so that one always faces the camera. */
export function lilyDirections(): Vector3[] {
  const upper = [0, 1, 2, 3].map((k) => onDome(0.66, (k * Math.PI) / 2));
  const lower = [0, 1, 2, 3, 4].map((k) => onDome(1.20, ((k + 0.5) * Math.PI * 2) / 5));
  return [...upper, ...lower];
}

/** Roses start on a Fibonacci cap and are pushed apart until they fill the space the lilies leave. */
export function relaxRoses(count: number, lilies: Vector3[]): Vector3[] {
  const roses = Array.from({ length: count }, (_, k) =>
    onDome(Math.acos(1 - ((k + 0.5) / count) * 1.12), k * GOLDEN_ANGLE + 0.4));
  const push = new Vector3();
  for (let step = 0; step < 160; step++) {
    for (const rose of roses) {
      push.set(0, 0, 0);
      for (const other of [...roses, ...lilies]) {
        if (other === rose) continue;
        const d = rose.distanceTo(other), want = lilies.includes(other) ? 0.70 : 0.66;
        if (d < want) push.addScaledVector(rose.clone().sub(other), (want - d) / Math.max(d, 0.05));
      }
      rose.addScaledVector(push, 0.18);
      rose.y = Math.max(rose.y, 0.02);
      rose.normalize();
    }
  }
  return roses;
}

/** Greedy gap search: of many random directions, keep the ones farthest from everything already planted. */
export function findGaps(count: number, planted: Vector3[], low: number, high: number, random: () => number): Vector3[] {
  const taken = [...planted], gaps: Vector3[] = [];
  while (gaps.length < count) {
    let best = new Vector3(), room = -1;
    for (let i = 0; i < 260; i++) {
      const candidate = onDome(low + (high - low) * Math.sqrt(random()), random() * Math.PI * 2);
      const nearest = Math.min(...taken.map((p) => p.distanceTo(candidate)));
      if (nearest > room) { room = nearest; best = candidate; }
    }
    taken.push(best);
    gaps.push(best);
  }
  return gaps;
}
