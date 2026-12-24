in vec4 aWing;                          // radial, angular, part (0-3 wings, 4 body, 5 antennae), random
uniform mat4 modelMatrix, viewMatrix, projectionMatrix;
uniform vec3 cameraPosition;
uniform float uFlap, uFlapLag, uTime, uGridHeight, uSpacing, uVisible;
flat out vec3 vColor;
out float vSplat;
flat out vec2 vSlope;

// Outline radius of a wing around its hinge. x is 0 at the trailing edge and 1 at the leading edge.
float foreWing(float x) { return (0.50 + 0.52 * pow(x, 1.25)) * (1.0 - 0.10 * pow(abs(x - 0.42) * 2.0, 3.0)) + 0.018 * sin(x * 24.0); }
float hindWing(float x) { return (0.70 - 0.20 * x + 0.10 * sin(PI * x)) + 0.026 * sin(x * 27.0) + 0.10 * exp(-pow((x - 0.10) * 9.0, 2.0)); }

// A wing point: polar fan in the wing plane, hinged on the body and bent by the beat.
vec3 wingPoint(float r, float x, bool hind, float side) {
  float angle = hind ? mix(-1.32, 0.02, x) : mix(-0.05, 1.02, x);
  float reach = r * (hind ? hindWing(x) : foreWing(x));
  float beat = (hind ? uFlapLag : uFlap) - 0.30 * reach * cos(uFlap * 1.3);
  float span = cos(angle) * reach;
  return vec3(side * (0.03 + span * cos(beat)), span * sin(beat) + 0.03, sin(angle) * reach + (hind ? -0.05 : 0.05));
}

vec3 bodyPoint(float s, float a) {
  float r = 0.030 + 0.030 * exp(-pow((s - 0.70) * 7.0, 2.0)) + 0.018 * exp(-pow((s - 0.95) * 18.0, 2.0));
  r *= smoothstep(0.0, 0.18, s) * (1.0 + 0.10 * sin(s * 70.0) * step(s, 0.55)) * smoothstep(1.02, 0.96, s);
  return vec3(cos(a) * r, sin(a) * r, mix(-0.42, 0.30, s));
}

vec3 antennaPoint(float s, float side) {
  return vec3(side * (0.015 + 0.17 * s), 0.02 + 0.13 * s - 0.05 * s * s, 0.28 + 0.30 * s) + step(0.93, s) * 0.012;
}

vec3 wingColor(float r, float x, bool hind, float facing) {
  vec3 royal = vec3(0.04, 0.16, 0.86), azure = vec3(0.10, 0.52, 1.0), sky = vec3(0.45, 0.86, 1.0);
  vec3 c = mix(sky, azure, smoothstep(0.12, 0.58, r));
  c = mix(c, royal, smoothstep(0.52, 0.92, r));
  c = mix(c, mix(vec3(0.36, 0.20, 1.0), vec3(0.10, 0.95, 1.0), facing), 0.30);            // angle-dependent sheen
  float rays = hind ? 6.0 : 7.0, d = abs(fract(x * rays) - 0.5) * 2.0;
  c *= 1.0 - 0.62 * smoothstep(1.0 - 0.10 / (0.25 + r), 1.0, d);                          // veins
  float margin = smoothstep(0.84, 0.92, r);
  c = mix(c, vec3(0.012, 0.022, 0.10), margin);
  vec2 spot = vec2((r - 0.945) * 16.0, (fract(x * (hind ? 9.0 : 11.0)) - 0.5) * 2.0);
  return mix(c, vec3(1.25, 1.35, 1.45), smoothstep(0.75, 0.35, length(spot)));            // white rim dots
}

void main() {
  int part = int(aWing.z + 0.5);
  float s = aWing.x, x = aWing.y, id = aWing.w;
  gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  gl_PointSize = 1.0; vColor = vec3(0.0); vSplat = 0.0; vSlope = vec2(0.0);
  if (uVisible < 0.5) return;

  vec3 p, n, c;
  if (part < 4) {
    bool hind = part > 1;
    float side = (part & 1) == 0 ? 1.0 : -1.0, r = sqrt(s);
    if (r > 0.25 && r < 0.84 && id > 0.93) return;                                          // sheer membrane
    p = wingPoint(r, x, hind, side);
    n = normalize(cross(wingPoint(r + 0.03, x, hind, side) - p, wingPoint(r, x + 0.03, hind, side) - p));
  } else if (part == 4) {
    p = bodyPoint(s, x * TAU); n = normalize(vec3(p.xy, 0.001)); c = vec3(0.17, 0.12, 0.13) * (0.8 + 0.5 * sin(s * 70.0));
  } else {
    p = antennaPoint(s, x < 0.5 ? 1.0 : -1.0); n = vec3(0.0, 1.0, 0.0); c = vec3(0.30, 0.24, 0.24);
  }
  vec4 world = modelMatrix * vec4(p, 1.0);
  n = normalize(mat3(modelMatrix) * n);
  vec3 v = normalize(cameraPosition - world.xyz);
  float ndv = abs(dot(n, v));
  if (part < 4) c = wingColor(sqrt(s), x, part > 1, ndv);
  float key = abs(dot(n, normalize(vec3(-0.42, 0.72, 0.62))));
  c *= 0.80 + 0.62 * key;
  if (part < 4) {
    c += vec3(0.25, 0.55, 0.9) * 0.45 * pow(key * ndv, 6.0);
    c += vec3(0.9, 1.2, 1.5) * step(0.985, hash11(id * 71.0)) * (0.5 + 0.5 * sin(uTime * 6.0 + id * 90.0));
  }
  gl_Position = projectionMatrix * viewMatrix * world;
  float px = uSpacing * length(modelMatrix[0].xyz) * projectionMatrix[1][1] * uGridHeight * 0.5 / gl_Position.w;
  gl_PointSize = clamp(px, 1.0, 8.0);
  vSplat = gl_PointSize;
  vColor = c;
}
