import { defineConfig } from "vite";

// Static build: relative asset paths so dist/ works from any folder or sub-path.
export default defineConfig({
  base: "./",
  build: { outDir: "dist", emptyOutDir: true, target: "es2022" },
  server: { port: 5173, strictPort: false },
});
