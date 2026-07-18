<script lang="ts">
  /**
   * Live strength meter under new-password fields. Scoring is zxcvbn-ts
   * (pattern/dictionary analysis, not a charset formula); the library and its
   * dictionaries are dynamically imported on first render so they stay out of
   * the main bundle and lock-screen path. Purely advisory — never blocks
   * submission; the stakes line ("no password recovery") stays elsewhere.
   */
  interface Props {
    password: string;
  }
  let { password }: Props = $props();

  type Checker = import("@zxcvbn-ts/core").ZxcvbnFactory;
  let checker = $state<Checker | null>(null);

  $effect(() => {
    let cancelled = false;
    Promise.all([
      import("@zxcvbn-ts/core"),
      import("@zxcvbn-ts/language-common"),
      // Deep import: just the feedback strings, not language-en's ~1 MB of
      // English dictionaries (would double the PWA precache for little gain —
      // language-common already carries the common-passwords list).
      import("@zxcvbn-ts/language-en/dist/translations"),
    ]).then(([core, common, en]) => {
      if (cancelled) return;
      checker = new core.ZxcvbnFactory({
        dictionary: common.dictionary,
        graphs: common.adjacencyGraphs,
        translations: en.default,
      });
    });
    return () => {
      cancelled = true;
    };
  });

  const LEVELS = [
    { label: "Very weak", color: "var(--color-danger)" },
    { label: "Weak", color: "var(--color-danger)" },
    { label: "Fair", color: "var(--color-warn, #d9a134)" },
    { label: "Good", color: "var(--color-ember)" },
    { label: "Strong", color: "var(--color-ok, #4caf7d)" },
  ];

  // zxcvbn caps input length itself, but truncate anyway: scoring is O(n²)-ish
  // and a pasted novel shouldn't stall the input.
  const result = $derived(checker && password ? checker.check(password.slice(0, 64)) : null);
  const level = $derived(result ? LEVELS[result.score] : null);
  const hint = $derived(result ? (result.feedback.warning ?? result.feedback.suggestions[0] ?? "") : "");
</script>

{#if password && level}
  <div class="mt-1.5" role="status" aria-live="polite">
    <div class="flex items-center gap-1.5">
      {#each LEVELS.slice(1) as _, i (i)}
        <span
          class="h-[3px] flex-1 rounded-full transition-colors"
          style:background={result && result.score > i ? level.color : "var(--color-haze)"}
        ></span>
      {/each}
      <span class="min-w-[64px] text-right text-[0.75rem]" style:color={level.color}>
        {level.label}
      </span>
    </div>
    {#if hint && result && result.score < 3}
      <p class="mt-1 text-[0.75rem] text-faint">{hint}</p>
    {/if}
  </div>
{/if}
