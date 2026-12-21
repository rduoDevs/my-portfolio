import { useEffect, useRef, type CSSProperties } from 'react'
import type { Clip } from '../content'

// A row of short, silent demo clips under a project. They load nothing until
// the row is near the screen, play only while it's in view, and pause when it
// scrolls away. With reduced motion they don't autoplay; each gets controls.
// Each is shown with rounded corners, or floats free if it's a cutout. A
// "spare" clip is dropped when the row is too narrow for all of them.
export function ProjectMedia({ clips }: { clips: Clip[] }) {
  const ref = useRef<HTMLDivElement>(null)
  const reduced = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

  useEffect(() => {
    const row = ref.current
    if (!row || reduced) return
    const videos = [...row.querySelectorAll('video')]
    const io = new IntersectionObserver(
      ([e]) => {
        for (const v of videos) {
          if (e.isIntersecting) v.play().catch(() => {})
          else v.pause()
        }
      },
      { rootMargin: '100px' },
    )
    io.observe(row)
    return () => io.disconnect()
  }, [reduced])

  return (
    <div className={`reel ${clips.every((c) => c.cutout) ? 'reel--cutout' : ''}`} ref={ref}>
      {clips.map((c) => (
        <div
          key={c.src}
          className={`reel__tile ${c.cutout ? 'reel__tile--cutout' : ''} ${c.spare ? 'reel__tile--spare' : ''}`}
          style={c.zoom ? ({ '--zoom': c.zoom } as CSSProperties) : undefined}
        >
          <video
            className="reel__clip"
            src={c.src}
            poster={c.poster}
            aria-label={c.label}
            muted
            loop
            playsInline
            preload="none"
            controls={reduced}
          />
        </div>
      ))}
    </div>
  )
}
