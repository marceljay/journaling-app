import { el } from "../ui/dom";
import { checklist, slider, tagInput } from "./components";
import { renderMarkdown } from "../ui/markdown";
import { deleteEntry, isAutosave, knownTags, upsertEntry } from "../state";
import { inBedMinutes, formatDuration } from "../lib/sleep";
import {
  LOCATION_TAG_SUGGESTIONS,
  newEntry,
  normalizeEntry,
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

export function editorView(existing: Entry | null, onLeave: () => void): HTMLElement {
  // Work on a copy so cancel discards changes. Loaded entries are already
  // normalized on vault load, but normalize the clone too for safety.
  const draft: Entry = existing
    ? normalizeEntry(structuredClone(existing))
    : newEntry(new Date().toISOString().slice(0, 10));
  const known = knownTags();

  const preview = el("div", { class: "md-preview" });
  const body = el("textarea", {
    class: "body",
    rows: 2,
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

  // Single date+time field; split back into the stored date/time on change.
  // min/max + validity check reject nonsense like a 5-digit year.
  let lastWhen = `${draft.date}T${draft.time || "00:00"}`;
  const whenInput = el("input", {
    type: "datetime-local",
    min: "1900-01-01T00:00",
    max: "2100-12-31T23:59",
    value: lastWhen,
    onchange: (e: Event) => {
      const input = e.target as HTMLInputElement;
      if (input.value && input.checkValidity()) {
        const [d, t] = input.value.split("T");
        draft.date = d;
        draft.time = t;
        lastWhen = input.value;
      } else {
        input.value = lastWhen; // revert out-of-range / empty
      }
    },
  });
  const locationInput = el("input", {
    type: "text",
    value: draft.location.name,
    placeholder: "Where are you?",
    oninput: (e: Event) => { draft.location.name = (e.target as HTMLInputElement).value; },
  });

  const autosave = isAutosave();
  let closed = false;

  const remove = () => {
    if (existing && confirm("Delete this entry?")) {
      closed = true; // stop the autosave listener re-adding it on this click
      deleteEntry(existing.id);
      onLeave();
    }
  };

  const children: Node[] = [
    el("div", { class: "readings" }, [
      el("div", { class: "readings-title" }, ["Today’s readings"]),
      el("div", { class: "metrics-row" }, [
        slider("Mood", draft.metrics.mood, (v) => { draft.metrics.mood = v; }),
        slider("Energy", draft.metrics.energy, (v) => { draft.metrics.energy = v; }),
      ]),
    ]),

    el("div", { class: "datetime-row" }, [
      el("div", {}, [el("label", { class: "field-label" }, ["When"]), whenInput]),
      el("div", {}, [el("label", { class: "field-label" }, ["Location"]), locationInput]),
    ]),
    tagInput(draft.location.tags, "Add place tag…", LOCATION_TAG_SUGGESTIONS, known),

    el("label", { class: "field-label" }, ["Entry"]),
    mdEditor,

    el("label", { class: "field-label" }, ["Tags"]),
    tagInput(draft.tags, "Add tag…", [], known),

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
    metricBlock("General", draft.metrics.general, {
      known,
      tagPlaceholder: "e.g. productive, social",
    }),

    existing
      ? el("button", { class: "danger", onclick: remove }, ["Delete entry"])
      : el("span", {}),
  ];

  // Manual save: a floating button that follows the scroll.
  if (!autosave) {
    const saveBtn = el("button", { class: "save-fab", onclick: () => {
      upsertEntry(draft);
      saveBtn.textContent = "Saved ✓";
      saveBtn.classList.add("saved");
      setTimeout(() => { saveBtn.textContent = "Save"; saveBtn.classList.remove("saved"); }, 1400);
    } }, ["Save"]) as HTMLButtonElement;
    children.push(saveBtn);
  }

  const root = el("div", { class: "editor" }, children);

  // Autosave: persist the draft on any edit. state.ts debounces the actual
  // encrypt+write, so calling upsertEntry on each event is cheap.
  if (autosave) {
    const persist = () => { if (!closed) upsertEntry(draft); };
    for (const ev of ["input", "change", "click"]) root.addEventListener(ev, persist);
  }

  return root;
}
