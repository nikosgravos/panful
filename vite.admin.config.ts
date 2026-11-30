// The local admin page:  npm run admin  → http://localhost:5180/admin/
// A calendar to schedule puzzles by drag and drop, an editor with a live preview, Claude Code for
// designing drafts, and a publish button. Only this dev server has the admin API (it writes the
// puzzle files), and the admin page is never part of the built site.
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { adminApi } from './scripts/admin/api.mjs'

export default defineConfig({
  plugins: [react(), adminApi()],
  server: {
    port: 5180,
    open: '/admin/',
    // The API rewrites puzzle and pool files; the admin page doesn't import them, so don't reload on them.
    watch: { ignored: ['**/src/content/**', '**/drafts/**', '**/scripts/pools/.cache/**'] },
  },
})
