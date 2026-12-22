import { useEffect } from 'react'

// Each section has its own path: / (home), /experience, /projects, /blogs.
// It's still one page: following a section link scrolls to that section and
// puts its path in the address bar (no reload), and opening a path directly,
// or going back and forward, scrolls to its section. For the paths to load
// on the live site, the build writes a copy of the page for each one (see
// SECTION_PAGES in vite.config.ts); keep the two lists in step. Old
// /#section links still land on their section, and get the path instead.
const SECTIONS = ['home', 'experience', 'projects', 'blogs']

// the section a path is for, or null: '/' and '/home' are home
function sectionFor(path: string): HTMLElement | null {
  const name = path.replace(/^\/+|\/+$/g, '').replace(/\.html$/, '') || 'home'
  return SECTIONS.includes(name) ? document.getElementById(name) : null
}

function pathOf(section: HTMLElement) {
  return section.id === 'home' ? '/' : `/${section.id}`
}

export function useSectionRoutes() {
  useEffect(() => {
    // the page scrolls to sections itself, so the browser shouldn't also
    // restore an old scroll position on back and forward
    history.scrollRestoration = 'manual'

    // on arrival: an old #section link, or the path itself
    const hashed = location.hash ? document.getElementById(location.hash.slice(1)) : null
    const start = hashed && SECTIONS.includes(hashed.id) ? hashed : sectionFor(location.pathname)
    if (start) {
      if (location.pathname !== pathOf(start) || location.hash) history.replaceState(null, '', pathOf(start) + location.search)
      // after the first layout (the grid snap sizes the windows), at once
      if (start.id !== 'home') requestAnimationFrame(() => start.scrollIntoView({ behavior: 'instant' }))
    }

    function onClick(e: MouseEvent) {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
      const link = (e.target as Element | null)?.closest?.('a[href^="/"]')
      if (!link || link.getAttribute('target')) return
      const section = sectionFor(link.getAttribute('href')!)
      if (!section) return
      e.preventDefault()
      if (location.pathname !== pathOf(section)) history.pushState(null, '', pathOf(section))
      section.scrollIntoView()   // smooth or not per the page's scroll-behavior
    }

    function onPop() {
      sectionFor(location.pathname)?.scrollIntoView()
    }

    document.addEventListener('click', onClick)
    window.addEventListener('popstate', onPop)
    return () => {
      document.removeEventListener('click', onClick)
      window.removeEventListener('popstate', onPop)
    }
  }, [])
}
