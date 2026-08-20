import "./matchers";

// jsdom ships no ResizeObserver, but Svelte's `bind:clientWidth` (used by the
// Sparkline to size its plot) compiles to one. Every target browser has it;
// this no-op stub just lets components that measure themselves mount under
// jsdom. Width stays 0 in tests, so the Sparkline uses its fallback — fine,
// since no test asserts on chart geometry.
if (typeof globalThis.ResizeObserver === "undefined") {
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
}
