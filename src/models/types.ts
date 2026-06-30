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
  tags: string[];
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
];

/** Quick-pick tags offered under the Sleep tag field. */
export const SLEEP_TAG_SUGGESTIONS: readonly string[] = [
  "restless",
  "woke early",
  "slept through",
  "insomnia",
];

/** Quick-pick tags offered under the Location tag field. */
export const LOCATION_TAG_SUGGESTIONS: readonly string[] = ["home", "travelling"];

export function defaultSleepChecklist(): ChecklistItem[] {
  return DEFAULT_SLEEP_CHECKLIST.map((label) => ({ label, state: "unknown" }));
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
    settings: { encryptionEnabled: true },
    entries: [],
    tags: [],
  };
}

function localTime(d: Date): string {
  return d.toTimeString().slice(0, 5); // HH:MM
}

export function newEntry(date: string): Entry {
  const d = new Date();
  const now = d.toISOString();
  return {
    id: crypto.randomUUID(),
    date,
    time: localTime(d),
    createdAt: now,
    updatedAt: now,
    body: "",
    tags: [],
    location: { name: "", tags: [] },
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
