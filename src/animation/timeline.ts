/** Every moment of the film, in seconds. The bouquet, camera, butterfly and code panel all read from here. */
export const CUES = {
  wrap: 0.85,        // skirt, then ribbon and paper
  flowers: 2.85,      // first flowers land and open
  settled: 6.1,      // nothing is still assembling
  pushIn: 6.5,
  closeUp: 8.3,
  pullBack: 11.3,
  fullView: 13.1,
  landing: 13.5,     // the butterfly leaves its scripted path and picks a flower
  dedication: 14.2,
  end: 15,
};

export const clamp01 = (x: number): number => Math.min(1, Math.max(0, x));
export const smooth = (x: number): number => { const t = clamp01(x); return t * t * t * (t * (6 * t - 15) + 10); };
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

/** Key-framed value with smootherstep easing between keys: [time, value] pairs. */
export function track(keys: [number, number][], t: number): number {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const [t1, v1] = keys[i], [t0, v0] = keys[i - 1];
    if (t < t1) return lerp(v0, v1, smooth((t - t0) / (t1 - t0)));
  }
  return keys[keys.length - 1][1];
}
