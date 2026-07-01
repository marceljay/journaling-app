import { el } from "../ui/dom";
import {
  bedIcon,
  boltIcon,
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
}

const ymOf = (e: Entry): string => e.date.slice(0, 7); // YYYY-MM

function monthAbbr(ym: string): string {
  return new Date(`${ym}-01T00:00`).toLocaleDateString(undefined, { month: "short" });
}

interface Marker {
  ym: string;
  year: string;
  month: string;
}

/** One marker per month that has entries, newest first (matching list order). */
function timelineMarkers(entries: Entry[]): Marker[] {
  const markers: Marker[] = [];
  let lastYm = "";
  for (const e of entries) {
    const ym = ymOf(e);
    if (ym !== lastYm) {
      markers.push({ ym, year: ym.slice(0, 4), month: monthAbbr(ym) });
      lastYm = ym;
    }
  }
  return markers;
}

function scrollToYm(ym: string): void {
  document.getElementById(`ym-${ym}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
}

function monthYearLabel(ym: string): string {
  return new Date(`${ym}-01T00:00`).toLocaleDateString(undefined, { month: "long", year: "numeric" });
}

/** A divider header between month groups (also the scrubber's scroll anchor). */
function groupHeader(ym: string, yearStart: boolean): HTMLElement {
  return el("div", {
    class: yearStart ? "entry-group year-start" : "entry-group",
    id: `ym-${ym}`,
  }, [el("span", {}, [monthYearLabel(ym)])]);
}

/** Vertical draggable rail: months grouped under year headers, divided by year. */
function timelineScrubber(markers: Marker[]): HTMLElement {
  const rail = el("div", { class: "scrubber", role: "slider", "aria-label": "Jump to date" });

  // Group consecutive markers by year.
  const groups: { year: string; months: Marker[] }[] = [];
  for (const mk of markers) {
    if (groups.length === 0 || groups[groups.length - 1].year !== mk.year) {
      groups.push({ year: mk.year, months: [] });
    }
    groups[groups.length - 1].months.push(mk);
  }

  const tick = (cls: string, ym: string, label: string, title: string) =>
    el("button", { class: cls, "data-ym": ym, title, tabindex: -1, onclick: () => scrollToYm(ym) }, [label]);

  rail.append(
    ...groups.map((g) =>
      el("div", { class: "scrub-group" }, [
        tick("scrub-tick year", g.months[0].ym, g.year, g.year),
        ...g.months.map((mk) => tick("scrub-tick", mk.ym, mk.month, `${mk.month} ${mk.year}`)),
      ]),
    ),
  );

  // Drag: snap to whichever tick is vertically nearest the pointer.
  const ticks = () => Array.from(rail.querySelectorAll<HTMLElement>("[data-ym]"));
  let dragging = false;
  const pickAt = (clientY: number) => {
    let best: HTMLElement | null = null;
    let bestDist = Infinity;
    for (const t of ticks()) {
      const r = t.getBoundingClientRect();
      const d = Math.abs(r.top + r.height / 2 - clientY);
      if (d < bestDist) { bestDist = d; best = t; }
    }
    const ym = best?.dataset.ym;
    if (ym) scrollToYm(ym);
  };
  rail.addEventListener("pointerdown", (e) => {
    dragging = true;
    rail.setPointerCapture(e.pointerId);
    pickAt(e.clientY);
  });
  rail.addEventListener("pointermove", (e) => { if (dragging) pickAt(e.clientY); });
  rail.addEventListener("pointerup", () => { dragging = false; });
  return rail;
}

export function listView({ onOpen, onNew }: ListHandlers): HTMLElement {
  const entries = [...getVault().entries].sort((a, b) =>
    b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt),
  );

  const markers = timelineMarkers(entries);
  const scrubber = timelineScrubber(markers);

  const results = el("div", { class: "entry-list" });
  const renderResults = (q: string) => {
    const filtered = searchEntries(entries, q);
    const searching = q.trim() !== "";
    if (filtered.length === 0) {
      results.replaceChildren(
        el("p", { class: "empty" }, [
          entries.length === 0
            ? "Nothing written yet. Tap + to begin tonight’s entry."
            : "No entries match that search.",
        ]),
      );
      scrubber.style.display = "none";
      return;
    }
    if (searching) {
      results.replaceChildren(...filtered.map((e) => entryCard(e, onOpen)));
      scrubber.style.display = "none";
      return;
    }
    // Interleave month/year group headers between the cards. The header also
    // carries the scrubber's scroll anchor for that month.
    const nodes: Node[] = [];
    let lastYm = "";
    let lastYear = "";
    for (const e of filtered) {
      const ym = ymOf(e);
      if (ym !== lastYm) {
        const year = ym.slice(0, 4);
        nodes.push(groupHeader(ym, year !== lastYear));
        lastYm = ym;
        lastYear = year;
      }
      nodes.push(entryCard(e, onOpen));
    }
    results.replaceChildren(...nodes);
    scrubber.style.display = markers.length >= 2 ? "" : "none";
  };

  const search = el("input", {
    type: "search",
    class: "search",
    placeholder: "Search entries, tags, notes…",
    oninput: (e: Event) => renderResults((e.target as HTMLInputElement).value),
  });

  renderResults("");

  return el("div", { class: "list" }, [
    el("div", { class: "list-eyebrow eyebrow" }, [todayAlmanac()]),
    el("div", { class: "toolbar" }, [
      el("button", { class: "primary new-btn", onclick: onNew }, ["+ New entry"]),
      search,
    ]),
    results,
    scrubber,
  ]);
}
