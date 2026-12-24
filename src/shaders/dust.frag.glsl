in vec4 vTint;
out vec4 outColor;

void main() {
  float d = length(gl_PointCoord * 2.0 - 1.0);
  outColor = vec4(vTint.rgb * vTint.a * smoothstep(1.0, 0.35, d), 1.0);
}
