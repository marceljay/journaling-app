import {
  CATEGORIES,
  DEFAULT_SLEEP_CHECKLIST,
  VAULT_SCHEMA_VERSION,
  questionsFromLabels,
  type CategoryChecklists,
  type CategoryId,
  type CategoryQuestions,
  type Entry,
  type SleepBlock,
  type TriState,
  type Vault,
} from "../models/types";

/**
 * Dev-only sample vault: 100 deterministic entries (seeded PRNG, stable ids)
 * so the UI, stats and correlations can be exercised without real data. The
 * habit answers *cause* the scores below, so the correlations view shows real
 * signal, not noise. Loaded from the onboarding screen in dev builds only.
 */

const SAMPLE_ENTRY_COUNT = 100;

/** Habits beyond the built-in sleep checklist, to exercise custom questions. */
const CUSTOM_QUESTIONS: Partial<Record<CategoryId, readonly string[]>> = {
  mood: ["Meditated", "Argued with someone"],
  energy: ["Exercised", "Skipped lunch"],
  health: ["Headache", "Drank 2l+ water"],
};

/** mulberry32 — tiny seeded PRNG so the sample is identical on every load. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const TAG_POOL = [
  "work",
  "travel",
  "family",
  "friends",
  "reading",
  "hiking",
  "productive",
  "lazy-day",
  "date-night",
  "sick",
] as const;

const LOCATIONS = ["Home", "Home", "Home", "Home", "Office", "Parents' place", "Hotel", "Berlin"] as const;

const BODY_SNIPPETS = [
  "Quiet day overall. Got through the usual routine without much friction.",
  "Long day at **work** — back-to-back meetings, barely time to think.",
  "Went for a walk in the afternoon. The fresh air helped more than expected.",
  "Cooked a proper dinner for once instead of ordering in.",
  "Caught up with an old friend on the phone. We should do that more often.",
  "Spent the evening reading. *Finally* making progress with the book.",
  "Felt a bit off in the morning but it passed after lunch.",
  "Deep-work day: headphones on, phone away. Got a lot done.",
  "Rainy all day. Stayed in, tidied the flat, did some journaling.",
  "Tried a new café for breakfast. Overpriced but a nice change.",
  "Family visit. Loud, chaotic, lovely.",
  "Couldn't focus today. Too many small interruptions.",
  "Early gym session set the tone — the whole day ran smoother.",
  "Watched a film in the evening and went to bed too late, again.",
  "Nothing special to report. A day like any other.",
] as const;

const DREAM_SNIPPETS = [
  "Something about an endless train station. Vivid but fuzzy on the details.",
  "Dreamt of the old apartment again.",
  "Flying dream — first one in months.",
  "Weird mix of work and school. Woke up mid-sentence.",
] as const;

function clampScore(x: number): number {
  return Math.round(Math.min(10, Math.max(0, x)) * 10) / 10;
}

function hhmm(minutes: number): string {
  const m = ((minutes % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
}

function isoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

/** Answer as tri-state; ~10% of answers are left "unknown" like a real user would. */
function tri(rng: () => number, yes: boolean): TriState {
  return rng() < 0.1 ? "unknown" : yes ? "yes" : "no";
}

export function sampleQuestions(): CategoryQuestions {
  return {
    mood: questionsFromLabels(CUSTOM_QUESTIONS.mood ?? []),
    energy: questionsFromLabels(CUSTOM_QUESTIONS.energy ?? []),
    sleep: questionsFromLabels(DEFAULT_SLEEP_CHECKLIST),
    health: questionsFromLabels(CUSTOM_QUESTIONS.health ?? []),
  };
}

/** Time-of-day slots an entry can be logged in, with a representative hour range. */
const TIME_SLOTS: { lo: number; hi: number }[] = [
  { lo: 7, hi: 10 }, // morning
  { lo: 11, hi: 13 }, // midday
  { lo: 14, hi: 17 }, // afternoon
  { lo: 19, hi: 23 }, // evening
];

/** Time-of-day effects layered onto each moment reading, so the "time of day"
 *  view has a real shape: energy runs high in the morning and dips after lunch;
 *  mood lifts in the evening; health barely moves. */
const energyTod = (h: number): number => (h < 11 ? 1.2 : h < 14 ? 0.2 : h < 18 ? -1.4 : -0.4);
const moodTod = (h: number): number => (h < 11 ? -0.4 : h < 14 ? 0 : h < 18 ? -0.2 : 0.8);
const healthTod = (h: number): number => (h < 11 ? -0.3 : h < 18 ? 0.1 : 0.2);

export function sampleVault(): Vault {
  const rng = mulberry32(20260716);
  const questions = sampleQuestions();
  const entries: Entry[] = [];

  // Walk backwards, skipping ~15% of days. Each logged day gets 1–3 entries at
  // different times of day, so the 24h timeline and per-entry trends have data.
  const day = new Date();
  day.setUTCHours(12, 0, 0, 0);
  let remaining = SAMPLE_ENTRY_COUNT;
  let serial = SAMPLE_ENTRY_COUNT;
  while (remaining > 0) {
    day.setUTCDate(day.getUTCDate() - 1);
    if (rng() < 0.15) continue;

    // --- Day-facts (the causes), shared across the day's entries ---
    const exercised = rng() < 0.45;
    const meditated = rng() < 0.35;
    const argued = rng() < 0.12;
    const skippedLunch = rng() < 0.2;
    const headache = rng() < 0.15;
    const drankWater = rng() < 0.5;
    const caffeineLate = rng() < 0.25; // after 4pm
    const caffeineAfternoon = caffeineLate || rng() < 0.3; // after 1pm ⊇ after 4pm
    const alcohol = rng() < 0.2;
    const screenFree = rng() < 0.4;
    const socialMediaInBed = !screenFree && rng() < 0.5;
    const readBook = rng() < 0.3;
    const ateLate = rng() < 0.3;
    const wokeAtNight = rng() < 0.3;
    const ownBed = rng() < 0.88;
    const bedComfortable = ownBed || rng() < 0.5;
    const stressed = rng() < 0.25;
    const socialEvent = rng() < 0.3;

    const noise = () => (rng() - 0.5) * 2; // ±1
    const sleepScore = clampScore(
      6.8 +
        (caffeineLate ? -1.8 : 0) +
        (caffeineAfternoon && !caffeineLate ? -0.5 : 0) +
        (alcohol ? -1.5 : 0) +
        (screenFree ? 1.0 : 0) +
        (socialMediaInBed ? -0.8 : 0) +
        (readBook ? 0.5 : 0) +
        (ateLate ? -0.4 : 0) +
        (wokeAtNight ? -1.6 : 0) +
        (ownBed ? 0.4 : -0.4) +
        (bedComfortable ? 0.2 : -0.6) +
        (stressed ? -1.2 : 0) +
        noise(),
    );

    // Day-level base for each moment reading; a per-entry time-of-day term and
    // noise are added below so the same day's entries differ by when they were.
    const moodBase =
      6.0 +
      (meditated ? 1.1 : 0) +
      (argued ? -1.8 : 0) +
      (socialEvent ? 0.9 : 0) +
      (exercised ? 0.7 : 0) +
      (stressed ? -1.0 : 0) +
      (headache ? -0.8 : 0) +
      0.3 * (sleepScore - 6.8);
    const energyBase =
      5.8 + (exercised ? 1.4 : 0) + (skippedLunch ? -0.8 : 0) + (alcohol ? -0.6 : 0) + 0.4 * (sleepScore - 6.8);
    const healthBase = 7.2 + (headache ? -2.4 : 0) + (drankWater ? 0.5 : 0) + (exercised ? 0.4 : 0) + (alcohol ? -0.7 : 0);

    const date = isoDate(day);

    // --- Checklist answers + sleep block: day-facts, mirrored across entries ---
    const answers: Record<string, boolean> = {
      meditated,
      "argued-with-someone": argued,
      exercised,
      "skipped-lunch": skippedLunch,
      headache,
      "drank-2l-water": drankWater,
      "read-a-book": readBook,
      "social-media-in-bed": socialMediaInBed,
      "screen-free-before-bed": screenFree,
      "caffeine-after-4pm": caffeineLate,
      "caffeine-after-1pm": caffeineAfternoon,
      "drank-alcohol": alcohol,
      "ate-food-close-to-bedtime": ateLate,
      "woke-during-the-night": wokeAtNight,
      "slept-in-own-bed": ownBed,
      "bed-was-comfortable": bedComfortable,
      "stress-worries-anxiety-before-bed-time": stressed,
      "social-event-or-time-with-friends": socialEvent,
    };
    const checklists = Object.fromEntries(
      CATEGORIES.map(({ id }) => [
        id,
        questions[id].map((q) => ({ id: q.id, label: q.label, state: tri(rng, answers[q.id] ?? false) })),
      ]),
    ) as CategoryChecklists;

    const lightsOff = 22 * 60 + 30 + Math.floor(rng() * 150) + (alcohol ? 40 : 0); // ~22:30–01:40
    const gotUp = 6 * 60 + 30 + Math.floor(rng() * 150) + (wokeAtNight ? 20 : 0); // ~06:30–09:20
    const sleepBlock: SleepBlock = {
      score: rng() < 0.07 ? null : sleepScore,
      tags: wokeAtNight && rng() < 0.5 ? ["restless"] : [],
      note: "",
      lightsOff: hhmm(lightsOff),
      gotUp: hhmm(gotUp),
      dreams: rng() < 0.15 ? DREAM_SNIPPETS[Math.floor(rng() * DREAM_SNIPPETS.length)] : "",
      naps:
        rng() < 0.12
          ? [
              {
                id: `sample-nap-${date}`,
                date,
                time: hhmm(13 * 60 + Math.floor(rng() * 180)),
                minutes: 15 + Math.floor(rng() * 60),
                fellAsleep: rng() < 0.7 ? "yes" : rng() < 0.5 ? "almost" : "no",
              },
            ]
          : [],
    };

    // --- How many entries today, and in which time slots (ordered) ---
    const roll = rng();
    const count = Math.min(roll < 0.5 ? 1 : roll < 0.85 ? 2 : 3, remaining);
    const slots = [...TIME_SLOTS.keys()]
      .sort(() => rng() - 0.5)
      .slice(0, count)
      .sort((a, b) => a - b);

    for (const si of slots) {
      const slot = TIME_SLOTS[si];
      const hour = slot.lo + Math.floor(rng() * (slot.hi - slot.lo + 1));
      const time = hhmm(hour * 60 + Math.floor(rng() * 60));
      const createdAt = new Date(`${date}T${time}:00Z`).toISOString();
      const mood = clampScore(moodBase + moodTod(hour) + noise());
      const energy = clampScore(energyBase + energyTod(hour) + noise());
      const health = clampScore(healthBase + healthTod(hour) + noise());
      const tags = TAG_POOL.filter(() => rng() < 0.15).slice(0, 3);
      if (socialEvent && !tags.includes("friends") && rng() < 0.5) tags.push("friends");

      entries.push({
        id: `sample-${String(serial).padStart(4, "0")}`,
        date,
        time,
        createdAt,
        updatedAt: createdAt,
        body: BODY_SNIPPETS[Math.floor(rng() * BODY_SNIPPETS.length)],
        tags,
        location: { name: LOCATIONS[Math.floor(rng() * LOCATIONS.length)] },
        metrics: {
          // ~7% of scores unrated, like a slider that never got touched.
          mood: rng() < 0.07 ? null : mood,
          energy: rng() < 0.07 ? null : energy,
          sleep: structuredClone(sleepBlock), // day-fact, mirrored across the day
          health: { score: rng() < 0.07 ? null : health, tags: [], note: "" },
        },
        checklists: structuredClone(checklists),
      });
      serial -= 1;
      remaining -= 1;
    }
  }
  entries.sort((a, b) => a.createdAt.localeCompare(b.createdAt)); // oldest first

  return {
    schemaVersion: VAULT_SCHEMA_VERSION,
    settings: {
      name: "Sample Journal",
      encryptionEnabled: false,
      autosave: true,
      use24Hour: true,
      timezone: "auto",
      dateLocale: "en-GB",
      dayCutoff: "02:00",
      hiddenSuggestions: [],
      hiddenLocations: [],
      sickThreshold: 9,
      checklists: questions,
    },
    entries,
    tags: [...TAG_POOL],
  };
}
