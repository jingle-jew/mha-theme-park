import { defineConfig } from "vite";
import { fileURLToPath } from "node:url";

export default defineConfig({
  base: "./",
  build: {
    target: "es2022",
    outDir: fileURLToPath(new URL("./dist/frontend", import.meta.url)),
    emptyOutDir: true,
    sourcemap: false,
    rolldownOptions: {
      input: fileURLToPath(new URL("./frontend/src/main.ts", import.meta.url)),
      output: { entryFileNames: "mha-theme-park.js", chunkFileNames: "chunks/[name]-[hash].js" },
    },
  },
});
