// Collapses the oversampled particle image into one bead per cell and lights it with screen-space depth.
uniform sampler2D uGrid;
uniform highp sampler2D uDepth;
uniform int uSuper;                     // fine texels per bead side
uniform vec2 uRange;                    // camera near, far
uniform float uFocus, uBlur, uCellWorld;
out vec4 outBead;

float linear(float z) { return uRange.x * uRange.y / (uRange.y - z * (uRange.y - uRange.x)); }

float depthAt(ivec2 fine) {
  ivec2 size = textureSize(uDepth, 0);
  float z = texelFetch(uDepth, clamp(fine, ivec2(0), size - 1), 0).r;
  return z >= 1.0 ? 1e3 : linear(z);
}

void gather(ivec2 cell, inout vec4 sum, float nearest) {
  for (int j = 0; j < uSuper; j++) for (int i = 0; i < uSuper; i++) {
    ivec2 fine = cell * uSuper + ivec2(i, j);
    if (depthAt(fine) < nearest + 0.10) sum += vec4(min(texelFetch(uGrid, fine, 0).rgb, vec3(3.0)), 1.0);
  }
}

// How far a neighbour stands in front of this cell beyond the slope of the surface itself:
// on a flat, tilted sheet the opposite neighbour recedes by the same amount and cancels it.
float rise(ivec2 cell, ivec2 offset, float here) {
  float ahead = here - depthAt((cell + offset) * uSuper);
  if (ahead <= 0.0) return ahead;
  return ahead + clamp(here - depthAt((cell - offset) * uSuper), -ahead, 0.0);
}

void main() {
  ivec2 cell = ivec2(gl_FragCoord.xy);
  float nearest = 1e3, covered = 0.0;
  for (int j = 0; j < uSuper; j++) for (int i = 0; i < uSuper; i++) {
    float d = depthAt(cell * uSuper + ivec2(i, j));
    nearest = min(nearest, d);
    covered += step(d, 999.0);
  }
  // Close pinholes: a cell that both opposite neighbours overlap from the front takes their colour.
  vec4 sum = vec4(0.0);
  for (int k = 0; k < 2 && sum.a < 0.5; k++) {
    ivec2 step1 = k == 0 ? ivec2(1, 0) : ivec2(0, 1);
    float a = depthAt((cell + step1) * uSuper), b = depthAt((cell - step1) * uSuper + uSuper - 1);
    if (max(a, b) < nearest - 0.9 * uCellWorld && abs(a - b) < 0.12) {
      gather(cell + step1, sum, a);
      gather(cell - step1, sum, b);
      if (sum.a > 0.5) { nearest = max(a, b); covered = 16.0; }
    }
  }
  if (covered * 4.0 < float(uSuper * uSuper)) { outBead = vec4(0.0); return; }
  if (sum.a < 0.5) gather(cell, sum, nearest);
  float coc = clamp((abs(nearest - uFocus) - 0.55) * uBlur, 0.0, 2.6);                      // gentle depth of field
  if (coc > 0.4) for (int i = 0; i < 6; i++) {
    float a = float(i) * 1.0472 + 0.4;
    ivec2 other = cell + ivec2(round(vec2(cos(a), sin(a)) * coc));
    float d = depthAt(other * uSuper);
    if (d < nearest + 0.6 && d > nearest - 0.25) gather(other, sum, d);
  }
  vec3 c = sum.rgb / sum.a;

  // Ambient occlusion from two rings, then a short march toward the key light for contact shadows.
  float ao = 0.0;
  for (int i = 0; i < 12; i++) {
    float a = float(i) * 0.5236 * 2.0 + float(i / 6) * 0.5, ring = i < 6 ? 1.6 : 5.0;
    float gap = rise(cell, ivec2(round(vec2(cos(a), sin(a)) * ring)), nearest);
    ao += smoothstep(0.8, 3.0, gap / (ring * uCellWorld)) * smoothstep(1.3, 0.3, gap) * (i < 6 ? 0.10 : 0.075);
  }
  float shade = 0.0;
  for (int i = 1; i <= 7; i++) {
    float reach = float(i * i) * 0.45 + 1.0;
    float gap = rise(cell, ivec2(round(vec2(-0.55, 0.83) * reach)), nearest);
    shade = max(shade, smoothstep(0.75, 1.6, gap / (reach * uCellWorld)) * smoothstep(1.1, 0.4, gap));
  }
  outBead = vec4(c * (1.0 - min(ao, 0.80)) * (1.0 - 0.42 * shade), nearest);
}
