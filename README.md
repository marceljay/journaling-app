# Journal

An offline-first, end-to-end-encrypted journaling PWA for structured daily
entries — a private "dusk logbook" that turns your notes into gentle statistics
about how you sleep, feel, and live.

Everything runs client-side. There is no server and no network dependency: your
data lives encrypted in your browser and, optionally, in a single portable
`.journal` file you control.

## Features

- **Offline-first PWA** — installable, works with no connection; fonts are
  self-hosted so nothing is fetched at runtime.
- **Encrypted at rest** — AES-256-GCM in IndexedDB, key derived from your
  password via Argon2id (64 MiB memory-hard, WASM). Full password required on
  cold start; an optional session PIN allows quick re-unlock without ever
  storing the key durably, and optional passkey unlock (Face ID /
  Touch ID or a password manager's passkey) survives closing the app. Idle/visibility soft-lock
  re-locks the vault, and a top-bar lock button locks it at once (on an
  unencrypted journal it first asks for a password and turns encryption
  on). New
  passwords get a live strength meter (zxcvbn), advisory only.
  What this does and doesn't protect against: [SECURITY.md](./SECURITY.md).
- **Structured daily entries** — Markdown body (Write / Split / Preview
  toggle), tags (with usage-ranked quick-pick chips of tags you've used
  before), date/time, location, and mood/energy sliders (0–10, decimals
  allowed). Undo (button or Ctrl/Cmd+Z) steps back through edits, and
  "Discard changes" restores the entry as it was opened. Hold "+ New entry"
  for a second to create one on a past date.
- **Sleep & Health blocks** — 0–10 score + tags + note each. Sleep
  adds "lights off" / "got up" times with a live in-bed duration, naps (day,
  start, length, fell-asleep), and a free-text dreams field.
- **Custom checklist questions** — your own tri-state (Yes / No / — unknown)
  yes/no questions per category (Mood, Energy, Sleep, Health), managed under
  Settings → "Checklist questions" (add / rename / reorder / delete, plus
  "Restore defaults" for Sleep, which is seeded with a starter set). Answers are
  stored per entry and reconciled to your current questions on load.
- **Statistics** — entry counts, date range, average metrics and time in bed,
  nap stats (days napped, average length, fell-asleep tally), checklist answer
  rates, and most-used tags. **Trends** (Week / Month / Quarter) plot one point
  per entry spaced by real time rather than one average a day, mark each entry
  with a dot, and fade/dash the line across gaps of more than a day; scrub the
  chart to read an entry's date, time and value. **Time of day** averages each
  momentary reading (mood/energy/health) by the hour it was logged, surfacing
  things like an afternoon energy dip (Sleep is excluded, since its score is
  last night's, not the log time's). Rounded out by logging-cadence bars and a
  16-week contribution heatmap.
- **Habit correlations** — point-biserial correlation between each checklist
  question (plus a derived "Napped" habit once any nap is logged) and each
  metric, grouped under their category as a heading, with minimum-sample and
  effect-size guardrails, surfaced as *suggestive only*. See
  [ARCHITECTURE.md](./ARCHITECTURE.md) for the reasoning behind
  questions-vs-tags.
- **Timeline navigation** — entry list grouped by month/year, with a month
  scrubber that appears as an overlay while you scroll; tap or drag it to
  jump to a date.
- **Autosave** (default) or a manual-save toggle with a floating Save button.
- **Import / export** — encrypted, password-gated export to one portable
  `.journal` file (Web Share on mobile, download otherwise) and merge on
  import. Optional File System Access folder auto-sync where supported.
- **Full-text search** across body, tags, and notes.
- **Offline copy** — Settings → "Offline copy" saves the entire app as one
  self-contained HTML file (~1.4 MB, all JS/CSS/fonts inlined). Open it from a
  disk, USB stick or synced folder and it runs with no server and no network.
  It contains the app only, never your entries: browser storage is per-origin,
  so a saved copy starts empty and you move data across with export/import.
  Note that a `file://` copy shares one storage origin with every other local
  page in that browser — keep encryption on if that matters to you.
- **About** — Settings ends with a section naming the commit the running build
  was built from (short sha, its date, a `+dirty` marker for uncommitted
  builds) linking to that commit on GitHub, plus a link to the source
  repository.

## Getting started

Requires Node.js and npm.

```bash
npm install       # install dependencies
npm run dev       # start the Vite dev server
```

The dev server prints a local URL — open it in your browser. On first launch
you'll set a password that encrypts the vault.

To look around before writing anything real, the onboarding screen's **Load
sample journal (100 entries)** link seeds a deterministic ~4-month sample vault
(unencrypted) so the list, statistics and correlations have data to show.

> Running in a dev container? The server must bind `0.0.0.0` and the editor
> forwards to a host port that may differ from the container port — open the
> URL the CLI prints rather than assuming one.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the Vite dev server |
| `npm run build` | Type-check (`svelte-check`), build the packed offline copy, then build for production |
| `npm run build:packed` | Build only the single-file offline copy into `dist-packed/` |
| `npm run preview` | Preview the production build locally |
| `npm run lint` | Type-check only (`svelte-check`) |
| `npm test` | Run the Vitest suite once |
| `npm run test:watch` | Run Vitest in watch mode |

## Tech stack

- **Svelte 5 + TypeScript + Vite**, using runes (`$state`/`$derived`/`$effect`)
  for reactivity — no virtual DOM, compiles away at build time.
- **Tailwind CSS 4** (CSS-first `@theme` config) for styling, driven by the
  "dusk logbook" design tokens (palette, fonts, radii) defined once in
  `src/app.css`.
- **Bits UI** for headless, accessible components — `Dialog`/`AlertDialog`
  (replacing native `prompt()`/`confirm()` in Settings and the Editor's delete
  confirmation) and `Tabs` (the markdown Write/Split/Preview toggle and the
  Stats period switcher).
- **`vite-plugin-pwa`** for the offline service worker;
  **`vite-plugin-singlefile`** packs the standalone offline-copy HTML file.
- **`idb-keyval`** for IndexedDB storage; **Web Crypto** for encryption.
- **`marked`** + **`dompurify`** for safe Markdown rendering.
- Self-hosted fonts via `@fontsource`: Fraunces (journal voice), Hanken Grotesk
  (UI), IBM Plex Mono (readings).
- **Vitest** for tests over the pure-logic modules (crypto, checklist
  reconciliation, stats/trends/heatmap, correlations, search) — these are
  framework-agnostic and untouched by the UI layer. Component/DOM tests (e.g.
  `Slider`, `Editor` autosave) run in a per-file `jsdom` environment via
  `@testing-library/svelte`, while logic tests stay on the default `node`
  environment.

## Project layout

```
src/
  crypto/      encryption + key derivation
  db/          IndexedDB persistence (idb.ts)
  models/      data model & entry normalization (types.ts)
  stats/       statistics, trends, correlations
  search/      full-text search
  sync/        folder auto-sync + the offline-copy download (packed.ts)
  lib/         framework-agnostic helpers (sleep.ts, datetime.ts, build-info.ts)
               plus the Svelte-specific state store adapter (store.svelte.ts)
               and shared actions (actions.ts)
  components/  reusable Svelte components (TopBar, Slider, TagInput,
               Checklist, Sparkline, MetricBlock, Dialog wrappers, icons/)
  views/       one Svelte component per route (List, Editor, Stats,
               Settings, Lock, Onboarding)
  ui/          markdown.ts (sanitized Markdown rendering)
  state.ts     in-memory Vault, decrypted on unlock
  router.ts    hash-route parsing (pure; driven from App.svelte)
  App.svelte   root component — boot sequence, routing, idle soft-lock
  main.ts      app entry point (mounts App.svelte)
```

For the deeper design — data model, encryption, and why structured questions
(not tags) are the substrate for correlation — see
[ARCHITECTURE.md](./ARCHITECTURE.md). Release notes are in
[CHANGELOG.md](./CHANGELOG.md).

## License

[MIT](./LICENSE) © 2026 Marcel Jackisch.
