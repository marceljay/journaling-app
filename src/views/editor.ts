import { el } from "../ui/dom";
import { checklist, slider, tagInput } from "./components";
import { renderMarkdown } from "../ui/markdown";
import { deleteEntry, knownTags, upsertEntry } from "../state";
import { inBedMinutes, formatDuration } from "../lib/sleep";
import {
  DEFAULT_SLEEP_CHECKLIST,
  defaultSleepChecklist,
  LOCATION_TAG_SUGGESTIONS,
  newEntry,
  SLEEP_TAG_SUGGESTIONS,
  type Entry,
  type MetricBlock,
  type SleepBlock,
} from "../models/types";

interface MetricBlockOpts {
  extra?: Node[];
  tagSuggestions?: readonly string[];
  tagPlaceholder?: string;
  known?: readonly string[];
}

function metricBlock(title: string, block: MetricBlock, opts: MetricBlockOpts = {}): HTMLElement {
  const fallback = title === "Sleep" ? "restless, nap" : "headache, workout";
  return el("fieldset", { class: "metric-block" }, [
    el("legend", {}, [title]),
    slider(`${title} score`, block.score, (v) => { block.score = v; }),
    ...(opts.extra ?? []),
    el("label", { class: "field-label" }, ["Tags"]),
    tagInput(block.tags, opts.tagPlaceholder ?? `e.g. ${fallback}`, opts.tagSuggestions, opts.known),
    el("label", { class: "field-label" }, ["Context"]),
    el("textarea", {
      class: "note",
      rows: 2,
      placeholder: `Anything about your ${title.toLowerCase()}…`,
      oninput: (e: Event) => { block.note = (e.target as HTMLTextAreaElement).value; },
    }, [block.note]),
  ]);
}

/** Lights-off / got-up time inputs with a live in-bed duration readout. */
function sleepTimes(sleep: SleepBlock): Node[] {
  const duration = el("span", { class: "sleep-duration" });
  const update = () => {
    const m = inBedMinutes(sleep.lightsOff, sleep.gotUp);
    duration.textContent = m === null ? "" : `≈ ${formatDuration(m)} in bed`;
  };
  const lightsOff = el("input", {
    type: "time",
    value: sleep.lightsOff,
    oninput: (e: Event) => { sleep.lightsOff = (e.target as HTMLInputElement).value; update(); },
  });
  const gotUp = el("input", {
    type: "time",
    value: sleep.gotUp,
    oninput: (e: Event) => { sleep.gotUp = (e.target as HTMLInputElement).value; update(); },
  });
  update();
  return [
    el("div", { class: "datetime-row" }, [
      el("div", {}, [el("label", { class: "field-label" }, ["Lights off"]), lightsOff]),
      el("div", {}, [el("label", { class: "field-label" }, ["Got up"]), gotUp]),
    ]),
    duration,
  ];
}

/** Backfill fields added after an entry was first created. */
function migrate(e: Entry): Entry {
  if (!e.time) e.time = "00:00";
  if (!e.location) e.location = { name: "", tags: [] };
  const sleep = e.metrics.sleep as Partial<SleepBlock>;
  if (sleep.lightsOff === undefined) sleep.lightsOff = "";
  if (sleep.gotUp === undefined) sleep.gotUp = "";
  if (sleep.dreams === undefined) sleep.dreams = "";
  if (!sleep.checklist) {
    sleep.checklist = defaultSleepChecklist();
  } else {
    // Earlier entries stored boolean `checked`; convert to tri-state.
    for (const item of sleep.checklist as Array<{ checked?: boolean; state?: string }>) {
      if (item.state === undefined) {
        item.state = item.checked ? "yes" : "no";
        delete item.checked;
      }
    }
    // Add any default questions introduced after this entry was created,
    // without disturbing existing answers.
    const present = new Set(sleep.checklist.map((c) => c.label));
    for (const label of DEFAULT_SLEEP_CHECKLIST) {
      if (!present.has(label)) sleep.checklist.push({ label, state: "unknown" });
    }
  }
  return e;
}

export function editorView(existing: Entry | null, onClose: () => void): HTMLElement {
  // Work on a copy so cancel discards changes.
  const draft: Entry = existing
    ? migrate(structuredClone(existing))
    : newEntry(new Date().toISOString().slice(0, 10));
  const known = knownTags();

  const preview = el("div", { class: "md-preview" });
  const body = el("textarea", {
    class: "body",
    rows: 8,
    placeholder: "Write your entry in Markdown…",
    oninput: (e: Event) => {
      draft.body = (e.target as HTMLTextAreaElement).value;
      preview.innerHTML = renderMarkdown(draft.body);
    },
  }, [draft.body]) as HTMLTextAreaElement;
  preview.innerHTML = renderMarkdown(draft.body);

  // Markdown field with a Write / Split / Preview view toggle.
  const mdEditor = el("div", { class: "md-editor" });
  const modeButtons: Record<string, HTMLButtonElement> = {};
  const setMode = (m: "write" | "split" | "preview") => {
    mdEditor.dataset.mode = m;
    for (const [k, b] of Object.entries(modeButtons)) {
      b.setAttribute("aria-pressed", String(k === m));
    }
  };
  const modeButton = (m: "write" | "split" | "preview", text: string) => {
    const b = el("button", {
      type: "button",
      class: "seg-btn",
      onclick: () => setMode(m),
    }, [text]) as HTMLButtonElement;
    modeButtons[m] = b;
    return b;
  };
  mdEditor.append(
    el("div", { class: "md-toggle", role: "group", "aria-label": "Editor view" }, [
      modeButton("write", "Write"),
      modeButton("split", "Split"),
      modeButton("preview", "Preview"),
    ]),
    el("div", { class: "md-panes" }, [
      el("div", { class: "pane pane-write" }, [body]),
      el("div", { class: "pane pane-preview" }, [preview]),
    ]),
  );
  setMode("write");

  const dateInput = el("input", {
    type: "date",
    value: draft.date,
    onchange: (e: Event) => { draft.date = (e.target as HTMLInputElement).value; },
  });
  const timeInput = el("input", {
    type: "time",
    value: draft.time,
    onchange: (e: Event) => { draft.time = (e.target as HTMLInputElement).value; },
  });

  const save = () => { upsertEntry(draft); onClose(); };
  const remove = () => {
    if (existing && confirm("Delete this entry?")) { deleteEntry(existing.id); onClose(); }
  };

  return el("div", { class: "editor" }, [
    el("header", { class: "bar" }, [
      el("button", { class: "link", onclick: onClose }, ["← Back"]),
      el("h2", {}, [existing ? "Edit entry" : "New entry"]),
      el("button", { class: "primary", onclick: save }, ["Save"]),
    ]),

    el("div", { class: "datetime-row" }, [
      el("div", {}, [el("label", { class: "field-label" }, ["Date"]), dateInput]),
      el("div", {}, [el("label", { class: "field-label" }, ["Time"]), timeInput]),
    ]),

    el("label", { class: "field-label" }, ["Location"]),
    el("input", {
      type: "text",
      value: draft.location.name,
      placeholder: "Where are you?",
      oninput: (e: Event) => { draft.location.name = (e.target as HTMLInputElement).value; },
    }),
    tagInput(draft.location.tags, "Add place tag…", LOCATION_TAG_SUGGESTIONS, known),

    el("label", { class: "field-label" }, ["Entry"]),
    mdEditor,

    el("label", { class: "field-label" }, ["Tags"]),
    tagInput(draft.tags, "Add tag…", [], known),

    el("div", { class: "readings" }, [
      el("div", { class: "readings-title" }, ["Today’s readings"]),
      el("div", { class: "metrics-row" }, [
        slider("Mood", draft.metrics.mood, (v) => { draft.metrics.mood = v; }),
        slider("Energy", draft.metrics.energy, (v) => { draft.metrics.energy = v; }),
      ]),
    ]),

    metricBlock("Sleep", draft.metrics.sleep, {
      extra: [
        ...sleepTimes(draft.metrics.sleep),
        el("label", { class: "field-label" }, ["Last night"]),
        checklist(draft.metrics.sleep.checklist, 3),
        el("label", { class: "field-label" }, ["Dreams"]),
        el("textarea", {
          class: "note",
          rows: 2,
          placeholder: "Anything you remember dreaming…",
          oninput: (e: Event) => {
            draft.metrics.sleep.dreams = (e.target as HTMLTextAreaElement).value;
          },
        }, [draft.metrics.sleep.dreams]),
      ],
      tagSuggestions: SLEEP_TAG_SUGGESTIONS,
      known,
    }),
    metricBlock("Health", draft.metrics.health, { known }),

    existing
      ? el("button", { class: "danger", onclick: remove }, ["Delete entry"])
      : el("span", {}),
  ]);
}
