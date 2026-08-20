<script lang="ts">
  /**
   * Full-page chart for one metric — what the expand button on a Stats trend
   * card opens. This is where the whole journal is browsable: a tall chart you
   * zoom and pan across all of history, with the other metrics one tap away so
   * you can compare without going back and forth.
   */
  import { Tabs } from "bits-ui";
  import ZoomableTrend from "../components/ZoomableTrend.svelte";
  import Toggle from "../components/Toggle.svelte";
  import { getDateLocale, getDayCutoff, getVault } from "../state";
  import { trendExtent, type Period } from "../stats/stats";
  import { setTrendlineShown, trendlineShown } from "../lib/trendline.svelte";

  interface Props {
    /** Metric slug from the route ("mood", "energy", …). */
    metric: string;
    onOpenEntry: (id: string) => void;
  }
  let { metric, onOpenEntry }: Props = $props();

  const METRICS = ["Mood", "Energy", "Sleep", "Health"];
  const entries = getVault().entries;
  const cutoff = getDayCutoff();
  const extent = trendExtent(entries);

  // Route slug → the label the stats module uses. An unknown slug lands on the
  // first metric rather than an empty page.
  let label = $state(METRICS.find((m) => m.toLowerCase() === metric.toLowerCase()) ?? METRICS[0]);

  /** "all" joins the usual windows here — the whole point of the full page. */
  type Span = Period | "all";
  const SPANS: { value: Span; label: string }[] = [
    { value: "week", label: "Week" },
    { value: "month", label: "Month" },
    { value: "quarter", label: "Quarter" },
    { value: "all", label: "All" },
  ];
  const SPAN_DAYS: Record<Period, number> = { week: 7, month: 30, quarter: 91 };
  let span = $state<Span>("month");

  const preset = $derived.by(() => {
    const endMs = Date.now();
    if (span === "all") return extent ?? { startMs: endMs - 30 * 86_400_000, endMs };
    return { startMs: endMs - SPAN_DAYS[span] * 86_400_000, endMs };
  });

  // Same shared preference the Stats grid toggles, so it's already on if you
  // turned it on there — and toggling here flows back.
  const showTrendline = $derived(trendlineShown());
</script>

<!-- No back link of its own: the app bar's Back already returns to Stats, and
     two of them side by side just makes the reader choose. -->
<div>
  <fieldset class="settings-section">
    <legend>{label}</legend>

    <Tabs.Root bind:value={label}>
      <Tabs.List class="seg" aria-label="Metric">
        {#each METRICS as m (m)}
          <Tabs.Trigger
            value={m}
            class="seg-item data-[state=active]:bg-ember-dim data-[state=active]:font-semibold data-[state=active]:text-ember-2"
          >
            {m}
          </Tabs.Trigger>
        {/each}
      </Tabs.List>
    </Tabs.Root>

    <div class="mt-2">
      <Tabs.Root bind:value={span}>
        <Tabs.List class="seg" aria-label="Span">
          {#each SPANS as s (s.value)}
            <Tabs.Trigger
              value={s.value}
              class="seg-item data-[state=active]:bg-ember-dim data-[state=active]:font-semibold data-[state=active]:text-ember-2"
            >
              {s.label}
            </Tabs.Trigger>
          {/each}
        </Tabs.List>
      </Tabs.Root>
    </div>

    <div class="mt-3 flex items-center justify-end gap-2">
      <span class="text-[0.82rem] text-muted">Trendline</span>
      <Toggle checked={showTrendline} onchange={() => setTrendlineShown(!showTrendline)} label="Show trendline" />
    </div>

    <div class="mt-3">
      {#key label}
        <ZoomableTrend
          {entries}
          {label}
          {preset}
          {extent}
          {cutoff}
          dateLocale={getDateLocale()}
          height={220}
          {showTrendline}
          {onOpenEntry}
        />
      {/key}
    </div>
  </fieldset>
</div>
