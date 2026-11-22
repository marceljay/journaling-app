/** Hash-based routes. Hash routing needs no server rewrites, so it works from
 *  the service-worker-cached index.html when fully offline. */
export type Route =
  | { name: "list" }
  /** `day` (YYYY-MM-DD): a new entry created on that journal day (#/new/<day>). */
  | { name: "editor"; entryId: string | null; day?: string }
  | { name: "settings" }
  | { name: "stats" }
  /** Full-page chart for one metric, opened from a Stats trend card. */
  | { name: "trend"; metric: string };

export function parseRoute(hash: string): Route {
  const clean = hash.replace(/^#\/?/, "");
  const [seg, id] = clean.split("/");
  switch (seg) {
    case "new":
      return id && /^\d{4}-\d{2}-\d{2}$/.test(id)
        ? { name: "editor", entryId: null, day: id }
        : { name: "editor", entryId: null };
    case "entry":
      return id ? { name: "editor", entryId: id } : { name: "list" };
    case "settings":
      return { name: "settings" };
    case "stats":
      return { name: "stats" };
    case "trend":
      // A bare or unknown #/trend falls back to Stats, where the charts live.
      return id ? { name: "trend", metric: id } : { name: "stats" };
    default:
      return { name: "list" };
  }
}

export const listHash = "#/";
export const newHash = "#/new";
export const newOnDayHash = (day: string): string => `#/new/${day}`;
export const settingsHash = "#/settings";
export const statsHash = "#/stats";
export const entryHash = (id: string): string => `#/entry/${id}`;
export const trendHash = (metric: string): string => `#/trend/${metric.toLowerCase()}`;
