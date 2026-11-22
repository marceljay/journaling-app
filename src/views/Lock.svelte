<script lang="ts">
  import { peekEnvelope, unlockWithKey, unlockWithPassword } from "../state";
  import { WrongPasswordError } from "../crypto/envelope";
  import {
    hasSessionPin,
    pinAttemptsLeft,
    PinLockedOutError,
    unlockWithPin,
    WrongPinError,
  } from "../crypto/pin";
  import { autofocus } from "../lib/actions";
  import { offerToSavePassword } from "../lib/password-manager";
  import { biometricLabel, hasBiometricUnlock, unlockWithBiometric } from "../crypto/biometric";

  interface Props {
    onUnlocked: () => void;
  }
  let { onUnlocked }: Props = $props();

  let pinMode = $state(hasSessionPin());
  // The journal's name rides in plaintext on the envelope so it can greet the
  // user before decryption is possible.
  let journalName = $state("Journal");
  void peekEnvelope().then((env) => {
    if (env?.name) journalName = env.name;
  });
  let error = $state("");
  let passwordValue = $state("");
  let pinValue = $state("");
  let showPassword = $state(false);

  // After a wrong entry the typed text stays, so a typo can be fixed instead
  // of retyped. It is cleared after RETAIN_MS unless the user starts editing
  // it, so a wrong secret doesn't sit in the field indefinitely.
  const RETAIN_MS = 10_000;
  let clearTimer: ReturnType<typeof setTimeout> | null = null;
  function cancelClear() {
    if (clearTimer) clearTimeout(clearTimer);
    clearTimer = null;
  }
  function scheduleClear(clear: () => void) {
    cancelClear();
    clearTimer = setTimeout(() => {
      clearTimer = null;
      clear();
    }, RETAIN_MS);
  }
  $effect(() => cancelClear);

  async function submitPassword(e: Event) {
    e.preventDefault();
    error = "";
    cancelClear();
    try {
      await unlockWithPassword(passwordValue);
      offerToSavePassword(journalName, passwordValue);
      onUnlocked();
    } catch (e2) {
      error = e2 instanceof WrongPasswordError ? e2.message : "Could not unlock.";
      scheduleClear(() => (passwordValue = ""));
    }
  }

  // Biometric quick-unlock (passkey PRF). Button only: WebAuthn needs a user
  // gesture on iOS, so it can't be prompted on its own when the screen opens.
  const bioAvailable = hasBiometricUnlock();
  const bioName = biometricLabel();
  let bioBusy = $state(false);
  async function unlockBiometric() {
    error = "";
    bioBusy = true;
    try {
      const key = await unlockWithBiometric();
      await unlockWithKey(key);
      onUnlocked();
    } catch (e2) {
      // NotAllowedError = the user cancelled or the prompt timed out.
      const cancelled = e2 instanceof DOMException && e2.name === "NotAllowedError";
      error = cancelled ? "" : e2 instanceof Error && e2.name.startsWith("Biometric") ? e2.message : "Could not unlock.";
    } finally {
      bioBusy = false;
    }
  }

  async function submitPin(e: Event) {
    e.preventDefault();
    error = "";
    cancelClear();
    try {
      const key = await unlockWithPin(pinValue);
      await unlockWithKey(key);
      onUnlocked();
    } catch (e2) {
      if (e2 instanceof WrongPinError) {
        error = `Incorrect PIN. ${e2.attemptsLeft} attempt(s) left.`;
        scheduleClear(() => (pinValue = ""));
      } else if (e2 instanceof PinLockedOutError) {
        pinValue = "";
        pinMode = false;
        error = "Too many PIN attempts — enter your password.";
      } else {
        error = "Could not unlock.";
      }
    }
  }
</script>

{#snippet bioButton()}
  {#if bioAvailable}
    <button type="button" class="primary" disabled={bioBusy} onclick={unlockBiometric}>
      Unlock with {bioName}
    </button>
  {/if}
{/snippet}

<div class="lock-card">
  {#if pinMode}
    <form onsubmit={submitPin} novalidate>
      <h1>{journalName}</h1>
      <p class="muted">Enter PIN ({pinAttemptsLeft()} attempts left).</p>
      {@render bioButton()}
      <!-- autocomplete="off", not "current-password": a password manager would
           otherwise offer to *replace* the saved journal password with the PIN,
           and there is no password reset in this app. -->
      <input
        type="password"
        name="pin"
        inputmode="numeric"
        enterkeyhint="go"
        autocomplete="off"
        placeholder="PIN"
        aria-label="PIN"
        use:autofocus
        bind:value={pinValue}
        oninput={cancelClear}
      />
      <button type="submit" class="primary">Unlock</button>
      <button
        type="button"
        class="link"
        onclick={() => {
          pinMode = false;
          error = "";
        }}
      >
        Use password instead
      </button>
      <p class="error" role="alert">{error}</p>
    </form>
  {:else}
    <form onsubmit={submitPassword} novalidate>
      <h1>{journalName}</h1>
      <p class="muted">{bioAvailable ? `Use ${bioName} or your password.` : "Enter your password to unlock."}</p>
      {@render bioButton()}
      <!-- Password managers file a login under its username. There is none,
           so the journal name stands in; hidden, as Chrome recommends for
           password-only forms. -->
      <input type="text" name="username" autocomplete="username" value={journalName} hidden readonly />
      <div class="pw-row">
        <input
          type={showPassword ? "text" : "password"}
          name="password"
          placeholder="Password"
          aria-label="Password"
          autocomplete="current-password"
          autocapitalize="off"
          autocorrect="off"
          spellcheck="false"
          enterkeyhint="go"
          use:autofocus
          bind:value={passwordValue}
          oninput={cancelClear}
        />
        <button
          type="button"
          class="link"
          aria-pressed={showPassword}
          onclick={() => (showPassword = !showPassword)}
        >
          {showPassword ? "Hide" : "Show"}
        </button>
      </div>
      <button type="submit" class="primary">Unlock</button>
      <p class="error" role="alert">{error}</p>
    </form>
  {/if}
</div>

<style>
  .pw-row {
    display: flex;
    align-items: center;
    gap: 0.5rem;
  }
  .pw-row input {
    flex: 1 1 auto;
    min-width: 0;
  }
  /* The global .lock-card .link centres the button on its own line. */
  .pw-row .link {
    flex: none;
    margin: 0;
    padding-inline: 0.25rem;
  }
</style>
