import {
  BufferAttribute, BufferGeometry, Color, DepthTexture, HalfFloatType, LinearFilter, Mesh, NearestFilter,
  PerspectiveCamera, RawShaderMaterial, RGBAFormat, Scene, UnsignedIntType, Vector2, WebGLRenderer, WebGLRenderTarget,
} from 'three';
import type { Tier } from '../performance/AdaptiveQuality';
import { passMaterial, shared, SHADERS } from '../shaders/materials';

const target = (filter: typeof NearestFilter | typeof LinearFilter, depth = false) =>
  new WebGLRenderTarget(4, 4, { type: HalfFloatType, format: RGBAFormat, minFilter: filter, magFilter: filter, depthBuffer: depth });

/** Owns the renderer and the bead pipeline: grid -> resolve -> bloom -> beads -> dust. */
export class Stage {
  readonly renderer: WebGLRenderer;
  readonly solids = new Scene();                                   // drawn into the bead grid
  readonly lights = new Scene();                                   // free grains, drawn over the beads
  readonly cells = { value: null as unknown };
  columns = 0;
  rows = 0;
  pitch = 4;
  private grid = target(NearestFilter, true);
  private beads = target(NearestFilter);
  private glow = [0, 1, 2, 3].map(() => target(LinearFilter));
  private quad: Mesh;
  private screen = new Scene();
  private flat = new PerspectiveCamera();
  private resolve = passMaterial(SHADERS.resolve, {
    uGrid: { value: null }, uDepth: { value: null }, uSuper: { value: 2 },
    uFocus: { value: 10 }, uBlur: { value: 0 }, uCellWorld: { value: 0.02 },
  });
  private bloom = passMaterial(SHADERS.bloom, { uSource: { value: null }, uStep: { value: new Vector2() }, uThreshold: { value: 0.8 } });
  private facets = passMaterial(SHADERS.beads, {
    uCells: { value: null }, uBloomNear: { value: null }, uBloomFar: { value: null }, uPitch: { value: 4 }, uBloom: { value: 0.75 },
  });

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new WebGLRenderer({ canvas, antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' });
    this.renderer.setClearColor(new Color(0), 0);
    this.renderer.autoClear = false;
    this.renderer.setPixelRatio(1);
    this.grid.depthTexture = new DepthTexture(4, 4, UnsignedIntType);
    this.cells.value = this.beads.texture;
    const triangle = new BufferGeometry();
    triangle.setAttribute('position', new BufferAttribute(new Float32Array(9), 3));
    this.quad = new Mesh(triangle, this.resolve);
    this.quad.frustumCulled = false;
    this.screen.add(this.quad);
  }

  /** The bead is a whole number of device pixels, so every drill has identical facets. */
  resize(cssWidth: number, cssHeight: number, tier: Tier): void {
    const ratio = Math.min(devicePixelRatio || 1, tier.maxRatio);
    const width = Math.max(1, Math.round(cssWidth * ratio)), height = Math.max(1, Math.round(cssHeight * ratio));
    this.pitch = Math.max(3, Math.round(tier.bead * ratio));
    this.columns = Math.ceil(width / this.pitch);
    this.rows = Math.ceil(height / this.pitch);
    this.renderer.setSize(width, height, false);
    this.grid.setSize(this.columns * tier.supersample, this.rows * tier.supersample);
    this.beads.setSize(this.columns, this.rows);
    this.glow.forEach((g, i) => { const d = i < 2 ? 2 : 6; g.setSize(Math.ceil(this.columns / d), Math.ceil(this.rows / d)); });
    this.resolve.uniforms.uSuper.value = tier.supersample;
    this.facets.uniforms.uPitch.value = this.pitch;
    shared.uGridHeight.value = this.rows * tier.supersample;
    shared.uPixel.value = Math.max(1.4, ratio * 1.05);
  }

  private pass(material: RawShaderMaterial, output: WebGLRenderTarget | null): void {
    this.quad.material = material;
    this.renderer.setRenderTarget(output);
    this.renderer.render(this.screen, this.flat);
  }

  private blur(source: WebGLRenderTarget, a: WebGLRenderTarget, b: WebGLRenderTarget, threshold: number): void {
    const u = this.bloom.uniforms;
    u.uSource.value = source.texture; u.uThreshold.value = threshold; u.uStep.value.set(1 / a.width, 0);
    this.pass(this.bloom, a);
    u.uSource.value = a.texture; u.uThreshold.value = -1; u.uStep.value.set(0, 1 / a.height);
    this.pass(this.bloom, b);
  }

  render(lens: PerspectiveCamera, focus: number, blur: number): void {
    const gl = this.renderer;
    shared.uRange.value.set(lens.near, lens.far);
    gl.setRenderTarget(this.grid);
    gl.clear(true, true, false);
    gl.render(this.solids, lens);

    const r = this.resolve.uniforms;
    r.uGrid.value = this.grid.texture; r.uDepth.value = this.grid.depthTexture;
    r.uFocus.value = focus; r.uBlur.value = blur;
    r.uCellWorld.value = (2 * Math.tan((lens.fov * Math.PI) / 360) * focus) / this.rows;
    this.pass(this.resolve, this.beads);

    const [a, b, c, d] = this.glow;
    this.blur(this.beads, a, b, 0.92);
    this.blur(b, c, d, -1);

    const f = this.facets.uniforms;
    f.uCells.value = this.beads.texture; f.uBloomNear.value = b.texture; f.uBloomFar.value = d.texture;
    gl.setRenderTarget(null);
    gl.setViewport(0, 0, this.columns * this.pitch, this.rows * this.pitch);
    this.pass(this.facets, null);
    gl.render(this.lights, lens);
  }

  dispose(): void {
    this.grid.depthTexture?.dispose();
    [this.grid, this.beads, ...this.glow].forEach((t) => t.dispose());
    [this.resolve, this.bloom, this.facets].forEach((m) => m.dispose());
    this.renderer.dispose();
  }
}
