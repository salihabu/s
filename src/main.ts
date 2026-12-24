import { Raycaster, Vector2, Vector3 } from 'three';
import './style.css';
import { CUES } from './animation/timeline';
import { Garden } from './bouquet/Garden';
import { Butterfly } from './butterfly/Butterfly';
import { bouquetYaw, CinematicCamera } from './camera/CinematicCamera';
import { CodeViewer } from './code-viewer/CodeViewer';
import { SOURCES } from './code-viewer/sources';
import { Gestures } from './interaction/Gestures';
import { Dust, Trail } from './particles/Dust';
import { AdaptiveQuality, TIERS } from './performance/AdaptiveQuality';
import { Stage } from './scene/Stage';
import { shared } from './shaders/materials';

const canvas = document.getElementById('scene') as HTMLCanvasElement;
const dedication = document.getElementById('dedication')!;
const query = new URLSearchParams(location.search);

const stage = new Stage(canvas), camera = new CinematicCamera(), trail = new Trail();
const dust = new Dust(trail, stage.cells);
const quality = new AdaptiveQuality(() => { dirty = true; }, query.get('quality'));
const garden = new Garden(TIERS[quality.ceiling].particles, trail, dust.waves);
const butterfly = new Butterfly(garden.flowers);
const viewer = new CodeViewer(document.getElementById('code')!);
const gestures = new Gestures(canvas, { tap, replay });
stage.solids.add(garden.grains, butterfly.points);
stage.lights.add(garden.flying, dust.points);

const touches = { flower: 0, butterfly: 0, wave: 0 };
let time = 0, last = 0, dirty = true, paused = false, lost = false;
new ResizeObserver(() => { dirty = true; }).observe(canvas);

function fitStage(): void {
  dirty = false;
  const { clientWidth, clientHeight } = canvas;
  stage.resize(clientWidth, clientHeight, quality.tier);
  garden.setBudget(quality.tier.particles);
  camera.frame(clientWidth, clientHeight);
}

/** Advances the whole world by dt. Everything is a function of time or of the previous state. */
function advance(dt: number): void {
  time += dt;
  gestures.update(dt);
  camera.cinematicPose(time, gestures.view);
  const yaw = bouquetYaw(time) + gestures.view.yaw;
  butterfly.update(time, dt, yaw, camera.lens.position);
  trail.record(time, butterfly.position);
  garden.update(time, yaw, butterfly.position);
  garden.distribute(time, yaw, camera.lens, shared.uGridHeight.value, camera.focus);
  shared.uTime.value = time;
}

/** One animation frame: measure, move, draw, then let the code panel catch up. */
function frame(now: number): void {
  requestAnimationFrame(frame);
  const elapsed = now - last;
  last = now;
  if (lost || paused) return;
  if (dirty) fitStage();
  const dt = Math.min(Math.max(elapsed, 0) / 1000, 0.1);
  advance(dt);
  stage.render(camera.lens, camera.focus, camera.blur);
  viewer.update(time, dt);
  dedication.classList.toggle('on', time > CUES.dedication);
  if (time > 1) quality.sample(elapsed);
}

function tap(x: number, y: number): void {
  const box = canvas.getBoundingClientRect();
  const ndc = new Vector2(((x - box.left) / box.width) * 2 - 1, 1 - ((y - box.top) / box.height) * 2);
  const wing = butterfly.position.clone().project(camera.lens);
  if (Math.hypot((wing.x - ndc.x) * box.width, (wing.y - ndc.y) * box.height) / 2 < 46) { butterfly.startle(time); touches.butterfly++; return; }

  const { ray } = ((r) => { r.setFromCamera(ndc, camera.lens); return r; })(new Raycaster());
  const hit = time > CUES.flowers + 1 ? garden.pick(ray.origin, ray.direction, bouquetYaw(time) + gestures.view.yaw) : -1;
  if (hit >= 0) { garden.touchFlower(hit, time); touches.flower++; return; }
  dust.burst(ray.at(camera.lens.position.distanceTo(camera.target) - 0.4, new Vector3()), time);
  touches.wave++;
}

function replay(): void {
  time = 0;
  [trail, dust, garden, butterfly, gestures].forEach((part) => part.reset());
}

/** Jumps to a moment by replaying the last seconds in fixed steps, so trails and landings are correct. */
function seek(t: number, hold = true): void {
  replay();
  const from = t > CUES.landing ? CUES.landing - 4.4 : Math.max(0, t - 4.4);
  if (dirty) fitStage();
  time = from;
  while (time < t - 1e-6) advance(Math.min(1 / 60, t - time));
  paused = hold;
  stage.render(camera.lens, camera.focus, camera.blur);
  viewer.update(time, 0);
  viewer.update(time, 1.2);
  dedication.classList.toggle('on', time > CUES.dedication);
}

/** Milliseconds per frame with the GPU drained after each one; independent of the display refresh rate. */
function bench(frames: number): number {
  const gl = stage.renderer.getContext(), pixel = new Uint8Array(4);
  const drain = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
  drain();
  const start = performance.now();
  for (let i = 0; i < frames; i++) { advance(1 / 60); stage.render(camera.lens, camera.focus, camera.blur); drain(); }
  return (performance.now() - start) / frames;
}

canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; });
canvas.addEventListener('webglcontextrestored', () => { lost = false; dirty = true; });
document.addEventListener('visibilitychange', () => { last = performance.now(); });

/** Screen positions and touch results for the interaction test. */
function probe(): object {
  const box = canvas.getBoundingClientRect(), yaw = bouquetYaw(time) + gestures.view.yaw;
  const onScreen = (p: Vector3) => { p.project(camera.lens); return { x: box.left + ((p.x + 1) / 2) * box.width, y: box.top + ((1 - p.y) / 2) * box.height }; };
  const world = garden.flowers.map((f) => f.center.clone().applyAxisAngle(new Vector3(0, 1, 0), yaw));
  const front = world.reduce((best, p, i) => (garden.flowers[i].type === 'rose' && p.z > world[best].z ? i : best), 0);
  return { flower: onScreen(world[front]), opening: garden.opening(watched ??= front), butterfly: onScreen(butterfly.position.clone()), view: { ...gestures.view }, touches };
}
let watched: number | undefined;

/** Small hook used by the automated tests. */
Object.assign(window, {
  gift: {
    seek, bench, probe, resume: () => { paused = false; last = performance.now(); }, sources: SOURCES,
    stats: () => ({
      ...garden.stats, time, tier: quality.tier.name, fps: Math.round(quality.fps * 10) / 10, budget: quality.tier.particles, drawn: garden.drawn,
      columns: stage.columns, rows: stage.rows, pitch: stage.pitch, butterfly: butterfly.mode,
    }),
  },
});

fitStage();
advance(0);
garden.warmUp();
stage.render(camera.lens, camera.focus, 0);
last = performance.now();
requestAnimationFrame(frame);
