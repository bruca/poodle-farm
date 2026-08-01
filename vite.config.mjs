import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

const projectRoot = path.dirname(fileURLToPath(import.meta.url));
const apiPort = Number.parseInt(process.env.POODLE_API_PORT || "3001", 10);

export default defineConfig({
  base: "./",
  root: path.join(projectRoot, "public"),
  publicDir: false,
  build: {
    outDir: path.join(projectRoot, ".build", "client"),
    emptyOutDir: true,
    target: "es2022",
    // The Babylon runtime stays below the project's 300 KB gzip budget; the
    // uncompressed module is intentionally kept as one cacheable game chunk.
    chunkSizeWarningLimit: 1100,
  },
  server: {
    host: "127.0.0.1",
    port: Number.parseInt(process.env.POODLE_WEB_PORT || "3000", 10),
    strictPort: true,
    proxy: {
      "/api": {
        target: `http://127.0.0.1:${apiPort}`,
      },
    },
  },
});
