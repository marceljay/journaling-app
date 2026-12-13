<script lang="ts">
  import { untrack } from "svelte";
  import { Tabs } from "bits-ui";
  import Slider from "../components/Slider.svelte";
  import TagInput from "../components/TagInput.svelte";
  import Checklist from "../components/Checklist.svelte";
  import MetricBlock from "../components/MetricBlock.svelte";
  import DateTimeInput from "../components/DateTimeInput.svelte";
  import LocationInput from "../components/LocationInput.svelte";
  import TimeInput from "../components/TimeInput.svelte";
  import ConfirmDialog from "../components/ConfirmDialog.svelte";
  import UndoIcon from "../components/icons/UndoIcon.svelte";
  import PromptDialog from "../components/PromptDialog.svelte";
  import { renderMarkdown } from "../ui/markdown";
  import Naps from "../components/Naps.svelte";
  import { deleteEntry, getChecklists, getDateLocale, getDayCutoff, getHiddenSuggestions, getTimezone, getVault, hideLocation, hideTag, isAutosave, isUse24Hour, knownChecklistSpecifics, knownLocations, knownTags, renameLocation, renameTag, upsertEntry } from "../state";
  import { stateVersion } from "../lib/store.svelte";
  import Field from "../components/Field.svelte";
  import { inBedMinutes, formatDuration } from "../lib/sleep";
  import { formatClockTime, formatDate, journalDayOf, nowParts, shiftDate } from "../lib/datetime";
  import { newEntry, normalizeEntry, SLEEP_TAG_SUGGESTIONS, type Entry } from "../models/types";

  interface Props {
    existing: Entry | null;
    /** New entries only: the journal day (YYYY-MM-DD) to create it on, e.g.
     *  from the list's "New entry for…" menu. Defaults to now. */
    initialDay?: string | null;
    onLeave: () => void;
  }
  let { existing, initialDay = null, onLeave }: Props = $props();

  type DayFacts = Pick<Entry, "checklists"> & { sleep: Entry["metrics"]["sleep"] };
  const factsOf = (e: Entry): DayFacts =>
    structuredClone({ checklists: $state.snapshot(e.checklists), sleep: $state.snapshot(e.metrics.sleep) });
  function applyFacts(e: Entry, f: DayFacts): void {
    e.checklists = structuredClone(f.checklists);
    e.metrics.sleep = structuredClone(f.sleep);
  }
  // The day-facts (checklist answers + sleep) that belong to this entry
  // itself, as opposed to ones adopted from other entries on its day. Moving
  // the entry to a day with no other entries restores these, so another
  // day's answers never travel along with it. Starts as the entry's own
  // stored facts, or blank for a new entry; updated whenever the entry
  // leaves a day it had to itself (so answers typed there are kept).
  let ownFacts: DayFacts;


  // Work on a copy so cancel discards changes. Loaded entries are already
  // normalized on vault load, but normalize the clone too for safety. Uses
  // untrack() since this is an intentional one-time snapshot -- it must NOT
  // reactively reset the draft if `existing` were ever to change identity.
  const draft: Entry = $state(
    untrack(() => {
      const questions = getChecklists();
      if (existing) {
        const e = normalizeEntry(structuredClone(existing), questions);
        ownFacts = factsOf(e);
        return e;
      }
      let { date, time } = nowParts(getTimezone());
      if (initialDay) {
        // Keep the current clock time. Before the day cutoff that time
        // belongs to the previous journal day, so the wall-clock date is the
        // day after the requested one (e.g. 01:00 on the 21st counts for the 20th).
        date = time < getDayCutoff() ? shiftDate(initialDay, 1) : initialDay;
      }
      const fresh = newEntry(date, time, questions);
      ownFacts = factsOf(fresh);
      // A later entry for a day that already has one starts from the day's
      // facts (habit answers + sleep) instead of blank — editable, and kept
      // linked across the day's entries by state.ts on save. Scores stay
      // unrated: re-scoring the moment is what a second entry is for.
      const cutoff = getDayCutoff();
      const day = journalDayOf(fresh, cutoff);
      const sibling = getVault()
        .entries.filter((e) => journalDayOf(e, cutoff) === day)
        .sort((a, b) => a.updatedAt.localeCompare(b.updatedAt))
        .at(-1);
      if (sibling) {
        fresh.checklists = structuredClone(sibling.checklists);
        fresh.metrics.sleep = structuredClone(sibling.metrics.sleep);
      }
      return fresh;
    }),
  );

  // The journal day this entry counts for — derived from the (wall-clock)
  // When field and the day cutoff, so stats/list bucketing always agrees
  // with what the notice below the field says.
  const journalDate = $derived(journalDayOf(draft, getDayCutoff()));
  // Derived off stateVersion() so renaming a tag or place from the quick-pick
  // rows (which rewrites entries) refreshes the chips in place. Dismissals are
  // reflected locally by the inputs themselves, but a rename changes the label.
  const known = $derived.by(() => (stateVersion(), knownTags()));
  const knownSleep = $derived.by(() => (stateVersion(), knownTags("sleep")));
  const knownHealth = $derived.by(() => (stateVersion(), knownTags("health")));
  const knownPlaces = $derived.by(() => (stateVersion(), knownLocations()));
  const sleepSuggestions = $derived.by(() => {
    stateVersion();
    return SLEEP_TAG_SUGGESTIONS.filter((t) => !getHiddenSuggestions().includes(t));
  });
  const onforget = (tag: string) => void hideTag(tag);

  // Renaming rewrites the tag/place on every stored entry, but the draft is a
  // detached clone — apply it there too, or autosave would write the old name
  // straight back onto this entry (and it may not be saved at all yet).
  let renamingTag = $state<string | null>(null);
  let renamingPlace = $state<string | null>(null);
  let renameTagOpen = $state(false);
  let renamePlaceOpen = $state(false);
  // Name first, then open — PromptDialog snapshots initialValue as it opens.
  const startRenameTag = (t: string) => { renamingTag = t; renameTagOpen = true; };
  const startRenamePlace = (p: string) => { renamingPlace = p; renamePlaceOpen = true; };

  function renameInDraft(list: string[], from: string, to: string): void {
    const i = list.indexOf(from);
    if (i < 0) return;
    if (list.includes(to)) list.splice(i, 1);
    else list[i] = to;
  }
  async function doRenameTag(to: string): Promise<void> {
    const from = renamingTag;
    const next = to.trim();
    renamingTag = null;
    if (!from || !next || next === from) return;
    await renameTag(from, next);
    for (const l of [draft.tags, draft.metrics.sleep.tags, draft.metrics.health.tags]) {
      renameInDraft(l, from, next);
    }
  }
  async function doRenamePlace(to: string): Promise<void> {
    const from = renamingPlace;
    const next = to.trim();
    renamingPlace = null;
    if (!from || !next || next === from) return;
    await renameLocation(from, next);
    if (draft.location.name.trim() === from) draft.location.name = next;
  }
  const autosave = isAutosave();
  const use24Hour = isUse24Hour();
  const dateLocale = getDateLocale();

  let mode = $state<"write" | "split" | "preview">("write");
  const sleepDuration = $derived(inBedMinutes(draft.metrics.sleep.lightsOff, draft.metrics.sleep.gotUp));

  // Other entries already on this journal day. Their day-facts (checklist
  // answers + sleep) are shared with this draft: state.ts mirrors them across
  // the day on save, and the notice under the When field says so.
  const daySiblings = $derived.by(() => {
    const cutoff = getDayCutoff();
    return getVault().entries.filter((e) => e.id !== draft.id && journalDayOf(e, cutoff) === journalDate);
  });

  // Entering a date that lands on a day with existing entries adopts that
  // day's facts into the draft — the day's data wins on arrival, then stays
  // editable (and linked) like any second entry. Entering a day with no
  // other entries restores the entry's own facts (see ownFacts), so answers
  // adopted from the previous day don't pollute the new one. Mount is
  // excluded: a new entry was already seeded above, an existing one IS the
  // day's data.
  let lastDay = untrack(() => journalDate);
  let lastDayShared = untrack(() => daySiblings.length > 0);
  $effect(() => {
    if (journalDate === lastDay) return;
    const siblings = daySiblings;
    untrack(() => {
      if (!lastDayShared) ownFacts = factsOf(draft);
      lastDay = journalDate;
      lastDayShared = siblings.length > 0;
      const src = [...siblings].sort((a, b) => a.updatedAt.localeCompare(b.updatedAt)).at(-1);
      if (src) applyFacts(draft, factsOf(src));
      else applyFacts(draft, ownFacts);
    });
  });

  // Naps already logged in the previous journal day's entry, linked read-only
  // in the nap section (they're the naps that affected last night's sleep).
  const prevNaps = $derived.by(() => {
    const cutoff = getDayCutoff();
    const prev = shiftDate(journalDate, -1);
    return getVault()
      .entries.filter((e) => e.id !== draft.id && journalDayOf(e, cutoff) === prev)
      .flatMap((e) => (e.metrics.sleep.naps ?? []).filter((n) => n.date === prev));
  });

  let closed = false;
  let showDeleteConfirm = $state(false);

  function doDelete() {
    if (!existing) return;
    closed = true; // stop the autosave effect re-adding it on this action
    deleteEntry(existing.id);
    onLeave();
  }

  // Autosave: persist the draft on any edit. state.ts debounces the actual
  // encrypt+write, so calling upsertEntry on each change is cheap. Skip the
  // first run (component mount) so opening a fresh entry doesn't immediately
  // save it before the user has touched anything.
  let mounted = false;
  $effect(() => {
    JSON.stringify(draft); // deep-read every field so this reruns on any nested mutation
    if (!mounted) {
      mounted = true;
      return;
    }
    // Persist a plain snapshot, never the reactive draft: upsertEntry stamps
    // entry.updatedAt, and writing that back into the tracked draft would
    // re-trigger this effect forever (effect_update_depth_exceeded).
    if (autosave && !closed) upsertEntry($state.snapshot(draft));
  });

  // --- Undo and discard.
  // History is a stack of whole-draft snapshots (JSON). A burst of edits — a
  // slider drag, a run of typing — counts as one step: the state before the
  // burst is pushed on its first change, and the burst ends after
  // UNDO_GROUP_MS without changes. Undoing writes through autosave like any
  // other edit.
  const UNDO_GROUP_MS = 800;
  const UNDO_LIMIT = 50;
  const serialize = () => JSON.stringify($state.snapshot(draft));
  const initialState = untrack(serialize);
  let lastSeen = initialState;
  let undoStack = $state<string[]>([]);
  let burstTimer: ReturnType<typeof setTimeout> | null = null;
  const dirty = $derived(JSON.stringify(draft) !== initialState);

  function endBurst(): void {
    if (burstTimer) clearTimeout(burstTimer);
    burstTimer = null;
  }
  $effect(() => {
    const cur = JSON.stringify(draft); // deep-read: reruns on any nested change
    untrack(() => {
      if (cur === lastSeen) return;
      if (!burstTimer) {
        undoStack.push(lastSeen);
        if (undoStack.length > UNDO_LIMIT) undoStack.shift();
      } else clearTimeout(burstTimer);
      burstTimer = setTimeout(() => (burstTimer = null), UNDO_GROUP_MS);
      lastSeen = cur;
    });
  });
  $effect(() => endBurst);

  /** Replace the draft's contents with a serialized state, without that
   *  change being recorded as a new undo step or re-running day adoption. */
  function applyState(json: string): void {
    const next = JSON.parse(json) as Entry;
    lastSeen = json;
    const cutoff = getDayCutoff();
    lastDay = journalDayOf(next, cutoff);
    lastDayShared = getVault().entries.some((e) => e.id !== next.id && journalDayOf(e, cutoff) === lastDay);
    Object.assign(draft, next);
  }

  function undo(): void {
    endBurst();
    const prev = undoStack.pop();
    if (prev !== undefined) applyState(prev);
  }

  // Ctrl/Cmd+Z outside text fields; inside them the field's own undo runs.
  function onKeydown(e: KeyboardEvent): void {
    if (!(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey || e.key.toLowerCase() !== "z") return;
    const t = e.target as HTMLElement | null;
    if (t?.closest("input, textarea, [contenteditable]")) return;
    if (undoStack.length === 0) return;
    e.preventDefault();
    undo();
  }

  // Discard: back to the entry as it was when opened, then leave. A new
  // entry that was already autosaved is deleted instead.
  let showDiscardConfirm = $state(false);
  function discard(): void {
    endBurst();
    closed = true; // the autosave effect must not write the draft back
    if (existing) upsertEntry(JSON.parse(initialState) as Entry);
    else if (getVault().entries.some((e) => e.id === draft.id)) deleteEntry(draft.id);
    onLeave();
  }

  // Manual save: a floating button that follows the scroll.
  let saved = $state(false);
  let savedTimeout: ReturnType<typeof setTimeout> | undefined;
  function onSave() {
    upsertEntry($state.snapshot(draft));
    saved = true;
    clearTimeout(savedTimeout);
    savedTimeout = setTimeout(() => {
      saved = false;
    }, 1400);
  }

  const tabsTrigger =
    "seg-item data-[state=active]:bg-ember-dim data-[state=active]:font-semibold data-[state=active]:text-ember-2";
</script>

<div>
  <fieldset class="my-4 rounded-md border border-haze bg-dusk px-[18px] pb-[18px] pt-1.5">
    <legend class="-ml-1 px-2 font-serif text-[1.15rem] font-medium text-ivory">General</legend>

    <div class="my-6 rounded-md border border-haze bg-gradient-to-b from-dusk to-night-2 px-[18px] pb-1.5 pt-[18px]">
      <div class="mb-3.5 font-mono text-[0.7rem] uppercase tracking-[0.18em] text-faint">Today’s readings</div>
      <div class="grid grid-cols-2 gap-x-6 gap-y-3.5 max-[460px]:grid-cols-1">
        <Slider label="Mood" bind:value={draft.metrics.mood} />
        <Slider label="Energy" bind:value={draft.metrics.energy} />
      </div>
      {#if draft.checklists.mood.length > 0}
        <div class="field-label">Mood questions</div>
        <Checklist items={draft.checklists.mood} collapseAfter={3} suggest={(id) => knownChecklistSpecifics("mood", id)} />
      {/if}
      {#if draft.checklists.energy.length > 0}
        <div class="field-label">Energy questions</div>
        <Checklist items={draft.checklists.energy} collapseAfter={3} suggest={(id) => knownChecklistSpecifics("energy", id)} />
      {/if}
    </div>

    <div class="flex gap-4 max-[420px]:flex-col max-[420px]:gap-0">
      <div class="min-w-0 flex-1">
        <DateTimeInput label="When" bind:date={draft.date} bind:time={draft.time} {use24Hour} locale={dateLocale} />
      </div>
      <div class="min-w-0 flex-1">
        <Field label="Location">
          {#snippet children({ id })}
            <LocationInput
              {id}
              bind:value={draft.location.name}
              known={knownPlaces}
              onforget={(name) => void hideLocation(name)}
              onrename={startRenamePlace}
            />
          {/snippet}
        </Field>
      </div>
    </div>
    {#if journalDate !== draft.date}
      <p class="muted small mb-0 mt-1.5">
        Counts for {formatDate(journalDate, dateLocale, { weekday: "short", day: "numeric", month: "short" })} — the
        time is before your {formatClockTime(getDayCutoff(), use24Hour)} day cutoff.
      </p>
    {/if}
    {#if daySiblings.length > 0}
      <p class="small mb-0 mt-1.5 text-ember">
        Updates {formatDate(journalDate, dateLocale, { weekday: "short", day: "numeric", month: "short" })} — sleep and
        checklist answers are loaded from this day's existing entr{daySiblings.length === 1 ? "y" : "ies"}, and saving
        updates them for the whole day. Scores stay per-entry.
      </p>
    {/if}

    <div class="field-label">Entry</div>
    <div class="mt-1.5">
      <Tabs.Root bind:value={mode}>
        <Tabs.List class="seg mb-2.5" aria-label="Editor view">
          <Tabs.Trigger value="write" class={tabsTrigger}>Write</Tabs.Trigger>
          <Tabs.Trigger value="split" class={tabsTrigger}>Split</Tabs.Trigger>
          <Tabs.Trigger value="preview" class={tabsTrigger}>Preview</Tabs.Trigger>
        </Tabs.List>
      </Tabs.Root>
      <div class="grid items-start gap-4 {mode === 'split' ? 'grid-cols-2 max-[560px]:grid-cols-1' : 'grid-cols-1'}">
        {#if mode !== "preview"}
          <textarea
            class="w-full transition-[min-height] duration-200 ease-out motion-reduce:transition-none {mode === 'split'
              ? 'min-h-[200px]'
              : 'min-h-[2.6em] focus:min-h-[200px]'}"
            rows="2"
            placeholder="Write your entry in Markdown…"
            bind:value={draft.body}
          ></textarea>
        {/if}
        {#if mode !== "write"}
          <div
            class="mt-1.5 min-h-[120px] overflow-hidden rounded-sm border border-haze-soft bg-night-2 px-3.5 py-3 font-serif text-[1.02rem] [overflow-wrap:anywhere] [&_:first-child]:mt-0 [&_:last-child]:mb-0 [&_a]:text-ember [&_blockquote]:my-[0.6em] [&_blockquote]:border-l-2 [&_blockquote]:border-ember-line [&_blockquote]:pl-3.5 [&_blockquote]:text-muted [&_code]:rounded-[5px] [&_code]:bg-dusk-2 [&_code]:px-[5px] [&_code]:font-mono [&_code]:text-[0.85em]"
          >
            {@html renderMarkdown(draft.body)}
          </div>
        {/if}
      </div>
    </div>

    <Field label="Tags">
      <TagInput tags={draft.tags} placeholder="Add tag…" {known} {onforget} onrename={startRenameTag} />
    </Field>
  </fieldset>

  <MetricBlock title="Sleep" block={draft.metrics.sleep} tagSuggestions={sleepSuggestions} known={knownSleep} {onforget} onrename={startRenameTag}>
    <div class="flex gap-4 max-[420px]:flex-col max-[420px]:gap-0">
      <div class="min-w-0 flex-1">
        <TimeInput label="Lights off" bind:time={draft.metrics.sleep.lightsOff} {use24Hour} locale={dateLocale} />
      </div>
      <div class="min-w-0 flex-1">
        <TimeInput label="Got up" bind:time={draft.metrics.sleep.gotUp} {use24Hour} locale={dateLocale} />
      </div>
    </div>
    <span class="mt-2 block min-h-[1.1em] font-mono text-[0.82rem] text-ember">
      {sleepDuration === null ? "" : `≈ ${formatDuration(sleepDuration)} in bed`}
    </span>
    <Naps
      bind:naps={draft.metrics.sleep.naps}
      entryDate={journalDate}
      previous={prevNaps}
      {use24Hour}
      locale={dateLocale}
    />
    {#if draft.checklists.sleep.length > 0}
      <div class="field-label">Last night</div>
      <Checklist items={draft.checklists.sleep} collapseAfter={3} suggest={(id) => knownChecklistSpecifics("sleep", id)} />
    {/if}
    <Field label="Dreams">
      {#snippet children({ id })}
        <textarea {id} rows="2" placeholder="Anything you remember dreaming…" bind:value={draft.metrics.sleep.dreams}
        ></textarea>
      {/snippet}
    </Field>
  </MetricBlock>

  <MetricBlock title="Health" block={draft.metrics.health} tagPlaceholder="e.g. headache, workout" known={knownHealth} {onforget} onrename={startRenameTag}>
    {#if draft.checklists.health.length > 0}
      <div class="field-label">Questions</div>
      <Checklist items={draft.checklists.health} collapseAfter={3} suggest={(id) => knownChecklistSpecifics("health", id)} />
    {/if}
  </MetricBlock>

  {#if dirty}
    <button type="button" class="secondary mb-3" onclick={() => (showDiscardConfirm = true)}>
      {existing ? "Discard changes" : "Discard entry"}
    </button>
  {/if}
  {#if existing}
    <button type="button" class="danger" onclick={() => (showDeleteConfirm = true)}>Delete entry</button>
  {/if}

  {#if undoStack.length > 0}
    <button
      type="button"
      class="secondary fixed z-30 inline-flex items-center gap-1.5 rounded-full !bg-dusk-2 !px-4 !py-2.5 shadow-(--shadow-pop) hover:!bg-dusk"
      style="left: max(20px, env(safe-area-inset-left)); bottom: max(20px, calc(env(safe-area-inset-bottom) + 10px));"
      onclick={undo}
      title="Undo (Ctrl+Z)"
    >
      <UndoIcon class="block h-[1.05rem] w-[1.05rem]" />
      Undo
    </button>
  {/if}

  {#if !autosave}
    <button
      type="button"
      class="fixed z-30 rounded-full px-6 py-3 font-semibold shadow-[0_10px_30px_-6px_rgba(232,161,90,0.5)] hover:brightness-[1.06] {saved
        ? 'bg-dusk-2 text-ember'
        : 'text-ember-ink'}"
      style="right: max(20px, env(safe-area-inset-right)); bottom: max(20px, calc(env(safe-area-inset-bottom) + 10px)); {saved
        ? ''
        : 'background: linear-gradient(180deg, var(--color-ember-2), var(--color-ember));'}"
      onclick={onSave}
    >
      {saved ? "Saved ✓" : "Save"}
    </button>
  {/if}
</div>

<svelte:window onkeydown={onKeydown} />

<ConfirmDialog
  bind:open={showDiscardConfirm}
  title={existing ? "Discard changes?" : "Discard this entry?"}
  description={existing
    ? "The entry goes back to how it was when you opened it."
    : "This new entry is removed."}
  confirmLabel="Discard"
  danger
  onConfirm={discard}
/>

<ConfirmDialog
  bind:open={showDeleteConfirm}
  title="Delete this entry?"
  confirmLabel="Delete"
  danger
  onConfirm={doDelete}
/>

<PromptDialog
  bind:open={renameTagOpen}
  title="Rename tag"
  description="Renames it on every entry that uses it."
  label="Tag name"
  initialValue={renamingTag ?? ""}
  confirmLabel="Rename"
  onSubmit={doRenameTag}
/>

<PromptDialog
  bind:open={renamePlaceOpen}
  title="Rename place"
  description="Renames it on every entry recorded there."
  label="Place name"
  initialValue={renamingPlace ?? ""}
  confirmLabel="Rename"
  onSubmit={doRenamePlace}
/>
