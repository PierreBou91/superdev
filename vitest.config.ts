import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  test: {
    environment: "node",
    // `next build` copies src into .next/standalone, so without this every test
    // is discovered twice after a local build (30 tests reported as 60).
    exclude: ["**/node_modules/**", "**/.next/**"],
  },
});
