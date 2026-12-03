import { readFileSync, readdirSync } from 'node:fs'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'
import { packPool, tagsInUse, type PoolAnswer } from './src/content/slim.ts'

/** Ships each answer list with only the facts its puzzles use, packed (see src/content/slim.ts). Builds only: dev and tests use the full lists. */
function slimPools(): Plugin {
  const dir = new URL('./src/content/puzzles/', import.meta.url)
  const puzzles = readdirSync(dir).filter((f) => f.endsWith('.json')).map((f) => JSON.parse(readFileSync(new URL(f, dir), 'utf8')))
  const use = tagsInUse(puzzles)
  return {
    name: 'slim-pools',
    apply: 'build',
    enforce: 'pre',
    load(id) {
      const m = /[/]src[/]content[/]pools[/]([a-z0-9-]+)[.]json$/.exec(id.replaceAll(String.fromCharCode(92), '/'))
      if (!m) return null
      // A puzzle that sets its own picks names answers by id: that list ships as it is.
      if (puzzles.some((p) => p.poolId === m[1] && p.picks)) return null
      const pool = JSON.parse(readFileSync(id, 'utf8')) as { answers: PoolAnswer[] }
      // A list no puzzle uses yet isn't reachable: ship nothing of it.
      return JSON.stringify({ slim: use.has(m[1]) ? packPool(m[1], pool.answers, use.get(m[1])!) : packPool(m[1], [], new Set()) })
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  // Served from https://<user>.github.io/panful/ on GitHub Pages
  base: '/panful/',
  plugins: [slimPools(), react()],
  // Answer lists are large data chunks, loaded only when their puzzle is played; the app itself
  // stays small.
  build: { chunkSizeWarningLimit: 6000 },
})
