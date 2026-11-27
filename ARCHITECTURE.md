# Architecture

A quick map of how the journaling app is built, and the reasoning behind the
parts that aren't obvious from the code — especially how the data is modelled
for **statistical analysis**.

## Overview

Offline-first PWA, all client-side. No server, no network dependency.

- **Stack**: Svelte 5 + TypeScript + Vite, Tailwind CSS 4 for styling, Bits UI
  for headless accessible components (dialogs, tabs), `vite-plugin-pwa` for
  the offline service worker. Fonts are self-hosted (`@fontsource`) so nothing
  is fetched at runtime.
- **Storage**: a single encrypted blob in IndexedDB (`src/db/idb.ts`).
- **State**: one in-memory `Vault` (`src/state.ts`) decrypted on unlock, with
  a plain `subscribe()`/`emit()` pub/sub that predates the Svelte rewrite; all
  reads, search, and stats run over it in memory. Mutations re-encrypt and
  persist (debounced). `src/lib/store.svelte.ts` is a thin adapter that bumps
  a reactive `$state` counter on every `emit()`, so Svelte components can
  derive off `stateVersion()` to re-read `state.ts`'s getters after an action
  — the business logic itself has no Svelte dependency.
- **UI**: one Svelte component per route (`src/views/*.svelte`) composed from
  reusable components (`src/components/*.svelte`).
- **Routing**: hash-based (`src/router.ts` → `parseRoute`, framework-agnostic
  and unchanged from the original), driven from `App.svelte` via a `$state`
  route value updated on `hashchange`. Hash routing needs no server rewrites,
  so it works from the cached `index.html` offline. Routes: `#/` (list),
  `#/new`, `#/entry/:id`, `#/settings`, `#/stats`. Navigation pushes history
  entries and "back" pops them, so the browser/Android back button and
  forward work. The editor is addressed by entry id (not a captured object),
  so a deep link or reload rehydrates it from the vault; a stale id falls
  back to the list. Lock/onboarding is gated ahead of the route, so a deep
  link into a locked vault shows the unlock screen first, then resolves the
  requested hash.

## Data model (`src/models/types.ts`)

- **`Vault`** — `entries: Entry[]`, a saved `tags` vocabulary, and settings.
- **`Entry`** — date/time, markdown `body`, free `tags`, a `location`
  (name), and `metrics`. `date`/`time` are the wall-clock moment (what the
  When picker shows). The **journal day** an entry counts for is *derived*,
  never stored: before the configurable day cutoff (Settings → Date & time,
  default 02:00) the previous day is still running, so a 01:00 entry on the
  16th counts for the 15th. All date-bucketed features (list grouping and
  card labels, stats, trend strip, heatmap) key off
  `journalDayOf(entry, cutoff)` — never raw `date` — so editing the When
  field or the cutoff re-buckets everything consistently. Metrics:
  - `mood`, `energy`: 0–10 sliders (decimals allowed).
  - `sleep` (`SleepBlock`): 0–10 score, tags, note, `lightsOff`/`gotUp` times,
    free-text `dreams`, `naps` (day, start, minutes, fell-asleep), and a
    **tri-state checklist** of yes/no questions.
  - `health`: 0–10 score, tags, note.
- **`Envelope`** — the on-disk / exported wire format. The IndexedDB record and
  the export file share this shape, so "export" is just writing the stored blob
  to a file. Its plaintext header carries `version` (the envelope/crypto
  wrapper format), a mirror of the payload's `schemaVersion`, and the optional
  journal `name` — all readable without decrypting, so "which journal is this
  and can this app read it?" is answerable from the file alone (imports reject
  newer-schema files up front with a clear error).

The canonical schema **is** the TypeScript types in `src/models/types.ts`,
versioned by `VAULT_SCHEMA_VERSION` (stored as `schemaVersion` in the vault).
Additive/renaming changes are absorbed lazily by `ensureShape`/`normalizeEntry`
on load without a version bump; the version is bumped only for breaking shape
changes a lazy upgrade can't express.

## Encryption

AES-256-GCM at rest; key derived from the password with **Argon2id**
(64 MiB memory, 3 passes, 1 lane — RFC 9106's second recommended profile),
via the `hash-wasm` WASM implementation since WebCrypto has no Argon2. Full
password required on cold start; an optional session PIN wraps the master key
in `sessionStorage` only (never durable), so a real relaunch always demands
the password. Optional biometric unlock (`src/crypto/biometric.ts`) wraps
the raw master key under an AES-GCM key derived (HKDF-SHA-256) from a
passkey's WebAuthn PRF output (device or password-manager passkey) and keeps that wrap in
`localStorage`, so it survives a relaunch; without the passkey and a
biometric check the wrap is useless. Changing the password, disabling
encryption or erasing data deletes it. Encryption can be disabled
(plaintext envelope). See `src/crypto/*`.

### KDF choice and tradeoffs

- **Why Argon2id over PBKDF2:** PBKDF2 is compute-hard but not memory-hard, so
  GPUs guess it orders of magnitude faster per dollar than the defender
  derives it. Argon2id forces every guess to occupy 64 MiB of RAM, mostly
  neutralizing the GPU advantage. The realistic attack here is offline brute
  force on a leaked export/IndexedDB blob, which is exactly what a KDF exists
  to slow. Cost: ~0.7 s to derive on desktop-class hardware, similar on modern
  phones — paid only at password unlock and password set/change.
- **KDF agility:** the envelope's `kdf` block is self-describing (a
  discriminated union, `EnvelopeKdf` in `types.ts`) and decryption dispatches
  on it. New envelopes are always written as Argon2id; PBKDF2 envelopes from
  pre-release builds still decrypt via the retained legacy path
  (PBKDF2-HMAC-SHA256, params read from the envelope) and are transparently
  re-encrypted under Argon2id at the next *password* unlock — the only moment
  the password is in hand. PIN unlocks can't upgrade (no password) and keep
  the envelope's existing kdf block.
- **The session PIN wrap is separate and unchanged** (PBKDF2 in
  `src/crypto/pin.ts`): it wraps the already-derived master key, so the vault
  KDF doesn't apply, and a short numeric PIN falls to offline brute force
  under any KDF — its security model is the client-side attempt lockout, not
  the KDF (see SECURITY.md).
- **Runtime requirement:** Argon2id runs in WebAssembly. Every browser able to
  run this app at all has WASM (universal since 2017; the Vite build target
  is far newer), so this costs no compatibility in practice. Two edge cases:
  iOS **Lockdown Mode** disables WebAssembly in Safari, which would break
  unlock on an encrypted vault; and a future strict CSP would need
  `'wasm-unsafe-eval'`. hash-wasm inlines its ~30 KB WASM binary, so there is
  no extra fetch and offline/PWA behavior is unaffected.

This protects data **at rest** only — what that does and doesn't cover
(notably: nothing inside the live tab, including browser extensions) is spelled
out in [SECURITY.md](./SECURITY.md).

## Analytics: tags vs. structured questions

The app captures two kinds of categorical signal, and they are **not
interchangeable for statistics**. This drove the data model.

### The two signals

- **Tags** (`entry.tags`, `location.tags`, metric `tags`) — an *open
  vocabulary*, free text, recording only **presence**. A tag is on an entry or
  it isn't.
- **Questions** (`entry.checklists`) — a *controlled vocabulary* of
  user-defined per-category prompts, each answered **tri-state**: `yes` / `no` /
  `unknown` (`TriState` in `types.ts`).

### Why questions are the substrate for correlation

Correlation needs paired, well-defined observations `(X, Y)` across entries.
Questions provide that; tags do not:

1. **Explicit negatives.** Correlation needs the *no*s as much as the *yes*es.
   A tag only records presence — an *untagged* entry is ambiguous: did the
   thing not happen, or did you just not tag it? Tags give you the numerator
   with no trustworthy denominator.
2. **Missing-ness is clean.** Because `unknown` is distinct from `no`, we can
   drop unknowns as *genuinely missing* and compute over answered entries only.
   Tag-absence is **missing-not-at-random** — you tag things when they feel
   salient — which systematically biases any association.
3. **Controlled vocabulary.** One question is one consistent variable measured
   every entry. Tags fragment across synonyms/typos/casing (`tired` vs
   `exhausted` vs `Tired`), splitting one concept into several weak variables.
4. **Consistent coverage.** A question is prompted every entry; a tag is added
   only when remembered — so questions have far less selection bias.

### Where tags still earn their place

Discovery. Tags capture things we didn't think to ask about. The intended
pipeline is: notice a tag recurring → **promote it to a question** so it starts
getting real yes/no/unknown measurement. Tags feed the question set; they are
not the analysis substrate themselves.

### Correlation method (`src/stats/correlations.ts`)

- For each **question × metric** pair we correlate the binary answer
  (`yes`=1, `no`=0) against the 0–10 metric over entries that answered the
  question. Because `unknown` is excluded, this Pearson correlation of a binary
  against a continuous variable is exactly the **point-biserial coefficient**.
  Positive `r` = "yes" tends to go with a higher metric.
- Pairs with no variance in either variable are skipped (returns `null`).
- **Guardrails against false positives**, which matter here because there are
  ~10 questions × 4 metrics = many comparisons on small N:
  - a **minimum-N gate** (default 15 answered pairs) before a pair is reported;
  - a **minimum |r|** floor (default 0.2) to cut noise;
  - results are surfaced as *suggestive*, explicitly not proof, in the UI copy.
- Continuous↔continuous (metric↔metric, Pearson) and question↔question
  (phi / tetrachoric) are natural future additions using the same machinery.

## Where the checklist questions live

Each category (`Mood`, `Energy`, `Sleep`, `Health` — see `CATEGORIES` in
`src/models/types.ts`) has its own **user-editable** question set. Definitions
and answers are stored separately:

- **Definitions** live once at the vault level: `settings.checklists`
  (`Record<CategoryId, Question[]>`, where `Question = { id, label }`), edited
  under Settings → "Checklist questions". Sleep is seeded from
  `DEFAULT_SLEEP_CHECKLIST` (`DEFAULT_QUESTIONS`), which also backs the
  per-category "Restore defaults".
- **Answers** are **snapshotted per entry**: `entry.checklists`
  (`Record<CategoryId, ChecklistItem[]>`, each item `{ id, label, state }`). Each
  entry stores only the answers, keyed to the question `id`.

**The question `id` is the stable key** (not the label), so display text and the
analysable variable are decoupled. Ids are deterministic slugs of the label at
creation time (`makeQuestionId`/`slugify`) and never change once assigned.

To keep entries in sync with the current definitions, every entry is
**reconciled on load**. `normalizeEntry(entry, questions)` (`src/models/types.ts`)
calls `reconcileChecklist()` per category, rebuilding each list in the
definition's order and stamping each question's *current* label: it matches
answers by id, **adds** newly-defined questions as `unknown`, and **drops**
answers whose question no longer exists. `state.ts#ensureShape` runs this over
every entry when the vault is decrypted, so the editor and stats only ever see
current questions. (Normalization is in-memory; it's persisted the next time the
vault is saved.)

Editing consequences:

- **Add** → the question appears on every entry as `unknown`; answer it going
  forward or retroactively. No data loss.
- **Rename** → only the `label` changes; the `id` is kept, so **every past
  answer is preserved** and simply re-displayed under the new text.
- **Delete** → it vanishes from the editor and stats. Because ids are
  deterministic slugs of the label, re-adding a question under the same label
  reproduces the same id and recovers answers on entries not re-saved in the
  meantime — a soft delete. (Re-adding under a *different* label is genuinely a
  new question and starts at `unknown`.)

Reconciliation matches by id; an answer with **no** id (pre-id data, or answers
imported from another vault) falls back to a one-time **label** match that binds
it to a question and stamps its id. An id'd answer never leaks onto a
different question that happens to share its old label.

### Migration

Two prior vintages upgrade automatically in `state.ts` (`ensureShape` →
`ensureQuestions` / `normalizeEntry`):

- **Pre-feature** entries stored a single sleep checklist on the sleep block
  (`metrics.sleep.checklist`, id-less). `normalizeEntry` moves it into
  `entry.checklists.sleep` once (matched by label, then id-stamped) and drops the
  old field; vaults with no `settings.checklists` are seeded with the defaults.
- **Custom-questions v1** stored definitions as `string[]` (labels only).
  `ensureQuestions` upgrades them to `{ id, label }` by assigning stable slug ids;
  existing entry answers (id-less) bind to them by label on first reconcile.
