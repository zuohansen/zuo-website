// Tests run inside the Workers runtime (Miniflare) with a local D1 database, using Cloudflare's Vitest plugin.
// Nothing here is served: .assetsignore lists this file, package.json and test/.
import { readFileSync } from "node:fs";
import { defineConfig } from "vitest/config";
import { cloudflareTest } from "@cloudflare/vitest-plugin";

export default defineConfig({
  plugins: [
    cloudflareTest({
      wrangler: { configPath: "./wrangler.jsonc" },
      miniflare: {
        // The schema is handed to the tests as text; test/setup.js applies it to the empty local database.
        bindings: { TEST_SCHEMA: readFileSync("./schema.sql", "utf8") },
      },
    }),
  ],
  test: { setupFiles: ["./test/setup.js"] },
});
