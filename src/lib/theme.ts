/**
 * Night / Day / System theme. The chosen mode lives in localStorage (not the
 * vault) so the Lock screen is themed before unlock, and an inline script in
 * index.html applies it pre-paint to avoid a flash. CSS only knows the two
 * resolved themes via `<html data-theme="night|day">`; "system" is resolved
 * here and re-resolved live when the OS preference changes.
 */
export type ThemeMode = "night" | "day" | "system";

export const THEME_MODES: { id: ThemeMode; label: string }[] = [
  { id: "night", label: "Night" },
  { id: "day", label: "Day" },
  { id: "system", label: "System" },
];

const STORAGE_KEY = "journal.theme";
// Keep in sync with --bg-top / the day page base in app.css.
const META_COLORS = { night: "#1c1b22", day: "#f1ece0" } as const;

function prefersDay(): boolean {
  return typeof matchMedia !== "undefined" && matchMedia("(prefers-color-scheme: light)").matches;
}

export function getThemeMode(): ThemeMode {
  try {
    const v = localStorage.getItem(STORAGE_KEY);
    return v === "night" || v === "day" ? v : "system";
  } catch {
    return "system";
  }
}

function apply(mode: ThemeMode): void {
  const theme = mode === "system" ? (prefersDay() ? "day" : "night") : mode;
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", META_COLORS[theme]);
}

export function setThemeMode(mode: ThemeMode): void {
  try {
    localStorage.setItem(STORAGE_KEY, mode);
  } catch {
    /* private mode etc. — still apply for this session */
  }
  apply(mode);
}

/** Apply the stored mode and follow OS light/dark changes while in "system". */
export function initTheme(): void {
  apply(getThemeMode());
  if (typeof matchMedia === "undefined") return;
  matchMedia("(prefers-color-scheme: light)").addEventListener("change", () => {
    if (getThemeMode() === "system") apply("system");
  });
}
