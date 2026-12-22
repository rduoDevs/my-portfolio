import { useLayoutEffect } from 'react'

// Sizes the wall's grid and the windows together, so every window looks
// snapped to the grid: its edges land on grid lines.
//
// The cell is chosen (near TARGET px) to divide the content width (between
// the page margins) evenly, and the grid is offset so its lines fall on the
// margins and on the top line where the sticky windows stop. Each window is
// then sized to a whole number of cells, about 13:10. On the home screen,
// the window and the hero text are both placed on grid lines, the text
// (exactly HERO_ROWS cells tall, see .hero in styles.css) centred against the
// window. When stacked (one column), windows only snap side to side: they
// scroll, and the grid doesn't. The top bar sits on the grid too, two cells
// above the top line: the RD mark one cell square, the nav one cell tall
// with its right edge on the right margin.
//
// Keep STACKED in step with the stacked block in styles.css. A phone held
// sideways (short and wide) gets the desktop layout, not the stacked one.
const HERO_ROWS = 6
const TARGET = 33
const STACKED = '(max-width: 960px) and (min-height: 501px), (max-aspect-ratio: 1/1)'

function snap() {
  const room = document.querySelector<HTMLElement>('.room')
  const view = document.querySelector<HTMLElement>('.room__view')
  if (!room || !view) return
  const cs = getComputedStyle(room)
  const x0 = parseFloat(cs.paddingLeft)
  const x1 = room.clientWidth - parseFloat(cs.paddingRight)
  const top = parseFloat(cs.paddingTop)
  const stacked = window.matchMedia(STACKED).matches

  const n = Math.max(6, Math.round((x1 - x0) / TARGET))
  const g = (x1 - x0) / n
  const maxH = window.innerHeight - top - 40
  let cols = Math.floor(view.clientWidth / g)
  if (stacked && (n - cols) % 2 !== 0) cols -= 1   // centred: keep both edges on lines
  let rows = Math.round(cols / 1.3)
  while (!stacked && cols > 4 && rows * g > maxH) {
    cols -= 1
    rows = Math.round(cols / 1.3)
  }
  const W = cols * g
  const H = rows * g

  // the home window as near the middle of the screen as a grid line allows,
  // and the hero text centred against it, on lines too
  const k = Math.max(0, Math.round(((window.innerHeight - H) / 2 - top) / g))
  const textTop = k + Math.max(0, Math.floor((rows - HERO_ROWS) / 2))

  // the top bar: two cells above the top line, or as near as fits
  let barTop = top - 2 * g
  while (barTop < 6) barTop += g

  set('--hero-top', k * g)
  set('--hero-text-top', textTop * g)
  set('--cell', g)
  set('--grid-x', x0 % g)
  set('--grid-y', top % g)
  set('--win-w', W)
  set('--win-h', H)
  set('--bar-top', barTop)

  // the hero text column, which the name and subtitles shrink to fit on a
  // narrow screen
  const text = document.querySelector<HTMLElement>('.room--hero .room__text')
  if (text) set('--hero-col', text.clientWidth)
}

// These live on the root, so any change restyles the whole page. The
// observer below also fires for size changes that leave the grid where it
// is (the page growing as fonts load, say), so only write what changed.
function set(name: string, px: number) {
  const value = `${px}px`
  if (written.get(name) !== value) {
    document.documentElement.style.setProperty(name, value)
    written.set(name, value)
  }
}

const written = new Map<string, string>()

// Snaps in a layout effect, before the first paint, so the page never shows
// a frame at the default grid and then jumps onto the snapped one.
export function useGridSnap() {
  useLayoutEffect(() => {
    snap()
    const ro = new ResizeObserver(() => snap())
    ro.observe(document.documentElement)
    return () => ro.disconnect()
  }, [])
}
