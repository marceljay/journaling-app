import { execFileSync } from "node:child_process";
import { defineConfig } from "vite";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import tailwindcss from "@tailwindcss/vite";
import { VitePWA } from "vite-plugin-pwa";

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
const buildInfo = {
  __BUILD_COMMIT__: JSON.stringify(git("rev-parse", "HEAD")),
  __BUILD_COMMIT_DATE__: JSON.stringify(git("log", "-1", "--format=%cI")),
  // Built from a dirty tree -> the sha alone doesn't describe this bundle.
  __BUILD_DIRTY__: JSON.stringify(git("status", "--porcelain") !== ""),
  __REPO_URL__: JSON.stringify(remote ? webUrl(remote) : ""),
};

export default defineConfig({
  define: buildInfo,
  // Relative base so the build is deployable to any static host path (domain
  // root, a GitHub Pages project subpath, a nested folder, ...) without
  // rebuilding -- absolute "/..." asset/manifest/service-worker paths only
  // work when the app happens to be served from its host's root.
  base: "./",
  server: {
    host: "0.0.0.0",
    // Off Vite's 5173 default: parallel dev containers all forward 5173, and
    // the host-side forward then points at whichever app claimed it first.
    // strictPort fails loudly instead of drifting to another port.
    port: 5777,
    strictPort: true,
  },
  plugins: [
    svelte(),
    tailwindcss(),
    VitePWA({
      registerType: "autoUpdate",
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
      },
    }),
  ],
});
