import { Quaternion, Vector3 } from 'three';

export const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));
const UP = new Vector3(0, 1, 0);

/** Where a flower sits on the dome and which way it looks. */
export interface FlowerFrame { id: number; axis: Vector3; origin: Vector3; size: number; spin: number; start: number }

/** Rotation that maps a flower's own +Y to its axis after spinning it around itself. */
export function flowerTurn(axis: Vector3, spin: number): number[] {
  const spun = new Quaternion().setFromAxisAngle(UP, spin);
  return new Quaternion().setFromUnitVectors(UP, axis).multiply(spun).toArray();
}

export const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
