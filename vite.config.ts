import { defineConfig } from "vite";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import tailwindcss from "@tailwindcss/vite";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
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
