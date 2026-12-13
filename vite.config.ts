import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { defineConfig, type Plugin } from "vite";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import tailwindcss from "@tailwindcss/vite";
import { VitePWA } from "vite-plugin-pwa";
import { viteSingleFile } from "vite-plugin-singlefile";

// Build stamp: which commit this bundle was built from, so a deployed/installed
// PWA can say what it actually is (Settings → About). Every lookup tolerates a
// missing git — a build from a tarball, or a `.git`-less CI checkout, just gets
// empty values and the About section degrades to "unknown".
function git(...args: string[]): string {
  try {
    return execFileSync("git", args, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  } catch {
    return "";
  }
}

// git@github.com:user/repo.git / ssh://git@github.com/user/repo.git /
// https://github.com/user/repo.git -> https://github.com/user/repo, so the
// commit link works from a browser regardless of how the remote is cloned.
function webUrl(remote: string): string {
  const scp = remote.match(/^[\w.-]+@([\w.-]+):(.+)$/);
  const url = scp ? `https://${scp[1]}/${scp[2]}` : remote.replace(/^ssh:\/\/[\w.-]+@/, "https://");
  return url.replace(/\.git$/, "").replace(/\/+$/, "");
}

const remote = git("config", "--get", "remote.origin.url");

// The packed offline copy: `vite build --mode packed` inlines the whole app into
// one HTML file here, and the normal build then carries that file into dist so
// the app can hand it to the user (Settings -> Offline copy). Two passes rather
// than one because the packed build must not carry a service worker or a PWA
// manifest -- neither works from file://.
const PACKED_DIR = "dist-packed";
const PACKED_SRC = resolve(__dirname, PACKED_DIR, "index.html");
export const PACKED_NAME = "journal-offline.html";

/**
 * Copy the packed build's HTML into this build's output as an emitted asset —
 * emitted rather than copied afterwards so it lands in dist before the PWA
 * plugin globs the directory, and is therefore precached: asking for an offline
 * copy while actually offline is the case that matters.
 */
/**
 * Inline the favicon into the packed HTML. It lives in public/, which Vite
 * copies verbatim rather than processing, so it is the one reference
 * vite-plugin-singlefile leaves pointing at a neighbouring file that a lone
 * HTML file doesn't have.
 */
function inlineFavicon(): Plugin {
  return {
    name: "journal-inline-favicon",
    apply: "build",
    transformIndexHtml(html) {
      const svg = readFileSync(resolve(__dirname, "public/favicon.svg"), "utf8");
      const uri = `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;
      return html.replace(/href="[^"]*favicon\.svg"/, `href="${uri}"`);
    },
  };
}

function packedOfflineCopy(): Plugin {
  return {
    name: "journal-packed-offline-copy",
    apply: "build",
    generateBundle() {
      this.emitFile({ type: "asset", fileName: PACKED_NAME, source: readFileSync(PACKED_SRC) });
    },
  };
}

export default defineConfig(({ mode }) => {
  const packed = mode === "packed";
  // Built without the packed pass (a bare `vite build`) -> the app hides the
  // download row rather than offering a link to a file that isn't there.
  const hasPacked = packed || existsSync(PACKED_SRC);
  if (!packed && !hasPacked) {
    console.warn(`\n[journal] ${PACKED_DIR}/index.html missing — offline-copy download disabled in this build.\n`);
  }

  const buildInfo = {
    __BUILD_COMMIT__: JSON.stringify(git("rev-parse", "HEAD")),
    __BUILD_COMMIT_DATE__: JSON.stringify(git("log", "-1", "--format=%cI")),
    // Built from a dirty tree -> the sha alone doesn't describe this bundle.
    // Only tracked files count: an untracked local file (.npmrc, scratch
    // notes) isn't part of the bundle and must not flag every build.
    __BUILD_DIRTY__: JSON.stringify(git("status", "--porcelain", "--untracked-files=no") !== ""),
    __REPO_URL__: JSON.stringify(remote ? webUrl(remote) : ""),
    // When this bundle was built — tells apart builds of the same commit
    // (in particular uncommitted, "+dirty" ones).
    __BUILD_TIME__: JSON.stringify(new Date().toISOString()),
    // The packed copy can't hand out a copy of itself: it has no sibling files
    // to fetch, and fetch() on a file:// URL is blocked anyway.
    __PACKED_HTML__: JSON.stringify(packed ? "" : hasPacked ? PACKED_NAME : ""),
    __IS_PACKED__: JSON.stringify(packed),
  };

  return {
    define: buildInfo,
    // The packed copy has no PWA plugin, so give main.ts a no-op registerSW.
    resolve: packed
      ? { alias: { "virtual:pwa-register": resolve(__dirname, "src/lib/pwa/register-stub.ts") } }
      : {},
    // Relative base so the build is deployable to any static host path (domain
    // root, a GitHub Pages project subpath, a nested folder, ...) without
    // rebuilding -- absolute "/..." asset/manifest/service-worker paths only
    // work when the app happens to be served from its host's root. The packed
    // file needs it too: it is opened from file://, where "/" is the filesystem
    // root.
    base: "./",
    server: {
      host: "0.0.0.0",
      // Off Vite's 5173 default: parallel dev containers all forward 5173, and
      // the host-side forward then points at whichever app claimed it first.
      // strictPort fails loudly instead of drifting to another port.
      port: 5777,
      strictPort: true,
    },
    build: packed
      ? {
          outDir: PACKED_DIR,
          // Fonts and icons have to become data: URIs — a lone HTML file has
          // nowhere else to load them from.
          assetsInlineLimit: Number.MAX_SAFE_INTEGER,
          cssCodeSplit: false,
        }
      : {},
    plugins: [
      svelte(),
      tailwindcss(),
      ...(packed ? [inlineFavicon(), viteSingleFile()] : []),
      ...(hasPacked && !packed ? [packedOfflineCopy()] : []),
      // No service worker or manifest in the packed copy: a service worker
      // can't register from file://, and the manifest would point at files
      // that don't exist next to it.
      ...(packed
        ? []
        : [
            VitePWA({
              // "prompt": a new version waits until the user taps Reload in
              // the update bar, instead of reloading mid-entry.
              registerType: "prompt",
              // main.ts registers it (with update checks on resume).
              injectRegister: false,
              includeAssets: ["favicon.svg"],
              manifest: {
                name: "Journal",
                short_name: "Journal",
                description: "Offline, encrypted journaling.",
                theme_color: "#1c1b22",
                background_color: "#1c1b22",
                display: "standalone",
                start_url: ".",
                scope: ".",
                icons: [
                  {
                    src: "icon-192.png",
                    sizes: "192x192",
                    type: "image/png",
                  },
                  {
                    src: "icon-512.png",
                    sizes: "512x512",
                    type: "image/png",
                  },
                  {
                    src: "icon-512.png",
                    sizes: "512x512",
                    type: "image/png",
                    purpose: "maskable",
                  },
                ],
              },
              workbox: {
                globPatterns: ["**/*.{js,css,html,svg,png,ico,woff2}"],
                // The packed copy is a whole second bundle; without this the
                // default 2 MiB cap silently drops it from the precache.
                maximumFileSizeToCacheInBytes: 8 * 1024 * 1024,
              },
            }),
          ]),
    ],
  };
});
