import { CELL_FRAG, FULLSCREEN_VERT, GLYPH_FRAG } from './shaders/common'
import { ATLAS_COLS, RAMPS, glyphAtlas, glyphFontLoaded } from './glyphs'

// The windows animate at 30fps, apart from the page: the text, links and
// scrolling are the browser's own work at the display's full rate, and the
// scenes drift slowly enough (every change lands on a whole character cell)
// that 30 looks smooth. Keeping the windows below the display rate leaves the
// GPU free to composite the page, so scrolling stays smooth.
const FRAME_MS = 1000 / 30
// While the page is actively scrolling, the windows drop further, so the
// browser gets the GPU for the scroll itself.
const SCROLL_FRAME_MS = 1000 / 20
const SCROLL_QUIET_MS = 200 // how long after the last scroll event counts as scrolling

// one shared listener for every window: when the page last scrolled
let lastScroll = -Infinity
if (typeof window !== 'undefined') {
  window.addEventListener('scroll', () => { lastScroll = performance.now() }, { passive: true })
}

interface PendingProgram {
  prog: WebGLProgram
  vs: WebGLShader
  fs: WebGLShader
}

// Kicks off compile + link without querying status, so drivers that
// support KHR_parallel_shader_compile can build it off the main thread.
function startProgram(gl: WebGL2RenderingContext, fsSrc: string): PendingProgram {
  const prog = gl.createProgram()!
  const vs = gl.createShader(gl.VERTEX_SHADER)!
  const fs = gl.createShader(gl.FRAGMENT_SHADER)!
  gl.shaderSource(vs, FULLSCREEN_VERT)
  gl.shaderSource(fs, fsSrc)
  gl.compileShader(vs)
  gl.compileShader(fs)
  gl.attachShader(prog, vs)
  gl.attachShader(prog, fs)
  gl.linkProgram(prog)
  return { prog, vs, fs }
}

function finishProgram(gl: WebGL2RenderingContext, pp: PendingProgram): WebGLProgram {
  const ok = gl.getProgramParameter(pp.prog, gl.LINK_STATUS)
  const log = ok ? '' : `${gl.getShaderInfoLog(pp.fs) ?? ''}\n${gl.getProgramInfoLog(pp.prog) ?? ''}`
  gl.deleteShader(pp.vs)
  gl.deleteShader(pp.fs)
  if (!ok) throw new Error(`shader build failed: ${log}`)
  return pp.prog
}

function uniform(gl: WebGL2RenderingContext, p: WebGLProgram, name: string): WebGLUniformLocation | null {
  return gl.getUniformLocation(p, name)
}

function makeTexture(gl: WebGL2RenderingContext, filter: number): WebGLTexture {
  const tex = gl.createTexture()!
  gl.bindTexture(gl.TEXTURE_2D, tex)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  return tex
}

// Texture units, fixed for the life of a context: each texture stays bound
// to its own unit, so drawing never rebinds anything.
const UNIT_SCENE = 0
const UNIT_ATLAS = 1
const UNIT_CELLS = 2
const UNIT_BLOOM = 3

/**
 * Renders one window scene as coloured ASCII into its canvas. Pass 1 paints
 * the scene at one pixel per character cell; pass 2 works out each cell's
 * glyph, ink and bloom, also at one pixel per cell; pass 3 draws the glyphs
 * at full resolution. It only animates while the canvas is on screen.
 */
export class AsciiWindowRenderer {
  private gl: WebGL2RenderingContext
  private canvas: HTMLCanvasElement
  private sceneSrc: string
  private sceneProg!: WebGLProgram
  private cellProg!: WebGLProgram
  private glyphProg!: WebGLProgram
  private pending: PendingProgram[] = []
  private parallel: { COMPLETION_STATUS_KHR: number } | null = null
  private ready = false
  private destroyed = false
  private broken = false // the GPU can't run this pipeline; the static window shows instead
  private visible = false
  private uTime: WebGLUniformLocation | null = null
  private vao!: WebGLVertexArrayObject
  private sceneTex!: WebGLTexture
  private cellTex!: WebGLTexture
  private bloomTex!: WebGLTexture
  private atlasTex!: WebGLTexture
  private atlasSrc: HTMLCanvasElement | null = null
  private sceneFbo!: WebGLFramebuffer
  private cellFbo!: WebGLFramebuffer

  private cols = 0
  private rows = 0
  private cellW = 8
  private cellH = 14
  private dpr = 1
  private cellScale = 1 // grows if the device can't keep up
  private sizeDirty = true // the size uniforms need setting before the next draw

  private raf = 0
  private running = false
  private last = 0
  private time: number
  private perfTime = 0
  private perfFrames = 0
  private warmup = 1.0
  private reducedMotion: boolean
  private resizeObs: ResizeObserver
  private visObs: IntersectionObserver
  private onError?: (e: unknown) => void

  constructor(canvas: HTMLCanvasElement, sceneSrc: string, onError?: (e: unknown) => void) {
    const gl = canvas.getContext('webgl2', {
      antialias: false,
      alpha: true,
      premultipliedAlpha: true,
      depth: false,
      stencil: false,
      // the work per frame is small, so let laptops stay on their
      // integrated GPU instead of waking the discrete one
      powerPreference: 'low-power',
    })
    if (!gl) throw new Error('WebGL2 unavailable')
    this.gl = gl
    this.canvas = canvas
    this.sceneSrc = sceneSrc
    this.onError = onError
    this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    this.time = 20 + Math.random() * 40 // start mid-animation, not with everything at its origin

    this.initGL()

    this.resizeObs = new ResizeObserver(() => this.resize())
    this.resizeObs.observe(canvas)
    this.resize()

    this.visObs = new IntersectionObserver(
      ([e]) => {
        this.visible = e.isIntersecting
        if (this.visible) this.start()
        else this.stop()
      },
      { rootMargin: '100px' },
    )
    this.visObs.observe(canvas)

    canvas.addEventListener('webglcontextlost', this.onContextLost)
    canvas.addEventListener('webglcontextrestored', this.onContextRestored)

    // Redraw the glyphs once the web font is in (first frames may use the
    // fallback). A renderer destroyed in the meantime (React StrictMode
    // mounts twice in dev) must not touch GL.
    glyphFontLoaded().then(() => {
      if (!this.destroyed && !this.gl.isContextLost() && glyphAtlas() !== this.atlasSrc) {
        this.uploadAtlas()
        if (!this.running) this.renderFrame()
      }
    })
  }

  private start() {
    if (this.running || this.destroyed || this.broken) return
    this.running = true
    this.last = performance.now() - FRAME_MS // draw on the first callback
    this.raf = requestAnimationFrame(this.frame)
  }

  private stop() {
    this.running = false
    cancelAnimationFrame(this.raf)
  }

  destroy() {
    this.destroyed = true
    this.stop()
    this.resizeObs.disconnect()
    this.visObs.disconnect()
    this.canvas.removeEventListener('webglcontextlost', this.onContextLost)
    this.canvas.removeEventListener('webglcontextrestored', this.onContextRestored)
    this.deleteGL()
  }

  // ------------------------------------------------------------ setup

  private initGL() {
    const gl = this.gl
    this.ready = false
    this.parallel = gl.getExtension('KHR_parallel_shader_compile')
    this.pending = [startProgram(gl, this.sceneSrc), startProgram(gl, CELL_FRAG), startProgram(gl, GLYPH_FRAG)]
    this.vao = gl.createVertexArray()!
    gl.bindVertexArray(this.vao)

    gl.activeTexture(gl.TEXTURE0 + UNIT_SCENE)
    this.sceneTex = makeTexture(gl, gl.LINEAR)
    gl.activeTexture(gl.TEXTURE0 + UNIT_CELLS)
    this.cellTex = makeTexture(gl, gl.NEAREST) // integer textures can't be filtered
    gl.activeTexture(gl.TEXTURE0 + UNIT_BLOOM)
    this.bloomTex = makeTexture(gl, gl.LINEAR)
    gl.activeTexture(gl.TEXTURE0 + UNIT_ATLAS)
    this.atlasTex = gl.createTexture()!
    gl.bindTexture(gl.TEXTURE_2D, this.atlasTex)

    this.sceneFbo = gl.createFramebuffer()!
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.sceneFbo)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.sceneTex, 0)
    this.cellFbo = gl.createFramebuffer()!
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.cellFbo)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.cellTex, 0)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, this.bloomTex, 0)
    gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1])
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)

    // a fresh context has no storage for the cell textures yet
    this.cols = 0
    this.rows = 0
    this.uploadAtlas()
  }

  private deleteGL() {
    const gl = this.gl
    for (const pp of this.pending) {
      gl.deleteProgram(pp.prog)
      gl.deleteShader(pp.vs)
      gl.deleteShader(pp.fs)
    }
    this.pending = []
    if (this.ready) {
      gl.deleteProgram(this.sceneProg)
      gl.deleteProgram(this.cellProg)
      gl.deleteProgram(this.glyphProg)
    }
    this.ready = false
    gl.deleteTexture(this.sceneTex)
    gl.deleteTexture(this.cellTex)
    gl.deleteTexture(this.bloomTex)
    gl.deleteTexture(this.atlasTex)
    gl.deleteFramebuffer(this.sceneFbo)
    gl.deleteFramebuffer(this.cellFbo)
    gl.deleteVertexArray(this.vao)
  }

  // True once all programs are linked. Without the parallel-compile
  // extension the first call blocks, but only after the page has painted.
  private checkReady(): boolean {
    if (this.ready) return true
    const gl = this.gl
    const ext = this.parallel
    if (ext && !this.pending.every((pp) => gl.getProgramParameter(pp.prog, ext.COMPLETION_STATUS_KHR))) {
      return false
    }
    const [scene, cell, glyph] = this.pending
    this.pending = []
    this.sceneProg = finishProgram(gl, scene)
    this.cellProg = finishProgram(gl, cell)
    this.glyphProg = finishProgram(gl, glyph)
    this.uTime = uniform(gl, this.sceneProg, 'uTime')

    // samplers and other constants never change, so they are set once here
    gl.useProgram(this.sceneProg)
    gl.uniform1i(uniform(gl, this.sceneProg, 'uZero'), 0)
    gl.useProgram(this.cellProg)
    gl.uniform1i(uniform(gl, this.cellProg, 'uScene'), UNIT_SCENE)
    gl.uniform1f(uniform(gl, this.cellProg, 'uAtlasCols'), ATLAS_COLS)
    gl.useProgram(this.glyphProg)
    gl.uniform1i(uniform(gl, this.glyphProg, 'uScene'), UNIT_SCENE)
    gl.uniform1i(uniform(gl, this.glyphProg, 'uAtlas'), UNIT_ATLAS)
    gl.uniform1i(uniform(gl, this.glyphProg, 'uCells'), UNIT_CELLS)
    gl.uniform1i(uniform(gl, this.glyphProg, 'uBloom'), UNIT_BLOOM)
    gl.uniform2f(uniform(gl, this.glyphProg, 'uAtlasGrid'), ATLAS_COLS, RAMPS.length)
    this.sizeDirty = true
    this.ready = true
    return true
  }

  // The atlas only carries coverage, so it is stored as one channel: with
  // premultiplied unpacking, white glyphs land their alpha in red.
  private uploadAtlas() {
    const gl = this.gl
    const atlas = glyphAtlas()
    this.atlasSrc = atlas
    gl.activeTexture(gl.TEXTURE0 + UNIT_ATLAS)
    gl.bindTexture(gl.TEXTURE_2D, this.atlasTex)
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false)
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, atlas)
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false)
    gl.generateMipmap(gl.TEXTURE_2D)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  }

  private resize() {
    const gl = this.gl
    if (this.destroyed || gl.isContextLost()) return
    const cssW = this.canvas.clientWidth || 1
    const cssH = this.canvas.clientHeight || 1
    this.dpr = Math.min(window.devicePixelRatio || 1, 2)
    const w = Math.max(1, Math.round(cssW * this.dpr))
    const h = Math.max(1, Math.round(cssH * this.dpr))
    if (this.canvas.width !== w) this.canvas.width = w
    if (this.canvas.height !== h) this.canvas.height = h

    // character cell: ~11 css px tall on desktop, ~7 on phones (either way up)
    const cellCss = (Math.min(window.innerWidth, window.innerHeight) < 700 ? 7 : 11) * this.cellScale
    this.cellH = Math.max(6, Math.round(cellCss * this.dpr))
    this.cellW = Math.max(4, Math.round(this.cellH * 0.6))
    const cols = Math.ceil(w / this.cellW)
    const rows = Math.ceil(h / this.cellH)

    // ResizeObserver fires for changes that leave the grid as it was (and
    // once on observe), so only reallocate when the cell count changes
    if (cols !== this.cols || rows !== this.rows) {
      this.cols = cols
      this.rows = rows
      gl.activeTexture(gl.TEXTURE0 + UNIT_SCENE)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, cols, rows, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
      gl.activeTexture(gl.TEXTURE0 + UNIT_CELLS)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16UI, cols, rows, 0, gl.RGBA_INTEGER, gl.UNSIGNED_SHORT, null)
      gl.activeTexture(gl.TEXTURE0 + UNIT_BLOOM)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, cols, rows, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
      // an integer and a normalized target in one framebuffer is legal
      // WebGL2, but a driver that refuses it gets the static window instead
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.cellFbo)
      const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER)
      gl.bindFramebuffer(gl.FRAMEBUFFER, null)
      if (status !== gl.FRAMEBUFFER_COMPLETE) {
        this.stop()
        this.broken = true
        this.onError?.(new Error(`cell framebuffer incomplete: 0x${status.toString(16)}`))
        return
      }
    }
    this.sizeDirty = true
    if (!this.running) this.renderFrame()
  }

  private onContextLost = (e: Event) => {
    e.preventDefault()
    this.stop()
  }

  private onContextRestored = () => {
    if (this.destroyed) return
    this.initGL()
    this.resize()
    if (this.visible) this.start()
  }

  // ------------------------------------------------------------ loop

  private frame = (now: number) => {
    if (!this.running) return
    this.raf = requestAnimationFrame(this.frame)
    // hold to ~30fps (~20 while scrolling); the 1ms of slack keeps a 60Hz
    // display on every other vsync instead of drifting between one and three
    const scrolling = now - lastScroll < SCROLL_QUIET_MS
    if (now - this.last < (scrolling ? SCROLL_FRAME_MS : FRAME_MS) - 1) return
    const dt = Math.min(0.1, (now - this.last) / 1000)
    this.last = now

    try {
      if (!this.checkReady()) return
    } catch (err) {
      this.stop()
      this.onError?.(err)
      return
    }

    // Reduced motion: draw one still frame and stop.
    if (this.reducedMotion) {
      this.renderFrame()
      this.stop()
      return
    }

    this.time += dt
    this.renderFrame()
    if (!scrolling) this.trackPerf(dt)   // frames slowed on purpose don't count as falling behind
  }

  // Use bigger (fewer) character cells if the device can't hold the frame
  // rate: frames arriving late (here, under ~22fps against the 30 asked
  // for) mean the GPU or main thread is saturated.
  private trackPerf(dt: number) {
    if (this.warmup > 0) {
      this.warmup -= dt
      return
    }
    this.perfTime += dt
    this.perfFrames++
    if (this.perfTime < 2) return
    const avg = this.perfTime / this.perfFrames
    this.perfTime = 0
    this.perfFrames = 0
    if (avg > 1 / 22 && this.cellScale < 1.6) {
      this.cellScale = Math.min(1.6, this.cellScale * 1.2)
      this.resize()
      this.warmup = 0.5
    }
  }

  private renderFrame() {
    const gl = this.gl
    if (!this.ready || this.broken || gl.isContextLost()) return

    if (this.sizeDirty) this.setSizeUniforms()

    // pass 1: scene at one pixel per cell
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.sceneFbo)
    gl.viewport(0, 0, this.cols, this.rows)
    gl.useProgram(this.sceneProg)
    gl.uniform1f(this.uTime, this.time)
    gl.drawArrays(gl.TRIANGLES, 0, 3)

    // pass 2: each cell's glyph, ink and bloom, also one pixel per cell
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.cellFbo)
    gl.useProgram(this.cellProg)
    gl.drawArrays(gl.TRIANGLES, 0, 3)

    // pass 3: glyphs at full resolution
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    gl.viewport(0, 0, this.canvas.width, this.canvas.height)
    gl.useProgram(this.glyphProg)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }

  private setSizeUniforms() {
    const gl = this.gl
    const { width, height } = this.canvas
    gl.useProgram(this.sceneProg)
    gl.uniform2f(uniform(gl, this.sceneProg, 'uRes'), width, height)
    gl.uniform2f(uniform(gl, this.sceneProg, 'uCell'), this.cellW, this.cellH)
    gl.useProgram(this.cellProg)
    gl.uniform2f(uniform(gl, this.cellProg, 'uCell'), this.cellW, this.cellH)
    gl.uniform2f(uniform(gl, this.cellProg, 'uGrid'), this.cols, this.rows)
    gl.useProgram(this.glyphProg)
    gl.uniform2f(uniform(gl, this.glyphProg, 'uCell'), this.cellW, this.cellH)
    gl.uniform2f(uniform(gl, this.glyphProg, 'uGrid'), this.cols, this.rows)
    gl.uniform1f(uniform(gl, this.glyphProg, 'uDpr'), this.dpr)
    this.sizeDirty = false
  }
}
