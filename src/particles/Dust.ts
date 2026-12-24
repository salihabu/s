import { BufferAttribute, BufferGeometry, DataTexture, FloatType, NearestFilter, Points, RGBAFormat, Vector3, Vector4 } from 'three';
import { seeded } from '../flowers/random';
import { lightMaterial, SHADERS } from '../shaders/materials';

const SLOTS = 256, RATE = 60;
export const DUST = { trail: 5200, floating: 520, waves: 4 * 700 };

/** Ring buffer of butterfly positions; grains look up where the butterfly was when they were born. */
export class Trail {
  readonly texture = new DataTexture(new Float32Array(SLOTS * 4), SLOTS, 1, RGBAFormat, FloatType);
  private last = -1;
  private from = new Vector3();

  constructor() { this.texture.minFilter = this.texture.magFilter = NearestFilter; }

  reset(): void { this.last = -1; }

  record(t: number, p: Vector3): void {
    const data = this.texture.image.data as unknown as Float32Array, slot = Math.floor(t * RATE);
    if (this.last < 0) { this.last = slot - 1; this.from.copy(p); }
    const first = Math.max(this.last + 1, slot - SLOTS + 1);
    // Fill one slot ahead so interpolation never reads a stale texel.
    for (let s = first; s <= slot + 1; s++) {
      const k = slot > this.last ? Math.min(1, (s - this.last) / (slot - this.last)) : 1, i = (s % SLOTS) * 4;
      data[i] = this.from.x + (p.x - this.from.x) * k;
      data[i + 1] = this.from.y + (p.y - this.from.y) * k;
      data[i + 2] = this.from.z + (p.z - this.from.z) * k;
    }
    if (slot > this.last) { this.last = slot; this.from.copy(p); }
    this.texture.needsUpdate = true;
  }
}

export class Dust {
  readonly points: Points;
  readonly waves = Array.from({ length: 4 }, () => new Vector4(0, 0, 0, -99));
  private next = 0;

  constructor(trail: Trail, cells: { value: unknown }) {
    const random = seeded(5), seeds: number[] = [];
    const scatter = (count: number, group: (i: number) => number) => {
      for (let i = 0; i < count; i++) seeds.push(random(), random(), random(), group(i));
    };
    scatter(DUST.trail, () => 0);
    scatter(DUST.floating, () => 1);
    scatter(DUST.waves, (i) => 2 + (i % 4) / 10);
    const geometry = new BufferGeometry();
    geometry.setAttribute('aSeed', new BufferAttribute(new Float32Array(seeds), 4));
    geometry.setAttribute('position', geometry.getAttribute('aSeed'));
    this.points = new Points(geometry, lightMaterial(SHADERS.dust, {
      uTrail: { value: trail.texture }, uCells: cells, uWave: { value: this.waves }, uGlow: { value: 1 },
    }));
    this.points.frustumCulled = false;
  }

  /** Starts a ripple of grains; the bouquet shader reads the same four waves. */
  burst(at: Vector3, t: number): void {
    this.waves[this.next].set(at.x, at.y, at.z, t);
    this.next = (this.next + 1) % this.waves.length;
  }

  reset(): void { this.waves.forEach((w) => w.set(0, 0, 0, -99)); }
}
