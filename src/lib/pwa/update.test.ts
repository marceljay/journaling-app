// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from "vitest";
import { render, screen } from "@testing-library/svelte";
import { checkForUpdate, pwaUpdate, setRegistration } from "./update.svelte";
import TopBar from "../../components/TopBar.svelte";

/** A stand-in registration: update() "finds" a new worker that installs. */
function fakeRegistration(opts: { finds: boolean; waiting?: boolean }) {
  const reg = {
    waiting: opts.waiting ? ({} as ServiceWorker) : null,
    installing: null as ServiceWorker | null,
    async update() {
      if (!opts.finds) return;
      const listeners: (() => void)[] = [];
      const sw = {
        state: "installing",
        addEventListener: (_: string, f: () => void) => listeners.push(f),
        removeEventListener: () => {},
      } as unknown as ServiceWorker;
      reg.installing = sw;
      setTimeout(() => {
        (sw as { state: string }).state = "installed";
        reg.installing = null;
        reg.waiting = sw;
        listeners.forEach((f) => f());
      }, 5);
    },
  };
  return reg as unknown as ServiceWorkerRegistration;
}

beforeEach(() => {
  pwaUpdate.available = false;
  pwaUpdate.check = "idle";
});

describe("app update check", () => {
  it("reports up to date when the server has nothing new", async () => {
    setRegistration(fakeRegistration({ finds: false }));
    await checkForUpdate();
    expect(pwaUpdate.check).toBe("current");
    expect(pwaUpdate.available).toBe(false);
  });

  it("waits for a found version to install, then offers it", async () => {
    setRegistration(fakeRegistration({ finds: true }));
    await checkForUpdate();
    expect(pwaUpdate.check).toBe("ready");
    expect(pwaUpdate.available).toBe(true);
  });

  it("offers a version that was already waiting from an earlier session", () => {
    setRegistration(fakeRegistration({ finds: false, waiting: true }));
    expect(pwaUpdate.available).toBe(true);
  });

  it("shows the Reload bar in the app bar", async () => {
    pwaUpdate.available = true;
    render(TopBar, { props: { title: "Journal", onStats: () => {}, onSettings: () => {} } });
    expect(screen.getByText("A new version is available.")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Reload" })).toBeTruthy();
  });
});
