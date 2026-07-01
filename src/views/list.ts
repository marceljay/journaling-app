import { el } from "../ui/dom";
import {
  bedIcon,
  boltIcon,
  chartIcon,
  gearIcon,
  heartIcon,
  moodFaceIcon,
  moonIcon,
} from "../ui/icons";
import { getVault } from "../state";
import { searchEntries } from "../search/search";
import { formatDuration, inBedMinutes } from "../lib/sleep";
import type { Entry } from "../models/types";

function parseDay(date: string): Date {
  return new Date(`${date}T00:00`);
}

function cardDate(e: Entry): string {
  const d = parseDay(e.date);
  const day = d.toLocaleDateString(undefined, {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
  return e.time ? `${day} · ${e.time}` : day;
}

function todayAlmanac(): string {
  return new Date()
    .toLocaleDateString(undefined, {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    })
    .toUpperCase();
}

function fmtScore(n: number): string {
  return Number.isInteger(n) ? String(n) : n.toFixed(1);
}

function reading(icon: SVGElement, value: string, title: string, extraClass = ""): HTMLElement {
  return el("span", {
    class: `badge ${extraClass}`.trim(),
    title,
    "aria-label": title,
  }, [icon, el("b", {}, [value])]);
}

function entryCard(e: Entry, onOpen: (e: Entry) => void): HTMLElement {
  const firstLine = e.body.split("\n").find((l) => l.trim()) ?? "—";
  const preview = firstLine.replace(/^#+\s*/, "").slice(0, 120);
  const loc = e.location?.name?.trim();
  const dateline = loc ? `${cardDate(e)}  ·  ⌖ ${loc}` : cardDate(e);

  const m = e.metrics;
  const readings: HTMLElement[] = [
    reading(moodFaceIcon(m.mood), fmtScore(m.mood), `Mood: ${fmtScore(m.mood)}/10`, "mood"),
    reading(boltIcon(), fmtScore(m.energy), `Energy: ${fmtScore(m.energy)}/10`),
    reading(moonIcon(), fmtScore(m.sleep.score), `Sleep: ${fmtScore(m.sleep.score)}/10`),
    reading(heartIcon(), fmtScore(m.health.score), `Health: ${fmtScore(m.health.score)}/10`),
  ];
  const inBed = inBedMinutes(m.sleep.lightsOff, m.sleep.gotUp);
  if (inBed !== null) {
    readings.push(reading(bedIcon(), formatDuration(inBed), `Time in bed: ${formatDuration(inBed)}`));
  }

  return el("button", { class: "entry-card", onclick: () => onOpen(e) }, [
    el("div", { class: "entry-body" }, [
      el("div", { class: "entry-date" }, [dateline]),
      el("div", { class: "entry-preview" }, [preview]),
      el("div", { class: "entry-meta" }, [
        ...readings,
        ...e.tags.slice(0, 4).map((t) => el("span", { class: "tag" }, [`#${t}`])),
      ]),
    ]),
  ]);
}

interface ListHandlers {
  onOpen: (e: Entry) => void;
  onNew: () => void;
  onSettings: () => void;
  onStats: () => void;
}

export function listView({ onOpen, onNew, onSettings, onStats }: ListHandlers): HTMLElement {
  const entries = [...getVault().entries].sort((a, b) =>
    b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt),
  );

  const results = el("div", { class: "entry-list" });
  const renderResults = (q: string) => {
    const filtered = searchEntries(entries, q);
    if (filtered.length === 0) {
      results.replaceChildren(
        el("p", { class: "empty" }, [
          entries.length === 0
            ? "Nothing written yet. Tap + to begin tonight’s entry."
            : "No entries match that search.",
        ]),
      );
    } else {
      results.replaceChildren(...filtered.map((e) => entryCard(e, onOpen)));
    }
  };

  const search = el("input", {
    type: "search",
    class: "search",
    placeholder: "Search entries, tags, notes…",
    oninput: (e: Event) => renderResults((e.target as HTMLInputElement).value),
  });

  renderResults("");

  return el("div", { class: "list" }, [
    el("header", { class: "bar" }, [
      el("div", { class: "masthead" }, [
        el("span", { class: "eyebrow" }, [todayAlmanac()]),
        el("h1", {}, ["Journal"]),
      ]),
      el("div", { class: "header-actions" }, [
        el("button", {
          class: "link icon-btn",
          onclick: onStats,
          "aria-label": "Statistics",
          title: "Statistics",
        }, [chartIcon()]),
        el("button", {
          class: "link icon-btn",
          onclick: onSettings,
          "aria-label": "Settings",
          title: "Settings",
        }, [gearIcon()]),
      ]),
    ]),
    el("div", { class: "toolbar" }, [
      el("button", { class: "primary new-btn", onclick: onNew }, ["+ New entry"]),
      search,
    ]),
    results,
  ]);
}
