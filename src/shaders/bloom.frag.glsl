uniform sampler2D uSource;
uniform vec2 uStep;
uniform float uThreshold;
in vec2 vUv;
out vec4 outColor;

vec3 bright(vec2 uv) {
  vec3 c = texture(uSource, uv).rgb;
  float l = max(c.r, max(c.g, c.b));
  return c * smoothstep(uThreshold, uThreshold + 0.7, l + 1e-4);
}

void main() {
  vec3 c = bright(vUv) * 0.2042;
  c += (bright(vUv + uStep * 1.4) + bright(vUv - uStep * 1.4)) * 0.3040 * 0.9;
  c += (bright(vUv + uStep * 3.3) + bright(vUv - uStep * 3.3)) * 0.0939;
  outColor = vec4(c, 1.0);
}
