/** Hash-based routes. Hash routing needs no server rewrites, so it works from
 *  the service-worker-cached index.html when fully offline. */
export type Route =
  | { name: "list" }
  | { name: "editor"; entryId: string | null }
  | { name: "settings" }
  | { name: "stats" };

export function parseRoute(hash: string): Route {
  const clean = hash.replace(/^#\/?/, "");
  const [seg, id] = clean.split("/");
  switch (seg) {
    case "new":
      return { name: "editor", entryId: null };
    case "entry":
      return id ? { name: "editor", entryId: id } : { name: "list" };
    case "settings":
      return { name: "settings" };
    case "stats":
      return { name: "stats" };
    default:
      return { name: "list" };
  }
}

export const listHash = "#/";
export const newHash = "#/new";
export const settingsHash = "#/settings";
export const statsHash = "#/stats";
export const entryHash = (id: string): string => `#/entry/${id}`;
