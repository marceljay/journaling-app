import { DEFAULT_QUESTION_LABELS } from "./default-questions";

export interface MetricBlock {
  /** 0–10 score, decimals allowed; null = not rated (slider never touched). */
  score: number | null;
  tags: string[];
  note: string;
}

/** "unknown" means unanswered/ignore — excluded from any statistics. */
export type TriState = "yes" | "no" | "unknown";

/**
 * A question definition: a stable `id` plus its display `label`. The id is the
 * key answers are stored against, so renaming (changing `label`) never loses
 * history. Ids are assigned once and never change.
 */
export interface Question {
  id: string;
  label: string;
  /** When true, a "yes" answer reveals a tag-style list to name specifics
   *  (e.g. "Took medication?" → which ones). Absent/false = plain yes/no. */
  specify?: boolean;
}

export interface ChecklistItem {
  /** The defining question's stable id (see Question). */
  id: string;
  label: string;
  state: TriState;
  /** Mirrors the question's `specify` flag, resolved at reconcile time so the
   *  entry UI can render the details list without the question set in hand. */
  specify?: boolean;
  /** Free-text specifics for a "yes" answer (see Question.specify). Kept even
   *  when the answer isn't "yes" so toggling back doesn't lose the list. */
  items?: string[];
}

/**
 * The fixed metric categories. Each can carry its own user-defined set of
 * yes/no questions (see VaultSettings.checklists). The four categories
 * themselves are not user-editable; only their question sets are.
 */
export const CATEGORIES = [
  { id: "mood", label: "Mood" },
  { id: "energy", label: "Energy" },
  { id: "sleep", label: "Sleep" },
  { id: "health", label: "Health" },
] as const;

export type CategoryId = (typeof CATEGORIES)[number]["id"];

/** Question definitions per category, the user-editable source of truth. */
export type CategoryQuestions = Record<CategoryId, Question[]>;

/**
 * Per-category id -> current label lookup. Aggregators (stats, correlations,
 * search) resolve labels through this at read time, so a rename in Settings
 * shows everywhere immediately and a deleted question disappears — entries
 * keep their stored answers untouched (the soft-delete contract).
 */
export function questionLabelIndex(questions: CategoryQuestions): Record<CategoryId, Map<string, string>> {
  return Object.fromEntries(
    CATEGORIES.map(({ id }) => [id, new Map((questions[id] ?? []).map((q) => [q.id, q.label]))]),
  ) as Record<CategoryId, Map<string, string>>;
}

/** Answered checklist per category, stored on each entry. */
export type CategoryChecklists = Record<CategoryId, ChecklistItem[]>;

/** Whether a nap attempt actually became sleep. */
export type NapSleepState = "yes" | "almost" | "no";

/** A daytime nap (or attempt), logged under the Sleep block. */
export interface Nap {
  id: string;
  /** "YYYY-MM-DD" the nap was taken — the entry's own day or the day before. */
  date: string;
  /** HH:MM start time, "" when unset. */
  time: string;
  /** Length in minutes; null when unset. */
  minutes: number | null;
  fellAsleep: NapSleepState;
}

export function newNap(date: string): Nap {
  return { id: crypto.randomUUID(), date, time: "", minutes: null, fellAsleep: "yes" };
}

/** Sleep adds time-of-day fields and a dream note on top of the base metric. */
export interface SleepBlock extends MetricBlock {
  /** HH:MM the light went off. */
  lightsOff: string;
  /** HH:MM of getting up. */
  gotUp: string;
  /** Free-text recollection of dreams. */
  dreams: string;
  /** Daytime naps (today or the day before). */
  naps: Nap[];
}

export interface LocationBlock {
  name: string;
}

/**
 * Shipped sleep questions. Authored in `default-questions.md` and parsed at
 * build time — edit that file, not this constant, to change what ships.
 */
export const DEFAULT_SLEEP_CHECKLIST: readonly string[] = DEFAULT_QUESTION_LABELS.sleep;

/** Quick-pick tags offered under the Sleep tag field. */
export const SLEEP_TAG_SUGGESTIONS: readonly string[] = [
  "restless",
  "woke early",
  "slept through",
  "insomnia",
];

/** A short, human-readable slug for a question id (shown in Settings). */
export function slugify(label: string): string {
  return (
    label
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 40) || "question"
  );
}

/** A slug-based id for `label`, uniquified against ids already in `taken`. */
export function makeQuestionId(label: string, taken: Iterable<string> = []): string {
  const seen = new Set(taken);
  const base = slugify(label);
  let id = base;
  let n = 2;
  while (seen.has(id)) id = `${base}-${n++}`;
  return id;
}

/** Turn a plain list of labels into questions with stable, unique slug ids. */
export function questionsFromLabels(labels: readonly string[]): Question[] {
  const taken = new Set<string>();
  return labels.map((label) => {
    const id = makeQuestionId(label, taken);
    taken.add(id);
    return { id, label };
  });
}

/**
 * The built-in question sets, seeded into new vaults and offered as "restore
 * defaults". Derived from `default-questions.md`: any category with at least
 * one shipped question appears here (today only Sleep).
 */
export const DEFAULT_QUESTIONS: Readonly<Partial<Record<CategoryId, readonly Question[]>>> =
  Object.fromEntries(
    CATEGORIES.map(({ id }) => [id, questionsFromLabels(DEFAULT_QUESTION_LABELS[id])] as const).filter(
      ([, questions]) => questions.length > 0,
    ),
  );

/** A fresh, fully-populated set of question definitions for a new vault. */
export function defaultCategoryQuestions(): CategoryQuestions {
  return Object.fromEntries(
    CATEGORIES.map(({ id }) => [id, (DEFAULT_QUESTIONS[id] ?? []).map((q) => ({ ...q }))]),
  ) as CategoryQuestions;
}

/** Empty answers for every category, used to seed a brand-new entry. */
function emptyCategoryChecklists(): CategoryChecklists {
  return { mood: [], energy: [], sleep: [], health: [] };
}

/** Legacy per-item shapes an entry's checklist may have been stored with. */
type StoredChecklistItem = {
  /** Absent on pre-id data; matched by label instead (see reconcileChecklist). */
  id?: string;
  label: string;
  state?: TriState;
  checked?: boolean;
  /** Specifics for a "yes" answer, carried across reconcile like `state`. */
  items?: string[];
};

/**
 * Project a stored checklist onto a CURRENT question set. Answers with a stable
 * **id** are matched by id, so a renamed question keeps its history. Answers
 * with no id (pre-id data and freshly-imported answers) fall back to a **label**
 * match — a one-time bridge that binds them to a question and gives them an id.
 * An id'd answer never leaks onto a different question by label. Rebuilds the
 * list in the question set's order with each question's current label: keeps
 * matched answers, adds new questions as "unknown", and drops answers whose
 * question no longer exists.
 *
 * Note: because ids are deterministic slugs of the label (see makeQuestionId),
 * deleting a question and re-adding it under the same label reproduces the same
 * id, so such an answer is recovered too; only a genuine rename relies on the
 * persisted id.
 */
export function reconcileChecklist(
  existing: StoredChecklistItem[] | undefined,
  questions: readonly Question[],
): ChecklistItem[] {
  const byId = new Map<string, StoredChecklistItem>();
  const byLabel = new Map<string, StoredChecklistItem>();
  for (const it of existing ?? []) {
    if (it.id) byId.set(it.id, it);
    else byLabel.set(it.label, it);
  }
  const stateOf = (it: StoredChecklistItem | undefined): TriState =>
    it?.state ?? (it?.checked === true ? "yes" : it?.checked === false ? "no" : "unknown");
  return questions.map(({ id, label, specify }) => {
    const src = byId.get(id) ?? byLabel.get(label);
    const item: ChecklistItem = { id, label, state: stateOf(src) };
    if (specify) item.items = src?.items ? [...src.items] : [];
    if (specify) item.specify = true;
    return item;
  });
}

export interface Entry {
  id: string;
  /** Journal day, YYYY-MM-DD. */
  date: string;
  /** Time of day, HH:MM (local). */
  time: string;
  createdAt: string;
  updatedAt: string;
  /** Markdown body. */
  body: string;
  tags: string[];
  location: LocationBlock;
  metrics: {
    /** 0–10, or null = not rated (see MetricBlock.score). */
    mood: number | null;
    energy: number | null;
    sleep: SleepBlock;
    health: MetricBlock;
  };
  /** Answers to the per-category yes/no questions, keyed by category. */
  checklists: CategoryChecklists;
}

/** Default sick-day threshold: Health below 9 of 10, i.e. 90%. */
export const DEFAULT_SICK_THRESHOLD = 9;

export interface VaultSettings {
  /** User-chosen journal name; "" means unnamed (UI shows "Journal"). Also
   *  stamped in plaintext on the envelope so the lock screen and import
   *  prompts can show which journal they're about — don't put secrets in it. */
  name: string;
  encryptionEnabled: boolean;
  /** Persist edits as you type. When false, the editor shows a Save button. */
  autosave: boolean;
  /** 24-hour ("14:30") vs 12-hour ("2:30 PM") time display. */
  use24Hour: boolean;
  /** IANA timezone name (e.g. "Europe/Berlin"), or "auto" to follow the device's current timezone. */
  timezone: string;
  /** BCP-47 locale for date display/entry order. "en-GB" => DD/MM/YYYY (European, default), "en-US" => MM/DD/YYYY. */
  dateLocale: string;
  /**
   * "HH:MM" the new journal day starts. A new entry created before this time
   * is dated the previous day — a 00:30 write-up still counts for the day it
   * describes. entry.date is the *journal day*; createdAt keeps the real time.
   */
  dayCutoff: string;
  /** User-defined yes/no questions per category. Labels only; answers live on entries. */
  checklists: CategoryQuestions;
  /** Tags dismissed from the quick-pick rows, curated built-ins (e.g. from
   *  SLEEP_TAG_SUGGESTIONS) and tags drawn from the user's own entries alike.
   *  Both pools are derived, so a dismissal has to be recorded to stick.
   *  Entries keep whatever tags they carry -- this only suppresses the
   *  suggestion, and using the tag again offers it once more. */
  hiddenSuggestions: string[];
  /** Places dismissed from the Location dropdown. Kept separate from
   *  `hiddenSuggestions` so dismissing the place "Berlin" never hides a tag of
   *  the same name. Entries keep whatever location they carry -- this only
   *  suppresses the suggestion, and re-typing the place offers it again. */
  hiddenLocations: string[];
  /** A journal day whose average Health score is below this (0–10 scale,
   *  set in Settings as a percentage) counts as a sick day in Stats. */
  sickThreshold: number;
}

/**
 * Version of the vault payload schema (the shapes in this file). Bump when a
 * change can't be absorbed by the lazy upgrades in ensureShape/normalizeEntry.
 * Mirrored in plaintext on the envelope so a version conflict is debuggable
 * without decrypting the file.
 */
export const VAULT_SCHEMA_VERSION = 1;

export interface Vault {
  schemaVersion: number;
  settings: VaultSettings;
  entries: Entry[];
  /**
   * Legacy tag vocabulary. Quick-picks are derived from the entries instead
   * (see `knownTags`) — an append-only vocabulary kept suggesting tags that
   * had been typed once and deleted, and re-grew after every dismissal. Still
   * read and round-tripped on import/export so exchanging files with older
   * builds stays lossless; nothing in the app reads it for suggestions.
   */
  tags: string[];
}

/**
 * Stored-at-rest and exported wire format. The IndexedDB record and the export
 * file share this exact shape, so export is "write the stored blob to a file".
 */
export interface Envelope {
  format: "journal-vault";
  /** Envelope (wrapper/crypto) format version — not the payload schema. */
  version: 1;
  /** The payload vault's schemaVersion, mirrored in plaintext so version
   *  conflicts can be diagnosed without decrypting. */
  schemaVersion: number;
  /** Journal name, in plaintext by design: shown on the lock screen and in
   *  import prompts before the payload can be decrypted. */
  name?: string;
  encrypted: boolean;
  /** Self-describing KDF params — decrypt reads these, so the format stays
   *  agile. New envelopes are always Argon2id; PBKDF2 is the legacy read path
   *  (pre-release vaults/exports), upgraded in place on password unlock. */
  kdf?:
    | {
        name: "PBKDF2";
        hash: "SHA-256";
        iterations: number;
        salt: string; // base64
      }
    | {
        name: "Argon2id";
        /** Memory cost in KiB (Argon2 "m"). */
        memoryKiB: number;
        /** Time cost / passes over memory (Argon2 "t"). */
        passes: number;
        /** Lanes (Argon2 "p"). */
        parallelism: number;
        salt: string; // base64
      };
  cipher?: {
    name: "AES-GCM";
    iv: string; // base64
  };
  /** base64 ciphertext when encrypted; JSON string when plaintext. */
  payload: string;
}

export type EnvelopeKdf = NonNullable<Envelope["kdf"]>;

export function emptyVault(): Vault {
  return {
    schemaVersion: VAULT_SCHEMA_VERSION,
    settings: {
      name: "",
      encryptionEnabled: true,
      autosave: true,
      use24Hour: true,
      timezone: "auto",
      dateLocale: "en-GB",
      dayCutoff: "02:00",
      checklists: defaultCategoryQuestions(),
      hiddenSuggestions: [],
      hiddenLocations: [],
      sickThreshold: DEFAULT_SICK_THRESHOLD,
    },
    entries: [],
    tags: [],
  };
}

function localTime(d: Date): string {
  return d.toTimeString().slice(0, 5); // HH:MM
}

export function newEntry(
  date: string,
  time: string = localTime(new Date()),
  questions: CategoryQuestions = defaultCategoryQuestions(),
): Entry {
  const now = new Date().toISOString();
  const checklists = emptyCategoryChecklists();
  for (const { id } of CATEGORIES) {
    checklists[id] = reconcileChecklist([], questions[id] ?? []);
  }
  return {
    id: crypto.randomUUID(),
    date,
    time,
    createdAt: now,
    updatedAt: now,
    body: "",
    tags: [],
    location: { name: "" },
    metrics: {
      // null = not rated; a score is only recorded once the user touches a slider.
      mood: null,
      energy: null,
      sleep: {
        score: null,
        tags: [],
        note: "",
        lightsOff: "",
        gotUp: "",
        dreams: "",
        naps: [],
      },
      health: { score: null, tags: [], note: "" },
    },
    checklists,
  };
}

/** Every tag on an entry, across the general field and both metric blocks. */
export function entryTags(entry: Entry): string[] {
  return [
    ...entry.tags,
    ...entry.metrics.sleep.tags,
    ...entry.metrics.health.tags,
  ];
}

/**
 * Bring an entry loaded from storage up to the current schema: backfill fields
 * added in later versions and reconcile each category's checklist answers to
 * the current question set. Mutates and returns the entry. Idempotent, so it's
 * safe to run on every load.
 *
 * `questions` is the vault's current per-category question definitions; answers
 * are projected onto it so renamed/removed/added questions stay in sync.
 */
export function normalizeEntry(
  e: Entry,
  questions: CategoryQuestions = defaultCategoryQuestions(),
): Entry {
  if (!e.time) e.time = "00:00";
  if (!e.location) e.location = { name: "" };
  // Scores may be absent on malformed/legacy data; absent means "not rated".
  if (e.metrics.mood === undefined) e.metrics.mood = null;
  if (e.metrics.energy === undefined) e.metrics.energy = null;
  if (e.metrics.sleep.score === undefined) e.metrics.sleep.score = null;
  if (e.metrics.health.score === undefined) e.metrics.health.score = null;
  // location tags were dropped from the schema; strip any left in stored data.
  delete (e.location as { tags?: string[] }).tags;
  const sleep = e.metrics.sleep as SleepBlock & {
    checklist?: StoredChecklistItem[];
  };
  if (sleep.lightsOff === undefined) sleep.lightsOff = "";
  if (sleep.gotUp === undefined) sleep.gotUp = "";
  if (sleep.dreams === undefined) sleep.dreams = "";
  if (!Array.isArray(sleep.naps)) sleep.naps = [];

  // Migrate the legacy single Sleep checklist (metrics.sleep.checklist) into the
  // generic per-category store, then drop it. Existing answers win over any that
  // may already sit in the new location.
  const stored: Partial<CategoryChecklists> = e.checklists ?? {};
  if (sleep.checklist && (stored.sleep === undefined || stored.sleep.length === 0)) {
    stored.sleep = sleep.checklist as ChecklistItem[];
  }
  delete sleep.checklist;

  const checklists = emptyCategoryChecklists();
  for (const { id } of CATEGORIES) {
    checklists[id] = reconcileChecklist(stored[id], questions[id] ?? []);
  }
  e.checklists = checklists;
  return e;
}
