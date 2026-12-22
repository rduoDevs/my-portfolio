import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'

// The site is a single page (index.html -> src/main.tsx). The old v1 site
// lives, unbuilt, in archive/v1.

// Each section has its own path (/experience and so on; see
// src/layout/useSectionRoutes.ts, and keep the two lists in step). GitHub
// Pages serves /projects from projects.html, so the build writes a copy of
// the page under each name; the page then scrolls to its section.
const SECTION_PAGES = ['experience', 'projects', 'blogs']

function sectionPages(): Plugin {
  return {
    name: 'section-pages',
    apply: 'build',
    enforce: 'post',   // after Vite has written index.html into the bundle
    generateBundle(_, bundle) {
      const index = bundle['index.html']
      if (index?.type !== 'asset') return
      for (const name of SECTION_PAGES) {
        this.emitFile({ type: 'asset', fileName: `${name}.html`, source: index.source })
      }
    },
  }
}

export default defineConfig({
  base: '/',
  plugins: [react(), sectionPages()],
})
