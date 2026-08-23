import { copyFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";
import { viteSingleFile } from "vite-plugin-singlefile";

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");

export default defineConfig({
  root: resolve(projectRoot, "src"),
  plugins: [
    react(),
    viteSingleFile(),
    {
      name: "copy-self-contained-entry",
      closeBundle() {
        copyFileSync(
          resolve(projectRoot, "dist", "index.html"),
          resolve(projectRoot, "index.html"),
        );
      },
    },
  ],
  build: {
    outDir: resolve(projectRoot, "dist"),
    emptyOutDir: true,
    chunkSizeWarningLimit: 1000,
  },
  test: {
    environment: "node",
    include: ["**/*.test.ts"],
  },
});
