import { el } from "../ui/dom";
import { chartIcon, gearIcon } from "../ui/icons";
import { getVault } from "../state";
import { searchEntries } from "../search/search";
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

function reading(glyph: string, value: number): HTMLElement {
  return el("span", { class: "badge" }, [`${glyph} `, el("b", {}, [String(value)])]);
}

function entryCard(e: Entry, onOpen: (e: Entry) => void): HTMLElement {
  const firstLine = e.body.split("\n").find((l) => l.trim()) ?? "—";
  const preview = firstLine.replace(/^#+\s*/, "").slice(0, 120);
  const loc = e.location?.name?.trim();
  const dateline = loc ? `${cardDate(e)}  ·  ⌖ ${loc}` : cardDate(e);
  return el("button", { class: "entry-card", onclick: () => onOpen(e) }, [
    el("div", { class: "entry-body" }, [
      el("div", { class: "entry-date" }, [dateline]),
      el("div", { class: "entry-preview" }, [preview]),
      el("div", { class: "entry-meta" }, [
        reading("☼", e.metrics.mood),
        reading("⚡", e.metrics.energy),
        reading("☾", e.metrics.sleep.score),
        reading("♥", e.metrics.health.score),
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
