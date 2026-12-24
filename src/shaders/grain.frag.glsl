flat in vec3 vColor;
in float vSplat;
flat in vec2 vSlope;
out vec4 outColor;

void main() {
  vec2 p = gl_PointCoord * 2.0 - 1.0;
  if (vSplat > 2.5 && dot(p, p) > 1.15) discard;
  gl_FragDepth = gl_FragCoord.z + dot(p, vSlope);
  outColor = vec4(vColor, 1.0);
}
