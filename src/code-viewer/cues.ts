import { CUES } from '../animation/timeline';

export interface Cue { at: number; file: string; symbol: string }

/** Which real function is responsible for what the scene shows at each moment. */
export const CODE_CUES: Cue[] = [
  { at: 0, file: 'butterfly/FlightPath.ts', symbol: 'entrancePath' },
  { at: 0.7, file: 'shaders/butterfly.vert.glsl', symbol: 'wingPoint' },
  { at: 1.7, file: 'shaders/surfaces.glsl', symbol: 'paperSheet' },
  { at: 2.7, file: 'shaders/attract.vert.glsl', symbol: 'main' },
  { at: 3.9, file: 'shaders/surfaces.glsl', symbol: 'rosePetal' },
  { at: 6.0, file: 'flowers/Rose.ts', symbol: 'buildRose' },
  { at: CUES.pushIn + 0.6, file: 'camera/CinematicCamera.ts', symbol: 'cinematicPose' },
  { at: 9.0, file: 'shaders/surfaces.glsl', symbol: 'blade' },
  { at: 10.6, file: 'shaders/beads.frag.glsl', symbol: 'main' },
  { at: 12.2, file: 'butterfly/Butterfly.ts', symbol: 'approach' },
  { at: CUES.end, file: 'main.ts', symbol: 'frame' },
];

/** After the film the panel keeps visiting the code that keeps everything moving. */
export const IDLE_CUES: Omit<Cue, 'at'>[] = [
  { file: 'scene/Stage.ts', symbol: 'render' },
  { file: 'butterfly/Butterfly.ts', symbol: 'update' },
  { file: 'shaders/dust.vert.glsl', symbol: 'trailGrain' },
  { file: 'bouquet/Garden.ts', symbol: 'update' },
  { file: 'main.ts', symbol: 'frame' },
];
export const IDLE_SECONDS = 14;
