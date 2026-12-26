import { defineConfig } from "vite";

// Sandwake runs inside Toki at its own address, so every path is relative.
export default defineConfig({
  base: "./",
  build: { target: "es2022", chunkSizeWarningLimit: 1200 },
  server: { host: "127.0.0.1", port: 5250 },
  preview: { host: "127.0.0.1", port: 4250 },
  test: { include: ["tests/**/*.test.ts"], environment: "node", testTimeout: 30000 },
} as any);
