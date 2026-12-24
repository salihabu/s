import { BufferGeometry, Group, Matrix4, PerspectiveCamera, Points, Vector3, Vector4 } from 'three';
import { clamp01, CUES } from '../animation/timeline';
import { sampleSheets, sheetWeight } from '../particles/SurfaceSampler';
import type { Trail } from '../particles/Dust';
import { grainMaterial, lightMaterial, SHADERS } from '../shaders/materials';
import { composeBouquet, type Flower } from './Bouquet';
import { FAMILIES, Kind } from './SheetBook';

const IN_FLIGHT = 24_000;                                          // grains also drawn while they travel
const SPARE = 2.4;                                                 // extra grains a flower may use in close-ups

/** One draw call: the sheets of one flower (or of the wrap) that share a shader family. */
interface Plot { grains: Points; flying: Points; flower: Flower | null; hiddenLater: boolean; weight: number; capacity: number; start: number }

/** The planted bouquet: GPU objects plus the opening and glow of each flower. */
export class Garden {
  readonly flowers: Flower[];
  readonly stats: Record<string, number>;
  readonly grains = new Group();
  readonly flying = new Group();
  drawn = 0;
  private plots: Plot[] = [];
  private budget = 0;
  private state: Vector4[];
  private touch: { at: number; keep: number }[];
  private uniforms;

  constructor(maxParticles: number, trail: Trail, waves: Vector4[]) {
    const { book, flowers, stats } = composeBouquet();
    this.flowers = flowers;
    this.stats = stats;
    this.state = Array.from({ length: 56 }, () => new Vector4(0, 0, 0.01, 0));
    this.touch = flowers.map(() => ({ at: -99, keep: 0 }));
    const sheets = { value: book.texture() };
    this.uniforms = {
      uSheets: sheets, uFlower: { value: this.state }, uSpacing: { value: 0.01 },
      uGuide: { value: new Vector3() }, uWave: { value: waves },
    };
    const solid = SHADERS.bouquet.map((pair) => grainMaterial(pair, this.uniforms));
    const light = SHADERS.attract.map((pair) => lightMaterial(pair, { uSheets: sheets, uTrail: { value: trail.texture } }));

    // Group the sheets into plots; the liner and stems are covered once the flowers have opened.
    const groups = new Map<string, number[]>();
    book.sheets.forEach((sheet, row) => {
      const inner = sheet.kind === Kind.Liner || sheet.kind === Kind.Stem;
      const key = [FAMILIES.findIndex((kinds) => kinds.includes(sheet.kind)), sheet.flower ?? -1, inner].join();
      groups.set(key, [...(groups.get(key) ?? []), row]);
    });
    const total = book.sheets.reduce((sum, _, row) => sum + sheetWeight(book, row), 0);
    for (const [key, rows] of groups) {
      const [family, flower, inner] = key.split(',');
      const weight = rows.reduce((sum, row) => sum + sheetWeight(book, row), 0);
      const capacity = Math.ceil((maxParticles * weight * SPARE) / total), geometry = sampleSheets(book, rows, capacity);
      const early = new BufferGeometry();                          // same buffer on the GPU, its own draw range
      early.setAttribute('aSurface', geometry.getAttribute('aSurface'));
      early.setAttribute('position', geometry.getAttribute('position'));
      early.setDrawRange(0, Math.ceil((IN_FLIGHT * weight) / total));
      const plot: Plot = {
        grains: new Points(geometry, solid[+family]), flying: new Points(early, light[+family]),
        flower: flowers[+flower] ?? null, hiddenLater: inner === 'true', weight, capacity,
        start: Math.min(...rows.map((row) => book.sheets[row].start ?? 0)),
      };
      plot.grains.frustumCulled = plot.flying.frustumCulled = false;
      this.grains.add(plot.grains);
      this.flying.add(plot.flying);
      this.plots.push(plot);
    }
    this.grains.matrixAutoUpdate = this.flying.matrixAutoUpdate = false;
  }

  opening(index: number): number { return this.state[index].x; }

  setBudget(particles: number): void { this.budget = particles; }

  /** Makes every program draw one grain, so shaders are compiled before the film starts and not during it. */
  warmUp(): void {
    for (const p of this.plots) for (const points of [p.grains, p.flying]) points.visible = true;
    for (const p of this.plots) p.grains.geometry.setDrawRange(0, 1);
  }

  /** Off screen, or behind the finished dome: such flowers are never sent to the GPU. */
  private hidden(flower: Flower, yaw: number, lens: PerspectiveCamera, t: number): boolean {
    const at = flower.center.clone().applyAxisAngle(new Vector3(0, 1, 0), yaw);
    const facing = at.clone().normalize().dot(lens.position.clone().normalize());
    if (t > CUES.settled && facing < -0.48) return true;
    const radius = flower.size * 1.25, view = at.applyMatrix4(lens.matrixWorldInverse), depth = -view.z;
    const half = Math.tan((lens.fov * Math.PI) / 360) * depth;
    return Math.abs(view.y) > half + radius || Math.abs(view.x) > half * lens.aspect + radius;
  }

  /** Spreads the particle budget over what is visible, but never finer than the bead grid can show. */
  distribute(t: number, yaw: number, lens: PerspectiveCamera, gridRows: number, distance: number): void {
    const texel = (2 * Math.tan((lens.fov * Math.PI) / 360) * distance) / gridRows;
    let area = 0;
    for (const p of this.plots) {
      p.grains.visible = t > p.start && !(p.hiddenLater && t > CUES.settled) && !(p.flower && this.hidden(p.flower, yaw, lens, t));
      p.flying.visible = t > p.start - 1 && t < p.start + 2.2;
      if (p.grains.visible) area += p.weight;
    }
    const density = Math.min(this.budget / Math.max(area, 1), 1 / (texel * 0.92) ** 2);
    this.uniforms.uSpacing.value = 1 / Math.sqrt(density);
    this.drawn = 0;
    for (const p of this.plots) {
      if (!p.grains.visible) continue;
      const count = Math.min(p.capacity, Math.ceil(density * p.weight));
      p.grains.geometry.setDrawRange(0, count);
      if (p.flower) this.state[p.flower.id].z = Math.sqrt(p.weight / count);
      this.drawn += count;
    }
  }

  reset(): void { this.touch.forEach((x) => { x.at = -99; x.keep = 0; }); }

  /** A touched flower opens a little further and glows; a bud stays open afterwards. */
  touchFlower(index: number, t: number): void {
    this.touch[index].at = t;
    if (this.flowers[index].type === 'bud') this.touch[index].keep = 0.5;
  }

  /** Opening of every flower: a soft overshoot after landing, then slow breathing. */
  update(t: number, yaw: number, guide: Vector3): void {
    this.flowers.forEach((f, i) => {
      const k = clamp01((t - f.start - 0.35) / 2.1), ease = 1 - (1 - k) ** 3;
      const age = t - this.touch[i].at, pulse = age < 0 ? 0 : clamp01(age * 2.2) * Math.exp(-Math.max(0, age - 0.9) * 1.1);
      const breath = 0.018 * Math.sin(t * 0.9 + i * 1.7) * k;
      const settle = 0.05 * Math.sin(k * Math.PI) * k;
      this.state[i].set(ease * (f.openTo + this.touch[i].keep * clamp01(age)) + breath + settle + 0.26 * pulse, 0.55 * pulse, this.state[i].z, 0);
    });
    const turn = new Matrix4().makeRotationY(yaw);
    for (const p of [this.grains, this.flying]) { p.matrix = turn; p.matrixWorldNeedsUpdate = true; }
    this.uniforms.uGuide.value.copy(guide);
  }

  /** Nearest flower hit by a ray, in the bouquet's own turning frame. */
  pick(origin: Vector3, direction: Vector3, yaw: number): number {
    const inverse = new Matrix4().makeRotationY(-yaw), o = origin.clone().applyMatrix4(inverse), d = direction.clone().applyMatrix4(inverse);
    let best = -1, nearest = Infinity;
    this.flowers.forEach((f, i) => {
      if (f.type === 'leaf') return;
      const along = f.center.clone().sub(o).dot(d), miss = o.clone().addScaledVector(d, along).distanceTo(f.center);
      if (miss < f.radius && along - f.radius < nearest) { nearest = along - f.radius; best = i; }
    });
    return best;
  }
}
