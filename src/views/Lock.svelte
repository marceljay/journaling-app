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

  async function submitPassword(e: Event) {
    e.preventDefault();
    error = "";
    try {
      await unlockWithPassword(passwordValue);
      onUnlocked();
    } catch (e2) {
      error = e2 instanceof WrongPasswordError ? e2.message : "Could not unlock.";
      passwordValue = "";
    }
  }

  async function submitPin(e: Event) {
    e.preventDefault();
    error = "";
    try {
      const key = await unlockWithPin(pinValue);
      await unlockWithKey(key);
      onUnlocked();
    } catch (e2) {
      pinValue = "";
      if (e2 instanceof WrongPinError) {
        error = `Incorrect PIN. ${e2.attemptsLeft} attempt(s) left.`;
      } else if (e2 instanceof PinLockedOutError) {
        pinMode = false;
        error = "Too many PIN attempts — enter your password.";
      } else {
        error = "Could not unlock.";
      }
    }
  }
</script>

<div class="lock-card">
  {#if pinMode}
    <form onsubmit={submitPin} novalidate>
      <h1>{journalName}</h1>
      <p class="muted">Enter PIN ({pinAttemptsLeft()} attempts left).</p>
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
      <p class="muted">Enter your password to unlock.</p>
      <input
        type="password"
        name="password"
        placeholder="Password"
        aria-label="Password"
        autocomplete="current-password"
        enterkeyhint="go"
        use:autofocus
        bind:value={passwordValue}
      />
      <button type="submit" class="primary">Unlock</button>
      <p class="error" role="alert">{error}</p>
    </form>
  {/if}
</div>
