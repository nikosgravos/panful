import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  // Served from https://<user>.github.io/sieve/ on GitHub Pages
  base: '/sieve/',
  plugins: [react()],
})
