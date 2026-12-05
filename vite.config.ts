import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import babel from "@rolldown/plugin-babel";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import mekuTagPlugin from "./mekuTagPlugin.ts";
import mekuSitemapPlugin from "./mekuSitemapPlugin.ts";
import { site } from "./src/meku-seo.ts";

async function loadPrerenderPaths(env: Record<string, string>): Promise<string[]> {
  try {
    const { getPrerenderPaths } = await import("./src/prerender.ts");
    const paths = await getPrerenderPaths({ env });
    return Array.isArray(paths) ? paths.filter((p) => typeof p === "string" && p.startsWith("/")) : [];
  } catch (err) {
    console.warn("[meku] getPrerenderPaths failed; prerendering linked pages only:", err);
    return [];
  }
}

export default defineConfig(async ({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "VITE_");
  const extraPaths = await loadPrerenderPaths(env);

  return {
    server: { allowedHosts: true },
    // Prerendering fetches pages from the preview server over 127.0.0.1. In Linux containers
    // "localhost" can resolve to ::1, leaving that server unreachable and prerendering 0 pages.
    preview: { host: "127.0.0.1" },
    logLevel: "info",
    plugins: [
      // Must stay first: tags JSX on the original source, before TanStack code-splits routes
      babel({ plugins: [mekuTagPlugin()] }),
      tanstackStart({
        prerender: {
          enabled: true,
          crawlLinks: true,
          autoSubfolderIndex: true,
          // A page that fails to render falls back to client rendering instead of failing the build
          failOnError: false,
        },
        pages: extraPaths.map((path) => ({ path })),
        // The shell must not share "/" with the home page, or the home page is never prerendered
        spa: { enabled: true, maskPath: "/?__meku_shell" },
        sitemap: { enabled: false },
      }),
      react(),
      tailwindcss(),
      mekuSitemapPlugin({ host: site.url }),
    ],
  };
});