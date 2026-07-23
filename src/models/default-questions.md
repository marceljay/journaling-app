<!--
  SOURCE OF TRUTH for the checklist questions seeded into every new journal.

  This file is parsed at build time by `default-questions.ts` (Vite `?raw`
  import). Edit it to change what ships — no code change needed.

  Parsing contract (keep it simple, the parser is deliberately dumb):
    • Only the `## Shipped` section is read by the app.
    • Under it, each `### <Category>` heading (Mood / Energy / Sleep / Health)
      opens a list; every `- ` bullet under it becomes one default question,
      in order. Category names are case-insensitive; unknown ones are ignored.
    • A bullet reading `(none)` is a placeholder and is skipped.
    • The `## Archive` section (and anything outside `## Shipped`) is
      documentation only — never parsed, safe to reword.

  To add a question: put a `- Your label` bullet under the right category in
  `## Shipped`. Ids are derived from the label (slugified) at load, so keep
  labels stable — renaming a shipped label changes its id for *new* vaults,
  though existing entries keep their stored answers (soft-delete contract).
-->

# Default Checklist Questions

The questions below are seeded into new journals and offered as
"restore defaults" in Settings. Today only **Sleep** ships questions; the other
categories start empty and are filled in by each user.

## Shipped

### Mood

- (none)

### Energy

- (none)

### Sleep

- Read a book
- Social media in bed
- Screen-free before bed
- Caffeine after 4pm
- Caffeine after 1pm
- Drank Alcohol
- Ate food close to bedtime
- Woke during the night
- Slept in own bed
- Bed was comfortable
- Stress/Worries/Anxiety before bed time
- Social event or time with friends

### Health

- (none)

## Archive

Questions that shipped in earlier versions but are no longer in `## Shipped`.
Kept for reference so their history and slug ids aren't lost. **Not parsed.**

### Sleep

The initial release (`29e4b31`) shipped the first **ten** sleep questions only —
`Read a book` … `Bed was comfortable`. The last two below were added in
`2deba7b` (*user-defined checklist questions per category*) and still ship:

- Stress/Worries/Anxiety before bed time — _added 2deba7b, still shipped_
- Social event or time with friends — _added 2deba7b, still shipped_

No shipped sleep question has ever been removed, so this archive is otherwise
empty. When you delete one from `## Shipped`, move it here with a note.

## Appendix — questions that never shipped

For completeness, these have lived in the codebase but are **not** defaults:

- **Dev sample vault** (`src/dev/sample.ts`, dev builds only): Mood — _Meditated_,
  _Argued with someone_; Energy — _Exercised_, _Skipped lunch_; Health —
  _Headache_, _Drank 2l+ water_. Used to exercise custom questions and generate
  correlations; not seeded into real vaults.
- **Sleep tag suggestions** (`SLEEP_TAG_SUGGESTIONS`) are quick-pick *tags*, not
  checklist questions: `restless`, `woke early`, `slept through`, `insomnia`.
