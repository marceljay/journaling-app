import { el } from "../ui/dom";
import { unlockWithKey, unlockWithPassword } from "../state";
import { WrongPasswordError } from "../crypto/envelope";
import {
  hasSessionPin,
  pinAttemptsLeft,
  PinLockedOutError,
  unlockWithPin,
  WrongPinError,
} from "../crypto/pin";

export function lockView(onUnlocked: () => void): HTMLElement {
  const error = el("p", { class: "error" });
  let pinMode = hasSessionPin();

  const container = el("div", { class: "lock-card" });

  function renderPassword(): void {
    const input = el("input", {
      type: "password",
      placeholder: "Password",
      autofocus: true,
      autocomplete: "current-password",
    }) as HTMLInputElement;

    const submit = async () => {
      error.textContent = "";
      try {
        await unlockWithPassword(input.value);
        onUnlocked();
      } catch (e) {
        error.textContent =
          e instanceof WrongPasswordError ? e.message : "Could not unlock.";
        input.value = "";
        input.focus();
      }
    };

    const form = el("form", { onsubmit: (e: Event) => { e.preventDefault(); void submit(); } }, [
      el("h1", {}, ["Journal"]),
      el("p", { class: "muted" }, ["Enter your password to unlock."]),
      input,
      el("button", { type: "submit", class: "primary" }, ["Unlock"]),
      error,
    ]);
    container.replaceChildren(form);
    input.focus();
  }

  function renderPin(): void {
    const input = el("input", {
      type: "password",
      inputmode: "numeric",
      placeholder: "PIN",
      autofocus: true,
    }) as HTMLInputElement;

    const submit = async () => {
      error.textContent = "";
      try {
        const key = await unlockWithPin(input.value);
        await unlockWithKey(key);
        onUnlocked();
      } catch (e) {
        input.value = "";
        if (e instanceof WrongPinError) {
          error.textContent = `Incorrect PIN. ${e.attemptsLeft} attempt(s) left.`;
          input.focus();
        } else if (e instanceof PinLockedOutError) {
          pinMode = false;
          renderPassword();
          error.textContent = "Too many PIN attempts — enter your password.";
        } else {
          error.textContent = "Could not unlock.";
          input.focus();
        }
      }
    };

    const form = el("form", { onsubmit: (e: Event) => { e.preventDefault(); void submit(); } }, [
      el("h1", {}, ["Journal"]),
      el("p", { class: "muted" }, [`Enter PIN (${pinAttemptsLeft()} attempts left).`]),
      input,
      el("button", { type: "submit", class: "primary" }, ["Unlock"]),
      el("button", {
        type: "button",
        class: "link",
        onclick: () => { pinMode = false; renderPassword(); },
      }, ["Use password instead"]),
      error,
    ]);
    container.replaceChildren(form);
    input.focus();
  }

  if (pinMode) renderPin();
  else renderPassword();
  return container;
}
