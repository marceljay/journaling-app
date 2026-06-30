import { el } from "../ui/dom";
import { createVault } from "../state";

export function onboardingView(onDone: () => void): HTMLElement {
  const error = el("p", { class: "error" });
  const container = el("div", { class: "lock-card" });

  const pwd = el("input", {
    type: "password",
    placeholder: "Choose a password",
    autocomplete: "new-password",
  }) as HTMLInputElement;
  const confirm = el("input", {
    type: "password",
    placeholder: "Confirm password",
    autocomplete: "new-password",
  }) as HTMLInputElement;

  const encToggle = el("input", { type: "checkbox", id: "enc", checked: true }) as HTMLInputElement;
  const pwdFields = el("div", {}, [pwd, confirm]);

  encToggle.addEventListener("change", () => {
    pwdFields.style.display = encToggle.checked ? "" : "none";
  });

  const submit = async () => {
    error.textContent = "";
    if (encToggle.checked) {
      if (pwd.value.length < 6) {
        error.textContent = "Password must be at least 6 characters.";
        return;
      }
      if (pwd.value !== confirm.value) {
        error.textContent = "Passwords do not match.";
        return;
      }
      await createVault(pwd.value);
    } else {
      await createVault(null);
    }
    onDone();
  };

  const form = el("form", { onsubmit: (e: Event) => { e.preventDefault(); void submit(); } }, [
    el("h1", {}, ["Welcome to Journal"]),
    el("p", { class: "muted" }, ["Your entries stay on this device. Set up encryption below."]),
    el("label", { class: "row" }, [encToggle, el("span", {}, ["Encrypt my journal (recommended)"])]),
    pwdFields,
    el("p", { class: "muted small" }, [
      "If encryption is on, there is no password recovery — losing it means losing your data.",
    ]),
    el("button", { type: "submit", class: "primary" }, ["Create journal"]),
    error,
  ]);
  container.replaceChildren(form);
  return container;
}
