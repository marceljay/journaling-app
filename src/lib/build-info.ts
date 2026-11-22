// What commit this bundle was built from. The values are substituted by Vite's
// `define` at build time (see vite.config.ts); the `typeof` guards keep the
// module usable where nothing substitutes them — vitest, which runs off its own
// config, and any build made without git available.
declare const __BUILD_COMMIT__: string;
declare const __BUILD_COMMIT_DATE__: string;
declare const __BUILD_DIRTY__: boolean;
declare const __REPO_URL__: string;
declare const __BUILD_TIME__: string;

const has = (v: unknown): v is string => typeof v === "string" && v !== "";

export const commit = typeof __BUILD_COMMIT__ === "string" ? __BUILD_COMMIT__ : "";
export const commitDate = typeof __BUILD_COMMIT_DATE__ === "string" ? __BUILD_COMMIT_DATE__ : "";
export const dirty = typeof __BUILD_DIRTY__ === "boolean" ? __BUILD_DIRTY__ : false;
/** When the bundle was built, as `YYYY-MM-DD HH:MM` UTC. Empty when unknown. */
export const buildTime =
  typeof __BUILD_TIME__ === "string" && __BUILD_TIME__ ? `${__BUILD_TIME__.slice(0, 10)} ${__BUILD_TIME__.slice(11, 16)}` : "";
export const repoUrl = typeof __REPO_URL__ === "string" ? __REPO_URL__ : "";

/** Seven-char sha, the length git itself abbreviates to. Empty when unknown. */
export const commitShort = commit.slice(0, 7);

/** Permalink to this exact commit, when both the remote and the sha are known. */
export const commitUrl = has(repoUrl) && has(commit) ? `${repoUrl}/commit/${commit}` : "";

/**
 * Calendar day of the commit, `YYYY-MM-DD`. Sliced off the ISO string rather
 * than formatted through the journal's date settings: this is a build fact, not
 * journal data, so it stays the same everywhere and needs no timezone.
 */
export const buildDate = commitDate.slice(0, 10);
