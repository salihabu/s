// Draws one faceted drill per cell at full resolution: table, four bevels, gap and a rare sparkle.
uniform sampler2D uCells, uBloomNear, uBloomFar;
uniform float uPitch, uTime, uBloom;
in vec2 vUv;
out vec4 outColor;

void main() {
  vec2 g = gl_FragCoord.xy / uPitch;
  ivec2 cell = ivec2(floor(g));
  vec4 bead = texelFetch(uCells, cell, 0);
  vec3 c = vec3(0.0);

  if (bead.a > 0.0) {                                                                      // empty cells stay black
    vec2 p = fract(g) * 2.0 - 1.0, a = abs(p);
    float rim = max(a.x, a.y), corner = a.x + a.y;

    float facet = 1.10;                                                                      // flat table
    if (rim > 0.42) facet = a.x > a.y ? (p.x < 0.0 ? 1.08 : 0.86) : (p.y > 0.0 ? 1.24 : 0.74);
    float px = 2.0 / uPitch;
    float gap = 1.0 - 0.46 * smoothstep(1.0 - 1.15 * px, 1.0 - 0.35 * px, rim) - 0.22 * smoothstep(1.55, 1.9, corner);

    float id = hash21(vec2(cell) + 0.5), luma = dot(bead.rgb, vec3(0.35, 0.45, 0.2));
    float flash = pow(max(0.0, sin(uTime * (0.7 + id * 1.6) + id * 120.0)), 40.0) * step(0.90, id) * smoothstep(0.12, 0.6, luma);
    c = bead.rgb * facet * gap + flash * (0.25 + bead.rgb) * smoothstep(1.1, 0.0, rim) * 0.9;
  }

  c += (texture(uBloomNear, vUv).rgb * 0.55 + texture(uBloomFar, vUv).rgb * 0.75) * uBloom;
  c = c / (1.0 + max(max(c.r, max(c.g, c.b)) - 0.85, 0.0) * 0.55);                          // soft shoulder
  outColor = vec4(c, 1.0);
}
