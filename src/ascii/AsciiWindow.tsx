import { useEffect, useRef, useState } from 'react'
import { AsciiWindowRenderer } from './renderer'
import { sceneShader } from './shaders/common'
import { GORGE } from './scenes/gorge'
import { POND } from './scenes/pond'
import { PROVIDENCE } from './scenes/providence'
import { CAFE } from './scenes/cafe'

const SCENES = {
  gorge: GORGE,
  pond: POND,
  providence: PROVIDENCE,
  cafe: CAFE,
} as const

export type SceneName = keyof typeof SCENES

interface Props {
  scene: SceneName
  className?: string
}

// A round window onto one ASCII scene. Decorative: hidden from assistive tech.
// Its renderer (and shader compile, the expensive part) only starts once the
// window comes within a screen or so of view, so the page doesn't compile
// every scene at once on arrival.
export function AsciiWindow({ scene, className = '' }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    let renderer: AsciiWindowRenderer | null = null
    let cancelled = false
    const fail = (err: unknown) => {
      console.warn(`[ascii-window:${scene}] falling back to a static window:`, err)
      setFailed(true)
    }
    const start = () => {
      if (renderer || cancelled) return
      try {
        renderer = new AsciiWindowRenderer(canvas, sceneShader(SCENES[scene]), fail)
      } catch (err) {
        fail(err)
      }
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          io.disconnect()
          start()
        }
      },
      { rootMargin: '100% 0px' },
    )
    io.observe(canvas)
    return () => {
      cancelled = true
      io.disconnect()
      renderer?.destroy()
    }
  }, [scene])

  return (
    <div className={`window window--${scene} ${failed ? 'window--fallback' : ''} ${className}`} aria-hidden="true">
      {!failed && <canvas ref={canvasRef} className="window__canvas" />}
    </div>
  )
}
