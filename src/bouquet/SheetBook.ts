import { DataTexture, FloatType, NearestFilter, RGBAFormat } from 'three';

/** Sheet kinds, in the same order as the constants in surfaces.glsl. */
export const Kind = {
  Rose: 0, Lily: 1, Filament: 2, Anther: 3, Leaf: 4, Paper: 5, Liner: 6, Skirt: 7,
  Band: 8, Loop: 9, Tail: 10, Knot: 11, Stem: 12, Foliage: 13,
} as const;

/** Kinds drawn by the same shader program. */
export const FAMILIES: number[][] = [
  [Kind.Rose], [Kind.Lily, Kind.Leaf], [Kind.Filament, Kind.Anther], [Kind.Paper, Kind.Liner, Kind.Skirt],
  [Kind.Band, Kind.Loop, Kind.Tail, Kind.Knot, Kind.Stem, Kind.Foliage],
];

export type RGB = [number, number, number];
export const rgb = (hex: string): RGB => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as RGB;

export interface SheetSpec {
  kind: number; flower?: number; q?: number; seed?: number;
  origin?: number[]; size?: number; turn?: number[];
  azimuth?: number; lean?: number; spread?: number; reach?: number;
  curl?: number; ruffle?: number; tone?: number; start?: number;
  deep: RGB; closed?: number; light: RGB; span?: number; radius?: number;
  /** Approximate surface area in world units, and how densely to sample it (1 = average). */
  area: number; density?: number;
  /** Grain size relative to its spacing; above 1 closes rough surfaces. */
  cover?: number;
}

const TEXELS = 8;

/** Collects parametric sheets and packs them into one float texture, a row per sheet. */
export class SheetBook {
  readonly sheets: SheetSpec[] = [];

  add(sheet: SheetSpec): void { this.sheets.push(sheet); }

  count(kind: number): number { return this.sheets.filter((s) => s.kind === kind).length; }

  texture(): DataTexture {
    const data = new Float32Array(this.sheets.length * TEXELS * 4);
    this.sheets.forEach((s, row) => {
      const o = s.origin ?? [0, 0, 0], t = s.turn ?? [0, 0, 0, 1];
      data.set([
        s.kind, s.flower ?? -1, s.q ?? 0, s.seed ?? 0,
        o[0], o[1], o[2], s.size ?? 1,
        t[0], t[1], t[2], t[3],
        s.azimuth ?? 0, s.lean ?? 0, s.spread ?? 0, s.reach ?? 1,
        s.curl ?? 0, s.ruffle ?? 0, s.tone ?? 0, s.start ?? 0,
        ...s.deep, s.closed ?? 0,
        ...s.light, s.span ?? 1,
        (s.cover ?? 1) / Math.sqrt(s.density ?? 1), s.radius ?? 0, 0, 0,
      ], row * TEXELS * 4);
    });
    const map = new DataTexture(data, TEXELS, this.sheets.length, RGBAFormat, FloatType);
    map.minFilter = map.magFilter = NearestFilter;
    map.needsUpdate = true;
    return map;
  }
}
