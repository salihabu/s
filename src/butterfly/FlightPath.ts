import { CatmullRomCurve3, Vector3 } from 'three';

/** Scripted entrance: one waypoint every half second, spiralling up around the forming wrap. */
const ENTRANCE: [number, number, number][] = [
  [-1.75, -1.55, 1.2], [-2.45, -1.35, 1.1], [-1.20, -2.05, 1.35], [1.50, -1.15, 1.0],
  [1.05, 0.35, -0.2], [-0.95, 0.95, -0.9], [-2.00, 0.85, 0.7], [-1.00, 0.75, 2.15], [0.05, 1.35, 1.95],
  [0.75, 1.62, 1.5], [1.20, 1.45, 1.8], [1.65, 1.75, 1.3], [1.95, 1.62, 0.9], [2.35, 1.85, 0.4],
  [3.20, 2.10, -0.6], [3.60, 2.40, -2.0], [3.00, 2.60, -3.4], [1.60, 2.70, -4.2], [0.00, 2.70, -4.4],
  [-1.50, 2.60, -4.0], [-2.80, 2.40, -3.0], [-3.50, 2.10, -1.6], [-3.60, 1.90, -0.4], [-3.20, 1.70, 0.7],
  [-2.60, 1.55, 1.3], [-1.95, 1.30, 1.7], [-1.45, 1.45, 1.9], [-1.0, 1.60, 1.9],
];
const STEP = 0.5;
const curve = new CatmullRomCurve3(ENTRANCE.map((p) => new Vector3(...p)), false, 'catmullrom', 0.5);

export function entrancePath(t: number, out: Vector3): Vector3 {
  const u = Math.min(1, Math.max(0, t / STEP / (ENTRANCE.length - 1)));
  curve.getPoint(u, out);
  // A flying insect never holds a clean line: add a small, irregular bob.
  out.y += 0.055 * Math.sin(t * 7.3) + 0.03 * Math.sin(t * 12.7 + 1);
  out.x += 0.035 * Math.sin(t * 5.1 + 2);
  return out;
}

/** A later leg: starts along the current heading, swings through two loose waypoints, ends at the target. */
export function wanderLeg(from: Vector3, velocity: Vector3, to: Vector3, random: () => number): CatmullRomCurve3 {
  const side = new Vector3(random() - 0.5, (random() - 0.35) * 0.8, random() - 0.2).multiplyScalar(1.5);
  const a = from.clone().addScaledVector(velocity, 0.35).add(side.clone().multiplyScalar(0.35));
  const b = from.clone().lerp(to, 0.6).add(side);
  for (const p of [a, b]) {                                        // keep waypoints outside the dome
    const flat = Math.hypot(p.x, p.z, Math.max(p.y, 0));
    if (flat < 2.45) p.multiplyScalar(2.45 / Math.max(flat, 0.2));
  }
  return new CatmullRomCurve3([from.clone(), a, b, to.clone()], false, 'centripetal');
}
