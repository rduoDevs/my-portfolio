// The blogs window: a corner table in a coffee shop after hours, seen flat
// on from the side.
//
// On a rustic wooden table: a tall glass of nitro cold brew, dark coffee
// shading up from near black to a browning band under a thick creamy head,
// a faint wisp or two rising off it; beside it, a stack
// of old books, gilt-titled spines toward us. A green enamel lamp hangs
// overhead and throws a warm cone of light over the table, dust drifting
// in it. Behind, the shop: walls of light wooden planks, a big blackboard
// scrawled over in white chalk, and a string of little lights.

export const CAFE = /* glsl */ `
#define NO_GLINT    // no glint on the glass: it streaks across the dark blackboard
const float SATURATION = 1.25;
const vec3 FRAME_LIGHT = vec3(0.70, 0.52, 0.32);   // warm lamplight

const float VIEW_X = -0.34;             // the view is centred here, under the lamp
const float TABLE_Y = -0.42;            // the tabletop's surface
const vec2  LAMP = vec2(-0.34, 0.90);   // the bulb
const float GLASS_X = 0.16, GLASS_TOP = 0.42, GLASS_W = 0.22;
const float FOAM_Y = 0.25;              // where the head of foam starts

// the stack of books, bottom up: centre x, thickness, half width
const vec3 BOOKS[4] = vec3[4](vec3(-0.64, 0.19, 0.46), vec3(-0.60, 0.15, 0.40), vec3(-0.67, 0.20, 0.42), vec3(-0.61, 0.14, 0.34));
const vec3 BOOK_COL[4] = vec3[4](vec3(0.20, 0.36, 0.26), vec3(0.56, 0.15, 0.12), vec3(0.17, 0.24, 0.46), vec3(0.70, 0.50, 0.22));
// the blackboard: centre, half size
const vec4 BOARD = vec4(-0.34, 0.35, 1.02, 0.60);
// chalked writing on it, in board coordinates: x from, x to, y from, y to
const vec4 CHALK_TEXT[2] = vec4[2](vec4(-0.94, -0.44, 0.06, 0.52), vec4(0.24, 0.94, 0.32, 0.52));
const vec2 CUP = vec2(0.85, 0.02);   // the doodled cup
const vec3 GOLD = vec3(1.0, 0.78, 0.36);
const vec3 WARM = vec3(1.0, 0.74, 0.42);
const vec3 CHALK = vec3(0.90, 0.92, 0.88);
const vec3 CREAM = vec3(0.98, 0.86, 0.66);

// the lamp's light: a cone opening downward from the bulb, and its glow
float lampLight(vec2 u) {
  vec2 d = u - LAMP;
  float cone = d.y < 0.0 ? smoothstep(0.14, -0.06, abs(d.x) - 0.12 - 0.62 * -d.y) : 0.0;
  return 0.85 * cone * exp(-length(d) * 0.6) + 0.4 * exp(-length(d) * 3.0);
}

vec3 scene(vec2 u, float cellU, out int gm) {
  u = u * 0.82 + vec2(VIEW_X, 0.27);        // framed close in on the table, low in the window
  float x = u.x, y = u.y;
  float L = lampLight(u);
  float lit = 0.8 + 0.7 * clamp(L, 0.0, 1.0);
  bool textRow = mod(gCell.y, 2.0) < 1.0;
  vec3 col;

  // ---- the shop behind: walls of light, worn wooden planks, a string of little lights
  float plank = fract((x - VIEW_X) / 0.21 + 0.5);
  float pid = floor((x - VIEW_X) / 0.21 + 0.5);
  col = vec3(0.22, 0.20, 0.17) * (0.86 + 0.1 * hash11(pid * 3.7) + 0.12 * noise2(vec2(x * 14.0, y * 2.5 + pid * 5.0)));
  if (plank < 0.06) col *= 0.45;                 // the gaps between planks
  gm = G_FACADE;
  float wire = 1.10 - 0.07 * cos((x - VIEW_X) * 2.2);
  if (abs(y - wire) < 0.012) col = vec3(0.10, 0.10, 0.10);
  if (abs(fract((x - VIEW_X) / 0.17) - 0.5) < 0.12 && y < wire && y > wire - 0.05) {
    col = WARM * (0.55 + 0.25 * sin(uTime * 1.5 + floor((x - VIEW_X) / 0.17) * 2.7)); gm = G_STAR;
  }

  // one big blackboard on the wall, chalked over: a list with prices on
  // the left, a scrawl on the right, a doodled cup, old smudges
  vec2 bq = u - BOARD.xy;
  vec2 be = BOARD.zw - abs(bq);
  bool board = false;
  if (be.x > 0.0 && be.y > 0.0) {
    if (min(be.x, be.y * 1.6) < 0.04) {
      col = vec3(0.34, 0.20, 0.10) * (0.8 + 0.3 * noise2(u * 50.0));   // its wooden frame
      gm = G_WOOD;
    } else {
      board = true;
      col = vec3(0.05, 0.075, 0.065) * (0.9 + 0.25 * noise2(u * 14.0)) + vec3(0.035) * smoothstep(0.6, 0.95, noise2(u * vec2(2.5, 4.0)));
      gm = G_FACADE;
      for (int k = uZero; k < 2; k++) {
        vec4 r = CHALK_TEXT[k];
        if (!textRow || bq.x < r.x || bq.x > r.y || bq.y < r.z || bq.y > r.w) continue;
        float tx = (bq.x - r.x) / (r.y - r.x);
        float rh = hash11(gCell.y * 0.71 + float(k) * 9.0);
        if (bq.y > r.w - 0.07) {
          if (tx < 0.6 && hash12(gCell + 3.0) > 0.1) { col = CHALK * (0.26 + 0.25 * hash12(gCell)); gm = G_INK; }   // a heading
        } else if (k == 0 && tx > 0.84) {
          col = CHALK * (0.18 + 0.5 * hash12(gCell * 2.3)); gm = G_CHALK;                                         // prices
        } else if (tx < (k == 0 ? 0.4 + 0.3 * rh : 0.45 + 0.5 * rh)) {
          if (hash12(gCell + 1.0) > 0.17) { col = CHALK * (0.16 + 0.22 * hash12(gCell * 1.7)); gm = G_INK; }
        } else if (k == 0 && tx < 0.8 && mod(gCell.x, 2.0) < 1.0) {
          col = CHALK * 0.12; gm = G_SMOKE;                                                                       // dotted leaders
        }
      }
      // a doodled cup with squiggles of steam
      vec2 cq = bq - CUP;
      float ring = abs(length(cq * vec2(1.0, 1.25)) - 0.075);
      bool cup = (ring < 0.016 && cq.y < 0.02) || (abs(cq.y - 0.02) < 0.016 && abs(cq.x) < 0.075)
              || (abs(length(cq - vec2(0.088, -0.01)) - 0.032) < 0.012 && cq.x > 0.088);
      for (int j = uZero; j < 2; j++) {
        float sx = -0.025 + 0.05 * float(j) + 0.016 * sin(cq.y * 45.0 + float(j) * 2.0);
        if (cq.y > 0.06 && cq.y < 0.17 && abs(cq.x - sx) < 0.012) cup = true;
      }
      if (cup) { col = CHALK * 0.3; gm = G_SMOKE; }
    }
  }

  // the lamplight on all of it, soft so the shop stays behind
  float Lb = min(L, 0.7);
  col = col * (0.85 + 0.12 * Lb) * mix(vec3(1.0), vec3(1.2, 1.04, 0.82), Lb) + WARM * (board && gm == G_FACADE ? 0.16 : 0.03) * Lb;

  // ---- dust drifting in the beam
  vec2 mp = u * vec2(30.0, 18.0) + vec2(0.0, uTime * 0.25);
  float mote = hash12(floor(mp));
  if (L > 0.15 && mote > 0.972) { col = vec3(1.0, 0.88, 0.62) * (0.3 + 0.2 * sin(uTime * 2.0 + mote * 400.0)); gm = G_STAR; }

  // ---- the table: a strip of its top, then the thick front edge of old
  // planks; under it, in its shade, the apron, the legs, and the panelling
  if (y < TABLE_Y + 0.05) {
    float grain = 0.5 + 0.5 * sin(x * 3.0 + 6.0 * noise2(vec2(x * 2.0, y * 30.0)) + y * 90.0);
    float knot = smoothstep(0.06, 0.0, length((u - vec2(-0.35, TABLE_Y - 0.08)) * vec2(1.0, 2.5)));
    gm = G_WOOD;
    if (y > TABLE_Y) {
      col = vec3(0.62, 0.38, 0.19) * (0.8 + 0.25 * grain) * lit;
    } else if (y > TABLE_Y - 0.16) {
      col = vec3(0.50, 0.28, 0.14) * (0.7 + 0.4 * grain) * (1.0 - 0.5 * knot);
      if (y > TABLE_Y - 0.025) col *= 1.35;                        // its rounded top edge, catching the light
      if (abs(fract(x * 0.9 + 0.3) - 0.5) < 0.008) col *= 0.4;      // the joins between planks
      col *= 0.7 + 0.8 * clamp(L, 0.0, 1.0);
    } else {
      col = vec3(0.19, 0.12, 0.07) * (0.8 + 0.3 * noise2(vec2(x * 40.0, y * 4.0))) * (fract(x * 6.0) < 0.08 ? 0.5 : 1.0);
      gm = G_FACADE;
      if (y > TABLE_Y - 0.25) { col = vec3(0.30, 0.17, 0.09) * (0.8 + 0.3 * grain); gm = G_WOOD; }   // the apron
      if (y > TABLE_Y - 0.19) col *= 0.6;                                                        // its shadowed underside
      float leg = abs(abs(x - VIEW_X) - 1.0);
      if (leg < 0.08) { col = vec3(0.40, 0.23, 0.12) * (0.8 + 0.3 * grain) * (x < VIEW_X ? 1.1 : 0.8); gm = G_WOOD; }   // the legs
    }
  }

  // shadows on the tabletop, thrown right by the lamp
  if (y > TABLE_Y && y < TABLE_Y + 0.05) {
    if (x > GLASS_X + 0.1 && x < GLASS_X + 0.5) col *= 0.55;
    if (x > -0.18 && x < -0.06) col *= 0.6;
  }

  // ---- the stack of books
  float base = TABLE_Y + 0.01;
  for (int k = uZero; k < 4; k++) {
    vec3 b = BOOKS[k];
    float top = base + b.y;
    float ex = b.z - abs(x - b.x);
    if (y > base && y < top && ex > 0.0) {
      float v = (y - base) / b.y;
      vec3 c = BOOK_COL[k] * (0.55 + 0.55 * sin(v * 3.1416));      // a rounded spine
      if (v < 0.12 || v > 0.88) c *= 0.6;                           // the boards
      col = c * lit;
      gm = G_LEATHER;
      if (abs(ex - 0.07) < 0.013 && v > 0.12 && v < 0.88) col = GOLD * 0.5 * lit;    // gilt bands at each end
      if (ex > 0.14 && abs(v - 0.5) < 0.2 && abs(x - b.x) < b.z * 0.42 && hash12(gCell + float(k)) > 0.22) {
        col = GOLD * 0.42 * lit;                                    // the title, in gold
        gm = G_INK;
      }
    }
    base = top;
  }

  // ---- the glass of nitro cold brew, on a cork coaster
  float gx = x - GLASS_X;
  if (abs(gx) < 0.29 && y > TABLE_Y && y < TABLE_Y + 0.035) { col = vec3(0.62, 0.44, 0.26) * (0.8 + 0.3 * noise2(u * 80.0)) * lit; gm = G_WOOD; }
  float gb = TABLE_Y + 0.035;
  float gy = (y - gb) / (GLASS_TOP - gb);
  float hw = GLASS_W * (0.86 + 0.14 * clamp(gy, 0.0, 1.0));
  float litG = max(lit, 0.95);
  if (gy > 0.0 && gy < 1.0 && abs(gx) < hw) {
    float ax = abs(gx), inner = hw - 0.032;
    if (ax > inner) {
      // the glass itself, its left side lit by the lamp
      col = vec3(0.78, 0.84, 0.86) * (gx < 0.0 ? 0.6 : 0.42) * litG;
      gm = G_GLASS;
    } else if (y < gb + 0.06) {
      col = vec3(0.50, 0.30, 0.15) * 0.6 * litG;                    // the thick base, glowing amber
      gm = G_GLASS;
    } else if (y < FOAM_Y) {
      // the coffee: near black low in the glass, browning toward the head,
      // and a band of creamy tan just under it where the bubbles are still
      // settling, shimmering faintly as they sink
      float h = clamp((y - gb - 0.06) / (FOAM_Y - gb - 0.06), 0.0, 1.0);
      col = mix(vec3(0.12, 0.06, 0.03), vec3(0.38, 0.21, 0.10), smoothstep(0.2, 0.85, h));
      col = mix(col, vec3(0.66, 0.44, 0.24), smoothstep(0.76, 1.0, h));
      if (h > 0.5 && noise2(vec2(gx * 40.0, y * 30.0 + uTime * 1.2)) > 0.78) col += vec3(0.10, 0.07, 0.04);
      col *= litG;
      gm = G_COFFEE;
    } else {
      col = CREAM * (0.40 + 0.2 * smoothstep(FOAM_Y, GLASS_TOP, y) + 0.06 * noise2(u * vec2(60.0, 40.0))) * litG;
      gm = G_FOAM;
    }
  }

  // the faintest wisps off the head, catching the light
  for (int k = uZero; k < 2; k++) {
    float fk = float(k);
    float t = (y - GLASS_TOP) / 0.24;
    if (t < 0.0 || t > 1.0) continue;
    float cx = GLASS_X - 0.06 + 0.11 * fk + 0.025 * sin(y * 14.0 - uTime * 1.1 + fk * 2.0) * t;
    float a = (1.0 - t) * smoothstep(0.0, 0.2, t) * (0.5 + 0.5 * sin(y * 9.0 - uTime * 1.5 + fk * 3.0));
    if (a > 0.25 && abs(x - cx) < 0.01) { col = vec3(0.92, 0.90, 0.86) * (0.08 + 0.1 * a); gm = G_SMOKE; }
  }

  // ---- the lamp: its cord, a green enamel shade with a brass rim, the bulb
  float lx = x - LAMP.x;
  if (abs(lx) < 0.01 && y > LAMP.y + 0.30) { col = vec3(0.14, 0.13, 0.12); gm = G_POST; }
  float sh = (y - LAMP.y - 0.01) / 0.30;
  if (sh > 0.0 && sh < 1.0) {
    float hwS = mix(0.40, 0.08, pow(sh, 0.75));
    if (abs(lx) < hwS) {
      col = vec3(0.24, 0.50, 0.36) * (0.55 + 0.6 * smoothstep(0.2, -0.6, lx / hwS));
      if (abs(lx / hwS + 0.45) < 0.08) col += vec3(0.16, 0.2, 0.16);   // a gleam on the enamel
      if (sh < 0.1) col = GOLD * 0.55;
      gm = G_FACADE;
    }
  }
  if (length((u - LAMP) * vec2(1.0, 1.3)) < 0.075 && y < LAMP.y + 0.015) { col = vec3(1.0, 0.92, 0.74) * 1.4; gm = G_SUN; }
  return col;
}

void foreground(vec2 w, float sillTop, inout vec3 col, inout int gm) {}
`
