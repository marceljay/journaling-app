# Changelog

All notable changes to this project are documented here.

## [Unreleased]

### Added
- **Question details in Statistics.** For checklist questions that collect
  details on a "yes" (e.g. "Took medication?" → which ones), a new
  **Question details** section counts how often each detail was listed,
  once per day, and on how many "yes" days any detail was given.
- **Filter the entry list.** A **Filter** button (funnel icon) replaces
  the tag button and opens one panel: tags in use, plus conditions on
  checklist answers ("Read a book: Yes") and reading levels ("Mood ≥ 6",
  "Health ≤ 4" for Mood, Energy, Sleep or Health). Everything combines,
  together with search; unanswered or unrated entries never match.
- **Open the full chart from the journal.** The mini trend above the
  entry list has an expand button that opens the full-page chart for the
  metric it is showing.
- **Entry preview on the full trend chart.** The selected point's panel
  shows all four readings of that entry (the charted one highlighted) and
  the first ~280 characters of its text, Markdown marks removed, above
  "Open entry".
- **Sick days in Statistics.** A day whose average Health is below a
  threshold on the 0–10 Health scale (Settings → Statistics, decimals
  allowed, default 9, i.e. 90%) counts as a sick day.
  Statistics shows the count per year, as a share of the days you scored
  and of the whole year (so far, for the current year), plus an estimate
  for the full year that assumes unscored days were like the scored ones.

### Changed
- **Filter panel redesigned.** It uses the same panel, labels and
  controls as Settings: a "Filters" heading with "Clear all filters", the
  active conditions as chips, and an inset box to compose a condition —
  pick a reading or question, choose Yes / No or at least / at most on a
  segmented control, set the level with − / + and press "Add condition".
  Tags are outlined chips that fill in when picked. Every dropdown in the
  app now has the same chevron, and number fields no longer show the
  browser's spin arrows.
- **Trends in Statistics.** Trends is now the first section, with the
  four charts stacked full width. Every trend chart has date labels along
  its bottom edge, at whole hours, days, weeks, months or years depending
  on the range shown, ending with "Today" (or the end date) at the right
  edge. On the cards a tapped point now stays selected. The small charts
  (Statistics cards, journal trend) show just the average; the full-page
  chart counts "N entries" instead of "N pts". The full-page
  chart has ‹ and › buttons that step to the previous or next entry, so
  a point can be read without hitting it with a finger, and a range
  slider under it, an overview of the whole
  journal with the visible window marked: drag the window to move
  through time, drag its edges to zoom, or tap elsewhere to jump there.
  The range buttons read "Past 7d", "Past 30d", "Past 90d" (and "All" on
  the full chart) instead of Week / Month / Quarter, and are outlined
  chips rather than tabs, so they no longer look like the metric
  switcher; on a wide screen they share its row. The 90-day range was
  91 days before.
- **Sleep section of the editor.** Lights off and Got up sit side by side
  on phones too, and each reading's free-text field is labelled by its
  reading ("Sleep notes", "Mood notes") instead of "Context".

### Fixed
- **"New version" bar hidden on iPhone.** The bar now sits inside the
  sticky app bar, below the status bar, on every page; it used to sit
  above the app bar at the very top of the page, behind the iOS status
  bar and scrolled away under the app bar. Settings → About gains an
  **Updates** row showing the last check ("Up to date", "Update ready",
  "Offline", …) with **Check now** / **Reload**. A version that finished
  downloading in an earlier session is offered as soon as the app opens.
- **Result count while filtering.** Searching or filtering the journal
  shows "N of M entries" above the list, with a "Clear filters" link.
  On narrow phones the toolbar's Stats button shows only its icon, so
  the Filter button and its count are no longer cut off at the edge.
- **App bar and toolbar shifting between pages.** A Settings row too wide
  for a phone screen could make the whole page wider, moving the app bar
  icons and shrinking everything; rows now wrap and the page never scrolls
  sideways. The buttons under the app bar (New entry, Stats, Filter,
  search, Journal) now share one height on every page, and the journal's
  "All stats" button is called "Stats" like everywhere else.
- **Undo button in the editor.** The floating Undo button has a solid
  background, so text scrolling underneath no longer shows through it.

## [0.7.0] - 2026-11-27

First tagged release. Everything the app has gained since development
started is listed below.

### Fixed
- Face ID / Touch ID setup no longer fails on iOS when the passkey's
  secret needs a second prompt: Settings shows a "Confirm passkey"
  button for that step instead.
- **Chrome offers to save the password right after unlocking**, not later
  when you open Stats. The saved login is filed under the journal's name.
- **No outline around the journal name after unlocking.** Focus still moves
  to the page title so screen readers start at the top, but the title no
  longer draws a focus ring.
- **The installed app picks up new versions.** It now checks for an update
  every time it comes back to the foreground and hourly while open, and
  shows a **New version available · Reload** bar instead of silently
  staying on the old version. Settings → About shows when the build was
  made.
- **Changing an entry's date no longer carries over another day's answers.**
  A new entry starts from the checklist answers and sleep already logged
  that day; moving it to a day with no entries kept them, so a past day
  was filled with today's answers. It now gets the entry's own answers
  instead (blank for a new entry). Moving it to a day that has entries
  still loads that day's answers.
- **The month scrubber on the list is visible on phones.** It was placed in
  the margin beside the content column, which a phone does not have, so it
  sat almost entirely off-screen.
- **A wrong password or PIN is no longer wiped at once.** The typed text
  stays so a typo can be fixed, and clears after 10 seconds unless you edit
  it. The password field has a Show/Hide button, and no longer
  auto-capitalises or autocorrects on iOS.
- **Scrolling past a slider no longer changes the rating.** On touch, a
  finger landing on a slider no longer sets it straight away: a tap sets
  the value, a sideways drag moves it, and an up-or-down swipe scrolls the
  page and leaves the rating alone. A touch that stops a scroll in motion
  is ignored. Mouse and keyboard are unchanged.
- **A failed save is no longer silent.** Autosave writes in the background and
  used to swallow errors — a full disk, a browser refusing storage on a saved
  offline copy — leaving edits alive only in the open tab. A failed write now
  shows a persistent warning at the top of the page, announced to screen
  readers, that clears on the next successful save.
- **Password managers and the lock screen.** Password fields now carry the
  attributes managers key on, so saving and filling the journal password works
  the way it does on any other site. The session PIN and a backup file's
  password are deliberately marked as *not* the journal password, so a manager
  never offers to overwrite the real one with them — there is no password
  reset in this app.
- **Screen readers.** Every input on the welcome and lock screens now has a
  name, as does each slider's numeric readout. Errors on those screens, in
  Settings and in dialogs are announced when they appear; Settings
  confirmations are announced politely. Unlocking announces itself and moves
  focus to the page title instead of leaving it nowhere.
- **iOS no longer zooms into small inputs.** The last five text controls under
  16px (checklist editor, timezone picker, slider readout, date and time
  fields) are at 16px, so Safari keeps the layout put when you tap them.
- **Slider tracks are 24px tall** (were 22), the minimum tap target.
- **Reduced motion** is honoured by the checklist editor's reorder animation,
  the month jump in the list, the toggle switch and the editor's resize.

### Changed
- Faster first load: Settings, Statistics, the trend view and the
  password hashing code now load when first needed, so the main script
  drops from about 560 kB to 471 kB. They are still cached for offline use.
- Lock screen: the password field's Show/Hide text is now an eye icon,
  and the Unlock button appears only once a password or PIN is typed.
- **The month scrubber appears only while you scroll.** It is now a
  floating, frosted panel over the right edge of the list (in the margin on
  wide screens) that fades in as you scroll down and out a moment after you
  stop, so it no longer takes space or sits on top of the card borders.
  While you drag along it, a label shows the month you are on.
- **Checklist answers are radio groups.** Yes / No / — on each question now
  work like one choice: arrow keys move between the three, and a screen
  reader hears the skipped state as a chosen answer ("Don't know / skip,
  selected") instead of a button that isn't pressed. Looks the same.
- **One kind of field.** The tag field, the date-and-time field, the sleep time
  fields and the search pill now share a single bordered box with the same
  padding, fill and focus ring as a plain input, so a form reads as one set of
  controls rather than four styles. Tag remove buttons grew to a 24px target.
- **Readable in daylight.** The day theme's ember accent and its secondary and
  placeholder text were too pale on cream to meet the WCAG contrast floor (the
  accent sat at 3.0:1, placeholders at 2.2:1). Both are now deepened so every
  reading, hint and link passes 4.5:1; the night theme's placeholder text got
  the same treatment. A focused input now shows a solid ember border instead of
  the translucent one, so the focus state itself clears 3:1 in both themes.
  Nothing else in the palette moved — the hairline borders and the surfaces are
  as they were.

### Added
- **Unlock with a passkey.** Turn it on under Settings → Encryption; the
  lock screen then offers **Unlock with passkey** above the password. The
  passkey can be the device's own (Face ID / Touch ID) or one in a password
  manager that supports passkey encryption (PRF), such as iCloud Keychain,
  Google Password Manager, 1Password or Bitwarden. Unlike the session PIN it
  keeps working after the app is closed, which on iPhone is most of the
  time; changing the password turns it off. Needs HTTPS.
- **Undo and discard in the entry editor.** An **Undo** button appears in
  the bottom-left corner once you change something; each tap steps back
  one change (a whole slider drag or a burst of typing counts as one), and
  Ctrl/Cmd+Z does the same outside text fields. **Discard changes** puts
  the entry back the way it was when you opened it; on a new entry,
  **Discard entry** removes it.
- **Lock button.** A padlock next to Settings locks the journal at once.
  On a journal without a password it first asks you to choose one, turns
  on encryption with it, and then locks.
- **New entry for a past day.** Hold **+ New entry** for a second (or
  right-click it) to pick Yesterday, 2 days ago, or any earlier date; the
  entry starts on that day with blank answers. A tap still creates one for
  now.
- **Trendlines on the Stats charts.** A new **Trendline** toggle in the Trends
  section overlays a smoothed **moving average** — a cool-toned line that reads
  through the day-to-day noise to the underlying drift — on all four trend cards
  at once, and the full-page chart carries the same setting (where it re-smooths
  whatever window you've zoomed to). The preference persists across reloads. It
  needs a handful of points to be meaningful, so it stays hidden on charts with
  only a few.
- **A full-page chart for each metric.** Every trend card on Stats carries the
  usual expand icon in its corner; it opens that metric on its own page, tall
  enough to read, where you can **zoom and pan across your whole journal** —
  pinch, drag, scroll-wheel, or the buttons under the chart. Week / Month /
  Quarter / **All** set where you start, and the other three metrics are one tap
  away, so you can compare without going back. Zooming clamps to the journal's
  real extent, so panning can't drift off into empty time. The Stats cards
  themselves stay as they were: a glance, not a control panel.
- **Tap a point to see that entry** — its weekday, date, time and value, with an
  "Open entry" link straight into the editor. Tapping it again clears it; on a
  desktop, hovering previews without pinning.
- Trend charts respond to touch at all now: they previously answered only to a
  mouse hover, so on a phone the readout was simply unreachable. On the full-page
  chart, horizontal drags pan while vertical drags still scroll the page.
- **Offline copy**: Settings → "Offline copy" saves the whole app as a single
  self-contained HTML file (~1.4 MB — every script, stylesheet and font inlined,
  no service worker, no manifest). Open it from a disk, a USB stick or a synced
  folder and it runs with no server and no network. It holds the app only, not
  your entries — a saved copy starts empty, and export/import moves the journal
  across. The file is precached, so you can save a copy while already offline.
- Settings now ends with an **About** section naming the commit the app was
  built from — short sha, its date, and a `+dirty` marker when the build came
  from uncommitted changes. The sha links to that exact commit on GitHub, and a
  **Source code** row links to the repository. Useful for telling which build an
  installed PWA is actually running when something looks wrong.
- Stats now treat the day as a 24-hour timeline instead of collapsing it to one
  number. The **Trends** charts plot one point per entry (no more same-day
  averaging), spaced by real time — two entries a couple of hours apart sit close
  together, entries days apart sit far — and the scrub readout names the entry's
  date, time and value. Sleep stays a single nightly point per day.
- New **Time of day** section: the average of each momentary reading
  (mood/energy/health) by the hour you logged it, across every entry — so an
  afternoon energy dip or a bright-evening mood becomes visible. Sleep is left
  out, since its score is last night's rather than the log time's. (The sample
  journal now logs a few times a day so these views have shape.)
- Both trend charts now mark **each entry with a dot** and draw the line
  **faint and dashed across gaps** of more than a day, so interpolated stretches
  (where nothing was logged) read as estimates rather than real readings.
- The home-page trend strip uses the same per-entry, time-spaced model as the
  Stats trends (it previously averaged each day into one evenly-spaced point).
- Checklist questions can now list specifics: flag a question in Settings (the
  list icon on its row) and answering it **yes** reveals a tag-style field to
  name details — "Took medication?" → *Ibuprofen*, *Vitamin D*. The specifics
  are saved with the entry and offered back as quick-picks next time; flipping
  the answer away from yes keeps them, so nothing is lost.
- The Stats **Trends** charts are now scrubbable: move the pointer across any of
  the four sparklines to snap to the nearest logged point — the card's readout
  swaps from the average to that day's value (or that week's, on the Quarter
  view), with its date.
- The default checklist questions now live in an editable markdown file
  (`src/models/default-questions.md`), parsed at build time, so the shipped set
  can be changed without touching code. The file also documents the questions'
  history and never-shipped ones.
- Filter the journal list by tag: a new **#** toggle next to search opens a
  chip row of every tag currently in use, across general/Sleep/Health alike.
  Selecting one or more narrows the list to entries carrying all of them
  (combines with text search); a badge on the toggle shows how many are
  active, and **Clear** resets it.
- Unwanted tag suggestions can be removed for good: an **Edit** toggle at the
  end of each quick-pick row turns the chips into remove buttons (×) — both
  tags from your own entries and Sleep's built-in suggestions (restless, woke
  early, slept through, insomnia), for anyone who doesn't want to see them.
  Doesn't touch any entry: the tag stays on every entry that carries it, and
  only stops being *offered*. Deliberately adding the tag to an entry again
  brings the suggestion back, so a dismissal can't strand you.
- Tags and places can be renamed from the suggestion rows: in edit mode each
  one carries a pencil next to its ×, and renaming rewrites that tag or place
  on **every entry** that uses it — one edit fixes a typo across months of
  journal. Entries already carrying the new name absorb the rename instead of
  ending up with the tag twice. Curated built-in suggestions have no pencil:
  there is no entry behind them to rewrite.
- The suggestion edit toggles now say what they edit — **Edit Tags** on the tag
  rows, **Edit Suggestions** in the Location dropdown.
- Quick-picks are now drawn from the entries themselves — a tag is offered
  while some saved entry still uses it, plus the curated built-ins. Previously
  they came from an append-only vocabulary, which meant a tag typed into a
  field and deleted again (autosave persists it the moment you type) was
  suggested forever, and a dismissed tag came back the next time any entry
  carrying it was saved. Neither happens now. An imported vocabulary of tags no
  entry uses is likewise no longer offered.
- Location quick-picks: the field opens a dropdown of places you've written
  before, ranked by how often and how recently you used them, and drawn from
  the entries themselves — a place appears once an entry mentions it and stops
  being offered when none does. Free text is always allowed; the list is a
  shortcut, never a constraint. Its **Edit** toggle dismisses a place for good,
  on the same terms as tags: entries keep the location they were saved with,
  and moving an entry to that place again brings the suggestion back.
- A live password strength meter under every field where a new password is
  chosen (onboarding, enable encryption, change password, import's "set a new
  password"). Scoring is zxcvbn (pattern and common-password analysis, not a
  naive character-mix rule), with a one-line tip when the password is weak.
  Advisory only — no password is ever rejected for being weak.
- The project is now MIT-licensed (`LICENSE`), replacing the previous
  "all rights reserved" placeholder in the README.

### Fixed
- Trend dots no longer render skewed into slanted ellipses on iOS/Safari. The
  chart plotted into a horizontally-stretched coordinate space and leaned on
  `non-scaling-stroke` to keep the dots round — which WebKit skews under that
  stretch. The plot now uses a measured, 1:1-pixel coordinate space and draws
  real circles, so dots stay round in every browser.
- Opening Settings or Stats while writing a **new** entry and pressing Back no
  longer drops you onto a fresh blank entry — it returns to the journal list
  (a saved entry still returns to itself).
- The app bar is now the same height on every page; the journal list's header
  was a few pixels taller than the sub-pages.

### Changed
- **Habit correlations** are grouped under a single category heading
  ("Sleep questions", "Mood questions", …) instead of repeating the category on
  every row — which read "Sleep" on every line when all your questions are Sleep
  questions.
- The correlation readouts explain themselves. A row used to read
  `▲ 0.45 · n18`; the sample size is now spelled out (`· 18 entries`), and both
  correlation sections carry an ⓘ that says what the number is: a correlation
  from −1 to +1, what ▲/▼ mean, that under 0.3 is faint (which is why those
  rows are dimmed), and that a strong number over few entries is most likely
  coincidence. The explanation is a tap-opened popover rather than a hover
  tooltip, so it works on touch.
- Settings: the "European dates" toggle is now labelled "European date format
  (DD/MM/YYYY)" — the format it selects, rather than a demonym.
- The Back button is now deterministic instead of replaying browser history:
  from an entry it always returns to the journal list; from Statistics or
  Settings it returns to the page they were opened from (the list or an
  entry). Hopping between Statistics and Settings no longer stacks up — Back
  (including the browser/gesture back) skips the hops, and after a reload or
  deep link Back goes to the journal list rather than leaving the app.
- Tag quick-pick chips now *move* into the field when tapped: a picked tag
  leaves the suggestion row (no more duplicate highlighted chip below the
  field) and returns to the row if removed from the field.
- Encryption keys are now derived with Argon2id (64 MiB memory-hard, via WASM)
  instead of PBKDF2, making brute-force attacks on a leaked backup file vastly
  more expensive — especially on GPUs. Existing PBKDF2-encrypted vaults and
  exports still open, and are silently re-encrypted with Argon2id the next
  time they're unlocked with the password. Unlock takes well under a second on
  modern hardware.
- Tag quick-pick chips are now scoped to where a tag has actually been used:
  a tag applied only under Health no longer shows up as a suggestion under
  Sleep (or vice versa), and the general Tags field only offers general tags.
  Never-used vocabulary tags (e.g. from imports) appear under the general
  Tags field only.
- Tag quick-pick chips under tag fields are now ordered by use — tags on the
  most entries first, ties broken by most recent use — instead of
  alphabetically, so your go-to tags sit in the visible row before "+n more".
  Never-used vocabulary tags (e.g. from imports) stay alphabetical at the end.
- Statistics and Settings now carry a persistent nav toolbar — Journal and Stats
  buttons plus the same collapsible search as the list — so you can move between
  pages and search without going back first. On those pages the search filters
  the page itself: Settings narrows to the matching setting groups, Statistics to
  the matching sections. The list's search field was extracted into a shared
  component so all three pages behave identically.
- List toolbar: the "+ New entry" button is shorter and now sits beside an
  "All stats" button (jumps straight to Statistics) and a search control.
  Search collapses to a magnifying-glass button that expands into a field on
  click and folds back when left empty.
- Home trend strip: the metric selector (Mood / Energy / Sleep / Health) is now
  a vertical column on the left with the sparkline beside it, so the strip takes
  less vertical space than the old selector-row-above-chart layout.
- Today's date now sits directly under the journal title in the app bar as a
  masthead, instead of on its own full-width line below the toolbar.
- Settings redesigned as compact one-setting-per-line rows: on/off preferences
  (autosave, 24-hour time, European dates, encryption, session PIN, folder sync)
  are now switches instead of "Switch to …" buttons, the journal name is a single
  inline box, and the long explanatory paragraphs moved behind an info (ⓘ)
  tooltip on each row so the page reads at a glance. Password & PIN folded into
  the Encryption section. Every toggle/button row is a fixed, equal height with
  its control centred, and on/off tooltips put each state on its own line.
- Consistent group framing across screens: Settings and Statistics now use the
  same fieldset-with-legend group box as the entry editor — the heading sits in
  the box's top border in the same serif style everywhere, instead of Stats
  using plain sans headings inside the box. Settings name field, timezone
  select, and action buttons shrunk to match the denser layout, and section
  margins evened out.
- App icon redesigned in the ember palette (a dark journal card with an ember
  header rule and bookmark), replacing the off-brand purple placeholder; the
  192/512 PNGs were regenerated to match.
- Trend sparklines (home strip and Statistics) auto-fit their vertical scale
  to the plotted values instead of always spanning 0–10, so a metric that
  hovers near the top of the range no longer reads as a flat line. A minimum
  span keeps small day-to-day variation from being exaggerated, and two faint
  numbers at the left edge mark the top and bottom of the current scale.
- Checklist question editor (Settings): the up/down arrow buttons are replaced
  by a drag grabber — drag a question to any position (touch works too), or
  focus the grabber and use the arrow keys. Rows animate as they make room.

### Security
- Patched three flagged dependencies (`npm audit` → 0 vulnerabilities), all
  in-range patch bumps with no API change: `dompurify` 3.4.11 → 3.4.12 (the
  runtime Markdown sanitizer — the only shipped one of the three), and the
  build-only transitives `brace-expansion` 2.1.1 → 2.1.2 and `fast-uri`
  3.1.3 → 3.1.4 (both under `vite-plugin-pwa`, never bundled into the app).

### Added
- Previously used tags now appear as quick-pick chips under every tag field
  (entry tags, sleep, health), alongside the curated suggestions — tap to
  toggle, "+n more" to expand, and typing in the field filters the chips
  (replacing the old native autocomplete dropdown). Tag fields also match the
  app's standard input framing now.
- Naps feed statistics: the Stats sleep box shows days napped, average nap
  length and fell-asleep tallies (counted per journal day), and once any nap
  is logged the habit correlations gain a "Napped" row correlating nap days
  against all four readings. An editor notice under the When field
  ("Updates <day> …") now flags when a date lands on a day that already has
  an entry, and the day's sleep block and answers load into the draft.
- Linked day-facts across a day's entries: creating a second entry for the same
  journal day starts it from the day's existing checklist answers and sleep
  block (score, lights-off/got-up, naps, dreams) instead of blank, and saving
  any entry mirrors those day-facts onto the day's other entries — so the
  evening entry can revise the sleep score without re-entering the morning's
  answers. Mood/energy/health stay per-entry (re-scoring the moment is what a
  second entry is for), and day-scoped statistics (sleep average, nights
  logged, checklist percentages) count each journal day once, not once per
  entry.
- Sample journal: a "Load sample journal (100 entries)" link on the onboarding
  screen seeds a deterministic 100-entry unencrypted vault (~4 months of
  entries whose habit answers statistically drive the scores) for exercising
  the UI, stats and correlations — useful for trying the app out before
  committing real entries. Available in production builds as well as dev; the
  sample is a lazily-imported chunk, fetched only when the link is clicked.
- Journal-day cutoff: an entry made after midnight still counts for the day
  it describes. The When field always holds the real wall-clock date/time; the
  day an entry *counts for* is derived from it — any entry timed before the
  cutoff (Settings → Date & time → "New day starts at", default 02:00) belongs
  to the previous day, everywhere: list grouping and card labels, statistics,
  the trend strip, and the heatmap. The editor shows "Counts for …" under the
  When field whenever the cutoff applies, and the entry card marks the time
  flight-timetable style ("Wed 15 Jul · 01:00 +1") since the clock time falls
  on the next calendar day. Changing the cutoff re-buckets existing entries
  consistently, since nothing is stored twice.
- Naps under the Sleep block: log each nap with the day it was taken (Today or
  Yesterday — the sleep section describes last night, so yesterday's naps are
  the ones that affected it), a start time, a duration in minutes, and a
  "Fell asleep?" answer (Yes / Almost / No). Naps already logged in the
  previous day's entry are shown as a read-only line when you open today's
  nap section, so they don't need re-entering.
- The vault's data-schema version is now mirrored in the plaintext header of
  every stored/exported file (next to the envelope-format version and journal
  name), so schema conflicts are debuggable without decrypting. Importing a
  file with a newer schema than the app understands fails up front with a
  clear "update the app" message instead of a generic import error.
- Journals can be named (optionally, at onboarding or under Settings →
  Journal). The name greets you on the lock screen, titles the home view,
  prefixes export filenames, and identifies backups in the import password
  prompt and merge dialog ("Merge “Work” into your journal?"). It rides in
  plaintext on the envelope by design — the lock screen shows it before
  decryption — so don't put secrets in it (noted in SECURITY.md); restoring a
  backup during onboarding prefills its name.
- Importing a backup into an already-open journal now confirms the merge first:
  a dialog previews how many entries are new vs. updates (entries are matched
  by their unique id — imported wins, nothing is deleted) and, when the journal
  is encrypted, asks which password to use afterwards: keep the current one
  (default), adopt the backup's, or set a new one. Changing it clears the
  session PIN as usual.
- Night / Day / System theme switcher under Settings → Appearance. Day is the
  same logbook by morning light — warm paper surfaces, ink text, the ember
  accent deepened for contrast — while Night remains the classic dusk look.
  System follows the OS preference live. The choice is stored on the device
  (outside the vault) so the lock screen is themed before unlock, and a boot
  script applies it pre-paint to avoid a flash.
- Trend strip on the home page: a sparkline of the last 14 days sits above the
  entry cards, switchable between Mood, Energy, Sleep and Health (daily means,
  gaps where nothing was logged). Moving the pointer across it scrubs day by
  day — a dot marks the day on the line and the readout shows its date and
  value in place of the average. Hidden while searching or when the fortnight
  is empty.
- The timeline scrubber (right edge) now highlights the month you are currently
  scrolled to, updating as you scroll.
- Custom checklist questions per category. The yes/no questions were previously a
  single hardcoded Sleep list; now every category (Mood, Energy, Sleep, Health)
  has its own question set you edit under Settings → "Checklist questions"
  (add/rename/reorder/delete, plus "Restore defaults" for Sleep). Questions
  appear under their category in the editor, and their answers feed the Stats
  "Checklist answers" summary and habit correlations across all categories.
  Each question has a **stable id** that answers are keyed
  to, so **renaming** a question keeps all of its past answers — you can rephrase
  freely without losing data or creating duplicates. **Adding** a question shows
  it as unanswered on past entries (answer it retroactively); **deleting** one
  hides it, and because ids are derived from the label, re-adding the same
  wording recovers prior answers (a soft delete). Existing Sleep answers migrate
  automatically and Sleep is still seeded with the original 12 questions.
- Password-setting prompts (Change password, Enable encryption) now require the
  password to be typed twice and won't submit unless both entries match, so a
  mistyped password can't silently lock you out. All password fields also gained
  a show/hide (eye) toggle to reveal what you typed.

### Fixed
- Habit×Sleep correlations no longer weight a multi-entry day once per entry:
  both sides of those pairs are day-facts, so they now count one sample per
  journal day (mood/energy/health pairs still count every entry — those are
  rated per entry).
- Import/export now survives iOS. Three separate bugs stacked: the file
  picker's `accept` filter maps to UTIs on iOS, greying out `.journal` files
  in the Files picker — removed (files are validated after parsing instead);
  the picker's input element was never attached to the DOM, which iOS Safari
  may garbage-collect mid-pick so choosing a file silently did nothing — now
  attached hidden, and dismissing the picker settles cleanly instead of
  leaving the import hanging; and desktop export revoked the download's
  object URL synchronously, racing the browser's read of the blob and
  truncating the exported file to 0 bytes (Safari-prone) — revocation is now
  deferred.
- Session PIN toggle (Settings) now reflects reality — setting a PIN via the
  prompt flips it on, removing one flips it off. Previously the switch never
  moved: the PIN lives in sessionStorage, whose writes bypass the app's reactive
  state bump, so the toggle read stale and a set PIN looked like it hadn't taken.

### Removed
- Folder auto-sync (File System Access API). It existed for multi-device use,
  but the API never ships on iOS or Firefox and is disabled by default in
  Brave, so it couldn't serve that purpose; Export/Import is the supported
  transfer path. A previously bound folder handle left in IndexedDB is simply
  ignored.

### Changed
- Search now matches only text you wrote — body, tags, location, notes,
  dreams, and the date — and no longer matches checklist answers. Answering
  "yes" to a question used to put its wording into the search index, so common
  words from question labels ("bed", "sleep") lit up nearly every entry.
  Question answers are aggregated in Stats instead.
- Segmented button groups — the editor's Write/Split/Preview tabs, the Stats
  period tabs, and the tri-state "Last night" checklist (Yes/No/—) — dropped
  their boxy outer border and per-button dividers for a cleaner borderless
  segmented control: a subtle inset track with a pill on the active/selected
  item. Centralized as shared `.seg` / `.seg-item` styles (the two tab groups
  were duplicated class strings before).
- Sleep's "Lights off" and "Got up" times now use the same segmented Bits UI
  time field as the entry's "When" picker, instead of the browser's native
  `<input type="time">` — so every time entry looks and behaves the same. An
  unset sleep time still stays blank (shows placeholder dashes) rather than
  defaulting to 00:00.

### Fixed
- Renaming or deleting a checklist question now shows up in Stats and Habit
  correlations immediately: those readers resolve labels from the current
  question definitions at read time instead of the per-entry snapshot, which
  only reconciled on the next unlock. Deleting still leaves stored answers
  untouched (re-adding the same wording recovers them).
- Importing a backup made before the custom-questions feature now normalizes
  its entries during the merge (previously their sleep-checklist history was
  invisible in Stats/search until the next unlock), and the backup's question
  definitions are folded in by id so answers to questions you don't have yet
  stay visible.
- Two checklist questions with the same wording no longer crash the Stats
  page: the "Checklist answers" and "Habit correlations" lists are keyed by
  the stable question id instead of the (collidable) label.
- Restoring a backup during onboarding no longer forces choosing a new
  password: the password that decrypted the backup is kept for this device by
  default, with a "Use a different one" opt-out (and a way back). Unencrypted
  backups still ask you to set one.
- A wrong password on an encrypted backup (onboarding restore and Settings →
  Import) now re-opens the password prompt with an inline error instead of
  discarding the picked file and making you select it again.
- The "When" and "Location" fields in the editor sat misaligned: the date/time
  box had no top margin below its label (plain inputs get 6px) and its 28px
  calendar button made it taller than a text input. The box now carries the
  same label gap and the in-field calendar trigger fits under the text line
  height, so the two fields align exactly in their side-by-side row.
- Date/time picker: the calendar trigger and the prev/next month buttons showed
  no icon and looked like chunky filled blocks. They're `<button>`s that
  inherited the global filled-button base (`px-4 py-2.5 bg-dusk-2`), whose
  padding collapsed the icon out of view. All three are now a single consistent
  ghost-icon-button style with the padding/background reset and explicitly-sized
  glyphs.
- Deep links to an entry (`#/entry/:id`) opened directly now load that entry
  instead of bouncing to the list — the redirect no longer fires while the
  vault is still booting or locked.
- App-wide freeze on the first edit to any entry: two independent Svelte 5
  `$effect` loops (the store-to-Svelte bridge's version counter, and the
  Editor's autosave effect re-triggering on its own `updatedAt` stamp) threw
  `effect_update_depth_exceeded` and froze all interactivity. Both loops are
  now broken — the bridge untracks its own read, and autosave persists a
  snapshot of the draft instead of the live reactive object.
- Rebuilt the Mood/Energy/Sleep/Health metric sliders as a custom
  pointer-driven "cell slider" (discrete ember cells filled by the accent
  color) — the previous native `<input type="range">` was broken by the
  global input reset and dragged poorly on touch. Same `{label, value}` API,
  0–10 range, keyboard-accessible, editable numeric readout.

### Added
- Date format setting (Settings › Date & time): dates default to the European
  order (DD/MM/YYYY) and can be switched to US (MM/DD/YYYY). Drives the date
  picker's segment order and all numeric date displays across List and Stats.
- Component/DOM test infrastructure: Vitest wired with the Svelte plugin and
  `@testing-library/svelte`, so `Slider` pointer/keyboard interactions and the
  Editor's autosave reactivity are now covered end-to-end in a `jsdom`
  environment, alongside the existing node-environment logic tests.

### Changed (architecture)
- Rewrote the entire UI layer in Svelte 5 (runes) + Tailwind CSS 4, using Bits
  UI for headless accessible components. Every view (List, Editor, Stats,
  Settings, Lock, Onboarding) is now a `.svelte` component; the hand-rolled
  hyperscript DOM helper (`ui/dom.ts`) and the 794-line hand-written
  `styles.css` are gone, replaced by Tailwind utilities driven from design
  tokens defined once in `app.css`.
- Settings' password/PIN prompts and destructive confirmations, and the
  Editor's delete confirmation, now use Bits UI `Dialog`/`AlertDialog`
  instead of native `prompt()`/`confirm()` — a real accessibility upgrade,
  not just a like-for-like port. The markdown Write/Split/Preview toggle and
  the Stats period switcher use Bits UI `Tabs`.
- The business-logic layer (`state.ts`, `models/`, `crypto/`, `stats/`,
  `search/`, `sync/`, `router.ts`, `lib/sleep.ts`, `lib/datetime.ts`) is
  framework-agnostic and was **not** rewritten — only wrapped with a small
  reactive adapter (`lib/store.svelte.ts`) so Svelte components can observe
  `state.ts`'s existing pub/sub. All 54 existing Vitest tests pass unchanged.
- Editor's autosave changed from a single delegated DOM event listener
  (`input`/`change`/`click` on the editor root) to one `$effect` that
  deep-watches the draft object, so it's now driven by actual data changes
  rather than event bubbling.

### Added
- Tests for the session-PIN quick-unlock (`src/crypto/pin.test.ts`): master-key
  wrap/unwrap round-trip, wrong-PIN attempt countdown, lockout + wrap wipe after
  the max attempts, and the no-session fallback. Also covers `decryptWithKey`
  directly (derived-key, wrong-key, and plaintext-envelope paths).
- Test suite (Vitest) covering the pure-logic modules — crypto round-trip,
  checklist reconciliation, stats/trends/heatmap, correlations, sleep-time and
  search helpers — plus domain-specific custom matchers (e.g. `toBeEncrypted`,
  `toHidePlaintext`, `toRejectPassword`, `toAnswerQuestion`,
  `toHaveNoStaleSleepQuestions`, `toBePositiveCorrelation`) that make the tests
  read like specifications. Run with `npm test`.
- Offline-first journaling PWA (Vanilla TS + Vite, installable, works offline).
- Structured daily entries: Markdown body, tags, time of day, mood/energy
  sliders, and Sleep and Health blocks (0–10 score + tags + context note).
- Scores accept decimals (drag the slider or type an exact value like 7.5).
- Sleep block has a "Last night" checklist with a tri-state answer per question
  (Yes / No / — for don't-know), so unanswered items can be excluded from
  statistics. "Yes" items are searchable.
- Location field per entry (free-text place name), shown on the entry card and
  searchable.
- Sleep block: "Lights off" and "Got up" times with a live in-bed duration
  readout, plus quick-pick tag suggestions (restless, woke early, slept
  through, insomnia).
- Sleep block: free-text "Dreams" field (searchable).
- Sleep checklist shows 3 questions by default with a "Show more" toggle for
  the rest.
- Saved tag vocabulary: tags you create are stored in the vault (so they're
  included in export) and offered as autocomplete in every tag field.
- Markdown entry field has a Write / Split / Preview view toggle (defaults to
  Write).
- Per-field tag suggestions: Location offers home / travelling.
- Two more sleep questions — "Slept in own bed" and "Bed was comfortable";
  existing entries gain new default questions when opened.
- Statistics view: entry count and date range, average mood/energy/sleep/
  health, average time in bed, last-night habit rates (yes-share, excluding
  don't-know), and most-used tags.
- Statistics trends: per-metric (mood/energy/sleep/health) sparkline charts
  with a Week / Month / Quarter range toggle.
- Logging cadence visualizations: entries-per-weekday bars (to spot the days
  you log least) and a 16-week contribution-style heatmap of logged days.
- Habit correlations: point-biserial correlation between each sleep question
  (yes/no, don't-know excluded) and each metric slider, gated by a minimum
  sample size and shown as suggestive-only. See ARCHITECTURE.md for the
  reasoning (why questions, not tags, are the correlational substrate).

### Fixed
- Sleep checklists are now reconciled to the current question set on load:
  questions removed from the defaults no longer linger on entries (previously
  the migration only added new questions, never removed old ones). Answers to
  surviving questions are preserved.

### Added
- Entry list is divided by month/year headers between the cards (year starts
  highlighted); these double as the scrubber's scroll anchors.
- Timeline scrubber: a vertical rail of year/month ticks beside the entry list
  that you tap or drag to jump to a date.
- Autosave: entries persist as you type (default). A Settings toggle switches to
  manual save, which shows a floating Save button that follows the scroll.
- Persistent top bar across all views with the title/back and always-visible
  Statistics and Settings buttons.

### Changed
- Editor: the main entry field is compact (~2 lines) and expands when focused.
- Date/time field rejects out-of-range values (no more 5-digit years).
- Navigation now uses hash-based routes (`#/`, `#/new`, `#/entry/:id`,
  `#/settings`, `#/stats`), so the browser and Android/gesture back and forward
  buttons work, and views are deep-linkable and survive reload. Previously
  navigation was in-memory only and Back exited the app.
- Entry cards: replaced the tiny unicode metric glyphs with larger inline SVG
  icons; Mood shows a smiley whose expression tracks the score; added a
  time-in-bed badge when both sleep times are logged.
- Editor layout: Mood and Energy sliders moved to the top; date and time
  combined into one datetime field sharing a row with Location for a denser
  form.
- Editor: the top-of-form fields (Mood/Energy, When/Location, Entry, Tags) are
  now grouped in a "General" fieldset, matching the Sleep/Health sections.
- "When" field replaced the native datetime-local picker with a continuous-
  typing entry: type 12 digits (DDMMYYYYHHMM) with no tabbing between
  segments and it auto-formats and commits as you go.
- List: "New entry" is now an inline button beside the search field (replacing
  the floating action button).
- Header actions (Statistics, Settings) use crisp inline SVG line icons instead
  of unicode glyphs.

### Changed (design)
- Visual redesign — "dusk logbook" identity: deep-indigo night palette with a
  single ember-amber accent, warm ivory text, self-hosted Fraunces (journal
  voice) / Hanken Grotesk (UI) / IBM Plex Mono (readings) fonts, custom
  ember-filled metric sliders, ledger-style entry cards, and an almanac header.
  Fonts are bundled locally so the app stays fully offline.
- Encryption at rest in IndexedDB via AES-256-GCM with a key derived by
  PBKDF2-HMAC-SHA256 (600k iterations); full password required on cold start.
- Optional session PIN for quick re-unlock — PIN-wrapped key kept only in
  ephemeral sessionStorage, so a fresh launch always demands the password.
- Idle/visibility soft-lock that re-locks when a session PIN is set.
- Encrypted export to a single portable `.journal` file (Web Share on mobile,
  download otherwise) and password-gated import/merge.
- Optional File System Access folder auto-sync (feature-detected; falls back to
  manual export on unsupported browsers).
- In-memory full-text search across body, tags and notes.
- Settings: toggle encryption on/off, change password, manage PIN, folder sync,
  and wipe-all.
