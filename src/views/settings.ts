import { el } from "../ui/dom";
import {
  changePassword,
  getMasterKey,
  importVault,
  isAutosave,
  isEncrypted,
  setAutosave,
  setEncryption,
  wipeAll,
} from "../state";
import { decryptImport, exportVault, pickImportFile } from "../sync/file";
import { WrongPasswordError } from "../crypto/envelope";
import {
  bindFolder,
  isFolderBound,
  isFolderSyncSupported,
  unbindFolder,
} from "../sync/fsaccess";
import {
  clearSessionPin,
  hasSessionPin,
  setSessionPin,
} from "../crypto/pin";

function section(title: string, ...children: Node[]): HTMLElement {
  return el("section", { class: "settings-section" }, [
    el("h3", {}, [title]),
    ...children,
  ]);
}

export function settingsView(): HTMLElement {
  const status = el("p", { class: "status" });
  const flash = (msg: string, isError = false) => {
    status.textContent = msg;
    status.className = isError ? "status error" : "status ok";
  };

  const container = el("div", { class: "settings" });

  const rerender = () => container.replaceChildren(build());

  function build(): HTMLElement {
    const encrypted = isEncrypted();

    // --- Encryption toggle ---
    const encBtn = el("button", {
      class: "primary",
      onclick: async () => {
        if (encrypted) {
          if (!confirm("Disable encryption? Your journal will be stored unencrypted.")) return;
          await setEncryption(false);
          flash("Encryption disabled.");
          rerender();
        } else {
          const pw = prompt("Set a password to enable encryption:");
          if (pw === null) return;
          if (pw.length < 6) return flash("Password must be at least 6 characters.", true);
          await setEncryption(true, pw);
          flash("Encryption enabled.");
          rerender();
        }
      },
    }, [encrypted ? "Disable encryption" : "Enable encryption"]);

    const encSection = section(
      "Encryption",
      el("p", { class: "muted" }, [
        encrypted
          ? "Your journal is encrypted at rest and on export."
          : "Your journal is stored unencrypted on this device.",
      ]),
      encBtn,
    );

    // --- Password & PIN (only meaningful when encrypted) ---
    const securityChildren: Node[] = [];
    if (encrypted) {
      securityChildren.push(
        el("button", {
          class: "secondary",
          onclick: async () => {
            const pw = prompt("New password:");
            if (pw === null) return;
            if (pw.length < 6) return flash("Password must be at least 6 characters.", true);
            await changePassword(pw);
            flash("Password changed. Session PIN cleared.");
            rerender();
          },
        }, ["Change password"]),
      );

      if (hasSessionPin()) {
        securityChildren.push(
          el("button", {
            class: "secondary",
            onclick: () => { clearSessionPin(); flash("Session PIN removed."); rerender(); },
          }, ["Remove session PIN"]),
        );
      } else {
        securityChildren.push(
          el("button", {
            class: "secondary",
            onclick: async () => {
              const key = getMasterKey();
              if (!key) return flash("Unlock first.", true);
              const pin = prompt("Set a quick-unlock PIN (digits):");
              if (pin === null) return;
              if (!/^\d{4,}$/.test(pin)) return flash("PIN must be at least 4 digits.", true);
              await setSessionPin(key, pin);
              flash("Session PIN set. It lasts until you fully close the app.");
              rerender();
            },
          }, ["Set session PIN"]),
        );
      }
    }

    const securitySection = encrypted
      ? section("Password & PIN", ...securityChildren)
      : el("span", {});

    // --- Backup: export / import ---
    const backupSection = section(
      "Backup & transfer",
      el("p", { class: "muted" }, [
        "Export a single file you can save to iCloud, Dropbox or Files. The file is encrypted if encryption is on.",
      ]),
      el("button", { class: "primary", onclick: () => void exportVault() }, ["Export…"]),
      el("button", {
        class: "secondary",
        onclick: async () => {
          try {
            const env = await pickImportFile();
            if (!env) return;
            let pw = "";
            if (env.encrypted) {
              const entered = prompt("Password for this backup file:");
              if (entered === null) return;
              pw = entered;
            }
            const vault = await decryptImport(env, pw);
            const { added, updated } = importVault(vault);
            flash(`Imported ${added} new, ${updated} updated entr${added + updated === 1 ? "y" : "ies"}.`);
          } catch (e) {
            flash(
              e instanceof WrongPasswordError ? "Incorrect password for that file." : "Import failed.",
              true,
            );
          }
        },
      }, ["Import…"]),
    );

    // --- Folder auto-sync ---
    const folderChildren: Node[] = [];
    if (isFolderSyncSupported()) {
      folderChildren.push(
        el("p", { class: "muted" }, [
          "Auto-write your journal into a chosen folder (e.g. an iCloud/Dropbox synced folder) on every save.",
        ]),
      );
      const boundBtn = el("button", { class: "secondary" }, ["…"]);
      void isFolderBound().then((bound) => {
        boundBtn.textContent = bound ? "Stop folder sync" : "Choose sync folder…";
        boundBtn.onclick = async () => {
          if (bound) { await unbindFolder(); flash("Folder sync stopped."); }
          else {
            const ok = await bindFolder();
            flash(ok ? "Folder sync on." : "Folder not selected.", !ok);
          }
          rerender();
        };
      });
      folderChildren.push(boundBtn);
    } else {
      folderChildren.push(
        el("p", { class: "muted" }, [
          "Folder auto-sync isn't supported in this browser. Use Export/Import instead.",
        ]),
      );
    }
    const folderSection = section("Folder sync", ...folderChildren);

    // --- Editing ---
    const autosave = isAutosave();
    const editingSection = section(
      "Editing",
      el("p", { class: "muted" }, [
        autosave
          ? "Entries save automatically as you type."
          : "Entries are saved only when you tap the Save button.",
      ]),
      el("button", {
        class: "secondary",
        onclick: async () => {
          await setAutosave(!autosave);
          flash(autosave ? "Autosave off — use the Save button." : "Autosave on.");
          rerender();
        },
      }, [autosave ? "Switch to manual save" : "Switch to autosave"]),
    );

    // --- Danger zone ---
    const dangerSection = section(
      "Danger zone",
      el("button", {
        class: "danger",
        onclick: async () => {
          if (!confirm("Erase ALL journal data on this device? This cannot be undone.")) return;
          await wipeAll();
          location.reload();
        },
      }, ["Erase all data"]),
    );

    return el("div", {}, [
      status,
      editingSection,
      encSection,
      securitySection,
      backupSection,
      folderSection,
      dangerSection,
    ]);
  }

  container.replaceChildren(build());
  return container;
}
