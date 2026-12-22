import { readFileSync } from "fs";
import path, { resolve } from "path";

import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import cesium from "vite-plugin-cesium";
import tsconfigPaths from "vite-tsconfig-paths";

const v = JSON.parse(
  readFileSync(resolve(__dirname, "node_modules", "cesium", "package.json"), "utf-8"),
).version;
export default defineConfig({
  plugins: [tsconfigPaths(), react(), cesium({ cesiumBaseUrl: `cesium-${v}/` })],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./example"),
      stream: path.resolve(__dirname, "./e2e/harness/stream-stub.ts"),
    },
  },
  build: {
    outDir: "e2e/.prod-dist",
    emptyOutDir: true,
    rollupOptions: { input: resolve(__dirname, "e2e/harness/index.html") },
  },
});
