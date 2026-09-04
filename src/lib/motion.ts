/**
 * True when the OS "reduce motion" preference is on. Read at call time, not
 * cached, so a preference change during the session is honoured on the next
 * animation. jsdom has no matchMedia, hence the guard.
 */
export function prefersReducedMotion(): boolean {
  return typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
}
