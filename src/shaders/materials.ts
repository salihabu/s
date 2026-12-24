import { AdditiveBlending, GLSL3, RawShaderMaterial, Vector2, type IUniform } from 'three';
import { FAMILIES } from '../bouquet/SheetBook';
import common from './common.glsl?raw';
import surfaces from './surfaces.glsl?raw';
import colors from './materials.glsl?raw';
import bouquetVert from './bouquet.vert.glsl?raw';
import grainFrag from './grain.frag.glsl?raw';
import attractVert from './attract.vert.glsl?raw';
import butterflyVert from './butterfly.vert.glsl?raw';
import dustVert from './dust.vert.glsl?raw';
import dustFrag from './dust.frag.glsl?raw';
import screenVert from './screen.vert.glsl?raw';
import resolveFrag from './resolve.frag.glsl?raw';
import bloomFrag from './bloom.frag.glsl?raw';
import beadsFrag from './beads.frag.glsl?raw';

const HEAD = 'precision highp float;\nprecision highp int;\nprecision highp sampler2D;\n';

/** One specialised program per family of sheets (see surfacePoint). */
function families([vertex, fragment]: [string, string]): [string, string][] {
  return FAMILIES.map((_, i) => [`${HEAD}#define FAMILY ${i}\n${vertex}`, HEAD + fragment]);
}

export const SHADERS = {
  bouquet: families([common + surfaces + colors + bouquetVert, grainFrag]),
  attract: families([common + surfaces + attractVert, dustFrag]),
  butterfly: [HEAD + common + butterflyVert, HEAD + grainFrag],
  dust: [HEAD + common + dustVert, HEAD + dustFrag],
  resolve: [HEAD + screenVert, HEAD + resolveFrag],
  bloom: [HEAD + screenVert, HEAD + bloomFrag],
  beads: [HEAD + screenVert, HEAD + common + beadsFrag],
} as const;

type Pair = readonly [string, string];
type Uniforms = Record<string, IUniform>;

/** Uniforms every material shares by reference: writing one value updates all programs. */
export const shared = { uTime: { value: 0 }, uGridHeight: { value: 512 }, uPixel: { value: 2 }, uRange: { value: new Vector2() } } satisfies Uniforms;

const make = ([vertexShader, fragmentShader]: Pair, uniforms: Uniforms, extra: object) =>
  new RawShaderMaterial({ glslVersion: GLSL3, vertexShader, fragmentShader, uniforms: { ...shared, ...uniforms }, ...extra });

/** Opaque grains written to the bead grid. */
export const grainMaterial = (pair: Pair, uniforms: Uniforms) => make(pair, uniforms, {});
/** Free light grains added over the beads. */
export const lightMaterial = (pair: Pair, uniforms: Uniforms) =>
  make(pair, uniforms, { blending: AdditiveBlending, transparent: true, depthTest: false, depthWrite: false });
/** Full-screen passes. */
export const passMaterial = (pair: Pair, uniforms: Uniforms) => make(pair, uniforms, { depthTest: false, depthWrite: false });
