<script lang="ts">
  import Slider from "./Slider.svelte";
  import TagInput from "./TagInput.svelte";
  import Field from "./Field.svelte";
  import type { MetricBlock as MetricBlockData } from "../models/types";
  import type { Snippet } from "svelte";

  interface Props {
    title: string;
    block: MetricBlockData;
    tagSuggestions?: readonly string[];
    tagPlaceholder?: string;
    known?: readonly string[];
    onforget?: (tag: string) => void;
    onrename?: (tag: string) => void;
    children?: Snippet;
  }
  let {
    title,
    block,
    tagSuggestions = [],
    tagPlaceholder,
    known = [],
    onforget,
    onrename,
    children,
  }: Props = $props();

  const fallback = $derived(title === "Sleep" ? "restless, nap" : "headache, workout");
</script>

<fieldset class="my-4 rounded-md border border-haze bg-dusk px-[18px] pb-[18px] pt-1.5">
  <legend class="-ml-1 px-2 font-serif text-[1.15rem] font-medium text-ivory">{title}</legend>
  <Slider label={`${title} score`} bind:value={block.score} class="mb-1 mt-2.5 block" />
  {@render children?.()}
  <Field label="Tags">
    <TagInput
      tags={block.tags}
      placeholder={tagPlaceholder ?? `e.g. ${fallback}`}
      suggestions={tagSuggestions}
      {known}
      {onforget}
      {onrename}
    />
  </Field>
  <Field label={`${title} notes`}>
    {#snippet children({ id })}
      <textarea {id} rows="2" placeholder={`Anything about your ${title.toLowerCase()}…`} bind:value={block.note}
      ></textarea>
    {/snippet}
  </Field>
</fieldset>
