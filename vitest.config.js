// Tests run inside the Workers runtime (Miniflare) with a local D1 database, using Cloudflare's Vitest plugin.
// Nothing here is served: .assetsignore lists this file, package.json and test/.
import { readFileSync } from "node:fs";
import { generateKeyPairSync } from "node:crypto";
import { defineConfig } from "vitest/config";
import { cloudflareTest } from "@cloudflare/vitest-plugin";

// A made-up service account for the tests, with a key made fresh on every run. Google is never called: the tests
// answer every outside request themselves (test/helpers.js).
const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const TEST_SA_KEY = JSON.stringify({
  type: "service_account",
  client_email: "portal-test@example.iam.gserviceaccount.com",
  private_key: privateKey.export({ type: "pkcs8", format: "pem" }),
});

export default defineConfig({
  plugins: [
    cloudflareTest({
      wrangler: { configPath: "./wrangler.jsonc" },
      miniflare: {
        // The schema is handed to the tests as text; test/setup.js applies it to the empty local database.
        bindings: {
          TEST_SCHEMA: readFileSync("./schema.sql", "utf8"),
          FIREBASE_SA_KEY: TEST_SA_KEY,
          RESEND_API_KEY: "re_test_not_a_real_key",
          GOOGLE_PLACES_KEY: "places_test_not_a_real_key",
          ANTHROPIC_API_KEY: "sk-ant-test-not-a-real-key",
        },
      },
    }),
  ],
  test: { setupFiles: ["./test/setup.js"] },
});
