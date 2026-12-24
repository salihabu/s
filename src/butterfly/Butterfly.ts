import { BufferAttribute, BufferGeometry, CatmullRomCurve3, Matrix4, Points, Vector3 } from 'three';
import type { Flower } from '../bouquet/Bouquet';
import { CUES, smooth } from '../animation/timeline';
import { seeded } from '../flowers/random';
import { grainMaterial, SHADERS } from '../shaders/materials';
import { entrancePath, wanderLeg } from './FlightPath';

const GRAINS = 14000, SCALE = 0.50, Y = new Vector3(0, 1, 0);
type Mode = 'entrance' | 'fly' | 'approach' | 'rest';

/** Scatter grains over four wings, the body and the antennae. */
function butterflyGeometry(): BufferGeometry {
  const random = seeded(7), data = new Float32Array(GRAINS * 4);
  for (let i = 0; i < GRAINS; i++) {
    const pick = random(), part = pick < 0.29 ? 0 : pick < 0.58 ? 1 : pick < 0.745 ? 2 : pick < 0.91 ? 3 : pick < 0.975 ? 4 : 5;
    data.set([(i * 0.7548776662) % 1, (i * 0.5698402909) % 1, part, random()], i * 4);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('aWing', new BufferAttribute(data, 4));
  geometry.setAttribute('position', geometry.getAttribute('aWing'));
  return geometry;
}

export class Butterfly {
  readonly position = new Vector3();
  readonly points: Points;
  readonly material = grainMaterial(SHADERS.butterfly, {
    uFlap: { value: 0 }, uFlapLag: { value: 0 }, uSpacing: { value: 0.0165 }, uVisible: { value: 1 },
  });
  mode: Mode = 'entrance';
  private velocity = new Vector3();
  private forward = new Vector3(1, 0, 0);
  private up = new Vector3(0, 1, 0);
  private phase = 0;
  private leg: CatmullRomCurve3 | null = null;
  private legStart = 0;
  private legTime = 1;
  private restUntil = 0;
  private visits = 0;
  private perch: Flower | null = null;
  private random = seeded(99);

  constructor(private flowers: Flower[]) {
    this.points = new Points(butterflyGeometry(), this.material);
    this.points.frustumCulled = false;
    this.points.matrixAutoUpdate = false;
    this.reset();
  }

  reset(): void {
    this.mode = 'entrance';
    this.random = seeded(99);
    this.phase = this.visits = 0;
    this.leg = this.perch = null;
    entrancePath(0, this.position);
    entrancePath(0.05, this.velocity).sub(this.position).multiplyScalar(20);
    this.forward.copy(this.velocity).normalize();
  }

  /** World position just above a flower, following the turning bouquet. */
  private perchPoint(flower: Flower, yaw: number, out: Vector3): Vector3 {
    const height = flower.type === 'lily' ? 2.02 : 1.94;
    return out.copy(flower.axis).multiplyScalar(height).applyAxisAngle(Y, yaw);
  }

  /** Choose the flower that faces the upper left of the picture and glide down to it. */
  private approach(t: number, yaw: number): void {
    const wish = new Vector3(this.visits % 2 ? 0.45 : -0.55, 0.62, 0.62).normalize(), at = new Vector3();
    let best = -2;
    for (const f of this.flowers) {
      if (f.type !== 'rose' && f.type !== 'lily') continue;
      const score = at.copy(f.axis).applyAxisAngle(Y, yaw + 0.5).dot(wish);
      if (score > best) { best = score; this.perch = f; }
    }
    this.startLeg(t, this.perchPoint(this.perch!, yaw + 0.4, at), 1.25, 'approach');
  }

  private startLeg(t: number, to: Vector3, speed: number, mode: Mode): void {
    this.leg = wanderLeg(this.position, this.velocity, to, this.random);
    this.legStart = t;
    this.legTime = Math.max(0.9, this.leg.getLength() / speed);
    this.mode = mode;
  }

  /** Next loose destination around the bouquet, biased to the visible side. */
  private wander(t: number, speed = 1.35): void {
    const a = (this.random() - 0.5) * 4.2, r = 2.4 + this.random() * 0.35;
    this.startLeg(t, new Vector3(Math.sin(a) * r, -0.5 + this.random() * 2.5, Math.cos(a) * r * 0.8), speed, 'fly');
  }

  /** A touch sends it off the other way. */
  startle(t: number): void {
    if (this.mode === 'entrance') return;
    this.velocity.set(-Math.sign(this.position.x || 1) * 2.6, 1.9, 0.8);
    this.wander(t, 2.7);
  }

  update(t: number, dt: number, yaw: number, eye: Vector3): void {
    const before = this.position.clone();
    if (this.mode === 'entrance' && t >= CUES.landing) this.approach(t, yaw);

    if (this.mode === 'entrance') entrancePath(t, this.position);
    else if (this.mode === 'rest') {
      this.perchPoint(this.perch!, yaw, this.position);
      if (t > this.restUntil) this.wander(t);
    } else {
      const k = Math.min(1, (t - this.legStart) / this.legTime);
      const eased = this.mode === 'approach' ? 1 - (1 - k) ** 1.7 : k;
      this.leg!.getPointAt(Math.min(eased, 1), this.position);
      this.position.y += (0.05 * Math.sin(t * 7.3) + 0.03 * Math.sin(t * 11.9)) * (1 - k) * Math.min(1, k * 6);
      if (this.mode === 'approach') this.position.lerp(this.perchPoint(this.perch!, yaw, new Vector3()), smooth(k * 1.6 - 0.6));
      if (k >= 1) {
        if (this.mode === 'approach') { this.mode = 'rest'; this.visits++; this.restUntil = t + 2.6 + this.random() * 1.6; }
        else if (this.random() < 0.45) this.approach(t, yaw);
        else this.wander(t);
      }
    }
    if (this.mode === 'fly' || this.mode === 'approach') {         // never pass through the flowers
      const { x, y, z } = this.position, room = Math.hypot(x, Math.max(y, 0), z), least = this.mode === 'fly' ? 2.2 : 1.94;
      if (y > -1.1 && room < least) this.position.multiplyScalar(least / Math.max(room, 0.2));
    }
    if (dt > 0) this.velocity.lerp(before.subVectors(this.position, before).divideScalar(dt), 1 - Math.exp(-dt * 9));
    this.beatWings(dt);
    this.orient(dt, yaw, eye);
  }

  /** Beat rate follows climb and speed; resting wings open and close slowly. */
  private beatWings(dt: number): void {
    const resting = this.mode === 'rest';
    const effort = Math.min(1.6, 0.75 + this.velocity.y * 0.30 + this.velocity.length() * 0.10);
    this.phase += dt * Math.PI * 2 * (resting ? 0.42 : 4.6 * Math.max(0.55, effort));
    const beat = (lag: number) => (resting ? 0.55 + 0.42 * Math.sin(this.phase - lag * 0.3)
      : 0.30 + 0.78 * Math.sin(this.phase - lag) + 0.10 * Math.sin(this.phase * 0.31));
    this.material.uniforms.uFlap.value = beat(0);
    this.material.uniforms.uFlapLag.value = beat(0.55);
  }

  /** Heading follows the velocity, banking into turns while showing its upper side to the lens. */
  private orient(dt: number, yaw: number, eye: Vector3): void {
    const heading = this.velocity.clone(), up = eye.clone().sub(this.position).normalize();
    if (this.mode === 'rest') {
      up.copy(this.perch!.axis).applyAxisAngle(Y, yaw);
      heading.set(-0.35, 1, 0);
    } else {
      heading.y = heading.y * 0.6 + 0.25;
      const turn = new Vector3().crossVectors(this.forward, this.velocity).y;
      up.multiplyScalar(0.85).add(new Vector3(-turn * 0.12, 0.62, 0));
    }
    this.forward.lerp(heading.normalize(), 1 - Math.exp(-dt * 5)).normalize();
    this.up.lerp(up.normalize(), 1 - Math.exp(-dt * 5)).normalize();
    const right = new Vector3().crossVectors(this.up, this.forward).normalize();
    const top = new Vector3().crossVectors(this.forward, right);
    this.points.matrix = new Matrix4().makeBasis(right, top, this.forward).scale(new Vector3(SCALE, SCALE, SCALE)).setPosition(this.position);
    this.points.matrixWorldNeedsUpdate = true;
  }
}
