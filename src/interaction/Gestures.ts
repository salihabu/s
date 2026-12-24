import type { ViewOffsets } from '../camera/CinematicCamera';

interface Handlers { tap(x: number, y: number): void; replay(): void }

/** Drag turns, pinch or wheel zooms, a tap touches, a double tap replays. */
export class Gestures {
  readonly view: ViewOffsets = { yaw: 0, pitch: 0, zoom: 1 };
  private spin = 0;
  private wanted = 1;
  private pointers = new Map<number, { x: number; y: number }>();
  private down = { x: 0, y: 0, at: 0, moved: false };
  private lastTap = { x: 0, y: 0, at: -1e4 };
  private gap = 0;

  constructor(private surface: HTMLElement, private on: Handlers) {
    surface.addEventListener('pointerdown', this.press);
    surface.addEventListener('pointermove', this.move);
    surface.addEventListener('pointerup', this.release);
    surface.addEventListener('pointercancel', (e) => this.pointers.delete(e.pointerId));
    surface.addEventListener('wheel', (e) => { e.preventDefault(); this.zoomBy(Math.exp(-e.deltaY * 0.0012)); }, { passive: false });
    // iOS Safari ignores touch-action for its own page pinch.
    document.addEventListener('gesturestart', (e) => e.preventDefault());
  }

  reset(): void { this.view.yaw = this.view.pitch = this.spin = 0; this.view.zoom = this.wanted = 1; }

  private zoomBy(factor: number): void { this.wanted = Math.min(3.4, Math.max(0.8, this.wanted * factor)); }

  private spread(): number {
    const [a, b] = [...this.pointers.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  }

  private press = (e: PointerEvent): void => {
    this.surface.setPointerCapture(e.pointerId);
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this.pointers.size === 1) this.down = { x: e.clientX, y: e.clientY, at: e.timeStamp, moved: false };
    else { this.down.moved = true; this.gap = this.spread(); }
  };

  private move = (e: PointerEvent): void => {
    const p = this.pointers.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    p.x = e.clientX; p.y = e.clientY;
    if (this.pointers.size === 2) {
      const gap = this.spread();
      this.zoomBy(gap / Math.max(this.gap, 1));
      this.gap = gap;
      return;
    }
    if (Math.hypot(e.clientX - this.down.x, e.clientY - this.down.y) > 8) this.down.moved = true;
    if (!this.down.moved) return;
    const scale = 0.0085 / Math.sqrt(this.view.zoom);
    this.view.yaw += dx * scale;
    this.spin = dx * scale * 60;
    this.view.pitch = Math.min(0.85, Math.max(-0.4, this.view.pitch + dy * scale * 0.6));
  };

  private release = (e: PointerEvent): void => {
    this.pointers.delete(e.pointerId);
    if (this.down.moved || e.timeStamp - this.down.at > 400) return;
    const { x, y, at } = this.lastTap;
    if (e.timeStamp - at < 320 && Math.hypot(e.clientX - x, e.clientY - y) < 36) {
      this.lastTap.at = -1e4;
      this.on.replay();
      return;
    }
    this.lastTap = { x: e.clientX, y: e.clientY, at: e.timeStamp };
    this.on.tap(e.clientX, e.clientY);
  };

  /** Momentum after a drag and eased zoom. */
  update(dt: number): void {
    if (this.pointers.size === 0) this.view.yaw += this.spin * dt;
    this.spin *= Math.exp(-dt * 2.6);
    this.view.zoom += (this.wanted - this.view.zoom) * (1 - Math.exp(-dt * 9));
  }
}
