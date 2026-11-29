import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  // Served from https://<user>.github.io/sieve/ on GitHub Pages
  base: '/sieve/',
  plugins: [react()],
  // Answer pools (src/content/pools/*.json) are large data chunks, loaded only when their
  // puzzle is played; the app itself stays small.
  build: { chunkSizeWarningLimit: 6000 },
})
