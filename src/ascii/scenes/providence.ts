// The home window: Providence in the fall, looking across the river at
// downtown on a clear late afternoon.
//
// Downtown rises across the river: the Industrial Trust ("Superman")
// Building with its stepped crown and lantern, One Financial Plaza,
// Textron Tower and the hotel towers with their green roofs, over a low
// clutter of brick and limestone, with clumps of trees in full autumn
// colour along the bank and between the buildings, and more of the city at
// the right with a white New England steeple among it. The river in front mirrors all of it,
// broken up by ripples, the sun's glitter running across it, fallen
// leaves floating by. Clouds drift, and
// someone sits at the sill, looking out at it all.

export const PROVIDENCE = /* glsl */ `
#define SILL_FULL   // the viewer sits on a full-width sill
const float SATURATION = 1.65;   // vivid fall colour, as full as the other scenes
const vec3 FRAME_LIGHT = vec3(0.80, 0.58, 0.32);   // late-afternoon sun

const float HZ = -0.12;        // the waterline: a deep reflection below it
const vec2 SUN = vec2(-0.46, 0.60);   // about 4pm, high at the top left, just clipped by the frame
const float SUN_R = 0.085;

const vec3 CLOUDS[4] = vec3[4](vec3(-0.75, 0.90, 0.20), vec3(0.35, 1.02, 0.16), vec3(1.25, 0.78, 0.22), vec3(-0.15, 0.62, 0.11));
const vec2  PUFF_O[5] = vec2[5](vec2(-0.55, 0.0), vec2(-0.22, 0.2), vec2(0.18, 0.28), vec2(0.55, 0.06), vec2(0.0, 0.02));
const float PUFF_R[5] = float[5](0.32, 0.38, 0.42, 0.30, 0.40);

float cloudSDF(vec2 q, float ck) {
  float d = 1e5;
  for (int i = uZero; i < 5; i++) {
    float fi = float(i);
    if (i != 4 && hash11(ck * 7.1 + fi * 3.3) < 0.25) continue;
    vec2 o = PUFF_O[i] + (vec2(hash11(ck * 2.7 + fi), hash11(ck * 5.9 + fi * 2.0)) - 0.5) * vec2(0.18, 0.12);
    d = min(d, length(q - o) - PUFF_R[i] * (0.75 + 0.5 * hash11(ck * 9.7 + fi * 1.9)));
  }
  return max(d, -0.15 - q.y);
}

// a row of rounded treetops of varying height above a base line
float canopy(float x, float freq, float amp, float seed) {
  float u = x * freq + seed;
  float i = floor(u);
  float c = 0.0;
  for (int k = uZero; k < 3; k++) {
    float ci = i + float(k) - 1.0;
    float h = hash11(ci * 1.37 + seed);
    float r = 0.6 + 0.3 * hash11(ci * 2.11 + seed);
    float d = u - (ci + 0.5 + (h - 0.5) * 0.4);
    c = max(c, sqrt(max(0.0, r * r - d * d)) / r * (0.5 + 0.7 * h));
  }
  return c * amp;
}

vec3 autumn(float id) {
  float h = hash11(id * 3.7 + 0.5);
  return h < 0.25 ? vec3(0.94, 0.46, 0.10)    // orange
       : h < 0.45 ? vec3(0.82, 0.18, 0.08)    // red maple
       : h < 0.62 ? vec3(0.92, 0.70, 0.16)    // gold
       : h < 0.76 ? vec3(0.64, 0.28, 0.10)    // rust oak
       : h < 0.86 ? vec3(0.58, 0.14, 0.12)    // burgundy
       :            vec3(0.50, 0.55, 0.18);   // still turning
}

// a lit facade: floors of windows, the face turned from the sun in shade,
// a few panes catching the light
vec3 facade(vec2 u, float cx, float hw, vec3 base, float seed, bool fins) {
  float lx = (u.x - cx) / hw;
  float shade = lx > 0.4 ? 0.6 : 1.0;
  float floors = mod(gCell.y, 2.0) == 0.0 ? 0.78 : 1.0;
  if (fins && mod(gCell.x, 2.0) == 0.0) floors *= 0.8;
  vec3 c = base * shade * floors * (0.9 + 0.2 * noise2(u * 40.0 + seed));
  if (mod(gCell.y, 2.0) == 0.0 && lx < 0.4 && hash12(gCell + seed * 17.0) > 0.9) c = vec3(1.0, 0.86, 0.56);
  return c;
}

// a building's facade, waiting to be drawn: where it is, its colour, its
// seed, whether it has vertical fins, how far it fades into the haze, and
// how much it is darkened
struct Facade { bool on; float cx, hw; vec3 base; float seed; bool fins; float haze, dim; };
Facade building(float cx, float hw, vec3 base, float seed, bool fins, float haze) {
  return Facade(true, cx, hw, base, seed, fins, haze, 1.0);
}

// everything above the water: sky, hills, downtown and its trees. The
// river below mirrors all of it.
vec3 city(vec2 u, float cellU, out int gm) {
  float x = u.x, y = u.y, cellW = cellU * 0.6;

  // ---- a 4pm autumn sky: blue overhead, through pink to orange low down,
  // the sun high on the left shining down through it
  vec3 col = mix(vec3(1.0, 0.62, 0.36), vec3(0.98, 0.58, 0.66), smoothstep(HZ, HZ + 0.4, y));
  col = mix(col, vec3(0.62, 0.58, 0.86), smoothstep(HZ + 0.3, 0.55, y));
  col = mix(col, vec3(0.30, 0.50, 0.88), smoothstep(0.45, 1.2, y));
  vec2 sd = u - SUN;
  float sr = length(sd);
  col += vec3(1.0, 0.82, 0.55) * (0.6 * exp(-(sr - SUN_R) * 3.0) * step(SUN_R, sr) + 0.25 * exp(-sr * 0.8));
  // rays of light fanning out of the corner, slowly turning
  float ang = atan(sd.y, sd.x);
  float ray = pow(0.5 + 0.5 * sin(ang * 13.0 + uTime * 0.05 + 1.5 * noise2(vec2(ang * 4.0, uTime * 0.03))), 5.0);
  col += vec3(1.0, 0.86, 0.62) * 0.32 * ray * smoothstep(2.2, SUN_R, sr);
  col *= 0.85;
  gm = G_SKY;
  if (sr < SUN_R) { col = vec3(1.0, 0.96, 0.84) * 1.3; gm = G_SUN; }
  for (int k = uZero; k < 4; k++) {
    vec3 c = CLOUDS[k];
    float ck = float(k);
    vec2 q = (u - c.xy - vec2(uTime * 0.006 * (1.0 + ck * 0.3), 0.0)) / c.z;
    q.x /= 1.0 + 0.6 * hash11(ck * 4.3 + 1.0);
    if (abs(q.x) > 1.0 || q.y > 0.8 || q.y < -0.3) continue;
    float d = cloudSDF(q, ck);
    if (d < 0.0) {
      col = mix(vec3(0.98, 0.66, 0.66), vec3(1.0, 0.92, 0.86), smoothstep(-0.1, 0.35, q.y));   // pink undersides
      gm = G_CLOUD;
    }
  }

  // ---- hazy hills far off to the west
  float hill = HZ + 0.07 + 0.04 * sin(x * 2.2 + 0.5) + 0.04 * fbm(vec2(x * 3.0, 2.0));
  if (y < hill) { col = mix(col, vec3(0.52, 0.50, 0.62), 0.6); gm = G_CANOPY; }

  float h = y - HZ;
  vec3 haze = col;

  // downtown, bunched up: the buildings are laid out on a wider x than the
  // view, so they stand shoulder to shoulder
  u.x = 0.30 + (u.x - 0.30) * 1.22;
  x = u.x;

  // Every building below is drawn with facade(), its noise and lit windows
  // worked out once, at the end, for whichever building ends up in front
  // (a roof or the steeple drawn over it drops it): one copy in the shader
  // instead of a dozen. Each building just records its facade's parameters.
  Facade fa = Facade(false, 0.0, 1.0, vec3(0.0), 0.0, false, 0.0, 1.0);

  // ---- a row of mid-rises behind, so there's no sky between the towers
  {
    float v = x * 9.0 + 1.0;
    float id = floor(v), lx = fract(v) - 0.5;
    float H = 0.12 + 0.24 * hash11(id * 2.9);
    if (abs(x - 0.3) > 1.2) H *= 0.4;
    if (abs(lx) < 0.47 && h > 0.0 && h < H) {
      float t = hash11(id * 4.1);
      vec3 base = t < 0.45 ? vec3(0.66, 0.40, 0.30) : t < 0.8 ? vec3(0.78, 0.70, 0.58) : vec3(0.56, 0.56, 0.62);
      fa = building((id + 0.5 - 1.0) / 9.0, 0.47 / 9.0, base, id + 30.0, false, 0.35);
      if (h > H - 0.02 && hash11(id * 6.3) > 0.6) { col = vec3(0.30, 0.55, 0.45); fa.on = false; }   // the odd copper roofline
      gm = G_FACADE;
    }
  }

  // ---- the low clutter of downtown: brick, limestone, grey
  {
    float v = x * 7.0 + 3.0;
    float id = floor(v), lx = fract(v) - 0.5;
    float hw = 0.36 + 0.12 * hash11(id * 3.1);
    float H = 0.06 + 0.22 * pow(hash11(id * 1.7), 1.5);
    if (abs(x - 0.0) > 1.15) H *= 0.5;
    if (abs(lx) < hw && h > 0.0 && h < H) {
      float t = hash11(id * 5.3);
      vec3 base = t < 0.4 ? vec3(0.62, 0.34, 0.24) : t < 0.75 ? vec3(0.76, 0.66, 0.52) : vec3(0.55, 0.55, 0.58);
      fa = building((id + 0.5 - 3.0) / 7.0, hw / 7.0, base, id, false, 0.25);
      gm = G_FACADE;
    }
  }

  // ---- the towers
  // Textron Tower
  if (abs(x + 0.50) < 0.075 && h > 0.0 && h < 0.46) { fa = building(-0.50, 0.075, vec3(0.58, 0.50, 0.44), 1.0, true, 0.0); gm = G_FACADE; }
  // 50 Kennedy Plaza, with its pitched top
  if (abs(x + 0.33) < 0.05 && h > 0.0 && h < 0.33 + 0.04 * (1.0 - abs(x + 0.33) / 0.05)) { fa = building(-0.33, 0.05, vec3(0.70, 0.62, 0.52), 2.0, false, 0.0); gm = G_FACADE; }
  // One Financial Plaza: dark glass in vertical fins
  if (abs(x - 0.13) < 0.08 && h > 0.0 && h < 0.54) { fa = building(0.13, 0.08, vec3(0.42, 0.42, 0.46), 3.0, true, 0.0); gm = G_FACADE; }
  // the Industrial Trust Building: a tall shaft, stepped back to a lantern
  {
    float ax = abs(x + 0.15);
    float top = ax < cellW * 0.5 ? 0.92
              : ax < 0.026 ? 0.84
              : ax < 0.046 ? 0.77
              : ax < 0.066 ? 0.71
              : ax < 0.088 ? 0.64 : -1.0;
    if (h > 0.0 && h < top) {
      fa = building(-0.15, 0.088, vec3(0.82, 0.70, 0.54), 4.0, true, 0.0);
      if (h > 0.77 && h < 0.82 && ax < 0.02 && mod(gCell.x, 2.0) == 0.0) fa.dim = 0.4;   // the lantern's arched openings
      gm = G_FACADE;
    }
  }
  // the hotel towers, brick with green copper roofs
  for (int k = uZero; k < 2; k++) {
    float cx = k == 0 ? 0.38 : 0.52;
    float H = k == 0 ? 0.30 : 0.26;
    float ax = abs(x - cx);
    if (ax < 0.05 && h > 0.0 && h < H) { fa = building(cx, 0.05, vec3(0.62, 0.36, 0.26), 5.0 + float(k), false, 0.0); gm = G_FACADE; }
    if (ax < 0.05 && h >= H && h < H + 0.07 * (1.0 - ax / 0.05)) { col = vec3(0.30, 0.55, 0.44) * (x < cx ? 1.1 : 0.7); fa.on = false; gm = G_FACADE; }
  }

  // ---- more of the city at the right: a limestone tower under a copper
  // pyramid, brick and cream mid-rises, and a white New England steeple
  if (abs(x - 0.70) < 0.06 && h > 0.0 && h < 0.40) { fa = building(0.70, 0.06, vec3(0.84, 0.74, 0.58), 7.0, true, 0.0); gm = G_FACADE; }
  if (abs(x - 0.70) < 0.06 && h >= 0.40 && h < 0.40 + 0.09 * (1.0 - abs(x - 0.70) / 0.06)) { col = vec3(0.30, 0.62, 0.50) * (x < 0.70 ? 1.15 : 0.75); fa.on = false; gm = G_FACADE; }
  if (abs(x - 0.86) < 0.07 && h > 0.0 && h < 0.22) { fa = building(0.86, 0.07, vec3(0.70, 0.30, 0.20), 8.0, false, 0.0); gm = G_FACADE; }
  if (abs(x - 1.02) < 0.065 && h > 0.0 && h < 0.30) { fa = building(1.02, 0.065, vec3(0.90, 0.84, 0.70), 9.0, false, 0.0); gm = G_FACADE; }
  if (abs(x - 1.02) < 0.065 && h >= 0.30 && h < 0.34) { col = vec3(0.34, 0.32, 0.38); fa.on = false; gm = G_FACADE; }   // a mansard roof
  if (abs(x - 1.30) < 0.08 && h > 0.0 && h < 0.18) { fa = building(1.30, 0.08, vec3(0.66, 0.34, 0.24), 10.0, false, 0.0); gm = G_FACADE; }
  {
    float cx = 1.16, ax = abs(x - cx);
    vec3 white = vec3(0.98, 0.96, 0.90) * (x < cx ? 1.05 : 0.78);
    bool st = (ax < 0.034 && h > 0.0 && h < 0.22)
           || (ax < 0.026 && h >= 0.22 && h < 0.29)
           || (ax < 0.018 && h >= 0.29 && h < 0.34)
           || (h >= 0.34 && h < 0.52 && ax < 0.018 * (1.0 - (h - 0.34) / 0.18) + cellW * 0.25);
    if (st) {
      fa.on = false;
      col = white;
      if (h > 0.18 && h < 0.205 && ax < 0.012) col = vec3(0.2, 0.18, 0.16);                     // the clock
      if (h > 0.24 && h < 0.28 && ax < 0.02 && mod(gCell.x, 2.0) == 0.0) col *= 0.5;            // the belfry
      gm = G_FACADE;
    }
  }

  if (fa.on) col = mix(facade(u, fa.cx, fa.hw, fa.base, fa.seed, fa.fins), haze, fa.haze) * fa.dim;

  // ---- autumn trees in clumps along the riverbank and between the buildings
  float clumps = smoothstep(0.25, 0.55, noise2(vec2(x * 2.6, 3.0)));
  float big = smoothstep(0.45, 0.7, noise2(vec2(x * 1.4, 9.0)));
  float tt = HZ + 0.012 + max(canopy(x, 12.0, 0.15, 6.0) * clumps, canopy(x, 6.0, 0.26, 2.0) * big);
  if (y > HZ && y < tt) {
    float cid = floor(x * 12.0 + 6.0) + floor(x * 6.0) * 7.0;
    float clump = noise2(u * vec2(22.0, 16.0)) * 0.6 + noise2(u * 50.0) * 0.4;
    float sun = (0.6 + 0.65 * clump) * (0.8 + 0.4 * smoothstep(tt - 0.06, tt, y));
    col = autumn(cid) * sun * 1.1;
    gm = G_CROWN;
  }
  // the granite embankment along the river
  if (abs(y - HZ) < 0.012) {
    col = vec3(0.62, 0.58, 0.52) * (mod(gCell.x, 6.0) == 0.0 ? 0.7 : 1.0);
    gm = G_FACADE;
  }
  return col;
}

vec3 scene(vec2 u0, float cellU0, out int gm) {
  // framed a little closer, so the skyline gets more characters
  const float ZOOM = 0.64;
  vec2 u = u0 * ZOOM + vec2(0.18, 0.04);
  float cellU = cellU0 * ZOOM;
  float x = u.x, y = u.y, cellW = cellU * 0.6;
  // ---- the river: the whole skyline mirrored, broken up by ripples. Above
  // it the city is looked up where it is, below it at the reflected point,
  // so the (large) city() only appears in the shader once.
  bool river = y < HZ - 0.012;
  float dd = HZ - y;
  vec2 m = u;
  if (river) {
    float rip = sin(y * 110.0 / (0.2 + dd) + 2.0 * noise2(vec2(x * 3.0, y * 30.0)) + uTime * 1.1);
    m = vec2(x + rip * (0.003 + 0.016 * dd), HZ + dd * 0.92);   // stretched a little, like still deep water
  }
  vec3 col = city(m, cellU, gm);
  if (!river) return col;
  col = col * vec3(0.60, 0.64, 0.78) + vec3(0.01, 0.03, 0.07);   // a little darker than the city, so it reads as reflection
  col *= 0.9 + 0.2 * noise2(vec2(x * 4.0, y * 60.0 - uTime * 0.6));                 // shimmering bands
  col = mix(col, vec3(0.04, 0.07, 0.14), smoothstep(0.3, 0.9, dd) * 0.3);   // deepening toward us          // darker toward us
  if (noise2(vec2(x * 7.0, y * 70.0 - uTime * 0.4)) > 0.82) col += vec3(0.30, 0.25, 0.18);   // glints
  // a path of glitter on the water under the sun
  float path = exp(-pow((x - SUN.x) / (0.05 + 0.18 * dd), 2.0));
  if (path * noise2(vec2(x * 22.0, y * 120.0 - uTime * 1.3)) > 0.45) { col = vec3(1.0, 0.90, 0.70); gm = G_WATER; }
  gm = G_WATER;

  // a few fallen leaves floating by
  for (int i = uZero; i < 10; i++) {
    float fi = float(i);
    vec2 lp = vec2(fract(hash11(fi * 1.9) + uTime * 0.004 * (0.5 + hash11(fi * 3.1))) * 2.8 - 1.3,
                   HZ - 0.06 - 0.6 * hash11(fi * 5.3));
    vec2 dl = (u - lp) / vec2(cellW, cellU);
    if (abs(dl.x) < 0.5 && abs(dl.y) < 0.5) { col = autumn(fi * 7.0) * 1.1; gm = G_LEAF; }
  }
  return col;
}

// ---------------------------------------------------------------- the viewer
// A young man sitting at the bottom right of the window, seen from behind
// and a little to the side: broad shoulders, hardly any neck, short hair, his
// head turned slightly to the left as he looks out across the city.
// Stylised and soft: a rounded body and a simple oval head, a little large,
// resting right on his shoulders. A mug sits on the sill beside him.
// All in window units.

const vec2 HEAD = vec2(0.715, -0.20);
const vec2 MUGP = vec2(0.24, -1.0);

mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }

// distance to his silhouette, and which part is nearest: 0 jacket, 1 collar, 2 hair, 3 skin
float viewer(vec2 u, out float part) {
  // a soft, rounded body: one broad dome of shoulders and back
  float torso = (length((u - vec2(0.76, -1.02)) / vec2(0.44, 0.48)) - 1.0) * 0.44;
  vec2 sq = rot(0.10) * (u - vec2(0.75, -0.66));              // the shoulder nearer the window sits a touch lower
  float shoulders = (length(sq / vec2(0.42, 0.22)) - 1.0) * 0.22;
  float jacket = smin(torso, shoulders, 0.16);
  float collar = (length((u - vec2(0.74, -0.52)) / vec2(0.17, 0.065)) - 1.0) * 0.065;
  // hardly any neck: his head rests right on his shoulders, a thick stub
  // flaring into them just filling the join
  float neck = limb(u, vec2(0.76, -0.62), vec2(0.73, -0.42), 0.165, 0.145);
  jacket = smin(jacket, neck + 0.02, 0.12);
  // the head: a simple, slightly tall oval, a little large (a figure, not a
  // portrait), with short hair over its back and top. It leans ever so
  // slightly to the right, the easy tilt of someone settled in, gazing.
  vec2 hq = rot(0.1) * (u - HEAD);
  float head = (length(hq / vec2(1.0, 1.1)) - 0.27) * 1.05;
  float hair = head + 0.03 + 0.012 * noise2(u * 50.0);
  head = smin(head, neck, 0.08);   // a soft curve where it meets the neck
  bool hairZone = dot(normalize(hq + 1e-4), normalize(vec2(0.45, 0.7))) > -0.2;
  float ear = length((hq - vec2(0.26, -0.05)) * vec2(1.8, 1.0)) - 0.05;
  float d = jacket; part = 0.0;
  if (collar < d) { d = collar; part = 1.0; }
  if (neck < d)   { d = neck;   part = 3.0; }
  if (head < d)   { d = head;   part = (hairZone && hair < 0.0) ? 2.0 : 3.0; }
  if (ear < d)    { d = ear;    part = 3.0; }
  return d;
}

void foreground(vec2 u, float sillTop, inout vec3 col, inout int gm) {
  if (u.y < sillTop) return;

  // ---- the mug on the sill, a thread of steam rising from it
  vec2 mq = u - MUGP;
  if (abs(mq.x) < 0.055 && mq.y < 0.10) {
    col = vec3(0.46, 0.36, 0.30) * (mq.x < 0.0 ? 1.0 : 0.7) * (mq.y > 0.085 ? 1.25 : 1.0);   // a small, muted mug
    gm = G_CLOTH;
  }
  if (abs(length((mq - vec2(-0.065, 0.05)) / vec2(1.0, 1.2)) - 0.025) < 0.01 && mq.x < -0.05) { col = vec3(0.40, 0.31, 0.26); gm = G_CLOTH; }
  float st = mq.y - 0.11;
  if (st > 0.0 && st < 0.24) {
    float path = 0.02 * sin(st * 18.0 - uTime * 1.8) + 0.03 * st * sin(uTime * 0.7);
    float I = exp(-pow((mq.x - path) / (0.01 + 0.025 * st), 2.0)) * (1.0 - st / 0.24) * (0.5 + 0.5 * noise2(vec2(u.x * 30.0, st * 10.0 - uTime * 1.5)));
    if (I > 0.3) { col = mix(col, vec3(0.92, 0.90, 0.86), 0.6); gm = G_SMOKE; }
  }

  // ---- the viewer
  if (u.x < 0.2 || u.y > 0.2) return;
  // rim light from the window: the silhouette's edge, lit on the side that
  // faces the afternoon sun (upper left), a faint cool bounce on the other.
  // One loop takes the point itself, then (only inside him) four taps for
  // the gradient, so viewer() appears in the shader once, not five times.
  const float e = 0.012;
  float d = 0.0;
  vec2 g = vec2(0.0);   // central differences
  for (int i = uZero; i < 5; i++) {
    vec2 s = i == 1 ? vec2(1.0, 0.0) : i == 2 ? vec2(-1.0, 0.0) : i == 3 ? vec2(0.0, 1.0) : i == 4 ? vec2(0.0, -1.0) : vec2(0.0);
    float part;
    float v = viewer(u + s * e, part);
    if (i == 0) {
      if (v > 0.0) return;
      d = v;
    } else {
      g += s * v;
    }
  }
  vec2 n = normalize(g + 1e-6);
  float edge = 1.0 - smoothstep(0.0, 0.07, -d);
  float warm = clamp(dot(n, normalize(vec2(-0.75, 0.6))) * 0.8 + 0.25, 0.0, 1.0);
  float cool = clamp(dot(n, vec2(0.9, -0.2)), 0.0, 1.0);
  // the low sun beyond the window catching him: sparse warm stipple where
  // its light wraps round his form. His surface is treated as rounded, facing
  // us in the middle and turning away toward his outline (from the distance
  // to it), lit from up and to the left, in the view. So the light gathers on
  // the top and window side of his head, his cheek and the near shoulder,
  // thinning across his back, and his middle and far side stay dark. The
  // light sets how many cells carry a dot, not just how bright they are.
  float depth = clamp(-d / 0.45, 0.0, 1.0);
  vec3 N = normalize(vec3(n * (1.0 - depth), 0.35 + depth));
  float sun = clamp((dot(N, normalize(vec3(-0.62, 0.5, -0.6))) + 0.75) / 1.75, 0.0, 1.0);
  float speck = noise2(u * vec2(52.0, 36.0));
  float dots = smoothstep(0.95 - sun * 0.55, 1.0 - sun * 0.55, speck) * smoothstep(0.03, 0.06, -d);   // a dark band inside the rim keeps his outline crisp
  vec3 base = vec3(0.008, 0.007, 0.008) + vec3(1.0, 0.68, 0.42) * dots * (0.056 + 0.154 * sun);
  col = base
      + vec3(1.0, 0.70, 0.42) * edge * warm * 1.4
      + vec3(0.32, 0.36, 0.48) * edge * cool * 0.5;
  gm = G_PERSON;
}
`
