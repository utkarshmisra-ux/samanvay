// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - TanStack devtools (dev-only, first), tanstackStart, viteReact, tailwindcss, tsConfigPaths,
//     nitro (build-only using cloudflare as a default target), VITE_* env injection, @ path alias,
//     React/TanStack dedupe, error logger plugins, and sandbox detection (port/host/strictPort).
// You can pass additional config via defineConfig({ vite: { ... }, etc... }) if needed.
import { defineConfig } from "@lovable.dev/vite-tanstack-config";
import { loadEnv } from "vite";
import { assertStagingConfig } from "./src/lib/stagingConfig";

export default defineConfig({
  nitro: { preset: "vercel" },
  vite: {
    plugins: [{
      name: "samanvay-staging-only",
      configResolved(config) {
        const env = loadEnv(config.mode, process.cwd(), "VITE_");
        // Publication copy: absent backend settings use the existing local demo.
        // Any supplied setting still requires complete, staging-only public configuration.
        if (env.VITE_SUPABASE_URL || env.VITE_SUPABASE_ANON_KEY)
          assertStagingConfig(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_ANON_KEY);
      },
    }],
  },
  tanstackStart: {
    // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
    // nitro/vite builds from this
    server: { entry: "server" },
  },
});
