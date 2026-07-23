import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"

// The web build imports the committed data files straight out of ../data as
// bundled assets (JSON natively, CSV via `?raw`), so there is no public dir or
// runtime fetch — the engine in src/engine is shared verbatim with the CLI.
export default defineConfig({
  plugins: [react(), tailwindcss()],
})
