import { defineConfig } from "vite";

// Relative base so the build runs from any folder: Netlify, a preview host, or a file share.
export default defineConfig({
  base: "./",
  build: { target: "es2020", assetsInlineLimit: 0 },
});
