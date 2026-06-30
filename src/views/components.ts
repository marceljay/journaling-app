import { el } from "../ui/dom";

/**
 * Labeled 0–10 slider with an editable numeric readout. Decimals allowed: drag
 * for a coarse value or type an exact one (e.g. 7.5). Calls onChange with the
 * new value.
 */
export function slider(
  label: string,
  value: number,
  onChange: (v: number) => void,
): HTMLElement {
  const clamp = (n: number) => Math.min(10, Math.max(0, n));

  const num = el("input", {
    type: "number",
    class: "slider-num",
    min: 0,
    max: 10,
    step: 0.1,
    value,
  }) as HTMLInputElement;

  const range = el("input", {
    type: "range",
    class: "range",
    min: 0,
    max: 10,
    step: 0.1,
    value,
  }) as HTMLInputElement;

  const setFill = () => {
    range.style.setProperty("--fill", `${(Number(range.value) / 10) * 100}%`);
  };
  setFill();

  range.addEventListener("input", () => {
    num.value = range.value;
    setFill();
    onChange(Number(range.value));
  });
  num.addEventListener("input", () => {
    if (num.value === "") return;
    const v = clamp(Number(num.value));
    range.value = String(v);
    setFill();
    onChange(v);
  });
  num.addEventListener("blur", () => {
    const v = clamp(Number(num.value) || 0);
    num.value = String(v);
    range.value = String(v);
    setFill();
    onChange(v);
  });

  return el("label", { class: "slider" }, [
    el("span", { class: "slider-label" }, [el("span", {}, [label]), num]),
    range,
  ]);
}

import type { ChecklistItem, TriState } from "../models/types";

/**
 * Tri-state checklist (Yes / No / —). "—" is the unanswered/ignore state so it
 * can be excluded from statistics. Mutates items in place. When `collapseAfter`
 * is set and there are more items, the rest hide behind a "Show more" toggle.
 */
export function checklist(items: ChecklistItem[], collapseAfter = 0): HTMLElement {
  const options: { value: TriState; label: string; title: string }[] = [
    { value: "yes", label: "Yes", title: "Yes" },
    { value: "no", label: "No", title: "No" },
    { value: "unknown", label: "—", title: "Don’t know / skip" },
  ];

  const row = (item: ChecklistItem) => {
    const seg = el("div", { class: "tri", role: "group", "aria-label": item.label });
    const buttons = options.map((opt) => {
      const btn = el("button", {
        type: "button",
        class: "tri-opt",
        title: opt.title,
        "aria-pressed": item.state === opt.value,
      }, [opt.label]);
      btn.addEventListener("click", () => {
        item.state = opt.value;
        for (const b of seg.children) b.setAttribute("aria-pressed", "false");
        btn.setAttribute("aria-pressed", "true");
      });
      return btn;
    });
    seg.append(...buttons);
    return el("div", { class: "check-row" }, [
      el("span", { class: "check-label" }, [item.label]),
      seg,
    ]);
  };

  const rows = items.map(row);
  if (collapseAfter <= 0 || rows.length <= collapseAfter) {
    return el("div", { class: "checklist" }, rows);
  }

  const hidden = el("div", { class: "checklist-more" }, rows.slice(collapseAfter));
  hidden.hidden = true;
  const restCount = rows.length - collapseAfter;
  const toggle = el("button", { type: "button", class: "link expand-btn" }, [`Show ${restCount} more`]);
  toggle.addEventListener("click", () => {
    hidden.hidden = !hidden.hidden;
    toggle.textContent = hidden.hidden ? `Show ${restCount} more` : "Show fewer";
  });

  return el("div", { class: "checklist" }, [...rows.slice(0, collapseAfter), hidden, toggle]);
}

/**
 * Chip-style tag editor. Mutates `tags` in place. Optional `suggestions` render
 * as quick-pick chips below the field that toggle membership on tap.
 */
let datalistSeq = 0;

export function tagInput(
  tags: string[],
  placeholder = "Add tag…",
  suggestions: readonly string[] = [],
  known: readonly string[] = [],
): HTMLElement {
  const chips = el("div", { class: "chips" });
  const sugg = el("div", { class: "suggestions" });

  const renderChips = () => {
    chips.replaceChildren(
      ...tags.map((t, i) =>
        el("span", { class: "chip" }, [
          t,
          el("button", {
            type: "button",
            class: "chip-x",
            "aria-label": `Remove ${t}`,
            onclick: () => { tags.splice(i, 1); refresh(); },
          }, ["×"]),
        ]),
      ),
    );
  };

  const renderSugg = () => {
    if (suggestions.length === 0) return;
    sugg.replaceChildren(
      ...suggestions.map((s) => {
        const on = tags.includes(s);
        const btn = el("button", {
          type: "button",
          class: on ? "sugg on" : "sugg",
          "aria-pressed": on,
        }, [s]);
        btn.addEventListener("click", () => {
          const i = tags.indexOf(s);
          if (i >= 0) tags.splice(i, 1);
          else tags.push(s);
          refresh();
        });
        return btn;
      }),
    );
  };

  const refresh = () => { renderChips(); renderSugg(); };

  const input = el("input", { type: "text", placeholder }) as HTMLInputElement;
  let datalist: HTMLDataListElement | null = null;
  if (known.length > 0) {
    const id = `tags-dl-${++datalistSeq}`;
    datalist = document.createElement("datalist");
    datalist.id = id;
    datalist.append(
      ...known.map((t) => {
        const o = document.createElement("option");
        o.value = t;
        return o;
      }),
    );
    input.setAttribute("list", id);
  }
  const add = () => {
    const v = input.value.trim();
    if (v && !tags.includes(v)) tags.push(v);
    input.value = "";
    refresh();
  };
  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      add();
    }
  });
  input.addEventListener("blur", add);

  refresh();
  const field = el("div", { class: "tag-input" }, [chips, input]);
  if (datalist) field.append(datalist);
  return suggestions.length > 0 ? el("div", { class: "tag-field" }, [field, sugg]) : field;
}
