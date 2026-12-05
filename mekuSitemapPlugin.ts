import fs from "node:fs";
import path from "node:path";
import type { Plugin } from "vite";

const escapeXml = (s: string) =>
  s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

function findIndexPages(
  dir: string,
  root: string,
  out: string[]
): string[] {
  for (const entry of fs.readdirSync(dir, {
    withFileTypes: true,
  })) {
    const full = path.join(dir, entry.name);

    if (entry.isDirectory()) {
      if (entry.name !== "assets") {
        findIndexPages(full, root, out);
      }
    } else if (entry.name === "index.html") {
      const rel = path
        .relative(root, path.dirname(full))
        .split(path.sep)
        .join("/");

      out.push(rel ? "/" + rel : "/");
    }
  }

  return out;
}

/**
 * Writes sitemap.xml from the pages that were
 * actually prerendered and are indexable.
 */
export default function mekuSitemapPlugin(opts: {
  host: string;
  outDir?: string;
}): Plugin {
  return {
    name: "meku-sitemap",
    enforce: "post",

    buildApp: {
      order: "post",

      async handler() {
        const outDir = path.resolve(
          opts.outDir ?? "dist/client"
        );

        if (!fs.existsSync(outDir)) return;

        fs.rmSync(path.join(outDir, "pages.json"), {
          force: true,
        });

        const host = opts.host.replace(/\/$/, "");

        const today = new Date()
          .toISOString()
          .slice(0, 10);

        const routes = findIndexPages(
          outDir,
          outDir,
          []
        )
          .filter((route) => {
            const html = fs.readFileSync(
              path.join(outDir, route, "index.html"),
              "utf8"
            );

            return !/<meta[^>]+name="robots"[^>]+content="[^"]*noindex/i.test(
              html
            );
          })
          .sort();

        const urls = routes
          .map(
            (route) =>
              "  <url><loc>" +
              escapeXml(host + route) +
              "</loc><lastmod>" +
              today +
              "</lastmod></url>"
          )
          .join("\n");

        fs.writeFileSync(
          path.join(outDir, "sitemap.xml"),
          '<?xml version="1.0" encoding="UTF-8"?>\n' +
            '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
            urls +
            "\n</urlset>\n"
        );

        console.log(
          "[meku] Prerendered pages in sitemap.xml: " +
            routes.length
        );

        // Remove the home page's canonical URL
        // from the fallback shell.
        const shellPath = path.join(
          outDir,
          "_shell.html"
        );

        if (fs.existsSync(shellPath)) {
          const shell = fs
            .readFileSync(shellPath, "utf8")
            .replace(
              /<link[^>]+rel="canonical"[^>]*>/gi,
              ""
            )
            .replace(
              /<meta[^>]+property="og:url"[^>]*>/gi,
              ""
            );

          fs.writeFileSync(shellPath, shell);
        }
      },
    },
  };
}