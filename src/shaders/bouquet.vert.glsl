in vec4 aSurface;                       // s, u, sheet row, random: 8 bytes per particle
uniform mat4 modelMatrix, viewMatrix, projectionMatrix;
uniform vec3 cameraPosition;
uniform vec4 uFlower[56];               // opening, glow, grain spacing
uniform float uTime, uSpacing, uGridHeight;
uniform vec2 uRange;                    // camera near, far
uniform vec3 uGuide;                    // butterfly position, it lights the paper while it forms
uniform vec4 uWave[4];                  // touch ripples: origin.xyz, birth time
flat out vec3 vColor;
out float vSplat;
flat out vec2 vSlope;                   // depth change across the grain

#if FAMILY >= 3
const float SHEER = 0.85;
#else
const float SHEER = 0.0;
#endif
const vec3 KEY = normalize(vec3(-0.42, 0.72, 0.62));
const vec3 FILL = normalize(vec3(0.75, 0.10, 0.55));

vec3 light(vec3 albedo, float gloss, vec3 n, vec3 v, float id, float sheer) {
  float key = max(0.0, (dot(n, KEY) + 0.30) / 1.30), fill = max(0.0, dot(n, FILL));
  float ndv = max(dot(n, v), 0.0);
  vec3 c = albedo * (0.30 + 0.86 * key * key + 0.20 * fill + 0.12 * max(0.0, -dot(n, KEY)));
  // Paper and satin scatter light through themselves, so their shaded side stays luminous.
  c = mix(c, albedo * (0.62 + 0.46 * dot(n, KEY) + 0.22 * fill), sheer);
  c += albedo * vec3(1.0, 0.72, 0.78) * 0.30 * pow(1.0 - ndv, 3.0);                       // rim light
  vec3 h = normalize(KEY + v);
  c += gloss * vec3(1.0, 0.92, 0.90) * 0.26 * pow(max(dot(n, h), 0.0), 26.0);
  // Glitter: some grains carry a tilted micro facet that flashes as the bouquet turns.
  vec3 r = hash13(id * 913.7) - 0.5;
  float flash = pow(max(dot(normalize(n + r * 1.5), h), 0.0), 60.0) * step(0.86, hash11(id * 77.3 + 0.13));
  return c + gloss * flash * vec3(1.9, 1.75, 1.8) * (0.55 + 0.45 * sin(uTime * 3.0 + id * 300.0));
}

// Landing time of a particle: sheets fill from their base upward with a ragged front.
float landingTime(Sheet S, float s, float rnd) { return S.start + S.span * (0.86 * s + 0.14 * rnd); }

void main() {
  Sheet S = readSheet(int(aSurface.z * 65535.0 + 0.5));
  gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  gl_PointSize = 1.0;
  vColor = vec3(0.0);
  vSplat = 0.0;
  vSlope = vec2(0.0);

  float s = aSurface.x, u = aSurface.y * 2.0 - 1.0, id = aSurface.w;
  float landed = uTime - landingTime(S, s, id);
  if (landed < 0.0) return;

  vec4 state = S.flower >= 0 ? uFlower[S.flower] : vec4(1.0, 0.0, uSpacing, 0.0);
  vec3 local = surfacePoint(S, s, u, state.x);
  vec3 n = mat3(modelMatrix) * surfaceNormal(S, s, u, state.x, local);
  vec4 world = modelMatrix * vec4(local, 1.0);
  vec3 v = normalize(cameraPosition - world.xyz);
  if (dot(n, v) < 0.0) n = -n;

  vec4 m = sheetColor(S, s, u, local);
  vec3 c = light(m.rgb, m.a, n, v, id, SHEER);

  // Freshly landed grains are frosted and warm up to their own colour.
  float fresh = exp(-landed * (S.flower >= 0 ? 1.9 : 1.2));
  c = mix(c, vec3(0.98, 0.74, 0.79) * (0.35 + 0.65 * max(0.0, dot(n, KEY) * 0.5 + 0.5)), 0.62 * fresh);
  float near = exp(-dot(world.xyz - uGuide, world.xyz - uGuide) * 2.6);
  c += vec3(0.20, 0.42, 0.75) * near * (0.12 + 1.1 * fresh);
  c += m.rgb * state.y * (0.45 + 0.35 * sin(uTime * 7.0 + id * 40.0));
  for (int i = 0; i < 4; i++) {
    float age = uTime - uWave[i].w;
    if (age < 0.0 || age > 4.0) continue;
    float d = length(world.xyz - uWave[i].xyz) - age * 3.4;
    c += (m.rgb + 0.12) * 1.1 * exp(-d * d * 28.0) * exp(-age * 1.5);
  }

  gl_Position = projectionMatrix * viewMatrix * world;
  float px = S.spacing * state.z * projectionMatrix[1][1] * uGridHeight * 0.5 / gl_Position.w;
  gl_PointSize = clamp(px * 1.38, 1.0, 18.0);
  vSplat = gl_PointSize;
  vColor = c;

  // Tilt the grain with its sheet: neighbouring grains then meet instead of forming depth steps.
  vec3 nv = mat3(viewMatrix) * n;
  float w = gl_Position.w, radius = gl_PointSize * w / (projectionMatrix[1][1] * uGridHeight);
  vSlope = clamp(vec2(nv.x, -nv.y) / max(nv.z, 0.2), -2.5, 2.5) * radius * uRange.x * uRange.y / ((uRange.y - uRange.x) * w * w);
}
