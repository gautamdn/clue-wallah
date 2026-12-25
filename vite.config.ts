import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

// Relative base so the build runs from any folder: Netlify, a preview host, or a file share.
// "opencities-engine" is the OpenCities viewer, vendored in vendor/opencities (MIT).
export default defineConfig({
  base: "./",
  resolve: { alias: { "opencities-engine": fileURLToPath(new URL("./vendor/opencities/engine/index.ts", import.meta.url)) } },
  build: { target: "es2022", assetsInlineLimit: 0, chunkSizeWarningLimit: 1500 },
});
