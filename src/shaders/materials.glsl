// Albedo in .rgb and gloss in .a for a point of a sheet. Colours are display-referred.
vec4 roseColor(Sheet S, float s, float u) {
  float tone = smoothstep(0.42, 1.0, s) * (0.80 + 0.20 * S.q) + 0.10 * sin(S.seed * 40.0);
  vec3 c = mix(S.deep, S.light, clamp(tone, 0.0, 1.0));
  float vein = pow(abs(sin(u * 15.0 + sin(s * 5.0) * 0.7)), 10.0) * smoothstep(0.15, 0.6, s);
  c *= 1.0 - 0.17 * vein;
  c *= 1.0 + 0.07 * sin(s * 31.0 + S.seed * 50.0 + 2.0 * sin(u * 13.0)) * sin(u * 23.0 + s * 9.0);
  c = mix(c, vec3(1.0, 0.33, 0.42), 0.42 * smoothstep(0.90, 1.0, s) * (1.0 - 0.5 * abs(u)));
  float heart = mix(0.22, 1.0, smoothstep(0.05, 0.90, s)) * mix(0.72, 1.0, smoothstep(0.0, 0.35, S.q));
  return vec4(c * heart * 1.12, 0.32);
}

vec4 lilyColor(Sheet S, float s, float u) {
  float across = abs(u), body = smoothstep(0.02, 0.38, s);
  vec3 c = mix(S.deep, S.light, body * (0.45 + 0.55 * across));
  c = mix(c, vec3(1.0, 0.212, 0.333), 0.75 * smoothstep(0.45, 0.95, across) * smoothstep(0.10, 0.4, s));
  float pale = max(smoothstep(0.66, 0.96, across) * smoothstep(0.12, 0.35, s), smoothstep(0.90, 1.0, s));
  c = mix(c, vec3(1.0, 0.68, 0.71), 0.86 * pale);
  c = mix(c, S.deep * 0.9, 0.55 * exp(-u * u * 90.0) * smoothstep(0.95, 0.3, s));       // midrib
  c *= 1.0 - 0.16 * pow(abs(sin(u * 11.0)), 12.0);                                       // parallel veins
  vec2 g = vec2(s * 17.0, u * 5.0 + S.seed * 7.0), cell = floor(g);
  vec2 jitter = vec2(hash21(cell), hash21(cell + 9.1)) * 0.5 + 0.25;
  float dot1 = smoothstep(0.24, 0.12, length(fract(g) - jitter)) * step(0.38, hash21(cell + 3.7));
  c = mix(c, vec3(0.27, 0.0, 0.05), 0.75 * dot1 * smoothstep(0.08, 0.18, s) * smoothstep(0.72, 0.45, s) * step(across, 0.72));
  return vec4(c * mix(0.45, 1.0, smoothstep(0.0, 0.28, s)) * 1.08, 0.90);
}

vec4 leafColor(Sheet S, float s, float u) {
  float v = abs(fract(s * 7.0 - abs(u) * 1.6) - 0.5) * 2.0;
  vec3 c = mix(S.deep, S.light, 0.30 + 0.45 * s + 0.20 * noise3(vec3(s * 9.0, u * 6.0, S.seed * 30.0)));
  c *= 1.0 - 0.25 * smoothstep(0.86, 1.0, v);
  return vec4(mix(c, S.light * 1.25, 0.6 * exp(-u * u * 220.0)), 0.35);
}

vec4 paperColor(Sheet S, float s, float u, vec3 p) {
  float a = atan(p.x, p.z);
  float fold = sin(a * 9.0 + 0.7) + 0.5 * sin(a * 17.0 + 2.0);
  float tone = 0.58 + 0.13 * fold + 0.26 * smoothstep(0.2, 1.0, s) + S.tone;
  tone += 0.10 * (noise3(p * 34.0) - 0.5) + 0.05 * (noise3(p * 90.0) - 0.5);              // paper fibre
  vec3 c = mix(S.deep, S.light, clamp(tone, 0.0, 1.0));
  float edge = max(smoothstep(0.972, 0.992, s), S.kind == PAPER ? smoothstep(0.965, 0.99, abs(u)) * 0.6 : 0.0);
  return vec4(mix(c, vec3(1.0, 0.90, 0.925), 0.78 * edge), 0.16);
}

vec4 satinColor(Sheet S, float s, float u) {
  float sheen = 0.5 + 0.5 * sin(u * 5.0 + s * 13.0 + S.seed * 9.0);
  vec3 c = mix(S.deep, S.light, 0.55 + 0.45 * sheen);
  return vec4(c * (0.94 + 0.08 * sin(u * 60.0)) * mix(1.0, 0.72, smoothstep(0.90, 1.0, abs(u))), 0.85);
}

vec4 sheetColor(Sheet S, float s, float u, vec3 p) {
  vec4 c;
#if FAMILY == 0
  c = roseColor(S, s, u);
#elif FAMILY == 1
  if (S.kind == LILY) c = lilyColor(S, s, u); else c = leafColor(S, s, u);
#elif FAMILY == 2
  c = vec4(mix(S.deep, S.light, S.kind == FILAMENT ? s : 0.5 + 0.5 * cos(u * TAU)), 0.45);
#elif FAMILY == 3
  c = paperColor(S, s, u, p);
#else
  if (S.kind == STEM) c = vec4(mix(S.deep, S.light, 0.5 + 0.5 * cos(u * PI)), 0.3);
  else if (S.kind == FOLIAGE) c = vec4(mix(S.deep, S.light, noise3(p * 7.0) * noise3(p * 19.0) * 1.7), 0.1);
  else c = satinColor(S, s, u);
#endif
  return c;
}
