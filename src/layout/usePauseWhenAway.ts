import { useEffect, useRef } from 'react'

// Marks an element "away" (the hint--away class) while it's off-screen, which
// pauses the scroll hint's bobbing arrow (see .hint--away in styles.css): a
// running CSS animation costs a restyle every frame, wherever the page is
// scrolled. The class is set on the element directly, so nothing re-renders.
export function usePauseWhenAway<T extends Element>() {
  const ref = useRef<T>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => el.classList.toggle('hint--away', !e.isIntersecting))
    io.observe(el)
    return () => io.disconnect()
  }, [])
  return ref
}
