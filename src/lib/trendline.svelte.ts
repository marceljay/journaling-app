/**
 * Whether the moving-average trendline is overlaid on the Stats trend charts.
 *
 * It's a view preference shared between the Stats grid and the full-page chart,
 * which are separate routes — so it lives in a module singleton rather than
 * being threaded through navigation. Persisted to localStorage so it survives a
 * reload, the same way the theme is.
 */
const KEY = "journal.trendline";

function read(): boolean {
  try {
    return localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}

let on = $state(read());

/** Reactive: reading this in a component tracks changes to the preference. */
export function trendlineShown(): boolean {
  return on;
}

export function setTrendlineShown(value: boolean): void {
  on = value;
  try {
    localStorage.setItem(KEY, value ? "1" : "0");
  } catch {
    // Private mode / storage disabled — the preference just won't persist.
  }
}
