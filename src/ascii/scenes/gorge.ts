// The projects window: a sunset over two floating autumn islands joined by a
// footbridge, above a sea of clouds.

export const GORGE = /* glsl */ `
const float SATURATION = 1.65;   // vibrant, storybook colour
const vec3 FRAME_LIGHT = vec3(0.80, 0.45, 0.22);   // warm, from the sunset

// The scene is laid out in its own units: roughly x in [-1, 1], y in [-1.25, 1.25].
const vec2  SUN = vec2(0.02, -0.40);   // clear of the cloud sea, under the bridge
const float SUN_R = 0.11;
const vec2  BRIDGE_A = vec2(-0.66, -0.25);
const vec2  BRIDGE_B = vec2(0.66, -0.20);

// two small floating islands, joined by the bridge: centre x, half-width
const vec2 ISLE_L = vec2(-1.06, 0.43);
const vec2 ISLE_R = vec2(1.06, 0.43);

// maples on the islands, turning for fall: x, height, lean, seed (seed picks the hue)
const vec4 TREES[4] = vec4[4](
  vec4(-0.86, 0.95, 0.14, 1.3), vec4(-1.30, 1.05, 0.02, 5.2),
  vec4(0.86, 0.72, -0.10, 4.1), vec4(1.30, 0.95, -0.04, 8.8));
// the island's grassy top at each maple's foot: islands()' top line at the
// trees' x, worked out ahead (it never changes), so the forest needs no
// fbm of its own. Every place fbm is called adds its loop to the compiled
// shader, and on Windows (Direct3D) that makes the shader slow to build.
const float FEET[4] = float[4](-0.262124896, -0.270657212, -0.214036509, -0.214271843);


// cartoon clouds in the blue sky: x, y, scale. Kept clear of the cherry
// crowns: high over the gap, out beyond the islands, or above the canopy
// (only seen once the window opens up).
const vec3 CLOUDS[8] = vec3[8](
  vec3(-0.12, 0.98, 0.20), vec3(0.34, 0.74, 0.13),
  vec3(-2.15, 0.55, 0.30), vec3(-2.95, 0.98, 0.20), vec3(2.25, 0.86, 0.34), vec3(3.05, 0.42, 0.17),
  vec3(-1.15, 1.40, 0.24), vec3(1.25, 1.50, 0.28));
// each cloud is a few puffs over a flat base: puff offsets and radii
const vec2  PUFF_O[5] = vec2[5](vec2(-0.55, 0.0), vec2(-0.22, 0.2), vec2(0.18, 0.28), vec2(0.55, 0.06), vec2(0.0, 0.02));
const float PUFF_R[5] = float[5](0.32, 0.38, 0.42, 0.30, 0.40);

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

// ---------------------------------------------------------------- light
vec3 skyCol(vec2 u) {
  float y = u.y;
  // a smooth sunset ramp: gold at the sun, peach, a pink-lilac band, then
  // sky blue deepening overhead
  vec3 c = mix(vec3(1.0, 0.86, 0.46), vec3(1.0, 0.62, 0.38), smoothstep(-0.55, -0.15, y));
  c = mix(c, vec3(1.0, 0.66, 0.62), smoothstep(-0.2, 0.05, y));
  c = mix(c, vec3(0.92, 0.66, 0.86), smoothstep(0.0, 0.22, y));
  c = mix(c, vec3(0.50, 0.76, 1.0), smoothstep(0.15, 0.5, y));
  c = mix(c, vec3(0.20, 0.52, 1.0), smoothstep(0.45, 1.3, y));
  float d = length((u - SUN) * vec2(0.8, 1.0));
  c += vec3(1.0, 0.52, 0.16) * (0.75 * exp(-d * 2.2) + 0.45 * exp(-d * 7.0));   // a warm orange glow, so the disc stands out
  return c;
}
float warmth(vec2 u) { return exp(-length((u - SUN) * vec2(1.2, 1.0)) * 1.3); }

// ---------------------------------------------------------------- shapes
// how much of that roundness to show: a gentle 2.5D, not full 3D modelling
const float DEPTH = 0.4;
// light for the shading: from the low sun, a little out of the screen
vec3 sunLight3(vec2 u) { return normalize(vec3(normalize(SUN - u) * 0.8, 0.6)); }

// each maple's base hue: orange and red-orange, with only slight variation
vec3 mapleHue(float seed) {
  return seed < 2.0 ? vec3(0.95, 0.36, 0.09)   // red-orange
       : seed < 4.5 ? vec3(0.97, 0.45, 0.10)   // orange
       : seed < 6.0 ? vec3(0.96, 0.41, 0.09)
       :              vec3(0.93, 0.33, 0.08);  // deeper red-orange
}

// island underside: a rugged, uneven mass of rock tapering down, chipped
// into jagged chunks and hanging spurs
float isleBottom(float x, vec2 isle, float top, float seed) {
  float n = (x - isle.x) / isle.y;
  float t = clamp(1.0 - n * n, 0.0, 1.0);
  float body = 0.08 + 0.85 * pow(t, 0.7) * (0.75 + 0.5 * noise2(vec2(x * 2.5, seed + 7.0)));
  float r1 = 1.0 - abs(noise2(vec2(x * 7.0, seed)) * 2.0 - 1.0);
  float r2 = 1.0 - abs(noise2(vec2(x * 19.0, seed + 3.0)) * 2.0 - 1.0);
  return top - body - (0.16 * r1 * r1 + 0.06 * r2 * r2) * t;
}

// A storybook tree: a curving, root-flared trunk; branches that curl out
// and up; drooping pads of leaves clustered at each branch tip.
// Returns (distance to wood, distance to leaves).
//
// The caller only needs the leaf distance exactly where it is below about
// thr: further out it only has to stay large. So a branch's pads are
// skipped when the point is clearly outside the box they can reach
// (centres within (0.09, 0.04) of the tip, radius at most 0.16, squashed
// 1.5x vertically, and their edges drooping by up to e.x^2 / 2r), and the
// leafy roughness is only added near the leaves. Leaving out far-off pads
// doesn't change the smooth union nearby, since each blends over only 0.03.
vec2 tree(vec2 u, vec2 b, float h, float lean, float seed, float thr) {
  vec2 p1 = b + vec2(lean * 0.25 + 0.05 * sin(seed), h * 0.33);
  vec2 p2 = b + vec2(lean * 0.6 - 0.06 * cos(seed * 1.7), h * 0.66);
  vec2 p3 = b + vec2(lean, h);
  float wood = min(min(limb(u, b, p1, 0.05, 0.034), limb(u, p1, p2, 0.034, 0.022)), limb(u, p2, p3, 0.022, 0.012));
  wood = min(wood, limb(u, b + vec2(-0.09, -0.01), b + vec2(-0.01, 0.07), 0.008, 0.03));  // roots
  wood = min(wood, limb(u, b + vec2(0.08, -0.01), b + vec2(0.01, 0.06), 0.008, 0.03));
  float leaf = 1e5;
  float reachX = 0.25 + thr;                                  // pad centre spread + largest radius
  float reachUp = 0.04 + (0.16 + thr) / 1.5;
  float reachDown = reachUp + 0.08 + thr + 5.0 * thr * thr;   // drooping edges reach further down
  for (int k = uZero; k < 5; k++) {
    float fk = float(k);
    vec2 o = k == 0 ? p1 : k == 1 ? mix(p1, p2, 0.6) : k == 2 ? p2 : k == 3 ? mix(p2, p3, 0.5) : p3;
    float sideK = mod(fk, 2.0) * 2.0 - 1.0;
    float ang = k == 4 ? 1.57 + lean : 1.57 + sideK * (0.75 + 0.3 * hash11(seed + fk));
    float len = k == 4 ? 0.12 : 0.2 + 0.12 * hash11(seed * 3.0 + fk);
    vec2 dir = vec2(cos(ang), sin(ang));
    vec2 mid = o + dir * len * 0.55 + vec2(-dir.y, dir.x) * 0.05 * sin(seed + fk * 2.0);  // curl
    vec2 tip = o + dir * len + vec2(0.0, 0.035);
    wood = min(wood, limb(u, o, mid, 0.015, 0.009));
    wood = min(wood, limb(u, mid, tip, 0.009, 0.004));
    vec2 q = u - tip;
    if (abs(q.x) < reachX && q.y < reachUp && q.y > -reachDown) {
      for (int j = uZero; j < 4; j++) {
        float fj = float(j);
        vec2 jit = vec2(hash11(seed * 7.0 + fk * 13.0 + fj), hash11(seed * 5.0 + fk * 7.0 + fj * 3.0)) - 0.5;
        vec2 c = tip + jit * vec2(0.18, 0.08);
        float r = 0.10 + 0.06 * hash11(seed + fk * 3.0 + fj * 11.0);
        vec2 e = u - c;
        e.y += 0.5 * e.x * e.x / r;   // pads droop at their edges
        leaf = smin(leaf, length(e * vec2(1.0, 1.5)) - r, 0.03);
      }
    }
  }
  // further out than thr the roughness (at most +-0.022) can't bring the
  // leaves near, so it's skipped there; its two fbm share a loop, so fbm is
  // inlined here only once
  if (leaf < thr) {
    float rough = 0.0;
    for (int j = uZero; j < 2; j++) rough += j == 0 ? 0.03 * fbm(u * 14.0 + seed) : 0.015 * fbm(u * 40.0);
    leaf += rough;
  }
  return vec2(wood, leaf);
}

// All four trees: (distance to wood, distance to leaves), and which tree
// the nearest leaves belong to. Both are exact wherever they are below
// near; elsewhere they are only guaranteed to stay above it.
vec2 forest(vec2 u, float near, out float leafSeed) {
  float wood = 1e5, leaf = 1e5;
  leafSeed = 0.0;
  // margin over near for the leaf roughness and the smooth blending of pads
  float thr = near + 0.12;
  for (int k = uZero; k < 4; k++) {
    vec4 t = TREES[k];
    float by = FEET[k];
    if (abs(u.x - t.x) > 0.8 || u.y < by - 0.15 || u.y > by + t.y + 0.5) continue;
    vec2 tr = tree(u, vec2(t.x, by), t.y, t.z, t.w, thr);
    wood = min(wood, tr.x);
    if (tr.y < leaf) { leaf = tr.y; leafSeed = t.w; }
  }
  return vec2(wood, leaf);
}

// one cartoon cloud in its own units: puffs over a flat base
float cloudSDF(vec2 q, float ck) {
  float d = 1e5;
  for (int i = uZero; i < 5; i++) {
    float fi = float(i);
    if (i != 4 && hash11(ck * 7.1 + fi * 3.3) < 0.25) continue;   // drop a puff now and then
    vec2 o = PUFF_O[i] + (vec2(hash11(ck * 2.7 + fi), hash11(ck * 5.9 + fi * 2.0)) - 0.5) * vec2(0.18, 0.12);
    d = min(d, length(q - o) - PUFF_R[i] * (0.75 + 0.5 * hash11(ck * 9.7 + fi * 1.9)));
  }
  return max(d, -0.15 - q.y);
}

// the two islands: grassy tops, layered rock tapering to a point below.
// Their ragged sides never come inside |x| = 0.62, and their shrubs never
// rise above y = -0.11, so the rest of the view skips all their noise.
void islands(vec2 u, vec3 sunlight, inout vec3 col, inout int gm) {
  float x = u.x, y = u.y;
  if (abs(x) < 0.6 || y > -0.1) return;
  bool isL = x < 0.0;
  vec2 isle = isL ? ISLE_L : ISLE_R;
  // Every fbm the island needs comes out of one loop, so fbm is inlined
  // here once rather than six times; the rock's four are only taken on
  // the rock. In turn: the grassy top (level with that end of the bridge),
  // the ragged side edges, the strata's waver, and the rock's bumps with
  // their gradient.
  float top = 0.0, bot = 0.0, waver = 0.0, hb0 = 0.0;
  vec2 gb = vec2(0.0);
  bool onIsle = false;
  for (int i = uZero; i < 6; i++) {
    vec2 p = i == 0 ? vec2(x * 5.0, isL ? 2.0 : 3.0)
           : i == 1 ? vec2(y * 9.0, isle.x)
           : i == 2 ? u * 3.0
           : (u + (i == 4 ? vec2(0.01, 0.0) : i == 5 ? vec2(0.0, 0.01) : vec2(0.0))) * 9.0;
    float f = fbm(p);
    if (i == 0) {
      top = (isL ? BRIDGE_A.y : BRIDGE_B.y) - 0.02 + 0.035 * f;
      bot = isleBottom(x, isle, top, isL ? 1.0 : 5.0);
    } else if (i == 1) {
      onIsle = abs(x - isle.x) < isle.y * (1.0 + 0.06 * f);   // ragged sides, not a clean vertical cut
      if (!(onIsle && y < top && y > bot)) break;
    } else if (i == 2) waver = f;
    else if (i == 3) hb0 = f;
    else if (i == 4) gb.x = f - hb0;
    else gb.y = f - hb0;
  }
  if (onIsle && y < top && y > bot) {
    float td = top - y;
    float ub = y - bot;
    float side = 1.0 - smoothstep(0.0, 0.06, isle.y - abs(x - isle.x));
    float strata = 0.5 + 0.5 * sin(y * 55.0 + 4.0 * waver);
    float facets = noise2(u * vec2(9.0, 14.0)) * 0.6 + noise2(u * 35.0) * 0.4;
    vec3 rock = vec3(0.30, 0.20, 0.19) * (0.6 + 0.6 * facets) * (0.85 + 0.25 * strata);
    // 3D form: a rounded mass lit from the sun, with bumpy lit facets
    gb /= 0.01;
    vec3 Nf = normalize(vec3((x - isle.x) / isle.y * 0.9, (y - (top + bot) * 0.5) / max(top - bot, 0.05) * 0.8, 0.7));
    vec3 Nr = normalize(Nf + vec3(-gb * 0.03, 0.0));
    rock *= mix(1.0, 0.4 + 1.0 * max(dot(Nr, sunLight3(u)), 0.0), DEPTH);
    float under = 1.0 - smoothstep(0.0, 0.08, ub);                 // underside catching cloud glow
    float inner = isL ? smoothstep(-0.95, -0.66, x) : smoothstep(0.95, 0.66, x);  // faces turned to the sun
    col = rock + sunlight * (0.35 * inner * (0.5 + facets) + 0.45 * under * warmth(u) + 0.3 * side);
    // a band of soil with darker clods under the turf
    float soilD = 0.09 + 0.04 * noise2(vec2(x * 9.0, 4.0));
    if (td < soilD) col = vec3(0.42, 0.27, 0.18) * (0.7 + 0.6 * noise2(u * vec2(40.0, 26.0))) + sunlight * 0.2 * inner;
    if (td < 0.035) {
      col = mix(vec3(0.26, 0.40, 0.14), vec3(0.62, 0.68, 0.26), 1.0 - smoothstep(0.0, 0.035, td));  // green-gold turf
      float fallen = noise2(u * vec2(60.0, 30.0));
      if (fallen > 0.72) col = mix(vec3(0.90, 0.40, 0.10), vec3(0.95, 0.70, 0.18), fallen);  // fallen leaves
    }
    gm = G_CLIFF;
  }
  // bushy undergrowth along the island tops, thinning toward the edges
  float bush = top + canopy(x, 11.0, 0.08, 4.0) * smoothstep(isle.y, isle.y * 0.55, abs(x - isle.x));
  if (onIsle && y >= top - 0.01 && y < bush) {
    float lit = clamp(1.0 - (bush - y) / 0.06, 0.0, 1.0) * (0.5 + 0.5 * noise2(u * 30.0));
    col = mix(vec3(0.42, 0.14, 0.08), vec3(0.98, 0.52, 0.18), lit);   // red and orange autumn shrubs
    gm = G_CROWN;
  }
}

// the world behind the window: two floating islands above a sea of clouds
vec3 scene(vec2 u, float cellU, out int gm) {
  float x = u.x, y = u.y;
  vec3 sunlight = vec3(1.0, 0.66, 0.32);

  vec3 col = skyCol(u);
  gm = G_SKY;
  // cartoon clouds: puffy round tops, flat bottoms, two-tone with an outline;
  // every cloud gets its own mix of puffs, sizes and stretch
  for (int k = uZero; k < 8; k++) {
    vec3 c = CLOUDS[k];
    float ck = float(k);
    float stretch = 0.8 + 0.6 * hash11(ck * 4.3 + 1.0);
    vec2 q = (u - c.xy) / c.z;
    q.x /= stretch;
    if (abs(q.x) > 1.0 || q.y > 0.8 || q.y < -0.3) continue;
    // the cloud's distance, then (only inside it) four taps for its
    // gradient, all from one loop so cloudSDF is inlined once
    const float e = 0.04;
    float d = 0.0;
    vec2 g = vec2(0.0);   // central differences
    for (int i = uZero; i < 5; i++) {
      vec2 s = i == 1 ? vec2(1.0, 0.0) : i == 2 ? vec2(-1.0, 0.0) : i == 3 ? vec2(0.0, 1.0) : i == 4 ? vec2(0.0, -1.0) : vec2(0.0);
      float v = cloudSDF(q + s * e, ck);
      if (i == 0) {
        d = v;
        if (d >= 0.0) break;
      } else {
        g += s * v;
      }
    }
    if (d < 0.0) {
      // domed 3D shading: bright crowns, shaded flat undersides
      vec3 N = domeNormal(g, clamp(-d / 0.22, 0.0, 1.0));
      float lam = max(dot(N, normalize(vec3(0.35, 0.75, 0.55))), 0.0);
      float flat2 = smoothstep(-0.05, 0.3, q.y);                       // flat two-tone: cream top, shaded base
      vec3 cc = mix(vec3(0.76, 0.82, 0.96), vec3(1.0, 0.98, 0.94), mix(flat2, lam, DEPTH));
      float outline = 1.0 - smoothstep(0.0, 0.06, -d);
      col = mix(cc, vec3(0.62, 0.70, 0.88), outline * 0.55);
      gm = G_CLOUD;
    }
  }
  if (length(u - SUN) < SUN_R) { col = vec3(1.0, 0.97, 0.84) * 1.3; gm = G_SUN; }   // the sun disc, always drawn

  // the sea of clouds below, lit gold near the sun, lavender away from it.
  // Layer k's puffs reach no higher than -0.41 - 0.124k (1.2x its canopy
  // amplitude, plus the fbm's +-0.024), so above that the layer and the
  // ones lower down skip their noise.
  int layers = y < -0.648 ? 3 : y < -0.524 ? 2 : y < -0.40 ? 1 : 0;
  for (int k = uZero; k < layers; k++) {
    float fk = float(k);
    float top = -0.58 - fk * 0.16 + canopy(x, 4.5 - fk * 0.8, 0.12 + fk * 0.03, fk * 7.0 + 1.0)
              + 0.05 * fbm(vec2(x * 1.2, fk));
    if (y < top) {
      float w = warmth(vec2(x, top));
      // vivid cotton-candy pink and violet, peach-gold near the sun, with
      // bright rims and a darker violet line between each layer of puffs
      vec3 c0 = mix(vec3(1.0, 0.58, 0.90), vec3(1.0, 0.76, 0.42), w);
      float depth = clamp((top - y) / 0.25, 0.0, 1.0);
      vec3 body = mix(c0, vec3(0.66, 0.44, 1.0), clamp(fk * 0.25 + depth * 0.6, 0.0, 1.0));
      body *= 0.94 + 0.12 * noise2(u * vec2(14.0, 9.0));
      float lit = 1.0 - smoothstep(0.0, 0.05, top - y);
      float rimLine = smoothstep(0.012, 0.0, top - y);
      col = body + vec3(1.0, 0.92, 0.88) * lit * (0.45 + 0.5 * w);
      col = mix(col, vec3(1.0, 0.96, 0.92), rimLine * 0.7);
      gm = G_CLOUD;
    }
  }

  islands(u, sunlight, col, gm);

  // the bridge: a clean arched footbridge. A solid deck, one timber arch
  // beneath it meeting the deck at mid-span, evenly spaced hangers, and a
  // simple railing with taller capped posts at each end. Warm brown wood,
  // clearly lighter than the viewer's silhouette, with sunlit top edges.
  vec3 timber = vec3(0.27, 0.15, 0.08);
  float s = clamp((x - BRIDGE_A.x) / (BRIDGE_B.x - BRIDGE_A.x), 0.0, 1.0);
  float m = 2.0 * s - 1.0;                                   // -1 .. 1 across the span
  float deckY = mix(BRIDGE_A.y, BRIDGE_B.y, s) + 0.03 * (1.0 - m * m);
  bool onSpan = x > BRIDGE_A.x && x < BRIDGE_B.x;
  float line = max(0.006, cellU * 0.45);                     // one character thick
  float deckH = max(0.02, cellU * 1.4);
  float archY = deckY - deckH - 0.13 * m * m;
  float railY = deckY + 0.062;
  if (onSpan) {
    float fromTop = deckY - y;
    if (fromTop > 0.0 && fromTop < deckH) {
      col = timber + sunlight * 0.55 * (1.0 - smoothstep(0.0, line, fromTop));  // thin lit top edge
      gm = G_BRIDGE;
    } else if (abs(y - archY) < line * 1.3) {
      col = timber;
      gm = G_BRIDGE;
    } else if (y < deckY - deckH && y > archY) {
      float hx = fract(s * 9.0 + 0.5);                       // hangers between arch and deck
      if (abs(hx - 0.5) * (BRIDGE_B.x - BRIDGE_A.x) / 9.0 < line * 0.8) {
        col = timber;
        gm = G_POST;
      }
    } else if (y > deckY && y < railY + line) {
      float px = fract(s * 8.0 + 0.5);                        // railing posts
      bool post = abs(px - 0.5) * (BRIDGE_B.x - BRIDGE_A.x) / 8.0 < line * 0.9;
      if (post || abs(y - railY) < line) {
        col = post ? timber : timber + sunlight * 0.3;   // the handrail catches the light
        gm = post ? G_POST : G_BRIDGE;
      }
    }
  }
  for (int e = uZero; e < 2; e++) {                           // capped end posts
    float ex = e == 0 ? BRIDGE_A.x + 0.012 : BRIDGE_B.x - 0.012;
    float ey = e == 0 ? BRIDGE_A.y : BRIDGE_B.y;
    if (abs(x - ex) < line * 1.4 && y > ey - deckH && y < ey + 0.09) {
      col = timber;
      gm = G_POST;
    }
    if (abs(x - ex) < line * 2.6 && abs(y - (ey + 0.09)) < line) {
      col = timber + sunlight * 0.3;
      gm = G_BRIDGE;
    }
  }

  // the trees on the islands, with a gentle sense of roundness
  // One loop takes the point itself and then, only if it is on a tree,
  // four taps one cell away for the gradient, so the forest's code (big
  // once inlined) is laid down in the shader once rather than five times.
  // At the point itself only the sign matters unless it's inside; the taps
  // need the distances exactly a little further out, since the leaves'
  // roughness lets them change by up to about 3 per unit.
  float e = max(cellU, 0.004), leafSeed = 0.0;
  vec2 fo = vec2(1e5), gWood = vec2(0.0), gLeaf = vec2(0.0);   // central differences
  for (int i = uZero; i < 5; i++) {
    vec2 s = i == 1 ? vec2(1.0, 0.0) : i == 2 ? vec2(-1.0, 0.0) : i == 3 ? vec2(0.0, 1.0) : i == 4 ? vec2(0.0, -1.0) : vec2(0.0);
    float ds;
    vec2 f = forest(u + s * e, i == 0 ? 0.0 : 3.0 * e, ds);
    if (i == 0) {
      fo = f;
      leafSeed = ds;
      if (f.x >= 0.0 && f.y >= 0.0) break;
    } else {
      gWood += s * f.x;
      gLeaf += s * f.y;
    }
  }
  if (fo.x < 0.0 || fo.y < 0.0) {
    vec3 L = sunLight3(u);
    if (fo.x < 0.0) {
      // trunks and branches: cylindrical shading across their width
      vec3 N = domeNormal(gWood, clamp(-fo.x / 0.03, 0.0, 1.0));
      col = vec3(0.10, 0.06, 0.045) + vec3(0.46, 0.28, 0.17) * mix(0.45, max(dot(N, L), 0.0), DEPTH) + sunlight * 0.1 * warmth(u);
      gm = G_TRUNK;
    }
    if (fo.y < 0.0) {
      // leaf pads: puffy and rounded, lit on the sun side, darker at the edges
      float depth = clamp(-fo.y / 0.07, 0.0, 1.0);
      vec3 N = domeNormal(gLeaf, depth);
      float lam = max(dot(N, L), 0.0);
      float clump = noise2(u * 28.0) * 0.6 + noise2(u * 9.0) * 0.4;
      vec3 hue = mapleHue(leafSeed);
      vec3 shade = hue * vec3(0.40, 0.33, 0.36);
      vec3 lit = min(hue * 1.15 + vec3(0.08, 0.10, 0.02), vec3(1.0));
      float face = clamp(dot(normalize(SUN - u), vec2(x < 0.0 ? 1.0 : -1.0, -0.6) * 0.8) + 0.3, 0.0, 1.0);
      col = mix(shade, lit, clamp(mix(face, lam, DEPTH) * (0.7 + 0.6 * clump), 0.0, 1.0));
      col *= mix(1.0, 0.72 + 0.38 * depth, DEPTH);
      gm = G_CROWN;
    }
  }

  // leaves letting go and fluttering down past the islands
  for (int i = uZero; i < 20; i++) {
    float fi = float(i);
    float h1 = hash11(fi * 1.7 + 0.3), h2 = hash11(fi * 3.1 + 1.1), h3 = hash11(fi * 5.3 + 2.7);
    vec4 src = TREES[i % 4];
    float side = src.x < 0.0 ? -1.0 : 1.0;
    float life = fract(uTime * (0.025 + 0.02 * h2) + h3 * 3.0);
    vec2 lp = vec2(src.x + (h2 - 0.5) * 0.5 - side * life * 0.55
                     + sin(uTime * 1.3 + fi * 2.0) * 0.04 + sin(uTime * 0.4 + fi) * 0.07,
                   0.2 + 0.5 * h3 - life * 1.4);
    vec2 d = (u - lp) / vec2(cellU * 0.6, cellU);
    if (abs(d.x) < 0.5 && abs(d.y) < 0.5) {
      col = mapleHue(src.w) * (0.85 + 0.3 * h1);  // falling maple leaves, matching their tree
      gm = G_LEAF;
    }
  }
  return col;
}


void foreground(vec2 w, float sillTop, inout vec3 col, inout int gm) {}
`
