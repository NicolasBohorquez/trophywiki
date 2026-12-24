import path from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
// Dev server / dev-preview build only. The deployable widget bundle is
// built separately via `npm run build:widget` (see vite.config.lib.ts),
// which outputs to `dist/` — kept distinct from this config's output so the
// two never collide.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
    },
  },
  build: {
    outDir: 'dev-dist',
  },
})
