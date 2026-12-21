// Glyph ramps for the ASCII renderer.
//
// The scene pass tags every cell with a "glyph material" (the row index
// below) and the cell pass picks a character from that row by
// brightness, so each surface gets its own texture: posts read as | I,
// leaves as * % &, water as - ~, and so on. Ramps run dark -> bright and
// are stretched to ATLAS_COLS entries.
//
// Row order must match the G_* constants in shaders/common.ts.
export const RAMPS: readonly string[] = [
  ' .,:;+*#%@',  // 0  sky
  ' .+*oO0#@@',  // 1  sun / moon disc
  ' .:;!|#%&@',  // 2  cliffs
  ' .:;+*%&#@',  // 3  misty treetops
  ' .:;+*%&#@@', // 4  tree crowns, shrubs
  ' .:!|lI#',    // 5  trunks and branches
  ' .-=+#@',     // 6  bridge decks
  ' .:!|I#',     // 7  posts, towers, hangers
  ' .~&%@',      // 8  falling leaves
  ' .-~=+*#%@',  // 9  clouds
  ' .-~=#',      // 10 ropes and cables
  ' .:;=+#%@',   // 11 window frame and sill
  ' .:-=+*#',    // 12 the person (only their lit edge draws)
  ' ',            // 13 outside the window: left transparent
  '-/|\\',        // 14 outlines, picked by edge direction (not brightness)
  " .'+*#",      // 15 stars, sparks and point lights
  ' .:;=+#%',    // 16 canvas cloth
  ' .-=~+#%',    // 17 wood: logs, docks, sills
  " .'~()",      // 18 smoke and steam
  " .'^*%#@",    // 19 fire
  ' .*oO@#',     // 20 flowers
  ' .-~=*#',     // 21 water
  ' .:+*%#@',    // 22 ducks
  ' .,;%&@',     // 23 leafy plants, grass, reeds, lily pads
  ' .:;|I#%@',  // 24 building facades
  ' .,:;!|1l|',  // 25 glass
  ' 1234567890', // 26 chalked prices
  ' rceaosnmuw', // 27 lettering
  ' .:-=o0O8@',  // 28 leather and book covers
  ' .,:;o0O8@',  // 29 coffee, with its rising bubbles
  ' .:oO0@@',    // 30 creamy foam
]

export const ATLAS_COLS = 16
const CELL_W = 40
const CELL_H = 64

function stretch(ramp: string): string[] {
  const out: string[] = []
  for (let i = 0; i < ATLAS_COLS; i++) {
    out.push(ramp[Math.floor((i * ramp.length) / ATLAS_COLS)])
  }
  return out
}

export const GLYPH_FONT = '"IBM Plex Mono", ui-monospace, Menlo, Consolas, monospace'

// Draws every ramp into one white-on-transparent canvas. The glyph shader
// samples its coverage.
function buildGlyphAtlas(): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = ATLAS_COLS * CELL_W
  canvas.height = RAMPS.length * CELL_H
  const ctx = canvas.getContext('2d')!
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  ctx.fillStyle = '#fff'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = `600 ${Math.round(CELL_H * 0.78)}px ${GLYPH_FONT}`
  RAMPS.forEach((ramp, row) => {
    stretch(ramp).forEach((ch, col) => {
      ctx.fillText(ch, col * CELL_W + CELL_W / 2, row * CELL_H + CELL_H * 0.54)
    })
  })
  return canvas
}

// Every window draws the same glyphs, so the atlas is built once for the
// page and shared, then once more when the web font arrives.
let atlas: HTMLCanvasElement | null = null
let fontLoad: Promise<void> | null = null

export function glyphAtlas(): HTMLCanvasElement {
  atlas ??= buildGlyphAtlas()
  return atlas
}

// Resolves once the glyph font has loaded (or failed to), after which
// glyphAtlas() returns glyphs drawn in it.
export function glyphFontLoaded(): Promise<void> {
  fontLoad ??= (document.fonts?.load(`600 50px ${GLYPH_FONT}`) ?? Promise.resolve([])).then(
    () => { atlas = null },
    () => {},
  )
  return fontLoad
}
