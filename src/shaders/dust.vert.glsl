in vec4 aSeed;                          // three randoms and a group: 0 trail, 1 floating dust, 2 touch waves
uniform mat4 viewMatrix, projectionMatrix;
uniform highp sampler2D uTrail;         // butterfly positions, one texel per 1/60 s
uniform sampler2D uCells;
uniform vec4 uWave[4];
uniform float uTime, uPixel, uGlow;
out vec4 vTint;

vec3 trailAt(float t) {
  float slot = t * 60.0;
  int i = int(floor(slot));
  return mix(texelFetch(uTrail, ivec2(i % 256, 0), 0).xyz, texelFetch(uTrail, ivec2((i + 1) % 256, 0), 0).xyz, fract(slot));
}

vec4 trailGrain(out vec3 p) {
  float life = mix(0.9, 3.3, aSeed.y * aSeed.y), age = mod(uTime - aSeed.x * life, life), birth = uTime - age, k = age / life;
  if (birth < 0.0) return vec4(0.0);
  vec3 r = hash13(aSeed.z * 811.0 + floor(uTime / life - aSeed.x) * 3.1) - 0.5;
  p = trailAt(birth) + r * (0.16 + 0.75 * k) * mix(0.6, 1.2, aSeed.z);
  p += curlNoise(p * 1.1 + birth * 0.3) * 0.30 * k + vec3(0.0, -0.42, 0.0) * k * k;
  vec3 c = mix(vec3(0.62, 0.86, 1.0), vec3(0.92, 0.88, 1.0), k);
  return vec4(c, uGlow * pow(1.0 - k, 1.4) * smoothstep(0.0, 0.06, k) * (0.45 + 0.55 * sin(uTime * 9.0 + aSeed.z * 80.0)));
}

vec4 floatingGrain(out vec3 p) {
  p = (aSeed.xyz - 0.5) * vec3(6.6, 7.2, 5.0) + vec3(0.0, -0.6, 0.0);
  p += curlNoise(p * 0.35 + uTime * 0.04) * 0.55;
  float tw = pow(0.5 + 0.5 * sin(uTime * (0.5 + aSeed.x) + aSeed.y * 60.0), 3.0);
  return vec4(1.0, 0.72, 0.78, 0.34 * tw * smoothstep(3.0, 7.0, uTime));
}

vec4 waveGrain(out vec3 p) {
  vec4 w = uWave[int(aSeed.w * 10.0 + 0.5) % 4];
  float age = uTime - w.w, k = age / 1.9;
  if (k < 0.0 || k > 1.0) return vec4(0.0);
  float a = aSeed.x * TAU, z = aSeed.y * 2.0 - 1.0;
  vec3 dir = vec3(sqrt(1.0 - z * z * 0.25) * vec2(cos(a), sin(a)), z * 0.5);
  p = w.xyz + dir * (3.4 * age * exp(-age * 0.55)) * mix(0.82, 1.06, aSeed.z);
  p += curlNoise(p * 1.6) * 0.28 * k;
  return vec4(mix(vec3(1.0, 0.45, 0.55), vec3(0.60, 0.84, 1.0), aSeed.z), pow(1.0 - k, 1.6) * 0.95);
}

void main() {
  vec3 p = vec3(0.0);
  float group = floor(aSeed.w);
  vTint = group < 0.5 ? trailGrain(p) : group < 1.5 ? floatingGrain(p) : waveGrain(p);
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
  gl_PointSize = uPixel * mix(0.9, 2.0, aSeed.z * aSeed.z);
  // Hide grains behind the beads: compare with the depth stored in the resolved cells.
  float solid = texture(uCells, gl_Position.xy / gl_Position.w * 0.5 + 0.5).a;
  if (vTint.a < 0.01 || (solid > 0.0 && gl_Position.w > solid + 0.05)) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}
