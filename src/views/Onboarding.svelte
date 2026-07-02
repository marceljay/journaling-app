<script lang="ts">
  import { createVault } from "../state";

  interface Props {
    onDone: () => void;
  }
  let { onDone }: Props = $props();

  let password = $state("");
  let confirm = $state("");
  let encrypt = $state(true);
  let error = $state("");

  async function submit(e: Event) {
    e.preventDefault();
    error = "";
    if (encrypt) {
      if (password.length < 6) {
        error = "Password must be at least 6 characters.";
        return;
      }
      if (password !== confirm) {
        error = "Passwords do not match.";
        return;
      }
      await createVault(password);
    } else {
      await createVault(null);
    }
    onDone();
  }
</script>

<div class="lock-card">
  <form onsubmit={submit}>
    <h1>Welcome to Journal</h1>
    <p class="muted">Your entries stay on this device. Set up encryption below.</p>
    <label class="row">
      <input type="checkbox" bind:checked={encrypt} />
      <span>Encrypt my journal (recommended)</span>
    </label>
    {#if encrypt}
      <input
        type="password"
        placeholder="Choose a password"
        autocomplete="new-password"
        bind:value={password}
      />
      <input
        type="password"
        placeholder="Confirm password"
        autocomplete="new-password"
        bind:value={confirm}
      />
    {/if}
    <p class="muted small">
      If encryption is on, there is no password recovery — losing it means losing your data.
    </p>
    <button type="submit" class="primary">Create journal</button>
    <p class="error">{error}</p>
  </form>
</div>
