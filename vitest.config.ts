import { cloudflareTest } from "@cloudflare/vitest-plugin";
import { defineConfig } from "vitest/config";

// Worker tests run inside workerd. The vault binding is a stub that echoes what it was sent, and
// the network is mocked by test/setup-network.ts, so nothing leaves the machine.
export default defineConfig({
  plugins: [
    cloudflareTest({
      wrangler: { configPath: "./wrangler.jsonc" },
      miniflare: {
        bindings: {
          ACCESS_TEAM_DOMAIN: "https://mobile-test.cloudflareaccess.com",
          ACCESS_AUD: "test-access-aud",
          VAULT_API_KEY: "test-vault-key",
        },
        serviceBindings: {
          VAULT: (request: Request) =>
            Response.json({ url: request.url, method: request.method, authorization: request.headers.get("Authorization") }),
        },
      },
    }),
  ],
  test: {
    include: ["test/**/*.test.ts"],
    setupFiles: ["./test/setup-network.ts"],
  },
});
