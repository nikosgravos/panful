import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  // Served from https://<user>.github.io/panful/ on GitHub Pages
  base: '/panful/',
  plugins: [react()],
  // Answer pools (src/content/pools/*.json) are large data chunks, loaded only when their
  // puzzle is played; the app itself stays small.
  build: { chunkSizeWarningLimit: 6000 },
})
