import path from "node:path"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"

// Builds the standalone widget bundle shipped to the wiki (via jsDelivr):
// one self-contained IIFE, no code-splitting, no externals, so a plain
// <script> tag in MediaWiki:Common.js can load it. No CSS file is emitted —
// each widget injects its own compiled CSS into its Shadow DOM (see
// mount.tsx), so Bootstrap/Tweeki utility classes of the same name (e.g.
// `.text-primary`, which Bootstrap ships with `!important`) can never win
// over ours, and ours can never leak out either.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  publicDir: false,
  // The IIFE output runs directly in the browser (no bundler/Node present),
  // so `process.env.NODE_ENV` checks inside React/deps must be replaced with
  // a literal at build time or they throw `process is not defined`.
  define: {
    "process.env.NODE_ENV": JSON.stringify("production"),
  },
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "./src"),
    },
  },
  build: {
    outDir: "dist",
    emptyOutDir: true,
    cssCodeSplit: false,
    lib: {
      entry: path.resolve(import.meta.dirname, "src/lib-entry.ts"),
      name: "TrophyWikiLib",
      formats: ["iife"],
      fileName: () => "trophy-wiki.iife.js",
    },
  },
})
