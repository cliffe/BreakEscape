# Icon board plan (3 Dec 2026)

Status: design plan for the review loop. Nothing is built yet. Source: `OWNER_ANSWERS_2026-12-03b.md`
(deduction_board_default, lodge_profiles_lore b) plus the coordinator's relay of the owner note "Getting calls wrong
and seeing the doom/tide progress should provide useful feedback".

## 0. The aim in one paragraph

The board becomes a picture you read at a glance, like the *Horror on the Orient Express* board game. Each clue is an
icon. Each suspect is a row with a fixed number of clue slots. One clear key shows which icon combinations make a
cultist. Putting the clues together should be quick and satisfying ("feel like Sherlock"), not hard. The real puzzle
is getting the clues: social engineering, physical pentesting and tools. The board must never make the player read
paragraphs, and it must never do the deduction for them.

## 1. Player-facing design

### 1.1 Layout (wide, 700 px and up)

```
+-------------------------------------------------------------------------------------+
| MEMBERS' NIGHT                        [tide 3.1 ft ▲]   [Aa Words]   [x]            |
+----------------------------------- KEY ---------------------------------------------+
| [hood] Sworn       = [sigil]                                                        |
| [hood] Scribe      = [@DeepOne] + [leaf]                                            |
| [hood] Tidemarked  = [wave] + [vestry]                                              |
| Supply: [vestry]●●  [hall]●○  [terrace]○ | [@DeepOne]●○ [name]○○ [no forum]○ | ...    |
+-------------------------------------------------------------------------------------+
|            | [pin] WHERE | [screen] ONLINE | [bag] HAS              | MARK            |
| (face) Quayle  | [vestry]    | [ ? ]           | [wave] [ ? ]         | (?) (hood) (✓)  |
| (face) Menon   | [ ? ]       | [@DeepOne]      | [ ? ]                | (?) (hood) (✓)  |
| (face) Wrona   | [terrace]   | [ ? ]           | [wave] [flask] [ ? ] | (?) (hood) (✓)  |
+-------------------------------------------------------------------------------------+
| [pencil] Marks are notes. Calls are made in person.          [gavel Make the call]  |
+-------------------------------------------------------------------------------------+
```

- **Rows** are suspects: headshot, name (role in the tooltip and in Words mode), one column per `slot`, and a mark
  control at the end.
- **Slots per suspect.** Every cell the suspect has is a tile, found or not. An `exactlyOne` slot has one tile; a
  `oneOrMore` slot shows as many tiles as the suspect has cells (Wrona shows three HAS tiles). This is the board
  game's "number of slots per suspect". It is already public: the client knows each suspect's cells, not their clues.
- **The key** sits on top, always visible. One line per profile: the profile badge, its name (one word), `=`, then
  its icon combination. It is derived from the profile's `rule` (§2.2), so it cannot disagree with the grading.
- **Supply strip** (the old counts grid): under the key, each clue icon with pips for how many exist and how many
  you have found. Pips only, never names (BOARD_HINT_R1 A3). The player looks along the rows to find whose it is.
- **Header**: title, the tide gauge (scenarios with `social.doom` only, §1.5), the Words toggle, close.
- **Footer**: one notes line with the pencil icon in notes mode, and the call button when the board makes the call.

### 1.2 What text remains

Title; suspect names; one-word slot headers (`short`); one-word profile names; one footer line; button words (Make
the call, See the debrief); the stakes line, collapsed into the tide chip's tooltip or a one-line `briefText`
behind an (i) icon; outcome words after a call. Gone from the default view: profile prose, clue labels on tiles,
"Still hidden here" sentences, nudge lines, the profiles intro. **Words mode** (the Aa toggle, remembered per viewer
in `localStorage` inside try/catch) adds a small caption under each tile and each key icon, for learners and for
anyone who prefers words. The debrief keeps its text: it is the payoff players praise (FUN_AUDIT §1.2).

### 1.3 Tile states (never colour alone)

| State | Look | Accessible name |
|---|---|---|
| Found | Solid parchment tile, the clue icon | "<slot label>: <clue label>" (the existing `aria`) |
| Not found | Dashed outline, a grey `?` glyph | "<slot label>: not found yet" |
| New since last look | Found tile plus a pin badge in the corner | adds ", new" |
| Destroyed (tamper) | Cross-hatched tile with the cross badge | "<slot label>: destroyed" |
| Recovered | Found tile with a curled-arrow badge | the existing `cellRecoveredAria` |
| Negative clue (`no code`) | The base icon with a slash-circle overlay | the clue label ("no study code") |
| Cult sign (marked) | Star badge, only where a rule uses `markedAtLeast` (§5) | adds ", <markedLabel>" |

Hidden and destroyed tiles carry no clue, icon or fact id in the DOM (invariant 10 holds).

### 1.4 Marks, the Sherlock click and calls

- The mark control is the existing three-way radio group as icon buttons: `?` undecided, the hood (guilty noun), the
  tick (clear). The selected one has a filled background **and** a thicker border **and** a corner pip, plus the
  verdict word in its accessible name and tooltip.
- Marking guilty opens the popover with the key lines as chips; the player points at the line they mean.
- **The Sherlock click.** When the chosen line is satisfied by the row's *found* tiles, those tiles and the key line
  get a linked outline and a short "Fits" stamp (icon plus word; live region "Quayle: sigil fits Sworn"). If it is
  not satisfied by found tiles alone, nothing happens: no "wrong" signal, since a count call is legitimate. It reads
  only the player's own evidence and fires only after the player commits a mark, so it rewards the deduction instead
  of making it. Respects `prefers-reduced-motion`.
- Marking clear opens the clear-reasons chips (the held tiles as toggles), as today; optional.
- Calls are unchanged: `verdicts.allowed` decides whether calls happen in the world (lodge `verdictBeat: "ink"`) or
  on the board (SC1's final call). In notes mode the footer says so in one line with the pencil.

### 1.5 A call's outcome and the tide (owner note)

The cult-penalty plan owns tide numbers, sources and toasts. The board only shows what the server already returns.

- **Where it shows.** With `reveal: "now"` the verdict response already carries `outcome`, `truth {status,
  profile}` and the doom view (`deduction_case.rb:960-965`). The board draws it on the suspect's row the moment the
  call lands (in the board, or the next time it opens after an in-world call): an outcome stamp replaces the mark
  control (hood plus "Named" / tick plus "Vouched"), then a result strip under the row.
- **Result strip, wrong call** (`wrong_guilty`): cross badge, "Not a cultist", then *why* as icons: the key line(s)
  the row fails, with the failing icon shown dimmed with the slash overlay, e.g. `Sworn = [sigil]` with the sigil
  struck: "no sigil". Computed from the row's found tiles with the existing `failLeaves`. If the found tiles do not
  contradict the line (a guess on count), it says "None of the key lines fit what you had found".
- **Result strip, vouched a cultist** (`missed_guilty`): cross badge, "One of the circle", and the key line from
  `truth.profile`, drawn with the row's tiles: found ones solid, the rest as `?`. This tells the player which clue
  they had not chased, without opening any hidden tile.
- **Right calls**: tick badge and the matched key line with its tiles linked (the Sherlock click, confirmed).
- **Tide effect**: the strip ends with a tide chip: wave icon, the signed amount and the source's `reason`, both read
  from the scenario's `social.doom.sources[source]` (e.g. "+27 Wrong call: the circle was warned"; a right vouch
  shows "-3"). The header gauge animates from the old level to the new and flashes any mark it crosses (shape change
  plus the mark's name, not colour only). The board never invents a number: if the doom view is missing, no chip.
  Toasts stay the cult-penalty plan's; the board strip is the persistent record and is screen-reader announced once.
- **Reveal "end"** scenarios (SC1) show nothing until the close, as today; the debrief carries the why.

### 1.6 Phone width (below 700 px; tested at 390 px)

- The key becomes a sticky "Key" bar at the top showing the profile badges; tap opens it as a sheet with the lines and
  the supply strip. Rows become cards: headshot and name on one line, then all tiles in one wrapping line with a thin
  rule and the slot icon between slot groups, then the mark buttons. Tiles are 44 px tap targets with a 32 px icon.
- Tap or focus on a tile shows its label in a small popover (the same text as the aria name). No hover needed.
- No horizontal scroll; 16 px gutters; the result strip wraps under the card.

### 1.7 Accessibility

- Every icon `img` has `alt` equal to the clue's full `label` (key icons too); decorative badges have `alt=""` and
  their meaning is in the tile's accessible name. `+` and `or` joiners are visible glyphs with `aria-hidden`; each key
  line has one accessible sentence built from `parts` (or the clauses), e.g. "Scribe: posts as DeepOne and holds a
  leaf of the Codex".
- States differ by shape (dashed, hatched, badges) and by name, never by colour alone. Focus rings stay visible.
- Keyboard: Tab moves row to row (the radio groups keep roving tabindex); tiles are focusable for their label.
- The one live region from today is reused for the Sherlock click and the call result.

## 2. Data model

### 2.1 New keys (all optional, all view-only)

| Key | Meaning |
|---|---|
| `deduction.boardView` | `"icons"` or `"text"`. Absent: icons when every clue has `icon`, else text |
| `clues.<id>.icon` | Icon id from the shared set, `^[a-z0-9-]+(/none)?$`. `/none` adds the slash-circle overlay |
| `clues.<id>.short` | Caption for Words mode and the key, at most 16 characters. Falls back to `label` |
| `slots[].icon`, `slots[].short` | Column header icon and one word |
| `profiles[].icon` | Key-line badge. Default `suspect-guilty` (the hood) |

Everything else is reused: `suspects`, `slots` and `perSuspect` give the rows and tile counts; the cells in
`intelFacts` give the tiles; `clues.count` gives the supply pips; `profiles[].rule` gives the key; `parts` and
`clause` give the accessible sentences; `marked` and `markedLabel` give the star; `verdictNoun` gives the stamp words.

### 2.2 The key is derived from `rule`

`has X` is X's icon; `not {has X}` is X's icon with the slash overlay; `all` joins with `+`; `any` is a bracket joined
with `or`; `markedAtLeast n` is "n x [star]". Nesting deeper than `all` of (`has`, `not`, `any` of `has`) is a
validator error under `boardView: "icons"`; every current profile fits (SC1's poisoner is the deepest).

### 2.3 Server

`deduction_eval.rb` and the grading are unchanged. The one server edit: add `boardView` to `PUBLIC_KEYS`
(`deduction_case.rb:25`). `clues`, `slots` and `profiles` already pass whole, so `icon` and `short` ride along.

## 3. The lodge (pick b: checklist profiles, as icons)

| Profile | Key line | `parts` (replaces the prose `text`) |
|---|---|---|
| Sworn | `[sigil]` | "Carries the Drowned Star sigil" |
| Scribe | `[@DeepOne] + [leaf]` | "Posts as DeepOne", "holds a leaf of the Codex, or a copy" |
| Tidemarked | `[wave] + [vestry]` | "Has a wave tattoo", "was at the vestry door at 21:13" |

Rows: Quayle vestry, own name, wave, sigil (fits Sworn and Tidemarked; the model already grades any fitting profile
right, `deduction-model.js:592`). Oduya hall, DeepOne, leaf (Scribe). Menon hall, DeepOne, keys: the shared-login
trap is now visible as a half-match, which is the "clever, not lucky" clear. Hargreaves vestry, own name, leaf: two
half-matches. Wrona terrace, not on forum, wave, flask. The `scenario_brief` swaps its profile prose for one line:
"The key on your board shows the circle's three marks." Brief and handler lore keep the Dagon story.

## 4. Icons

32x32 PNG, transparent, 1 px dark outline, a shared 16-colour palette, drawn to read at 24 px. Files under
`public/break_escape/assets/icons/deduction/`. A `/none` variant is a CSS overlay, not a file.

- **UI (8):** `tile-unknown` (?), `badge-destroyed`, `badge-recovered`, `badge-new`, `overlay-none`,
  `suspect-guilty` (hood), `suspect-clear` (tick), `tide`. Reuse `star`, `pencil`, `mark-tick`, `mark-cross`.
- **Slots (6):** `slot-where` (pin), `slot-when` (clock), `slot-online` (screen), `slot-has` (bag), `slot-money`
  (coin), `slot-access` (door).
- **Clues (28, shared across scenarios):** places `door-vestry`, `hall`, `terrace`, `corridor`, `stairs`, `shelf`,
  `weir`, `station`; time `moon` (after hours), `sun` (in hours); identity `handle` (@ mask), `name-tag`, `forum`,
  `eye` (seen elsewhere); objects `keypad`, `key`, `keyring`, `coin`, `will`, `briefcase`, `book`, `leaf`, `flask`,
  `ring`, `wave-tattoo`, `sigil`, `lantern`, `usb`, plus `laptop`, `laptop-shield`, `envelope-out`, `parcel-signed`.
- Every current clue maps to one of these or its `/none` (e.g. SC1 `no_code` = `keypad/none`; SC5 `in_hours` =
  `sun`; SC7c `key_out` / `key_back` = `key` / `keyring`). The packet A3 table pins each mapping.
- **Placeholders first** (packet A2): a script draws each as a bordered tile with a simple shape and a two-letter
  monogram, so code and data do not wait for art. **PixelLab** (packet A3): four sample icons with
  `create_image_pro` / `create_ui_asset`, owner picks the style, then the rest with the chosen sample as the style
  reference, same file names. Lodge-only art (sigil, wave, leaf, handle) follows the Dagon story.

## 5. What happens to the older features

| Feature | Fate |
|---|---|
| `countsView` | **Adapt.** Icon view always shows the pips-only supply strip; the key is ignored there. Text view unchanged |
| `nudge` | **Retire in icon view** (not drawn). Text view unchanged. Blind play called the per-card form a give-away |
| `showMarked` | **Adapt.** The star badge is drawn in icon view only when some profile uses `markedAtLeast` (SC2, fixture D), and `showMarked` still gates it. The lodge drops `showMarked` |
| Lodge plain-reading offer | **Retire.** The key is the plain reading, always shown. Remove the `plain_offer` / `plain_read` choices and `lodge_hint_taken` from `ded_l_handler.ink`, and its timer and eventMapping. Handler keeps "how to look" lines only |
| Profile prose `text` | **Keep as data** for text view and the debrief; icon view uses the key and `parts` |
| Clear reasons, favours, verdicts | **Keep.** Chips in the popover; favour and verdict flows unchanged |
| Text view | **Keep** as the fallback for scenarios without icons and for fixtures A to C |

## 6. Rollout and migration

1. Engine, schema and placeholders land with icons off unless authored (the absent rule in §2.1).
2. Data: SC1 and the lodge first, then SC2 to SC6 and SC7c (the main SC7 file has no profiles), and fixture D (it has `has`,
   `all`, `not` and `markedAtLeast`, so it covers the whole key grammar). Fixtures A to C pin `boardView: "text"`.
3. After the blind check (§7) passes, icons are the default for every scenario that authors icons, which is all the
   shipped ones. A new scenario without icons still gets text and a validator warning "add icons".

Migration: marks are `ded_mark:<s>` globals and do not change. A game created before its scenario gains icons keeps
its stored `scenario_data` and so keeps the text view; new games get icons. No save migration.

## 7. Tests and live proofs

- **JS model** (new `test/js/social-deduction-board-icons-model.test.mjs`): key derivation for every rule shape; the
  `boardView` default; tile counts per `perSuspect`; no clue/icon/fact on hidden or destroyed tiles; supply pips with
  no names; the Sherlock click only after a mark and only on found tiles; the result strip's why (fail leaves) and its
  tide chip read from `social.doom.sources`, absent without a doom view.
- **JS view** (new `test/js/social-deduction-board-icons-view.test.mjs`): alt text on every icon, accessible names
  per state, joiners hidden, Words toggle with storage throwing, data-control names unchanged (`mark-guilty`,
  `profile-<id>`, `reason-<fact>`, `make-call`, `view-debrief`), so the bridges keep their hooks.
- **Validator** (`validator-social-deduction.test.mjs` additions): unknown icon file, duplicate icon in one scenario,
  `short` over 16, key nesting too deep, `boardView` enum, "add icons" warning. **Rails**: `boardView` in the public
  view. Existing board, showMarked and fixture tests stay green (text view).
- **Live**: screenshots of SC1 and the lodge at 1280, 768 and 390 px (key, rows, popover, a result strip with the
  tide chip moving); re-run `sc1-board` and the lodge sim/DL checks; update any bridge that reads `.ded-cell-text`.
- **Blind check BC4** (Sonnet plays, opus55 reviews): SC1 and the lodge on the icon board. Pass: the player names
  the right people, says they worked it out, reads the key without asking, and after a wrong lodge call can say why
  and that the tide rose.

## 8. Build packets (no two edit the same file at once)

| Packet | Files it owns | Needs |
|---|---|---|
| A1 Model and strings | `deduction-model.js` (an `iconBoard` block on the model), `systems/deduction-strings.js`, the model test | this plan's §1, §2 |
| A2 Placeholder art | `tools/make_deduction_icons.py`, `assets/icons/deduction/*.png` | §4 list |
| A3 PixelLab art | the same PNG names (after A2 lands) | owner style pick |
| B1 View and CSS | new `deduction-icon-view.js`, new `css/intel-board-deduction-icons.css`, the view test, one dispatch line in `intel-board-minigame.js` | A1's model contract (§9) |
| B2 Schema, validator, server | `scripts/scenario-schema.json`, `scripts/validate_scenario.rb`, `deduction_case.rb` PUBLIC_KEYS, their tests | none |
| C1..C9 Scenario data | one scenario per packet (SC1..SC6, SC7c, the lodge with its ink, fixture D) | B2, A2 |
| D1 Bridges and proofs | `tools/playtest/showcase/bridge-*.jsonl`, screenshots | B1, C1, C8 |
| D2 Blind check BC4 | report file only | D1 |

A1, A2, B1 and B2 run in parallel. The C packets run in parallel after B2 and A2. The tide strip reads the doom view;
it touches no file the cult-penalty plan owns.

## 9. Model contract (so A1 and B1 can run side by side)

`model.iconBoard = { keyLines: [{ profile, label, icon, aria, terms: [{ kind: 'has'|'not'|'any'|'marked', icons:
[{ icon, alt }], n? }] }], supply: [{ slot, icon, alt, count, found }], slotsHead: [{ id, icon, short, label }],
rows: [{ suspect, tiles: [{ slot, state, icon?, alt, aria, badges: [] }], fits: { profile, tileIdx: [] } | null,
result: { outcome, why: keyLine-like | null, tide: { amount, reason } | null } | null }], wordsDefault: false }`.

## 10. Questions for the owner (with recommendations)

1. **The Sherlock click** (§1.4): after you mark someone, highlight the tiles that fit the key line you chose?
   *Recommend yes*: it fires only on your own found tiles after you commit, so it confirms rather than solves.
2. **Default**: icons for every shipped scenario, with text kept only as a fallback and for fixtures A to C?
   *Recommend yes.*
3. **Art order**: ship placeholders to the blind check, then PixelLab once you pick a style from four samples?
   *Recommend yes*, so the layout is tested before credits are spent on art.
