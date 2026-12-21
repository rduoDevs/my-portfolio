import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// The site is a single page (index.html -> src/main.tsx). The old v1 site
// lives, unbuilt, in archive/v1.
export default defineConfig({
  base: '/',
  plugins: [react()],
})
