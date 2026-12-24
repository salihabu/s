// Every visible surface is a parametric sheet p(s, u): s runs base to tip, u runs across (-1..1).
struct Sheet {
  int kind; int flower; float q; float seed;
  vec3 origin; float size; vec4 turn;
  float azimuth, lean, spread, reach;
  float curl, ruffle, tone, start;
  vec3 deep; float closed;
  vec3 light; float span;
  float spacing, radius;
};

const int ROSE = 0, LILY = 1, FILAMENT = 2, ANTHER = 3, LEAF = 4, PAPER = 5, LINER = 6, SKIRT = 7,
          BAND = 8, LOOP = 9, TAIL = 10, KNOT = 11, STEM = 12, FOLIAGE = 13;

uniform highp sampler2D uSheets;

Sheet readSheet(int row) {
  vec4 a = texelFetch(uSheets, ivec2(0, row), 0), b = texelFetch(uSheets, ivec2(1, row), 0);
  vec4 c = texelFetch(uSheets, ivec2(2, row), 0), d = texelFetch(uSheets, ivec2(3, row), 0);
  vec4 e = texelFetch(uSheets, ivec2(4, row), 0), f = texelFetch(uSheets, ivec2(5, row), 0);
  vec4 g = texelFetch(uSheets, ivec2(6, row), 0), h = texelFetch(uSheets, ivec2(7, row), 0);
  return Sheet(int(a.x), int(a.y), a.z, a.w, b.xyz, b.w, c, d.x, d.y, d.z, d.w,
               e.x, e.y, e.z, e.w, f.xyz, f.w, g.xyz, g.w, h.x, h.y);
}

// A petal's own opening: outer petals lead, the heart follows; a touch can push it past 1.
float petalOpen(Sheet S, float open) {
  return smoothstep(0.0, 1.0, open * 1.45 - 0.45 * (1.0 - S.q)) + max(open - 1.0, 0.0) * (0.5 + 0.5 * S.q);
}

vec3 rosePetal(Sheet S, float s, float u, float open) {
  float o = petalOpen(S, open), q = S.q;
  float t = mix(mix(0.24, 0.52, smoothstep(0.0, 0.6, q)), 1.0, pow(s, 0.85)); // the hidden foot is not sampled
  float cusp = 0.035 * exp(-u * u * 40.0) * q;                     // the small notch at the tip
  float edge = 1.0 - 0.24 * pow(abs(u), 2.6) + 0.02 * sin(u * 9.0 + S.seed * 40.0) * q - cusp;
  float lean = mix(S.closed, S.lean, o);
  // Profile curve in (radius, height): bulges at the base, stands up, then rolls outward.
  float a1 = lean * 1.12 + 0.42 * q * o, a2 = lean * 0.78, a3 = lean + S.curl * o;
  vec2 p0 = vec2(0.03 + 0.11 * q, 0.0);
  vec2 p1 = p0 + S.reach * 0.36 * vec2(sin(a1), cos(a1));
  vec2 p2 = p1 + S.reach * 0.40 * vec2(sin(a2), cos(a2));
  vec2 p3 = p2 + S.reach * 0.30 * vec2(sin(a3), cos(a3));
  vec2 rh = bezier(p0, p1, p2, p3, t * edge);
  float margin = smoothstep(0.55, 1.0, abs(u)) * t;
  rh.x += 0.045 * u * (1.0 - 0.45 * q) + 0.07 * margin * S.curl * o; // spiral overlap + rolled margins
  rh.y -= 0.05 * margin * q * o;
  rh.x *= 1.0 + S.ruffle * sin(u * 6.0 + S.seed * TAU) * t * t;
  float angle = S.azimuth + u * S.spread * mix(1.22, 1.0, o) * mix(0.72, 1.0, smoothstep(0.1, 0.55, t));
  return vec3(rh.x * cos(angle), rh.y, rh.x * sin(angle));
}

// Shared blade for lily petals, sepals and leaves: a recurved midrib with a grooved, ruffled width.
vec3 blade(Sheet S, float s, float u, float o, float throat, float groove) {
  float lean = mix(S.closed, S.lean, o);
  float a1 = mix(S.closed, throat, o), a2 = lean, a3 = lean + S.curl * o;
  vec2 p0 = vec2(0.03, 0.0);
  vec2 p1 = p0 + S.reach * 0.34 * vec2(sin(a1), cos(a1));
  vec2 p2 = p1 + S.reach * 0.36 * vec2(sin(a2), cos(a2));
  vec2 p3 = p2 + S.reach * 0.36 * vec2(sin(a3), cos(a3));
  vec2 rh = bezier(p0, p1, p2, p3, s);
  vec2 ahead = bezier(p0, p1, p2, p3, min(s + 0.02, 1.02)) - bezier(p0, p1, p2, p3, s - 0.02);
  vec2 up = normalize(vec2(-ahead.y, ahead.x));
  float width = S.spread * pow(max(sin(PI * pow(clamp(s, 0.0, 1.0), 0.74)), 0.0), 0.82) + 0.022 * (1.0 - s);
  float lift = -groove * exp(-u * u * 14.0) + groove * 0.9 * u * u * (1.0 - 1.6 * s * o)
             + S.ruffle * sin(s * 15.0 + S.seed * 30.0 + sign(u) * 1.7) * u * u * smoothstep(0.12, 0.5, s);
  rh += up * lift * mix(0.6, 1.0, o);
  float side = u * width * mix(0.72, 1.0, o);
  vec2 dir = vec2(cos(S.azimuth), sin(S.azimuth));
  vec2 flat2 = dir * rh.x + vec2(-dir.y, dir.x) * side;
  return vec3(flat2.x, rh.y, flat2.y);
}

vec3 lilyPetal(Sheet S, float s, float u, float open) { return blade(S, s, u, petalOpen(S, open), 0.42, 0.055); }
vec3 leafBlade(Sheet S, float s, float u, float open) { return blade(S, s, u, min(open, 1.0), S.lean * 0.7, 0.06); }

vec3 filamentCurve(Sheet S, float s, float open) {
  float o = min(open, 1.0);
  vec3 dir = vec3(cos(S.azimuth), 0.0, sin(S.azimuth));
  float h = S.reach * mix(0.45, 1.0, o), r = S.reach * S.lean * o;
  return bezier(vec3(0.0, 0.12, 0.0), vec3(0.0, h * 0.5, 0.0) + dir * r * 0.15,
                vec3(0.0, h * 0.85, 0.0) + dir * r * 0.55, vec3(0.0, h, 0.0) + dir * r, s);
}

vec3 filamentTube(Sheet S, float s, float u, float open) {
  vec3 dir = vec3(cos(S.azimuth), 0.0, sin(S.azimuth)), side = vec3(-dir.z, 0.0, dir.x);
  float a = u * PI;
  return filamentCurve(S, s, open) + S.radius * (dir * cos(a) + side * sin(a)) * (1.0 + 0.35 * (1.0 - s));
}

vec3 antherPod(Sheet S, float s, float u, float open) {
  vec3 dir = vec3(cos(S.azimuth), 0.0, sin(S.azimuth)), side = vec3(-dir.z, 0.0, dir.x);
  vec3 along = normalize(side + dir * S.curl + vec3(0.0, S.ruffle, 0.0));
  vec3 b = normalize(cross(along, vec3(0.0, 1.0, 0.0))), c = cross(b, along);
  float a = u * PI, ring = sin(PI * s) * S.radius * min(open, 1.0);
  return filamentCurve(S, 1.0, open) + along * cos(PI * s) * S.spread * min(open, 1.0) + (b * cos(a) + c * sin(a)) * ring;
}

// One pointed square of paper. Its corner rises where the wedge peaks; neighbours overlap at the dips.
vec3 paperSheet(Sheet S, float s, float u) {
  float wedge = 1.0 - abs(u);
  float a = S.azimuth + u * S.spread * mix(0.86, 1.0, s);
  float q = pow(s, 0.68) * mix(0.68, S.reach, pow(wedge, 1.25));
  float fold = sin(a * 9.0 + 0.7) + 0.5 * sin(a * 17.0 + 2.0) + 0.7 * abs(sin(a * 4.0 + 1.1));   // shared, so layers never cross
  float r = mix(0.35, 2.12, q) + 0.19 * sin(PI * min(q, 1.0)) * smoothstep(0.1, 0.7, q) + S.radius * smoothstep(0.05, 0.7, q) + 0.035 * u * q;
  r *= 1.0 + 0.026 * fold * smoothstep(0.03, 0.4, q) + 0.075 * sin(a * 21.0) * smoothstep(0.22, 0.0, q);
  r += S.curl * pow(wedge, 3.0) * smoothstep(0.75, 1.0, s) + 0.03 * smoothstep(0.93, 1.0, s);
  float y = -2.34 + q * 2.52 - 0.04 * fold * smoothstep(0.6, 1.0, s) * (1.0 - wedge);
  return vec3(r * sin(a), y, r * cos(a));
}

vec3 linerCone(Sheet S, float s, float u) {
  float a = u * PI, q = pow(s, 0.68) * (0.70 + 0.035 * sin(a * 7.0) + 0.02 * sin(a * 17.0));
  float r = mix(0.30, 1.94, q) + 0.17 * sin(PI * q) * smoothstep(0.1, 0.7, q) + 0.02 * sin(a * 23.0) * q;
  return vec3(r * sin(a), -2.34 + q * 2.52, r * cos(a));
}

vec3 pleatedSkirt(Sheet S, float s, float u) {
  float a = u * PI, pleat = sin(a * 14.0) + 0.45 * sin(a * 9.0 + 1.3);
  float r = 0.355 + 0.34 * smoothstep(0.0, 0.62, s) - 0.05 * smoothstep(0.7, 1.0, s) + 0.040 * pleat * smoothstep(0.0, 0.5, s);
  float hem = 0.86 + 0.07 * sin(a * 5.0 + 0.6) + 0.05 * abs(sin(a * 8.0));
  return vec3(r * sin(a), -2.40 - s * hem, r * cos(a));
}

vec3 ribbonBand(Sheet S, float s, float u) {
  float a = u * PI, x = s * 2.0 - 1.0;
  float r = 0.405 + 0.022 * (1.0 - x * x) + 0.008 * sin(s * 19.0 + sin(a * 3.0));
  return vec3(r * sin(a), -2.36 + x * 0.085 + 0.012 * sin(a * 2.0), r * cos(a));
}

// Teardrop loop: leaves the knot in front, turns at the end and comes back behind.
vec3 bowLoop(Sheet S, float s, float u) {
  float out1 = sin(PI * s), open = pow(max(out1, 0.0), 0.8);
  float side = S.q * 2.0 - 1.0;
  float width = S.spread * mix(0.30, 1.0, smoothstep(0.0, 0.62, out1)) * (1.0 + 0.10 * sin(s * 11.0));
  vec3 p = vec3(side * S.reach * out1, S.lean * open, 0.15 * sin(TAU * s) * open);
  p.y += u * width;
  p.z += 0.03 * u + 0.018 * sin(u * 7.0 + s * 9.0) * (1.0 - out1) - 0.13 * out1 * out1;
  return p;
}

vec3 ribbonTail(Sheet S, float s, float u) {
  float side = S.q * 2.0 - 1.0, t = s * (1.0 - 0.13 * (1.0 - abs(u)));
  vec3 p = bezier(vec3(0.0), vec3(side * 0.16, -0.10, 0.10), vec3(side * S.lean * 0.6, -S.reach * 0.6, 0.20),
                  vec3(side * S.lean, -S.reach, 0.16), t);
  p.x += u * S.spread * mix(0.55, 1.0, t);
  p.z += 0.035 * sin(t * 9.0 + S.seed * 6.0) + 0.02 * sin(u * 3.0 + t * 5.0);
  return p;
}

vec3 stemTube(Sheet S, float s, float u) {
  vec3 top = S.origin, neck = vec3(top.x * 0.13, -2.35, top.z * 0.13), foot = vec3(-top.x * 0.22, -3.05, -top.z * 0.22);
  vec3 c = s > 0.2 ? mix(neck, top, smoothstep(0.0, 1.0, (s - 0.2) / 0.8)) : mix(foot, neck, s / 0.2);
  float a = u * PI;
  return c + S.radius * vec3(cos(a), 0.0, sin(a));
}

vec3 foliageDome(Sheet S, float s, float u) {
  float polar = acos(1.0 - s * 1.35), a = u * PI;
  vec3 n = vec3(sin(polar) * sin(a), cos(polar), sin(polar) * cos(a));
  return n * (S.radius + 0.10 * noise3(n * 9.0) + 0.05 * noise3(n * 23.0));
}

// Each family of sheets is compiled into its own program, so a grain only pays for its own formula.
vec3 surfacePoint(Sheet S, float s, float u, float open) {
  vec3 p;
  bool grown = true;                                               // grown in a flower frame, or already in place
#if FAMILY == 0
  p = rosePetal(S, s, u, open);
#elif FAMILY == 1
  if (S.kind == LILY) p = lilyPetal(S, s, u, open); else p = leafBlade(S, s, u, open);
#elif FAMILY == 2
  if (S.kind == FILAMENT) p = filamentTube(S, s, u, open); else p = antherPod(S, s, u, open);
#elif FAMILY == 3
  grown = false;
  if (S.kind == PAPER) p = paperSheet(S, s, u);
  else if (S.kind == LINER) p = linerCone(S, s, u);
  else p = pleatedSkirt(S, s, u);
#else
  if (S.kind == LOOP) p = bowLoop(S, s, u);
  else if (S.kind == TAIL) p = ribbonTail(S, s, u);
  else if (S.kind == KNOT) p = vec3(sin(PI * s) * cos(u * PI) * 0.10, cos(PI * s) * 0.11, sin(PI * s) * sin(u * PI) * 0.085);
  else {
    grown = false;
    if (S.kind == BAND) p = ribbonBand(S, s, u);
    else if (S.kind == STEM) p = stemTube(S, s, u);
    else p = foliageDome(S, s, u);
  }
#endif
  return grown ? S.origin + rotateBy(S.turn, p * S.size) : p;
}

// Normal of the sheet from two finite differences (the GPU version of a sheet_normals pass).
vec3 surfaceNormal(Sheet S, float s, float u, float open, vec3 p) {
  float ds = s > 0.97 ? -0.02 : 0.02, du = u > 0.94 ? -0.04 : 0.04;
  vec3 a = surfacePoint(S, s + ds, u, open) - p, b = surfacePoint(S, s, u + du, open) - p;
  vec3 n = cross(a, b) * sign(ds * du);
  return n / max(length(n), 1e-7);
}
