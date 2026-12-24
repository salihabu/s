// The same particles before they land: shed by the butterfly, carried by curl noise, attracted to their sheet.
in vec4 aSurface;
uniform mat4 modelMatrix, viewMatrix, projectionMatrix;
uniform highp sampler2D uTrail;
uniform float uTime, uPixel;
out vec4 vTint;

const float FLIGHT = 0.95;

float landingTime(Sheet S, float s, float rnd) { return S.start + S.span * (0.86 * s + 0.14 * rnd); }

void main() {
  gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  gl_PointSize = 1.0;
  vTint = vec4(0.0);
  Sheet S = readSheet(int(aSurface.z * 65535.0 + 0.5));
  float s = aSurface.x, u = aSurface.y * 2.0 - 1.0, id = aSurface.w;
  float k = 1.0 - (landingTime(S, s, id) - uTime) / FLIGHT;
  if (k <= 0.0 || k >= 1.0) return;

  vec3 target = (modelMatrix * vec4(surfacePoint(S, s, u, 0.25), 1.0)).xyz;
  float slot = max((uTime - k * FLIGHT) * 60.0, 0.0);
  vec3 r = hash13(id * 517.3) - 0.5;
  vec3 source = texelFetch(uTrail, ivec2(int(slot) % 256, 0), 0).xyz + r * 0.85;
  float pull = k * k * (3.0 - 2.0 * k);
  vec3 p = mix(source, target, pull);
  p += (curlNoise(p * 1.4 + uTime * 0.25) * 0.42 + r * 0.5) * sin(PI * k);

  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
  gl_PointSize = uPixel * mix(1.0, 1.9, hash11(id * 31.0));
  vTint = vec4(mix(vec3(0.72, 0.86, 1.0), mix(vec3(1.0, 0.86, 0.9), S.light, 0.35), k), smoothstep(0.0, 0.12, k) * (0.25 + 0.55 * hash11(id * 91.0)));
}
