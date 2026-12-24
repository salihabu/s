const float PI = 3.14159265;
const float TAU = 6.2831853;

float hash11(float x) { return fract(sin(x * 127.1) * 43758.5453); }
float hash21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
vec3 hash13(float x) { return fract(sin(x * vec3(127.1, 311.7, 74.7)) * 43758.5453); }

float noise3(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float n = dot(i, vec3(1.0, 57.0, 113.0));
  return mix(
    mix(mix(hash11(n), hash11(n + 1.0), f.x), mix(hash11(n + 57.0), hash11(n + 58.0), f.x), f.y),
    mix(mix(hash11(n + 113.0), hash11(n + 114.0), f.x), mix(hash11(n + 170.0), hash11(n + 171.0), f.x), f.y), f.z);
}

// Divergence-free drift: the curl of three offset noise potentials.
vec3 curlNoise(vec3 p) {
  const float e = 0.12;
  vec3 dx = vec3(e, 0.0, 0.0), dy = vec3(0.0, e, 0.0), dz = vec3(0.0, 0.0, e);
  vec3 a = p, b = p + 31.4, c = p + 77.7;
  float x = noise3(c + dy) - noise3(c - dy) - noise3(b + dz) + noise3(b - dz);
  float y = noise3(a + dz) - noise3(a - dz) - noise3(c + dx) + noise3(c - dx);
  float z = noise3(b + dx) - noise3(b - dx) - noise3(a + dy) + noise3(a - dy);
  return vec3(x, y, z) / (2.0 * e);
}

vec3 rotateBy(vec4 q, vec3 v) { return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v); }

vec2 bezier(vec2 a, vec2 b, vec2 c, vec2 d, float t) {
  float k = 1.0 - t;
  return k * k * k * a + 3.0 * k * k * t * b + 3.0 * k * t * t * c + t * t * t * d;
}
vec3 bezier(vec3 a, vec3 b, vec3 c, vec3 d, float t) {
  float k = 1.0 - t;
  return k * k * k * a + 3.0 * k * k * t * b + 3.0 * k * t * t * c + t * t * t * d;
}
