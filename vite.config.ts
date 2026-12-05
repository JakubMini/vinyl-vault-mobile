import { cloudflare } from "@cloudflare/vite-plugin";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// The phone app (index.html, web/) becomes static assets; the Worker (src/index.ts) is bundled
// alongside. Tests use vitest.config.ts, not this file.
export default defineConfig({
  plugins: [react(), cloudflare({ remoteBindings: false })],
});
