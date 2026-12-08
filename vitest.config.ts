import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Unit tests run without the app's build plugins: they only cover plain modules.
export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: { include: ["src/test/**/*.test.ts"], environment: "node" },
});
