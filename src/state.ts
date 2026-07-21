import { clearEnvelope, loadEnvelope, saveEnvelope } from "./db/idb";
import {
  decryptVault,
  decryptWithKey,
  deriveKey,
  encryptVault,
  newKdf,
  newSalt,
} from "./crypto/envelope";
import { clearSessionPin } from "./crypto/pin";
import { journalDayOf } from "./lib/datetime";
import {
  CATEGORIES,
  defaultCategoryQuestions,
  emptyVault,
  entryTags,
  makeQuestionId,
  normalizeEntry,
  type CategoryId,
  type CategoryQuestions,
  type Entry,
  type Envelope,
  type EnvelopeKdf,
  type Question,
  type Vault,
} from "./models/types";

type Listener = () => void;

interface CryptoState {
  key: CryptoKey;
  /** The kdf block flushes re-write into the envelope (params + salt). */
  kdf: EnvelopeKdf;
}

let vault: Vault | null = null;
let cryptoState: CryptoState | null = null;
let saveTimer: ReturnType<typeof setTimeout> | null = null;
const listeners = new Set<Listener>();

export type InitStatus = "empty" | "locked" | "ready";

/** Guards against ever silently overwriting a vault that's already on disk. */
export class VaultExistsError extends Error {
  constructor() {
    super("A journal already exists on this device.");
    this.name = "VaultExistsError";
  }
}

/** Backfill vault-level fields and normalize every entry to the current schema. */
function ensureShape(v: Vault): Vault {
  if (!Array.isArray(v.tags)) v.tags = [];
  if (typeof v.settings.name !== "string") v.settings.name = "";
  if (typeof v.settings.autosave !== "boolean") v.settings.autosave = true;
  if (typeof v.settings.use24Hour !== "boolean") v.settings.use24Hour = true;
  if (typeof v.settings.timezone !== "string") v.settings.timezone = "auto";
  if (typeof v.settings.dateLocale !== "string") v.settings.dateLocale = "en-GB";
  if (typeof v.settings.dayCutoff !== "string") v.settings.dayCutoff = "02:00";
  if (!Array.isArray(v.settings.hiddenSuggestions)) v.settings.hiddenSuggestions = [];
  v.settings.checklists = ensureQuestions(v.settings.checklists);
  if (Array.isArray(v.entries)) {
    v.entries.forEach((e) => normalizeEntry(e, v.settings.checklists));
  }
  return v;
}

/** Stored question shapes a vault may carry: plain labels (v1) or {id,label}. */
type StoredQuestion = string | Partial<Question>;

/**
 * Backfill and upgrade a per-category question map. Handles three vintages:
 *  - no `checklists` at all (pre-feature) -> seed the built-in defaults;
 *  - `string[]` labels (custom-questions v1) -> assign stable slug ids;
 *  - `{id,label}[]` (current) -> respect as-is, filling any missing id.
 */
function ensureQuestions(
  existing: Partial<Record<CategoryId, StoredQuestion[]>> | undefined,
): CategoryQuestions {
  if (!existing) return defaultCategoryQuestions();
  const out = defaultCategoryQuestions();
  for (const { id } of CATEGORIES) {
    const stored = existing[id];
    if (!Array.isArray(stored)) continue;
    const taken = new Set<string>();
    out[id] = stored
      .map((q) => (typeof q === "string" ? { label: q } : q))
      .filter((q): q is Partial<Question> => !!q && typeof q.label === "string")
      .map(({ id: qid, label }) => {
        const finalId = qid && !taken.has(qid) ? qid : makeQuestionId(label!, taken);
        taken.add(finalId);
        return { id: finalId, label: label! };
      });
  }
  return out;
}

/** Inspect persisted state without unlocking. */
export async function init(): Promise<InitStatus> {
  const env = await loadEnvelope();
  if (!env) return "empty";
  if (!env.encrypted) {
    vault = ensureShape(JSON.parse(env.payload) as Vault);
    return "ready";
  }
  return "locked";
}

export async function peekEnvelope(): Promise<Envelope | undefined> {
  return loadEnvelope();
}

/** First-run screens must never clobber a vault that's already persisted. */
async function assertNoExistingVault(): Promise<void> {
  if (await loadEnvelope()) throw new VaultExistsError();
}

/** First-run: create a vault. password=null => encryption disabled. */
export async function createVault(password: string | null): Promise<void> {
  await assertNoExistingVault();
  const v = emptyVault();
  v.settings.encryptionEnabled = password !== null;
  vault = v;
  if (password !== null) {
    const salt = newSalt();
    cryptoState = { key: await deriveKey(password, salt), kdf: newKdf(salt) };
  } else {
    cryptoState = null;
  }
  await persistNow();
  emit();
}

/**
 * First-run alternative to createVault(): seed the new vault from an already
 * decrypted backup (see sync/file.ts's decryptImport) instead of starting
 * blank. `password` sets this device's own encryption going forward -- it is
 * independent of whatever password (if any) protected the imported file.
 */
export async function restoreVaultFromImport(incoming: Vault, password: string | null): Promise<void> {
  await assertNoExistingVault();
  const v = ensureShape(incoming);
  v.settings.encryptionEnabled = password !== null;
  vault = v;
  if (password !== null) {
    const salt = newSalt();
    cryptoState = { key: await deriveKey(password, salt), kdf: newKdf(salt) };
  } else {
    cryptoState = null;
  }
  await persistNow();
  emit();
}

export async function unlockWithPassword(password: string): Promise<void> {
  const env = await loadEnvelope();
  if (!env || !env.encrypted) throw new Error("No encrypted vault to unlock");
  const { vault: v, key, kdf } = await decryptVault(env, password);
  vault = ensureShape(v);
  cryptoState = { key, kdf };
  if (kdf.name !== "Argon2id") {
    // Transparent KDF upgrade: this is the only moment we hold the password,
    // so re-encrypt legacy PBKDF2 vaults under Argon2id right here.
    const salt = newSalt();
    cryptoState = { key: await deriveKey(password, salt), kdf: newKdf(salt) };
    await persistNow();
  }
  emit();
}

/** PIN path: caller already recovered the master key; re-load + decrypt vault. */
export async function unlockWithKey(key: CryptoKey): Promise<void> {
  const env = await loadEnvelope();
  if (!env || !env.encrypted || !env.kdf) throw new Error("No encrypted vault to unlock");
  vault = ensureShape(await decryptWithKey(env, key));
  // Keep the envelope's own kdf block (whatever vintage) — without the
  // password we can't upgrade it; the next password unlock will.
  cryptoState = { key, kdf: env.kdf };
  emit();
}

/** Drop plaintext data + master key from memory (soft-lock). PIN wrap survives. */
export function lock(): void {
  vault = null;
  cryptoState = null;
  emit();
}

export function isUnlocked(): boolean {
  return vault !== null;
}

export function getMasterKey(): CryptoKey | null {
  return cryptoState?.key ?? null;
}

export function getVault(): Vault {
  if (!vault) throw new Error("Vault is locked");
  return vault;
}

export function isEncrypted(): boolean {
  return vault?.settings.encryptionEnabled ?? false;
}

/** The user-chosen journal name; "" when unnamed (display "Journal" then). */
export function getJournalName(): string {
  return vault?.settings.name ?? "";
}

export async function setJournalName(name: string): Promise<void> {
  getVault().settings.name = name.trim();
  await flush();
  emit();
}

export function isAutosave(): boolean {
  return vault?.settings.autosave ?? true;
}

export async function setAutosave(on: boolean): Promise<void> {
  getVault().settings.autosave = on;
  await flush();
  emit();
}

export function isUse24Hour(): boolean {
  return vault?.settings.use24Hour ?? true;
}

export async function setUse24Hour(on: boolean): Promise<void> {
  getVault().settings.use24Hour = on;
  await flush();
  emit();
}

export function getTimezone(): string {
  return vault?.settings.timezone ?? "auto";
}

export async function setTimezone(tz: string): Promise<void> {
  getVault().settings.timezone = tz;
  await flush();
  emit();
}

export function getDateLocale(): string {
  return vault?.settings.dateLocale ?? "en-GB";
}

export async function setDateLocale(locale: string): Promise<void> {
  getVault().settings.dateLocale = locale;
  await flush();
  emit();
}

/** The user's per-category yes/no question definitions (labels only). */
/** "HH:MM" the new journal day starts; entries created earlier are dated the previous day. */
export function getDayCutoff(): string {
  return vault?.settings.dayCutoff ?? "02:00";
}

export async function setDayCutoff(cutoff: string): Promise<void> {
  getVault().settings.dayCutoff = cutoff;
  await flush();
  emit();
}

export function getChecklists(): CategoryQuestions {
  return vault?.settings.checklists ?? defaultCategoryQuestions();
}

export function getCategoryQuestions(id: CategoryId): Question[] {
  return (vault?.settings.checklists[id] ?? []).map((q) => ({ ...q }));
}

/**
 * Replace one category's question set. Answers are keyed by question id, so
 * editing a label here preserves history. Entry-side snapshots reconcile
 * lazily on next load (see normalizeEntry), but readers don't wait for that:
 * stats/correlations/search resolve labels from these definitions at read
 * time (questionLabelIndex), so renames and deletes show immediately. Only
 * the definitions are persisted — no bulk entry rewrite.
 */
export async function setCategoryQuestions(id: CategoryId, questions: Question[]): Promise<void> {
  getVault().settings.checklists[id] = questions;
  await flush();
  emit();
}

// --- Mutations -------------------------------------------------------------

/** Where a tag can live on an entry; each TagInput draws from one scope. */
export type TagScope = "entry" | "sleep" | "health";

function scopeTags(entry: Entry, scope: TagScope): string[] {
  switch (scope) {
    case "entry": return entry.tags;
    case "sleep": return entry.metrics.sleep.tags;
    case "health": return entry.metrics.health.tags;
  }
}

/** Add any new tags to the saved vocabulary (persisted + exported). */
function rememberTags(v: Vault, tags: string[]): void {
  const seen = new Set(v.tags);
  for (const t of tags) {
    const tag = t.trim();
    if (tag && !seen.has(tag)) {
      seen.add(tag);
      v.tags.push(tag);
    }
  }
  v.tags.sort((a, b) => a.localeCompare(b));
}

/**
 * The user's saved tag vocabulary, for autocomplete, limited to tags used in
 * `scope` — a tag only ever used under Health must not be quick-picked under
 * Sleep. Never-used tags (e.g. imported vocabulary) belong to no scope, so
 * only the general "entry" field offers them. Ordered for quick-pick chips:
 * most-used first (entries using the tag in this scope), ties broken by most
 * recent use, then alphabetical — so never-used imports sort last, stably.
 * The persisted `vault.tags` stays alphabetical; ranking is computed here.
 */
export function knownTags(scope: TagScope = "entry"): string[] {
  if (!vault) return [];
  const uses = new Map<string, number>();
  const lastUsed = new Map<string, string>();
  const usedAnywhere = new Set<string>();
  for (const e of vault.entries) {
    for (const t of entryTags(e)) usedAnywhere.add(t);
    for (const t of new Set(scopeTags(e, scope))) {
      uses.set(t, (uses.get(t) ?? 0) + 1);
      if (e.date > (lastUsed.get(t) ?? "")) lastUsed.set(t, e.date);
    }
  }
  return vault.tags
    .filter((t) => uses.has(t) || (scope === "entry" && !usedAnywhere.has(t)))
    .sort(
      (a, b) =>
        (uses.get(b) ?? 0) - (uses.get(a) ?? 0) ||
        (lastUsed.get(b) ?? "").localeCompare(lastUsed.get(a) ?? "") ||
        a.localeCompare(b),
    );
}

/**
 * Places the user has actually written into an entry's Location, for quick-pick
 * chips. Unlike tags there is no saved vocabulary to draw on: a location is
 * plain free text, so the pool is derived from past entries alone and needs no
 * curated seed — "Home" starts appearing the day after it's first typed, and a
 * place stops being offered once no entry mentions it. Ranked most-used first,
 * ties broken by most recent use, then alphabetical.
 */
export function knownLocations(): string[] {
  if (!vault) return [];
  const uses = new Map<string, number>();
  const lastUsed = new Map<string, string>();
  for (const e of vault.entries) {
    const name = e.location?.name.trim();
    if (!name) continue;
    uses.set(name, (uses.get(name) ?? 0) + 1);
    if (e.date > (lastUsed.get(name) ?? "")) lastUsed.set(name, e.date);
  }
  return [...uses.keys()].sort(
    (a, b) =>
      uses.get(b)! - uses.get(a)! ||
      lastUsed.get(b)!.localeCompare(lastUsed.get(a)!) ||
      a.localeCompare(b),
  );
}

/**
 * Every tag actually attached to at least one entry, across all categories —
 * the pool offered for filtering the journal list by tag. Unlike knownTags(),
 * this ignores never-used vocabulary (imports): a filter chip for a tag with
 * zero matching entries would just be useless clutter. Ranked most-used first,
 * ties alphabetical.
 */
export function usedTags(): string[] {
  if (!vault) return [];
  const uses = new Map<string, number>();
  for (const e of vault.entries) {
    for (const t of entryTags(e)) uses.set(t, (uses.get(t) ?? 0) + 1);
  }
  return [...uses.keys()].sort((a, b) => uses.get(b)! - uses.get(a)! || a.localeCompare(b));
}

/**
 * Drop a tag from the saved vocabulary so it stops being suggested — for
 * never-used imports and accidental tags alike. Entries keep whatever tags
 * they carry; re-saving an entry that still uses the tag re-remembers it.
 */
export async function forgetTag(tag: string): Promise<void> {
  const v = getVault();
  const i = v.tags.indexOf(tag);
  if (i < 0) return;
  v.tags.splice(i, 1);
  await flush();
  emit();
}

/** Curated (built-in) suggestions the user has dismissed for good — see `hideSuggestion`. */
export function getHiddenSuggestions(): string[] {
  return vault?.settings.hiddenSuggestions ?? [];
}

/**
 * Permanently dismiss a curated tag suggestion (e.g. from SLEEP_TAG_SUGGESTIONS)
 * so it stops being offered — distinct from forgetTag, which only affects the
 * user's own vocabulary. Idempotent.
 */
export async function hideSuggestion(tag: string): Promise<void> {
  const v = getVault();
  if (v.settings.hiddenSuggestions.includes(tag)) return;
  v.settings.hiddenSuggestions.push(tag);
  await flush();
  emit();
}

/**
 * Checklist answers and the sleep block describe the *journal day* (the day's
 * habits, last night's sleep), not the moment of writing — mirror them from
 * the saved entry onto every other entry of the same day, so a second entry
 * updates the day's facts instead of forking them. Last write wins; only the
 * per-moment fields (body, scores, tags, location) stay per-entry.
 */
function syncDayFacts(v: Vault, source: Entry): void {
  const cutoff = v.settings.dayCutoff;
  const day = journalDayOf(source, cutoff);
  for (const e of v.entries) {
    if (e.id === source.id || journalDayOf(e, cutoff) !== day) continue;
    e.checklists = structuredClone(source.checklists);
    e.metrics.sleep = structuredClone(source.metrics.sleep);
  }
}

export function upsertEntry(entry: Entry): void {
  const v = getVault();
  entry.updatedAt = new Date().toISOString();
  const i = v.entries.findIndex((e) => e.id === entry.id);
  if (i >= 0) v.entries[i] = entry;
  else v.entries.push(entry);
  syncDayFacts(v, entry);
  rememberTags(v, entryTags(entry));
  schedulePersist();
  emit();
}

export function deleteEntry(id: string): void {
  const v = getVault();
  v.entries = v.entries.filter((e) => e.id !== id);
  schedulePersist();
  emit();
}

/** Toggle encryption. enable=true requires a password; enable=false strips crypto. */
export async function setEncryption(enable: boolean, password?: string): Promise<void> {
  const v = getVault();
  if (enable) {
    if (!password) throw new Error("Password required to enable encryption");
    const salt = newSalt();
    cryptoState = { key: await deriveKey(password, salt), kdf: newKdf(salt) };
    v.settings.encryptionEnabled = true;
  } else {
    cryptoState = null;
    v.settings.encryptionEnabled = false;
    clearSessionPin();
  }
  await persistNow();
  emit();
}

/** Change password while staying encrypted. Caller verifies the old one via unlock. */
export async function changePassword(newPassword: string): Promise<void> {
  getVault();
  const salt = newSalt();
  cryptoState = { key: await deriveKey(newPassword, salt), kdf: newKdf(salt) };
  clearSessionPin();
  await persistNow();
  emit();
}

/** Merge imported entries into the current vault (imported wins on id clash). */
export function importVault(incoming: Vault): { added: number; updated: number } {
  const v = getVault();
  // Normalize the backup to the current schema before merging (mirrors
  // restoreVaultFromImport) — legacy entries would otherwise carry their
  // checklist answers in the old shape, invisible to stats/search until the
  // next unlock re-normalizes the vault.
  ensureShape(incoming);
  // Fold the backup's question definitions in (union by id, ours win) so
  // answers to questions we don't have yet stay visible instead of being
  // treated as deleted.
  for (const { id } of CATEGORIES) {
    const have = new Set(v.settings.checklists[id].map((q) => q.id));
    for (const q of incoming.settings.checklists[id]) {
      if (!have.has(q.id)) v.settings.checklists[id].push(q);
    }
  }
  const byId = new Map(v.entries.map((e) => [e.id, e]));
  let added = 0;
  let updated = 0;
  for (const e of incoming.entries) {
    if (byId.has(e.id)) updated++;
    else added++;
    byId.set(e.id, e);
  }
  v.entries = [...byId.values()];
  // Fold the imported tag vocabulary (and any entry tags) into ours.
  rememberTags(v, [...(incoming.tags ?? []), ...incoming.entries.flatMap(entryTags)]);
  schedulePersist();
  emit();
  return { added, updated };
}

export async function wipeAll(): Promise<void> {
  await clearEnvelope();
  clearSessionPin();
  vault = null;
  cryptoState = null;
  emit();
}

// --- Persistence -----------------------------------------------------------

export async function buildEnvelope(): Promise<Envelope> {
  const v = getVault();
  if (v.settings.encryptionEnabled) {
    if (!cryptoState) throw new Error("Encryption enabled but no key in memory");
    return encryptVault(v, cryptoState.key, cryptoState.kdf);
  }
  return encryptVault(v, null);
}

async function persistNow(): Promise<void> {
  const env = await buildEnvelope();
  await saveEnvelope(env);
}

function schedulePersist(): void {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    saveTimer = null;
    void persistNow();
  }, 400);
}

/** Flush any pending debounced save immediately (e.g. before unload). */
export async function flush(): Promise<void> {
  if (saveTimer) {
    clearTimeout(saveTimer);
    saveTimer = null;
  }
  if (vault) await persistNow();
}

// --- Subscriptions ---------------------------------------------------------

export function subscribe(fn: Listener): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function emit(): void {
  for (const fn of listeners) fn();
}
