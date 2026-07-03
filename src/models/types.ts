export interface MetricBlock {
  /** 0–10 score, decimals allowed. */
  score: number;
  tags: string[];
  note: string;
}

/** "unknown" means unanswered/ignore — excluded from any statistics. */
export type TriState = "yes" | "no" | "unknown";

export interface ChecklistItem {
  label: string;
  state: TriState;
}

/** Sleep adds yes/no questions about last night on top of the base metric. */
export interface SleepBlock extends MetricBlock {
  checklist: ChecklistItem[];
  /** HH:MM the light went off. */
  lightsOff: string;
  /** HH:MM of getting up. */
  gotUp: string;
  /** Free-text recollection of dreams. */
  dreams: string;
}

export interface LocationBlock {
  name: string;
}

export const DEFAULT_SLEEP_CHECKLIST: readonly string[] = [
  "Read a book",
  "Social media in bed",
  "Screen-free before bed",
  "Caffeine after 4pm",
  "Caffeine after 1pm",
  "Drank Alcohol",
  "Ate food close to bedtime",
  "Woke during the night",
  "Slept in own bed",
  "Bed was comfortable",
  "Stress/Worries/Anxiety before bed time",
  "Social event or time with friends",
];

/** Quick-pick tags offered under the Sleep tag field. */
export const SLEEP_TAG_SUGGESTIONS: readonly string[] = [
  "restless",
  "woke early",
  "slept through",
  "insomnia",
];

export function defaultSleepChecklist(): ChecklistItem[] {
  return DEFAULT_SLEEP_CHECKLIST.map((label) => ({ label, state: "unknown" }));
}

/** Legacy per-item shapes an entry's checklist may have been stored with. */
type StoredChecklistItem = {
  label: string;
  state?: TriState;
  checked?: boolean;
};

/**
 * Project a stored checklist onto the CURRENT default question set: keep
 * answers by label, drop questions no longer in the defaults, add missing ones
 * as "unknown", in default order. This is what keeps entries in sync with
 * DEFAULT_SLEEP_CHECKLIST rather than accumulating stale questions.
 */
export function reconcileSleepChecklist(
  existing: StoredChecklistItem[] | undefined,
): ChecklistItem[] {
  const byLabel = new Map<string, TriState>();
  for (const it of existing ?? []) {
    const state: TriState =
      it.state ??
      (it.checked === true ? "yes" : it.checked === false ? "no" : "unknown");
    byLabel.set(it.label, state);
  }
  return DEFAULT_SLEEP_CHECKLIST.map((label) => ({
    label,
    state: byLabel.get(label) ?? "unknown",
  }));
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
    mood: number;
    energy: number;
    sleep: SleepBlock;
    health: MetricBlock;
  };
}

export interface VaultSettings {
  encryptionEnabled: boolean;
  /** Persist edits as you type. When false, the editor shows a Save button. */
  autosave: boolean;
  /** 24-hour ("14:30") vs 12-hour ("2:30 PM") time display. */
  use24Hour: boolean;
  /** IANA timezone name (e.g. "Europe/Berlin"), or "auto" to follow the device's current timezone. */
  timezone: string;
  /** BCP-47 locale for date display/entry order. "en-GB" => DD/MM/YYYY (European, default), "en-US" => MM/DD/YYYY. */
  dateLocale: string;
}

export interface Vault {
  schemaVersion: 1;
  settings: VaultSettings;
  entries: Entry[];
  /** Saved tag vocabulary the user has built, for reuse/autocomplete. */
  tags: string[];
}

/**
 * Stored-at-rest and exported wire format. The IndexedDB record and the export
 * file share this exact shape, so export is "write the stored blob to a file".
 */
export interface Envelope {
  format: "journal-vault";
  version: 1;
  encrypted: boolean;
  kdf?: {
    name: "PBKDF2";
    hash: "SHA-256";
    iterations: number;
    salt: string; // base64
  };
  cipher?: {
    name: "AES-GCM";
    iv: string; // base64
  };
  /** base64 ciphertext when encrypted; JSON string when plaintext. */
  payload: string;
}

export function emptyVault(): Vault {
  return {
    schemaVersion: 1,
    settings: { encryptionEnabled: true, autosave: true, use24Hour: true, timezone: "auto", dateLocale: "en-GB" },
    entries: [],
    tags: [],
  };
}

function localTime(d: Date): string {
  return d.toTimeString().slice(0, 5); // HH:MM
}

export function newEntry(date: string, time: string = localTime(new Date())): Entry {
  const now = new Date().toISOString();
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
      mood: 5,
      energy: 5,
      sleep: {
        score: 5,
        tags: [],
        note: "",
        checklist: defaultSleepChecklist(),
        lightsOff: "",
        gotUp: "",
        dreams: "",
      },
      health: { score: 5, tags: [], note: "" },
    },
  };
}

/**
 * Bring an entry loaded from storage up to the current schema: backfill fields
 * added in later versions and reconcile its sleep checklist to the current
 * question set. Mutates and returns the entry. Idempotent, so it's safe to run
 * on every load.
 */
export function normalizeEntry(e: Entry): Entry {
  if (!e.time) e.time = "00:00";
  if (!e.location) e.location = { name: "" };
  // location tags were dropped from the schema; strip any left in stored data.
  delete (e.location as { tags?: string[] }).tags;
  const sleep = e.metrics.sleep as SleepBlock & {
    checklist?: StoredChecklistItem[];
  };
  if (sleep.lightsOff === undefined) sleep.lightsOff = "";
  if (sleep.gotUp === undefined) sleep.gotUp = "";
  if (sleep.dreams === undefined) sleep.dreams = "";
  sleep.checklist = reconcileSleepChecklist(sleep.checklist);
  return e;
}
