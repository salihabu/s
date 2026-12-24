import { PerspectiveCamera, Vector3 } from 'three';
import { clamp01, CUES, lerp, smooth, track } from '../animation/timeline';

const FOV = 24, TAN = Math.tan((FOV * Math.PI) / 360);
const WHOLE = new Vector3(0, -0.76, 0);        // centre of the full bouquet
const HERO = new Vector3(0.02, 1.02, 0.95);    // the upper lily that faces the lens at yaw 0
const DOME = new Vector3(0, 0.55, 0.5);

/** Angular speed of the bouquet: one turn in about ten seconds, almost still during the close-up. */
const SPIN: [number, number][] = [[0, 0.62], [6.4, 0.62], [8.2, 0.12], [11.2, 0.13], [12.8, 0.56], [15, 0.46], [18, 0.21]];

/** Integral of the piecewise-linear speed, so any time can be evaluated directly. */
function turned(t: number): number {
  let angle = 0;
  for (let i = 1; i < SPIN.length; i++) {
    const [t0, w0] = SPIN[i - 1], [t1, w1] = SPIN[i], d = Math.min(t, t1) - t0;
    if (d <= 0) return angle;
    angle += w0 * d + (0.5 * (w1 - w0) * d * d) / (t1 - t0);
  }
  return angle + SPIN[SPIN.length - 1][1] * Math.max(0, t - SPIN[SPIN.length - 1][0]);
}
const HERO_YAW = turned(9.9);
export const bouquetYaw = (t: number): number => turned(t) - HERO_YAW;

export interface ViewOffsets { yaw: number; pitch: number; zoom: number }

export class CinematicCamera {
  readonly lens = new PerspectiveCamera(FOV, 1, 0.5, 40);
  readonly target = new Vector3();
  focus = 10;
  /** Depth-of-field strength: only the close-up has a visible focal plane. */
  blur = 0;
  private fit = 1;

  /** Chooses the distance at which the whole bouquet fits the stage. */
  frame(width: number, height: number): void {
    this.lens.aspect = width / height;
    const pixelsPerUnit = Math.min((width * 0.93) / 4.9, (height * 0.885) / 5.55);
    this.fit = height / 2 / (pixelsPerUnit * TAN);
  }

  /** Push in to the lily, linger, pull back; afterwards breathe slowly on two unrelated periods. */
  cinematicPose(t: number, user: ViewOffsets): void {
    const zoom = track([[CUES.pushIn, 1], [CUES.closeUp, 2.3], [CUES.pullBack, 2.55], [CUES.fullView, 1]], t);
    const lift = track([[0, 25], [5.5, 17], [CUES.closeUp, 24], [CUES.pullBack, 27], [CUES.fullView, 16]], t);
    const near = clamp01((zoom - 1) / 1.3);
    const idle = smooth((t - CUES.end) / 6);
    const breath = 1 + idle * (0.05 * Math.sin(t * 0.19) + 0.03 * Math.sin(t * 0.113 + 1));

    const wide = this.lens.aspect > 1 ? -0.10 : -0.16;             // leave room below for the dedication
    this.target.copy(WHOLE).setY(WHOLE.y + wide).lerp(HERO, near);
    this.target.lerp(DOME, smooth((user.zoom - 1) / 1.2) * (1 - near));
    const elevation = ((lift + idle * 3 * Math.sin(t * 0.15)) * Math.PI) / 180 + user.pitch;
    const distance = Math.max(3.4, (this.fit * lerp(1, 1.0, near)) / (zoom * breath * user.zoom));

    this.lens.position.set(0, Math.sin(elevation), Math.cos(elevation)).multiplyScalar(distance).add(this.target);
    this.lens.lookAt(this.target);
    this.lens.near = Math.max(0.25, distance - 3.9);
    this.lens.far = distance + 5.2;
    this.lens.updateProjectionMatrix();
    this.lens.updateMatrixWorld();
    this.blur = 0.8 * near;
    this.focus = distance - 0.75 * near;
  }
}
