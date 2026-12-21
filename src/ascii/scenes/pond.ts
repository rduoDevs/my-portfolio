// The experience window: Desmond's Pond in South Windsor, Connecticut, in
// the fall, as we walk out onto the old boardwalk.
//
// The boardwalk runs out from under us to a T-shaped platform over the
// water, its weathered railings receding. Two mallards rest by the platform
// on deep, still blue water that mirrors the far bank: white houses with
// dark roofs among trees in autumn colour, a stand of dark pines. Contrails
// cross a clear sky. A big trunk frames the view at the right, tan reeds at
// its foot, and fallen leaves litter the near bank.

export const POND = /* glsl */ `
const float SATURATION = 1.6;
const vec3 FRAME_LIGHT = vec3(0.60, 0.66, 0.70);   // clear daylight

const float SH = 0.16;   // the far bank, a little high: we look down from the boardwalk

// the boardwalk: its centre line runs from under our feet (t = 0) out to a
// T-shaped platform (t = 1), short and seen from a little above; in
// perspective it narrows and its railings shorten as it goes
const vec2  BW_NEAR = vec2(0.35, -1.30);
const vec2  BW_FAR  = vec2(-0.30, -0.62);
const float BW_W0 = 0.50, BW_W1 = 0.16;   // half-width
const float BW_H0 = 0.30, BW_H1 = 0.10;   // railing height

// two mallards resting on the water by the platform: x, y, size
const vec3 DUCKS[2] = vec3[2](vec3(0.30, -0.42, 0.16), vec3(0.62, -0.34, 0.13));

// houses on the far bank: x, half-width, wall height
const vec3 HOUSES[4] = vec3[4](vec3(-0.62, 0.10, 0.055), vec3(-0.30, 0.07, 0.045), vec3(-0.05, 0.075, 0.05), vec3(0.58, 0.06, 0.04));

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

// a warm, close autumn palette: oranges, ambers, russet, the odd gold
vec3 leafHue(float id) {
  float h = hash11(id * 3.7 + 0.5);
  vec3 c = h < 0.40 ? vec3(0.94, 0.48, 0.12)
         : h < 0.65 ? vec3(0.90, 0.32, 0.09)
         : h < 0.85 ? vec3(0.78, 0.20, 0.08)
         :            vec3(0.92, 0.66, 0.18);
  return c * (0.92 + 0.16 * hash11(id * 9.1));
}

// everything beyond the water: sky, contrails, the far bank. The pond
// mirrors all of it.
vec3 above(vec2 u, float cellU, out int gm) {
  float x = u.x, y = u.y;
  vec3 col = mix(vec3(0.62, 0.74, 0.90), vec3(0.24, 0.44, 0.84), smoothstep(SH, 1.2, y));
  col *= 0.95;
  gm = G_SKY;
  // two contrails, fading toward their ends
  for (int k = uZero; k < 2; k++) {
    vec2 p0 = k == 0 ? vec2(-1.1, 1.15) : vec2(0.1, 1.2);
    vec2 dir = normalize(k == 0 ? vec2(1.0, -0.22) : vec2(1.0, -0.12));
    vec2 q = u - p0;
    float along = dot(q, dir);
    float across = abs(dot(q, vec2(-dir.y, dir.x)));
    if (along > 0.0 && along < 1.6 && across < max(0.008, cellU * 0.45) * (1.0 + along * 0.6)) {
      col = mix(col, vec3(0.95, 0.97, 1.0), 0.7 * smoothstep(1.6, 0.6, along));
      gm = G_CLOUD;
    }
  }

  float h = y - SH;
  if (h < 0.0) return col;

  // trees along the far bank: two rows of autumn crowns, the back one hazier
  for (int k = uZero; k < 2; k++) {
    float fk = float(k);
    float freq = 3.0 + fk * 2.2;
    float top = 0.05 + fk * 0.03 + canopy(x, freq, 0.22 - fk * 0.05, fk * 7.0 + 2.0) + canopy(x, freq * 3.0, 0.04, fk * 3.0 + 9.0);
    if (h < top) {
      float clusters = smoothstep(0.35, 0.8, noise2(u * vec2(16.0, 12.0) + fk * 3.0)) * 0.6 + smoothstep(0.4, 0.9, noise2(u * 40.0 + fk)) * 0.4;
      float lit = (0.45 + 0.45 * clusters + 0.3 * smoothstep(top - 0.08, top, h)) * (0.55 + 0.45 * smoothstep(0.0, 0.18, h));
      col = leafHue(floor(x * freq + fk * 7.0) + fk * 13.0) * lit;
      col = mix(col, vec3(0.64, 0.66, 0.70), (1.0 - fk) * 0.25);
      gm = G_CANOPY;
    }
  }
  // a stand of dark pines, right of centre
  for (int k = uZero; k < 6; k++) {
    float fk = float(k);
    float cx = 0.16 + fk * 0.10 + 0.03 * hash11(fk * 4.7);
    float ph = 0.30 + 0.14 * hash11(fk * 2.3);
    float t = h / ph;
    float w = (1.0 - t) * 0.055 * (0.7 + 0.3 * fract(t * 7.0));   // tiers of boughs
    if (t > 0.0 && t < 1.0 && abs(x - cx) < max(w, 0.006)) {
      col = vec3(0.10, 0.20, 0.12) * (0.75 + 0.4 * noise2(u * 40.0)) * (x < cx ? 1.15 : 0.8);
      gm = G_CROWN;
    }
  }
  // white houses with dark roofs, tucked among the trees
  for (int k = uZero; k < 4; k++) {
    vec3 hs = HOUSES[k];
    float ax = abs(x - hs.x);
    if (ax < hs.y && h < hs.z) {
      col = vec3(0.92, 0.92, 0.90) * (x < hs.x ? 1.0 : 0.78);
      if (h > hs.z * 0.35 && h < hs.z * 0.75 && mod(gCell.x, 3.0) == 0.0) col = vec3(0.2, 0.2, 0.24);   // windows
      gm = G_FACADE;
    }
    if (ax < hs.y * 1.1 && h >= hs.z && h < hs.z + 0.045 * (1.0 - ax / (hs.y * 1.1))) {
      col = vec3(0.24, 0.24, 0.28) * (x < hs.x ? 1.1 : 0.8);
      gm = G_FACADE;
    }
  }
  // the bank: dark earth and tan grass
  if (h < 0.018) { col = mix(vec3(0.20, 0.16, 0.10), vec3(0.62, 0.52, 0.32), step(0.5, noise2(u * vec2(40.0, 10.0)))); gm = G_PLANT; }
  return col;
}

// the boardwalk at screen height y: how far out it is (t), its centre and
// half-width there
vec3 boardwalk(float y) {
  float t = (y - BW_NEAR.y) / (BW_FAR.y - BW_NEAR.y);
  return vec3(t, mix(BW_NEAR.x, BW_FAR.x, t), mix(BW_W0, BW_W1, t));
}

// a mallard drake facing left, in its own units: colour, alpha 1 where it is
vec4 duck(vec2 q) {
  if (q.y < -0.08) return vec4(0.0);                 // below the waterline
  float body = length(q / vec2(0.5, 0.2)) - 1.0;
  float tail = limb(q, vec2(0.38, 0.02), vec2(0.60, 0.15), 0.09, 0.012);
  float head = length(q - vec2(-0.42, 0.34)) - 0.15;
  float neck = limb(q, vec2(-0.28, 0.08), vec2(-0.40, 0.30), 0.11, 0.09);
  float bill = length((q - vec2(-0.60, 0.30)) / vec2(0.13, 0.045)) - 1.0;
  if (min(min(body, tail), min(min(head, neck), bill)) > 0.0) return vec4(0.0);
  vec3 c = vec3(0.74, 0.72, 0.66) * (0.8 + 0.3 * smoothstep(-0.1, 0.2, q.y));    // pale grey flanks
  if (body < 0.0 && q.x < -0.18) c = vec3(0.50, 0.26, 0.14);                     // chestnut chest
  if (tail < 0.0 && body > 0.0) c = vec3(0.12, 0.12, 0.12);
  if (neck < 0.0 && body > 0.0 && q.y < 0.18) c = vec3(0.92, 0.92, 0.90);        // white collar
  if ((neck < 0.0 && q.y >= 0.18) || head < 0.0) c = vec3(0.08, 0.46, 0.24);     // green head
  if (bill < 0.0 && head > 0.0) c = vec3(0.95, 0.78, 0.18);
  return vec4(c, 1.0);
}

vec3 scene(vec2 u, float cellU, out int gm) {
  float x = u.x, y = u.y;
  // ---- the pond: deep blue, the far bank mirrored, wind-ruffled toward us.
  // Above the waterline everything is looked up where it is, below it at
  // the reflected point, so the (large) above() appears in the shader once.
  bool pond = y < SH;
  float dd = SH - y;
  vec2 m = u;
  if (pond) {
    float rip = sin(y * 120.0 / (0.25 + dd) + 2.0 * noise2(vec2(x * 3.0, y * 30.0)) + uTime * 0.35);   // slow, still water
    m = vec2(x + rip * (0.003 + 0.02 * dd), SH + dd * 1.05);
  }
  vec3 col = above(m, cellU, gm);
  if (pond) {
    col = col * vec3(0.70, 0.78, 0.95) + vec3(0.02, 0.05, 0.12);
    col = mix(col, vec3(0.10, 0.20, 0.42), smoothstep(0.1, 1.0, dd) * 0.45);   // deeper blue toward us
    // light from the sky caught in the ripples
    float sheen = noise2(vec2(x * 3.0 + sin(y * 30.0) * 0.3, y * 45.0 - uTime * 0.15));
    if (sheen > 0.72) col = mix(col, vec3(0.55, 0.68, 0.92), 0.5);
    gm = G_WATER;

    // two mallards resting, barely bobbing, their reflections below them
    for (int k = uZero; k < 2; k++) {
      vec3 dk = DUCKS[k];
      vec2 dp = dk.xy + vec2(0.0, 0.003 * sin(uTime * 1.6 + float(k) * 2.0));
      float wl = dp.y - 0.08 * dk.z;
      // the reflection then the duck itself, from one copy of duck()
      for (int j = uZero; j < 2; j++) {
        vec4 d = duck(((j == 0 ? vec2(x, 2.0 * wl - y) : u) - dp) / dk.z);
        if (j == 0) { if (d.a > 0.0 && y < wl) col = mix(col, d.rgb * 0.5, 0.65); }
        else if (d.a > 0.0) { col = d.rgb; gm = G_DUCK; }
      }
      // a faint ring of ripples around each
      float rr = length((u - vec2(dp.x, wl)) / vec2(1.0, 0.25));
      if (abs(rr - dk.z * 0.75) < 0.008 && y < wl) col += vec3(0.18, 0.2, 0.22);
    }
  }

  // ---- the near bank, littered with fallen leaves, either side of the
  // boardwalk. It never rises above -0.85, so higher up its fbm is skipped.
  float bank = y < -0.85 ? -0.95 + 0.08 * sin(x * 2.0 + 1.0) + 0.04 * fbm(vec2(x * 4.0, 2.0)) : -2.0;
  if (y < bank) {
    float g = noise2(u * vec2(30.0, 50.0));
    col = mix(vec3(0.30, 0.20, 0.10), vec3(0.78, 0.44, 0.16), g) * (0.6 + 0.4 * noise2(u * 9.0));
    if (hash12(gCell * 0.9) > 0.9) col = leafHue(hash12(gCell) * 40.0);
    gm = G_PLANT;
  }

  // ---- the boardwalk, out to its platform
  vec3 bw = boardwalk(y);
  float t = bw.x, cx = bw.y, hw = bw.z;
  vec3 wood = vec3(0.52, 0.42, 0.33);
  bool platform = y > BW_FAR.y - 0.04 && y < BW_FAR.y + 0.035 && abs(x - BW_FAR.x) < 0.36;
  if ((t > 0.0 && t < 1.0 && abs(x - cx) < hw) || platform) {
    float plank = platform ? fract((y - BW_FAR.y) * 55.0) : fract(3.0 / (1.15 - t));   // seams, closer together with distance
    col = wood * (plank < 0.18 ? 0.6 : 1.0) * (0.85 + 0.25 * noise2(vec2(x * 30.0, y * 8.0)));
    col *= 0.8 + 0.3 * smoothstep(-0.4, 0.4, (x - cx) / max(hw, 1e-3));   // lit from the right
    gm = G_WOOD;
  }
  // its railings: a top and a middle rail each side, and posts
  float line = max(0.008, cellU * 0.42);
  for (int sd = uZero; sd < 2; sd++) {
    float s = sd == 0 ? -1.0 : 1.0;
    vec2 a = vec2(BW_NEAR.x + s * BW_W0, BW_NEAR.y), b = vec2(BW_FAR.x + s * BW_W1, BW_FAR.y);
    for (int r = uZero; r < 2; r++) {
      float f = r == 0 ? 1.0 : 0.5;
      float dr = segDist(u, a + vec2(0.0, BW_H0 * f), b + vec2(0.0, BW_H1 * f));
      if (dr < line * (r == 0 ? 1.6 : 1.0) * (1.0 + 1.2 * clamp(1.0 - t, 0.0, 1.0))) { col = wood * (r == 0 ? 1.2 : 0.95); gm = G_WOOD; }
    }
    for (int k = uZero; k < 5; k++) {
      float tk = float(k) / 4.0;
      tk = 1.0 - (1.0 - tk) * (1.0 - tk);                          // crowding toward the far end
      vec2 base = mix(a, b, tk);
      float ph = mix(BW_H0, BW_H1, tk);
      float pw = mix(0.026, 0.011, tk) + cellU * 0.2;
      if (abs(x - base.x) < pw && y > base.y && y < base.y + ph) { col = wood * 0.75; gm = G_POST; }
    }
  }
  // the platform's far railing and posts
  float pr = BW_FAR.y + 0.035 + BW_H1;
  if (abs(y - pr) < line && abs(x - BW_FAR.x) < 0.36) { col = wood * 1.15; gm = G_WOOD; }
  for (int k = uZero; k < 5; k++) {
    float px = BW_FAR.x - 0.36 + float(k) * 0.18;
    if (abs(x - px) < max(0.007, cellU * 0.35) && y > BW_FAR.y + 0.035 && y < pr) { col = wood * 0.75; gm = G_POST; }
  }

  // ---- tan reeds at the right, at the foot of the tree
  for (int i = uZero; i < 12; i++) {
    float fi = float(i);
    float bx = 0.92 + fi * 0.06 + 0.03 * hash11(fi * 4.1);
    float hgt = 0.32 + 0.3 * hash11(fi * 2.7);
    float s = (y + 1.25) / hgt;
    if (s < 0.0 || s > 1.0) continue;
    float rx = bx + 0.03 * sin(uTime * 0.6 + fi) * s * s + 0.04 * (hash11(fi * 8.3) - 0.5) * s;
    if (abs(x - rx) < max(0.007, cellU * 0.35) * (1.3 - s)) {
      col = mix(vec3(0.46, 0.36, 0.20), vec3(0.86, 0.74, 0.50), s);
      gm = G_PLANT;
    }
  }

  // ---- the big trunk framing the right side, a limb reaching up and over
  float tx = 1.34 + 0.05 * sin(y * 1.8 + 0.5);
  float tw = 0.10 + 0.03 * smoothstep(0.0, -1.25, y);
  float limbD = limb(u, vec2(1.32, 0.45), vec2(0.70, 1.30), 0.04, 0.015);
  if (abs(x - tx) < tw || limbD < 0.0) {
    float side = limbD < 0.0 ? 0.0 : (x - tx) / tw;
    float bark = 0.7 + 0.4 * noise2(vec2(x * 60.0, y * 8.0));
    col = vec3(0.24, 0.20, 0.17) * bark * (0.75 + 0.45 * smoothstep(0.6, -0.8, side));
    gm = G_TRUNK;
  }
  return col;
}

void foreground(vec2 w, float sillTop, inout vec3 col, inout int gm) {}
`
