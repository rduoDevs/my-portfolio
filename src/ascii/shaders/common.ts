// Shared shader code for the ASCII windows.
//
// Every section of the page has a round, wood-framed window onto its own
// scene (scenes/providence, scenes/pond, scenes/gorge, scenes/cafe). Each
// window is one canvas, drawn in two passes:
//
// Pass 1 (scene shader) paints the view at one pixel per character cell:
// the scene itself (from a scene module in ../scenes), the window frame and
// sill around it, and anything in front (a person, a plant). RGB is the
// colour; alpha carries the glyph material id (a row in glyphs.ts RAMPS).
// A scene module supplies:
//
//   const float SATURATION;      // colour lift after tone mapping
//   const vec3  FRAME_LIGHT;     // the light the view throws on the frame's inner bevel
//   vec3 scene(vec2 u, float cellU, out int gm);
//        // u: scene units, y in [-1.25, 1.25] across the glass, x wider
//        // cellU: one character's height in scene units
//   void foreground(vec2 w, float sillTop, inout vec3 col, inout int gm);
//        // w: window units (glass spans y in [-1, 1]); sillTop likewise
//
// and may `#define SILL_FULL` for a full-width sill (for someone to sit on)
// instead of the short ledge, or `#define NO_GLINT` to leave out the faint
// diagonal glint on the glass (it shows as a streak over a dark view).
//
// and may read gCell, the integer index of the cell being drawn.
//
// Pass 2 (CELL_FRAG) runs once per cell: it picks a glyph from that
// material's ramp by brightness (or an outline glyph along strong edges),
// the ink colour and the bloom. Pass 3 (GLYPH_FRAG) runs at full canvas
// resolution and only draws those glyphs, with a faint wash and scanlines.

export const FULLSCREEN_VERT = /* glsl */ `#version 300 es
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}
`

const SCENE_HEADER = /* glsl */ `#version 300 es
precision highp float;
precision highp int;

uniform vec2  uRes;     // canvas size, device px
uniform vec2  uCell;    // one character cell, device px
uniform float uTime;
uniform int   uZero;    // always 0 (keeps loops from being unrolled)

out vec4 fragColor;

vec2 gCell;   // integer index of the character cell being drawn, for cell-aligned detail

// glyph materials: rows of RAMPS in glyphs.ts
const int G_SKY = 0, G_SUN = 1, G_CLIFF = 2, G_CANOPY = 3, G_CROWN = 4, G_TRUNK = 5,
          G_BRIDGE = 6, G_POST = 7, G_LEAF = 8, G_CLOUD = 9, G_ROPE = 10, G_FRAME = 11,
          G_PERSON = 12, G_OUT = 13, G_STAR = 15, G_CLOTH = 16, G_WOOD = 17, G_SMOKE = 18,
          G_FIRE = 19, G_FLOWER = 20, G_WATER = 21, G_DUCK = 22, G_PLANT = 23, G_FACADE = 24,
          G_GLASS = 25, G_CHALK = 26, G_INK = 27, G_LEATHER = 28, G_COFFEE = 29, G_FOAM = 30;

// ---------------------------------------------------------------- noise
float hash11(float p) { p = fract(p * 0.1031); p *= p + 33.33; p *= p + p; return fract(p); }
float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
float noise2(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash12(i), hash12(i + vec2(1, 0)), u.x),
             mix(hash12(i + vec2(0, 1)), hash12(i + vec2(1, 1)), u.x), u.y);
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  for (int i = uZero; i < 4; i++) { v += a * (noise2(p) - 0.5); p *= 2.03; a *= 0.5; }
  return v;
}
float smin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
float segDist(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  return length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0));
}
// tapered limb from a (radius ra) to b (radius rb)
float limb(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 pa = p - a, ba = b - a;
  float t = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return length(pa - ba * t) - mix(ra, rb, t);
}
// A surface normal for a flat shape, so it can be lit as if it were 3D:
// from the shape's distance gradient (pointing outward at the edges) and
// how deep inside it the point sits (facing the viewer at the middle).
vec3 domeNormal(vec2 grad, float depth) {
  return normalize(vec3(normalize(grad + 1e-6) * (1.0 - depth), depth * 0.9 + 0.1));
}
`

const WINDOW_MAIN = /* glsl */ `
float sdRoundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

void main() {
  // canvas units: y in [-0.5, 0.5], centred
  gCell = floor(gl_FragCoord.xy);
  vec2 p = (gl_FragCoord.xy * uCell - 0.5 * uRes) / uRes.y;
  float aspect = uRes.x / uRes.y;
  float cellH = uCell.y / uRes.y;           // one character, in canvas units
  const float FRAME = 0.04;

  // a wide, very rounded window filling the canvas, frame included
  vec2 hs = vec2(aspect * 0.5, 0.5) - FRAME;   // the frame reaches the canvas edge, so it lines up with the grid
  float d = sdRoundBox(p, hs, min(hs.x, hs.y) * 0.9);
  vec2 w = p / hs.y;                        // window units: the glass spans y in [-1, 1]
  float S = hs.y / 1.25;                    // scene units: y in [-1.25, 1.25]

  vec3 col = vec3(0.0);
  int gm = G_OUT;

  if (d < 0.0) {
    col = scene(p / S, cellH / S, gm);
#ifndef NO_GLINT
    // a faint diagonal glint on the glass
    col += vec3(0.05, 0.05, 0.06) * smoothstep(0.06, 0.0, abs(w.x * 0.8 + w.y - 0.55)) * smoothstep(0.0, -0.1, d);
#endif
  } else if (d < FRAME) {
    // the frame: weathered wood, its grain running around the window, with
    // an inner bevel lit by the view
    float t = d / FRAME;
    float grain = 0.5 + 0.5 * sin(t * 22.0 + 7.0 * noise2(p * vec2(9.0, 3.0)));
    col = vec3(0.24, 0.14, 0.08) * (0.7 + 0.5 * grain) * (0.85 + 0.3 * noise2(p * 40.0));
    col += FRAME_LIGHT * (1.0 - smoothstep(0.0, 0.3, t)) * (0.35 + 0.65 * smoothstep(0.3, -0.9, w.y));
    col *= 1.0 - 0.45 * smoothstep(0.7, 1.0, t);   // darker toward the wall
    gm = G_FRAME;
  }

  // the sill: a wooden plank along the bottom. Full width, a little wider
  // than the frame, where someone sits on it (a scene opts in with
  // #define SILL_FULL); otherwise a short ledge, just the window's flat
  // bottom and a little overhang either side
  float sillTop = -hs.y;
#ifdef SILL_FULL
  float sillHalf = hs.x + FRAME;
#else
  float sillHalf = hs.x - min(hs.x, hs.y) * 0.9 + FRAME + 0.06;
#endif
  float sx = abs(p.x) / sillHalf;
  if (sx < 1.0 && p.y < sillTop && p.y > sillTop - 1.6 * cellH) {
    float grain = noise2(vec2(p.x * 30.0, p.y * 300.0));
    col = vec3(0.30, 0.18, 0.10) * (0.75 + 0.5 * grain) + FRAME_LIGHT * 0.3 * (1.0 - sx * sx);
    gm = G_WOOD;
  }

  // things on the sill, in the room: they may overlap the frame
  foreground(w, sillTop / hs.y, col, gm);

  // soft shoulder so bright sky and lights roll off instead of clipping,
  // then a saturation lift
  if (gm != G_LEAF && gm != G_OUT) {
    col = 1.0 - exp(-col * 2.6);
    float l = dot(col, vec3(0.299, 0.587, 0.114));
    col = clamp(mix(vec3(l), col, SATURATION), 0.0, 1.0);
  }
  fragColor = vec4(clamp(col, 0.0, 1.0), float(gm) / 255.0);
}
`

export const sceneShader = (body: string) => SCENE_HEADER + body + WINDOW_MAIN

// Pass 2 (CELL_FRAG) runs once per character cell, at the scene texture's
// resolution: everything that is the same for every pixel of a cell (the
// glyph choice, the Sobel outline test, the ink colour and the bloom) is
// worked out here, so the full-resolution pass below does almost nothing.
//
// Output 0 (RGBA16UI): rgb = ink colour, a = packed glyph code:
//   bits 0-3 glyph column, 4-8 atlas row, 9 no bloom, 10 empty (outside).
// Output 1 (RGBA8): the bloom around this cell's centre, before its 0.12 gain
// so the 8-bit store keeps more of its precision.
export const CELL_FRAG = /* glsl */ `#version 300 es
precision highp float;
precision highp int;

uniform sampler2D uScene;   // cols x rows, linear filtered
uniform vec2  uCell;
uniform vec2  uGrid;
uniform float uAtlasCols;

layout(location = 0) out uvec4 oCell;
layout(location = 1) out vec4 oBloom;

// integer hash (pcg2d): no visible patterns on the cell grid
float hashCell(vec2 c) {
  uvec2 v = uvec2(ivec2(c) + 4096);
  v = v * 1664525u + 1013904223u;
  v.x += v.y * 1664525u; v.y += v.x * 1664525u;
  v ^= v >> 16u;
  v.x += v.y * 1664525u; v.y += v.x * 1664525u;
  v ^= v >> 16u;
  return float(v.x) * (1.0 / 4294967296.0);
}

float lumAt(ivec2 q) {
  q = clamp(q, ivec2(0), ivec2(uGrid) - 1);
  return dot(texelFetch(uScene, q, 0).rgb, vec3(0.299, 0.587, 0.114));
}

const vec2 TAPS[12] = vec2[12](
  vec2( 1.5, 0.0), vec2(-1.5, 0.0), vec2(0.0,  1.5), vec2(0.0, -1.5),
  vec2( 1.1, 1.1), vec2(-1.1, 1.1), vec2(1.1, -1.1), vec2(-1.1, -1.1),
  vec2( 3.5, 0.0), vec2(-3.5, 0.0), vec2(0.0,  3.5), vec2(0.0, -3.5));

// materials shaded by density only, never outlined: sun, soft foliage and
// far hills (their silhouettes still outline against the sky), leaves, outside,
// stars and sparks, smoke, fire, flowers, water, ducks (too small to outline),
// glass, lettering and chalked prices, book covers, coffee and its foam
const int NO_EDGE = (1 << 1) | (1 << 3) | (1 << 8) | (1 << 13) | (1 << 15) | (1 << 18) | (1 << 19)
                  | (1 << 20) | (1 << 21) | (1 << 22) | (1 << 25) | (1 << 26) | (1 << 27) | (1 << 28) | (1 << 29) | (1 << 30);

void main() {
  vec2 cell = floor(gl_FragCoord.xy);
  ivec2 ic = ivec2(cell);
  vec4 s = texelFetch(uScene, ic, 0);
  int gm = int(s.a * 255.0 + 0.5);
  if (gm == 13) {   // outside the window: the wall shows through
    oCell = uvec4(0u, 0u, 0u, 1024u);
    oBloom = vec4(0.0);
    return;
  }
  vec3 c = s.rgb;
  float lum = dot(c, vec3(0.299, 0.587, 0.114));

  // static per-cell dither (no shimmer: the glyphs should stay calm)
  float h = hashCell(cell);

  // only the darkest cells stay empty
  // (lifted toward the dense end, so lit shapes fill in with @ # & %)
  float level = clamp(pow(smoothstep(0.02, 0.85, lum), 0.7) + (h - 0.5) * 0.08, 0.0, 0.999);
  if (gm == 0) level *= 0.78;                       // open sky a little sparser, so clouds and lights stand out
  if (gm == 8) level = max(level, 0.75);            // falling leaves always draw
  if (gm == 1) level = max(level, 0.85);            // and so does the sun
  if (gm == 15 || gm == 20) level = max(level, 0.5);   // sparks, stars and flowers too
  if (gm == 19 && lum > 0.1) level = max(level, 0.45);  // and fire, even at its dim edges
  if (gm == 27) level = max(level, 0.2);             // lettering always draws as letters
  float gi = floor(level * uAtlasCols);
  int row = gm;

  // outlines: a Sobel filter on the cells' brightness. Where a strong edge
  // runs through a cell, draw it as - / | \\ along the edge instead of a
  // shading glyph, on the brighter side only so each line is one glyph thick.
  float nTL = lumAt(ic + ivec2(-1, 1)), nT = lumAt(ic + ivec2(0, 1)), nTR = lumAt(ic + ivec2(1, 1));
  float nL = lumAt(ic + ivec2(-1, 0)),                                nR = lumAt(ic + ivec2(1, 0));
  float nBL = lumAt(ic + ivec2(-1, -1)), nB = lumAt(ic + ivec2(0, -1)), nBR = lumAt(ic + ivec2(1, -1));
  float sx = (nTR + 2.0 * nR + nBR) - (nTL + 2.0 * nL + nBL);
  float sy = (nTL + 2.0 * nT + nTR) - (nBL + 2.0 * nB + nBR);
  float jump = length(vec2(sx, sy)) * 0.25;          // ~ the brightness jump across the edge
  float mean = (nTL + nT + nTR + nL + nR + nBL + nB + nBR + lum) / 9.0;
  if (jump > 0.2 && lum >= mean && ((NO_EDGE >> gm) & 1) == 0) {
    vec2 grad = vec2(sx / uCell.x, sy / uCell.y);    // in screen space, so cell aspect is right
    float ang = atan(grad.x, -grad.y);               // direction along the edge
    float k = floor(mod(ang + 3.14159 / 8.0, 3.14159) / (3.14159 / 4.0));
    gi = floor((k + 0.5) * uAtlasCols / 4.0);
    row = 14;
  }

  // brighten the ink without clipping, so hues survive on small glyphs
  float cmax = max(max(c.r, c.g), max(c.b, 1e-3));
  vec3 fg = c * min(2.1, 1.0 / cmax);

  // bloom from the linear-filtered scene texture, around the cell centre;
  // the glyph pass interpolates it between cells
  vec2 suv = (cell + 0.5) / uGrid;
  vec2 px = vec2(uCell.y / uCell.x, 1.0) / uGrid;
  vec3 bl = vec3(0.0);
  for (int i = 0; i < 12; i++) {
    vec3 t = texture(uScene, suv + TAPS[i] * px).rgb;
    bl += max(t - 0.68, 0.0) * (i < 8 ? 0.09 : 0.05);
  }

  uint code = uint(gi) | (uint(row) << 4) | (gm == 11 ? 512u : 0u);   // no bloom on the frame
  oCell = uvec4(uvec3(round(fg * 65535.0)), code);
  oBloom = vec4(bl, 1.0);
}
`

// Pass 3 (GLYPH_FRAG) runs at full canvas resolution: each pixel reads its
// cell's packed glyph and ink, samples the glyph atlas, and adds the faint
// wash, the interpolated bloom and the scanlines.
export const GLYPH_FRAG = /* glsl */ `#version 300 es
precision highp float;
precision highp int;
precision highp usampler2D;

uniform sampler2D  uScene;   // cols x rows, linear filtered
uniform sampler2D  uAtlas;   // glyph ramps, one row per material; coverage in red
uniform usampler2D uCells;   // CELL_FRAG output 0
uniform sampler2D  uBloom;   // CELL_FRAG output 1, linear filtered
uniform vec2  uCell;
uniform vec2  uGrid;
uniform vec2  uAtlasGrid;
uniform float uDpr;

out vec4 fragColor;

void main() {
  vec2 fc = gl_FragCoord.xy;
  vec2 cf = fc / uCell;
  vec2 cell = floor(cf);
  vec2 inC = cf - cell;

  uvec4 v = texelFetch(uCells, ivec2(cell), 0);
  uint code = v.a;
  if ((code & 1024u) != 0u) { fragColor = vec4(0.0); return; }   // outside the window: the wall shows through

  vec2 gi = vec2(float(code & 15u), float((code >> 4) & 31u));
  vec2 auv = (gi + vec2(inC.x, 1.0 - inC.y)) / uAtlasGrid;
  // explicit gradients: no mip seams where the glyph index jumps
  vec2 gx = vec2(1.0 / (uCell.x * uAtlasGrid.x), 0.0);
  vec2 gy = vec2(0.0, 1.0 / (uCell.y * uAtlasGrid.y));
  float g = textureGrad(uAtlas, auv, gx, gy).r;

  vec3 fg = vec3(v.rgb) * (1.0 / 65535.0);
  // only a faint wash behind the glyphs: the background stays near-black
  // and the characters carry the image, like real ASCII art
  vec2 suv = cf / uGrid;
  vec3 wash = textureLod(uScene, suv, 0.0).rgb;
  float wl = dot(wash, vec3(0.299, 0.587, 0.114));
  vec3 bg = wash * (0.03 + 0.09 * wl);
  vec3 col = mix(bg, fg, g);

  if ((code & 512u) == 0u) col += textureLod(uBloom, suv, 0.0).rgb * 0.12;

  // retro finish: faint scanlines
  col *= 0.97 + 0.03 * sin(fc.y * 3.14159 / max(uDpr, 1.0));

  fragColor = vec4(col, 1.0);
}
`
