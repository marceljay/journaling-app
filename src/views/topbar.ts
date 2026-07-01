import { el } from "../ui/dom";
import { backIcon, chartIcon, gearIcon } from "../ui/icons";

export interface TopBarOpts {
  title: string;
  /** When set, the left slot is a Back button instead of the wordmark. */
  onBack?: () => void;
  onStats: () => void;
  onSettings: () => void;
  /** Which nav destination is currently active (for highlighting). */
  active?: "stats" | "settings";
}

/** Persistent app bar: contextual back/title on the left, Stats + Settings
 *  always reachable on the right. Rendered once by the router, above the view. */
export function topBar(o: TopBarOpts): HTMLElement {
  const left = o.onBack
    ? el("div", { class: "topbar-left" }, [
        el("button", {
          class: "link icon-btn",
          onclick: o.onBack,
          "aria-label": "Back",
          title: "Back",
        }, [backIcon()]),
        el("span", { class: "topbar-title" }, [o.title]),
      ])
    : el("span", { class: "topbar-brand" }, [o.title]);

  const navBtn = (
    label: string,
    icon: SVGElement,
    onclick: () => void,
    active: boolean,
  ) =>
    el("button", {
      class: `link icon-btn ${active ? "active" : ""}`.trim(),
      onclick,
      "aria-label": label,
      title: label,
    }, [icon]);

  return el("nav", { class: "topbar" }, [
    left,
    el("div", { class: "topbar-actions" }, [
      navBtn("Statistics", chartIcon(), o.onStats, o.active === "stats"),
      navBtn("Settings", gearIcon(), o.onSettings, o.active === "settings"),
    ]),
  ]);
}
