import { useEffect, useState } from 'react'

// The hero name, typed out like a typewriter once the page has settled: it
// waits for the page to finish loading, pauses a beat, then the letters
// appear one by one in an uneven, human rhythm, a caret blinking along and
// fading once the name is done. Every letter's space is reserved from the
// start, so nothing shifts. Reduced motion: shown whole.
const PAUSE = 1000 // ms after the page has loaded, before the first letter
const RHYTHM = [110, 70, 95, 140, 210, 80, 105, 65, 120] // ms after each letter

export function TypedName({ text, className }: { text: string; className?: string }) {
  const reduced = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const [n, setN] = useState(reduced ? text.length : 0)

  useEffect(() => {
    if (reduced) return
    let i = 0
    let timer = 0
    const tick = () => {
      i += 1
      setN(i)
      if (i < text.length) timer = window.setTimeout(tick, RHYTHM[(i - 1) % RHYTHM.length])
    }
    const begin = () => {
      timer = window.setTimeout(tick, PAUSE)
    }
    if (document.readyState === 'complete') begin()
    else window.addEventListener('load', begin, { once: true })
    return () => {
      window.removeEventListener('load', begin)
      window.clearTimeout(timer)
    }
  }, [reduced, text])

  const done = n >= text.length
  return (
    <h1 className={`${className ?? ''} typed ${done ? 'typed--done' : ''}`} aria-label={text}>
      {n === 0 && (
        // before the first letter, the caret waits where typing will begin
        <span className="typed__key" aria-hidden="true">
          <span className="typed__caret" style={{ left: 0 }} />
        </span>
      )}
      {[...text].map((ch, i) => (
        <span key={i} className="typed__key" aria-hidden="true">
          <span className={`typed__ch ${i < n ? 'typed__ch--on' : ''}`}>{ch === ' ' ? '\u00a0' : ch}</span>
          {i === n - 1 && <span className="typed__caret" />}
        </span>
      ))}
    </h1>
  )
}
