export interface Tier { name: string; particles: number; bead: number; supersample: number; maxRatio: number }

/** particles: budget per frame for what is visible; bead: size in CSS pixels. The "+" steps soften the transitions. */
export const TIERS: Tier[] = [
  { name: 'LOW', particles: 60_000, bead: 2.2, supersample: 1, maxRatio: 2 },
  { name: 'LOW+', particles: 100_000, bead: 2.0, supersample: 2, maxRatio: 2 },
  { name: 'MEDIUM', particles: 150_000, bead: 1.8, supersample: 2, maxRatio: 2.5 },
  { name: 'MEDIUM+', particles: 230_000, bead: 1.7, supersample: 2, maxRatio: 3 },
  { name: 'HIGH', particles: 350_000, bead: 1.7, supersample: 2, maxRatio: 3 },
  { name: 'ULTRA', particles: 750_000, bead: 1.7, supersample: 2, maxRatio: 3 },
];
const MEDIUM = 2, HIGH = 4, ULTRA = 5, WINDOW = 30;

/** Watches real frame times and moves between tiers; a tier that proved too heavy is not tried again. */
export class AdaptiveQuality {
  level: number;
  readonly ceiling: number;
  fps = 60;
  private allowed: number;
  private frames: number[] = [];
  private steady = 0;
  private strained = 0;
  private locked: boolean;

  constructor(private changed: (tier: Tier) => void, forced?: string | null) {
    const phone = matchMedia('(pointer: coarse)').matches, cores = navigator.hardwareConcurrency || 4;
    const pick = TIERS.findIndex((t) => t.name === forced?.toUpperCase());
    this.locked = pick >= 0;
    this.ceiling = this.allowed = this.locked ? pick : phone && cores < 6 ? HIGH : ULTRA;
    this.level = this.locked ? pick : cores >= 6 ? HIGH : MEDIUM;
  }

  get tier(): Tier { return TIERS[this.level]; }

  sample(ms: number): void {
    if (ms > 400) { this.frames.length = 0; return; }              // returning from the background
    this.frames.push(ms);
    if (this.frames.length < WINDOW) return;
    const median = this.frames.sort((a, b) => a - b)[WINDOW >> 1];
    this.frames = [];
    this.fps = 1000 / median;
    if (this.locked) return;
    // Detail comes first: above MEDIUM aim for 60 fps, but give MEDIUM up only when it cannot hold 28.
    const limit = this.level > MEDIUM ? 23 : 36;
    this.strained = median > limit ? this.strained + 1 : 0;
    if (this.strained >= (this.level > MEDIUM ? 1 : 3) && this.level > 0) {   // one bad moment is not enough to leave MEDIUM
      this.allowed = this.level - 1;
      this.move(this.level > MEDIUM + 1 && median > 40 ? -2 : -1);
    } else if (median <= limit && median < 17.6 && this.level < this.allowed) {
      if (++this.steady >= 8) this.move(1);
    } else this.steady = 0;
  }

  private move(step: number): void {
    this.steady = this.strained = 0;
    this.level += step;
    this.changed(this.tier);
  }
}
