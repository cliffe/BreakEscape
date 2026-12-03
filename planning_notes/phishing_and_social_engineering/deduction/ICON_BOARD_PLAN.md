# Icon board plan (rev 2, 3 Dec 2026)

Status: design plan. Nothing is built yet. Sources: `OWNER_ANSWERS_2026-12-03b.md` (deduction_board_default,
lodge_profiles_lore b), the owner note relayed by the coordinator ("Getting calls wrong and seeing the doom/tide
progress should provide useful feedback"), and `missions/DAGON_STORY_PLAN.md` §2.8 and §4.2 for the lodge's art.

## 0. The aim

The board becomes a picture you can read at a glance, like the *Horror on the Orient Express* board game. Each clue
is an icon, each suspect is a row with a fixed number of clue slots, and one clear key shows which icon combinations
make a cultist. Putting the clues together should be quick and satisfying ("feel like Sherlock"), not hard. The real
puzzle is getting the clues, through social engineering, physical pentesting and tools. The board must never make
the player read paragraphs, and it must never do the deduction for them. The fit and result states below are always
worked out from the held cells and the case view; none of them is stored.

## 1. Player-facing design

### 1.1 Layout (wide, 700 px and up)

```
+------------------------------------------------------------------------------------------+
| MEMBERS' NIGHT                       [wave Tide 3.1 ft]   [Aa Words]   [X]               |
+------------------------------------ KEY -------------------------------------------------+
| [hood] x 2 to find                                                                       |
| [hood] Sworn       = [sigil]                                                             |
| [hood] Scribe      = [@fin] + [leaf]                                                     |
| [hood] Tidemarked  = [wave] + [vestry]                                                   |
+------------------------------------------------------------------------------------------+
|              | [pin] WHERE           | [screen] ONLINE      | [bag] HAS          | MARK    |
|              | vestry●● hall●○ terr○ | @fin●○ name○○ none○  | sigil○ wave●○ ...  |         |
| (face) Quayle| [vestry]              | [ ? ]                | [wave] [ ? ]       | ? hood ✓|
| (face) Menon | [ ? ]                 | [@fin]               | [ ? ]              | ? hood ✓|
| (face) Wrona | [terrace]             | [ ? ]                | [wave] [ ? ]       | ? hood ✓|
+------------------------------------------------------------------------------------------+
| [pencil] Marks are notes. Calls are made in person.            [gavel] Make the call     |
+------------------------------------------------------------------------------------------+
```

- **Rows** are suspects. Each row has a headshot, a name (the role appears in the tooltip and in Words mode), one
  column per `slot`, and the mark control at the end.
- **Slots per suspect.** Every cell a suspect has is a tile, found or not. An `exactlyOne` slot shows one tile. A
  `oneOrMore` slot shows as many tiles as the suspect has cells (Quayle and Wrona each show two HAS tiles). This is
  the board game's "number of slots per suspect". It is already public, because the client knows each suspect's cells
  but not their clues. Since tile counts are visible from the start, DL21 (guilty rows have more or fewer cells in a
  slot than every innocent row) becomes an error under icons.
- **The key** is on top and always visible. Its first line is a guilty-count chip, "[hood] x N to find", which
  appears when `guiltyCount` is set. Then comes one line per profile: the badge, a one-word name, `=`, and the icon
  combination. The key is drawn from the profile's `rule` (§2.2), so it cannot disagree with the grading.
- **Supply pips** sit under each column header: every clue icon in that slot, with one pip per copy that exists
  (filled once found). They show pips only, never names, so the player still looks along the rows to see whose it is.
- **Header**: the title, the tide chip (scenarios with a top-level `doom` only, §1.5), the Words toggle, and close.
- **Footer**: one notes line with the pencil in notes mode, and the call button where the board makes the call.

### 1.2 What text remains

Text that stays:
- the title and suspect names;
- one-word slot headers (`short`) and one-word profile names;
- one footer line and the button words;
- outcome words after a call;
- the stakes line and `briefText`, behind an (i) button next to the tide chip.

Text that goes from the default view: profile prose, clue labels on tiles, the "still hidden" sentences, nudge lines
and the profiles intro.

**Words mode** adds a small caption under every tile and key icon. Its toggle is a real `<button>` with
`aria-pressed` and the visible word "Words". The setting is remembered per viewer in `localStorage`, inside
try/catch. The debrief keeps its text, because it is the payoff players praise (FUN_AUDIT §1.2).

### 1.3 Tile states (never colour alone)

| State | Look | Accessible name |
|---|---|---|
| Found | Parchment tile frame (PNG), the clue icon | "<slot label>: <clue label>" (the existing `aria`) |
| Not found | `tile-unknown` frame (a dotted edge drawn in the PNG), a `?` glyph | "<slot label>: not found yet" |
| New since your last look | Found tile plus the 16 px `badge-new` | adds ", new" |
| Destroyed (tamper) | `tile-destroyed` frame (hatched), the 16 px cross badge | "<slot label>: destroyed" |
| Recovered | Found tile plus the 16 px `badge-recovered` | the existing `cellRecoveredAria` |
| Authored negative clue (e.g. `no_code`) | Inside the tile frame: the base icon under the `overlay-none` slash | the clue label ("no study code") |
| Cult sign (`marked`) | 16 px star badge, only where a rule uses `markedAtLeast` (§5) | adds ", <markedLabel>" |

- **Hidden and destroyed tiles** carry no clue, icon or fact id in the DOM.
- **Badges** are 16 px PNGs, pinned to the tile's top-right corner at whole-pixel offsets.
- **Tile size**: 44 px, made of a 32 px icon, 4 px padding and a 2 px border.

### 1.4 Marks, the Sherlock click, and calls

**Marks**
- The mark control is the existing three-way radio group, drawn as icon buttons: `?` for undecided, the hood (the
  guilty noun), and the tick (clear).
- The selected button shows a filled background, a 2 px border plus a corner pip, and the verdict word in its
  accessible name and tooltip.
- The button words come from `verdictNoun` and the `strings` overrides, never from engine literals.

**Profile picker.** Marking someone guilty opens the popover with the key lines as chips, and the player picks the
line they mean. Marking someone clear opens the clear-reasons chips (their held tiles as toggles). This step is
optional, as it is today.

**The Sherlock click**
- When does it fire: when the chosen line holds for that row on the found tiles alone. The test is
  `D.evalRule(p.rule, s, D.buildContext(held, ded, intel), { counting: false }) === 'T'`, so `not` leaves work
  (SC1's poisoner fits once his corridor tile is found).
- What does it do: it links the tiles and the key line with an outline and shows a "Fits" stamp (an icon plus the
  word). The live region says, for example, "Quayle: sigil fits Sworn".
- What if the line holds only by counting: nothing happens, which is not a "wrong" signal. A call made on count stays
  the player's own.
- How often: at most once per suspect and held set. Cycling the key lines without new evidence repeats nothing.
- It respects `prefers-reduced-motion`.
- The risk that players use it to test guesses is set out in Q1.

**Calls** do not change. `verdicts.allowed` decides whether calls are made in the world (the lodge,
`verdictBeat: "ink"`) or on the board (SC1's final call).

### 1.5 A call's outcome and the tide

The cult-penalty plan owns the tide numbers, sources and toasts. The board shows only what the server already sends.

**What the client gets**
- With `reveal: "now"`, the verdict answer carries `outcome` and `truth { status, profile }`
  (`deduction_case.rb:960-965`, read at `deduction-runtime.js:380`).
- Every answer that moves the tide carries the doom state (`deduction-runtime.js:243`). That state's `recent` entries
  are `{ source, amount, reason, level }` (`doom_model.rb:87-92`).
- Doom `sources` stay server-only (`doom.rb:125-135`), and the board never reads them.

**Session memory (choice b).** The runtime keeps the last verdict answer per suspect in memory only (never in
globals or `player_state`): the outcome, the truth profile and the matching `recent` entry. The match is the newest
entry the answer added.

**Where the result shows**
- The suspect's row shows it as soon as the call lands. In the lodge, calls are made in dialogue, so the result shows
  the next time the board opens in the same session.
- An outcome stamp replaces the mark control: the hood with the guilty noun, or the tick with the clear noun.
- A result strip appears under the row. Only the newest strip is expanded; older ones fold to their stamp.

**Strip content: wrong call (`wrong_guilty`)**
- A cross badge and the clear noun, then the reason in icons, built with `D.brokenClause` on the held set.
- It is drawn when the held set already rules the person out, or when the profile the player picked (§1.4) has a
  leaf that fails.
- How each failing leaf is drawn:
  - a failed `has`: the icon dimmed with a cross badge ("no sigil found");
  - a failed `not has`: the "no [icon]" chip with a cross;
  - a failed `markedAtLeast`: "n x star", with "k of n" beside it.
- If nothing the player found contradicts any line (a guess), the strip says "None of the key lines fit what you had
  found."

**Strip content: vouching for a cultist (`missed_guilty`)**
- A cross badge and the guilty noun.
- Then the key line named by `truth.profile`, drawn with the row's tiles: found ones solid, the rest `?`. It shows
  which clue the player did not chase, without opening a hidden tile.

**Strip content: right calls.** A tick badge and the matched line, built with `D.matchedClause` and linked like the
Sherlock click.

**Tide chip**
- The strip ends with a chip: the wave icon, the signed `amount` and the `reason` from the matching `recent` entry,
  e.g. "+27 Wrong call: the circle was warned" or "-3".
- The header chip then animates from the old level to the new one. A crossed threshold flashes its own icon and label
  (shape and words, not colour alone).
- If the answer had no doom entry, there is no chip. The strip is announced once in the live region.
- Toasts stay with the cult-penalty plan.

**After a reload.** The stamp survives, because the client case keeps `outcomes` under reveal "now"
(`deduction_case.rb:121-125`). The reason in icons is rebuilt from the held set, but `truth.profile` and the tide
chip are gone. For a vouched cultist, the strip then shows every key line that fits the row's found tiles.

**Why choice b, not a server change.** Option (a) would add a per-suspect profile to the client case and a doom delta
to the verdict record. That means a second server edit and a fresh leak review, all to keep two details across a
reload. The feedback matters at the moment of the call. The stamp and the rebuilt reason stay after a reload, and the
debrief tells the full story. Q5 asks the owner whether that is enough.

**Reveal "end" scenarios** (SC1) show nothing until the case closes, as today, and the debrief carries the reasons.

### 1.6 Phone width (below 700 px; tested at 390 px)

- **The key** becomes a sticky bar of profile badges. Tapping it opens the key as a sheet with an X button; Escape
  also closes it.
- **Rows** become cards. The headshot and name sit on one line. Below them the tiles sit in one wrapping line, with
  each slot's 16 px icon before its group. The mark buttons come last.
- **Supply pips** move inside the key sheet, grouped by slot.
- **Tap or focus on a tile** opens a small label popover. It closes with X, Escape or another tap. No hover is needed.
- No horizontal scroll, and 16 px gutters.

### 1.7 Accessibility

- **Icons and joiners**
  - Every icon `img` has `alt` set to the clue's full `label`. Badges have `alt=""`, and their meaning goes into the
    tile's accessible name.
  - The `+` and `or` joiners are visible glyphs with `aria-hidden`.
- **Key line sentence.** Each line has one accessible sentence built from `rule` with each clue's `clause` (or
  `notClause` for a `not`), e.g. "Scribe: posts as DeepOne and holds a leaf of the Codex, or a copy of one".
  `markedAtLeast` reads "at least n <markedLabel>". The sentence is never built from free-text `parts`.
- **States** differ by frame and badge shape and by their accessible name.
- **Keyboard**
  - Tab moves row to row, and the arrow keys move within a row (a roving tabindex across the tiles and the mark group).
  - Focus rings stay visible. Tiles are focusable so their label can be read.
- **Text and live region.** All text is set with `textContent`. The existing single live region carries the Sherlock
  click and the call result.

### 1.8 Teaching the icons

- When a deduction cell is earned under the icon view, the "Noted: <label>" toast (`apply-actions.js:333`) shows the
  clue's icon beside the label. Each icon is learned at the moment the player earns it.
- Words mode covers anyone who wants the captions all the time.

## 2. Data model

### 2.1 New keys (all optional, view-only)

| Key | Meaning |
|---|---|
| `deduction.boardView` | `"icons"` or `"text"`. Absent means text, until the flip in §6 step 4 |
| `clues.<id>.icon` | An icon id from the shared set, `^[a-z0-9-]+(/none)?$`. `/none` adds the in-tile slash, for authored negative clues only |
| `clues.<id>.short` | Plain text of at most 16 characters, for the Words caption. Falls back to `label` |
| `slots[].icon`, `slots[].short` | The column header icon and one word |
| `profiles[].icon` | The key-line badge. Default `suspect-guilty` (the hood) |

Everything else is reused:
- `suspects`, `slots` and `perSuspect` give the rows and the tile counts;
- the cells in `intelFacts` give the tiles;
- `clues.count` gives the pips;
- `rule` with `clause` / `notClause` gives the key and its sentences;
- `marked` and `markedLabel` give the star;
- `verdictNoun` and `strings` give the words.

`text` stays required by the schema, and the text view and the debrief still use it.

### 2.2 Key grammar (exact)

```
Rule   := Term | All | Any
Term   := {has: clue} | {not: {has: clue}} | {markedAtLeast: n}
All    := {all: [Term | Any(of Term | All-of-Term)]}   any inside all: drawn as a bracket joined by "or"
Any    := {any: [Term | All-of-Term]}                  a top-level any: drawn as stacked sub-lines joined by "or"
```

- `not` over `all`, `any` or `markedAtLeast` is rejected under icons. So is any deeper nesting.
- Every current rule fits this grammar:
  - SC1's poisoner is all of a `not`, a `has` and an any;
  - fixture C's sleeper is `any[has, all[has, not has]]`.
- How each term is drawn:
  - `has`: the clue icon in a key frame;
  - `not has`: a **"no" chip**: the word "no" and the icon inside a round chip with no tile frame. It never looks like
    a tile, because it is never found as one;
  - `markedAtLeast`: "n x" followed by the star.
- **Fallback.** If a rule cannot be drawn at run time, the board falls back to the text view. If `boardView` is set to
  `"icons"`, that case is a validator error.

### 2.3 Validator and schema (packet B2)

- **Schema**: the new keys, and `boardView` as an enum.
- **Errors under icons**:
  - an unknown icon file;
  - one icon used by two clues;
  - a `short` over 16 characters or containing markup;
  - a rule outside the grammar;
  - DL21;
  - a `markedAtLeast` profile while `showMarked` is false, since the key would be unreadable.
- **New warning**: a `not has X` where X's slot is `exactlyOne` and has exactly one other clue. Such a rule is
  clearer written positively (Q4).

### 2.4 Server

- Unchanged: `deduction_eval.rb`, the grading, the client case and the doom view.
- The one edit: add `boardView` to `PUBLIC_KEYS` (`deduction_case.rb:25-26`). `clues`, `slots` and `profiles`
  already pass whole, so `icon` and `short` ride along.
- Leak check: `boardView`, `icon` and `short` describe clues the client already sees. The board reads only held
  cells, the case view and doom `recent`.

## 3. The lodge (pick b: checklist profiles, as icons)

| Profile | Key line | Checklist `parts`; `text` is the same items joined |
|---|---|---|
| Sworn | `[sigil]` | "Carries the Drowned Star sigil, Dagon's seal" |
| Scribe | `[@fin] + [leaf]` | "Posts as DeepOne", "holds a leaf of the Codex, or a copy of one" |
| Tidemarked | `[wave] + [vestry]` | "Has a wave tattoo", "was at the vestry door when the tide bell rang (21:13)" |

The art follows DAGON_STORY_PLAN §4.2:
- `sigil` is the most dominant shape on the board: a five-point star half under three wavy lines;
- `handle` is an @ with a fin, clearly a login and not a person;
- `leaf` is a torn, stained page with tide-table lines, and must never be confused with the sigil;
- `wave-tattoo` is one curling wave on a wrist;
- `door-vestry` is a chapel door with the tide bell above it.

The rows: (the ? tiles are unfound cells, not counted below)
- **Quayle**: vestry, own name, wave, sigil. She fits Sworn and Tidemarked; any profile she fits is graded right
  (`deduction-model.js:592`).
- **Oduya**: hall, DeepOne, leaf (Scribe).
- **Menon**: hall, DeepOne, keys. The shared-login trap shows as a half-match, which is the "clever, not lucky"
  clear.
- **Hargreaves**: vestry, own name, leaf. Two half-matches.
- **Wrona**: terrace, not on the forum, wave, flask (two HAS cells).

Other lodge changes:
- The `scenario_brief` swaps its profile prose for "The key on your board shows the circle's three marks". This is
  the coordination point in DAGON_STORY_PLAN §2.8: S2 then applies only to `profiles[sworn].text`.
- `showMarked` and `countsView` are removed from the lodge.

**Plain-reading offer, repurposed.** The plain reading itself (`plain_read`, `lodge_hint_taken`, and the hub choice
at `ded_l_handler.ink:163`) is retired, because the key already is the plain reading. The wrong-call mapping
(`scenario.json.erb:335-357`, which sets `lodge_hint_offered` on `deduction_wrong_calls` / `deduction_missed`) stays,
retargeted from `plain_offer` to a new knot, `wrong_call_look`. That knot is one "how to look" line, which never names
anyone: "Open the board and look at what they lacked against the key." This needs:
- one new voiced line (TTS);
- a recompile, dialoguelint and npc-dialog-review;
- `tools/check_mapping_index_drift.rb`;
- the lodge route checks and a dungeon graph refresh.

## 4. Icons

**Rules for every icon**
- Size: 32x32 PNG with a transparent background, shown at 1x (32 px) or 2x (64 px) only, never in between.
- Style: a 1 px dark outline and one shared 16-colour palette.
- Frames and badges are PNGs too: tile frames at 44 px and badges at 16 px. CSS adds only plain 2 px solid borders
  for selection, and `border-radius: 0`.
- Captions use `--se-font-pixel` at a whole-pixel size.
- Files live in `public/break_escape/assets/icons/deduction/`.

**The set (46)**
- **Frames and interface (10):** `tile-found`, `tile-unknown`, `tile-destroyed`, `badge-new`, `badge-recovered`,
  `overlay-none`, `chip-no`, `suspect-guilty` (hood), `suspect-clear`, `tide`. The existing `star`, `pencil`,
  `mark-tick` and `mark-cross` are reused.
- **Slots (6):** `slot-where`, `slot-when`, `slot-online`, `slot-has`, `slot-money`, `slot-access`.
- **Clues (30):**
  - places: `door-vestry`, `hall`, `terrace`, `corridor`, `stairs`, `shelf`, `weir`, `station`;
  - time: `moon`, `sun`;
  - identity: `handle`, `name-tag`, `forum`, `eye`;
  - objects: `keypad`, `key`, `keyring`, `coin`, `will`, `briefcase`, `book`, `leaf`, `flask`, `ring`,
    `wave-tattoo`, `sigil`, `lantern`, `usb`, `laptop`, `laptop-shield`.
  - Two more, `envelope-out` and `parcel-signed`, bring the set to 48 if SC6 and SC3 need them. Packet A2's table
    pins each clue's mapping.

**Telling icons apart (art acceptance)**
- Easily confused pairs get different silhouettes, not only different colours: key and keyring (one key vs a hoop of
  three), sun and moon (rayed disc vs crescent), laptop and laptop-shield (the shield breaks the outline), and the
  eight places (each with its own outline: arch, columns, railing, corridor, steps, shelving, weir, roofline).
- Every icon must still be told apart in a greyscale render and a deuteranopia simulation.

**Making them**
- **Placeholders first** (packet A2). A script draws each icon as a frame with a simple shape and a two-letter
  monogram, so code and data do not wait for art.
- **PixelLab** (packet A3):
  1. Four sample icons; the owner picks a style (Q3).
  2. One `create_1_direction_object` call at 32 px with all the `item_descriptions` (64 slots, 10 generations a call).
     Budget two or three calls for rerolls, so about 30 generations in all.
  3. Cut the results into the same file names.

## 5. Older features

| Feature | Fate |
|---|---|
| `countsView` | **Adapt.** The icon view always shows pips without names under the headers, whatever `countsView` says. The text view is unchanged |
| `nudge` | **Retire in the icon view** (it is not drawn there). The text view is unchanged |
| `showMarked` | **Adapt.** The icon view draws the star only when a profile uses `markedAtLeast` (SC2 and fixtures A and D), still gated by `showMarked`, with the marked supply icons starred too. The lodge drops it |
| Lodge plain-reading offer | **Repurpose** as wrong-call feedback (§3). The plain reading itself is retired |
| Profile `text` / `parts` | **Keep** for the text view and the debrief. The icon view uses `rule` and the clauses |
| Clear reasons, favours, verdicts | **Keep.** Clear reasons become icon chips; favours and verdicts are unchanged |
| Text view | **Keep** as the fallback, and for fixtures A to D |

## 6. Rollout and migration

1. The engine, schema and placeholders land. The absent default is still text.
2. Data packets author icons in every shipped case. SC1 (C1) and the lodge (C8) set `boardView: "icons"`, because
   they are the blind check's subjects. SC2 to SC6 and SC7c set `"text"` for now. The main SC7 file has no profiles.
3. Blind check BC4 (§7).
4. Once BC4 passes, one commit (packet E) flips SC2 to SC6 and SC7c to `"icons"` and makes the absent default "icons
   when every clue has an icon". Fixtures A to D stay pinned to `"text"`.

Migration: marks are `ded_mark:<s>` globals and do not change. A game created before its scenario gains icons keeps
its stored `scenario_data`, and with it the text view. New games get icons. No save migration is needed.

## 7. Tests and live proofs

**JS model** (new `test/js/social-deduction-board-icons-model.test.mjs`, with a new
`test/js/fixtures/social/deduction-icons.json` that covers has, not, any, all-in-any, markedAtLeast, an authored
negative clue and a `oneOrMore` slot):
- the key grammar and its fallback;
- tile counts per `perSuspect`;
- no clue, icon or fact on hidden or destroyed tiles;
- pips without names;
- the Sherlock click: once per held set, only after a mark;
- each result strip type from a canned verdict answer, the reload form, and no tide chip without a doom entry;
- **property test**: over random held sets in every deduction scenario, the icon model's card fits equal
  `evaluateAll`'s `profiles[p] === 'T'` with counting off.

**JS view** (new `social-deduction-board-icons-view.test.mjs`):
- alt text and accessible names for every state;
- joiners hidden;
- the Words button (`aria-pressed`), with storage that throws;
- the key sheet and popover closing on Escape;
- the roving tabindex;
- no `innerHTML`;
- the kept data-controls (`mark-guilty`, `profile-<id>`, `reason-<fact>`, `make-call`, `view-debrief`) and the kept
  classes (`.ded-card`, `.ded-radio`, `.ded-cell` with `data-state`, `.ded-marked`, `.ded-outcome`, `.ded-confirm`).

**Harness**: the new view file is added to the copy lists in `social-deduction-board.test.mjs:27-31` and
`social-deduction-board-showmarked.test.mjs`. `getTestState().board.deduction` (`deduction-view.js:725`) gains
`boardView`, `tiles` (per suspect: slot and state), `fits` and `result`.

**Validator and Rails**:
- the validator errors and the warning in §2.3;
- Rails: `boardView` is in the public view; doom `sources` are still not public; the client case is unchanged.

**Tests to update**:
- `lodge-plain-hint` is rewritten for `wrong_call_look`;
- `lodge-circle-hints`, `lodge-delta-r1`, `lodge-call-beat` and `lodge-tide-sim` are re-run and repinned where they
  read the profile text or `showMarked`;
- `social-deduction-board-model.test.mjs:1192` uses its own copy of SC1 and stays as it is.

**Bridges**
- `bridge-sc1-board` reads `.ded-count-grid` and `.ded-nudge-summary`, which the icon view does not draw. It is
  rewritten to check the pips, the tiles and the Sherlock click.
- The `.ded-confirm` bridges keep working: SC1 retry and decline, SC3 favours (six), SC5 kit, and the
  `deduction-d` end and fail bridges.
- The B, C and D fixture bridges (`.ded-card`, `.ded-radio`, `.ded-outcome`, `.ded-marked`) stay on the text view.

**Live**
- Screenshots of SC1 and the lodge at 1280, 768 and 390 px: the key, rows, popover and a result strip.
- **SC7c** proves the tide strip: a wrong call moves the chip and the header.
- A bootstrap check that `boardView` reaches the client and that hidden tiles carry no clue in the DOM.
- A lodge reload after an in-world call: the stamp and the rebuilt reason come back.
- Keyboard-only and reduced-motion passes.
- Re-run the lodge sim and DL checks.

**Blind check BC4** (Sonnet plays, opus55 reviews), on SC1 and the lodge. It passes when the player:
- names the right people;
- says they worked it out, and reads the key without asking;
- after a wrong lodge call, can say why and that the tide rose.

## 8. Build packets (no two packets edit the same file at once)

| Packet | Files it owns | Needs |
|---|---|---|
| A1 Model and strings | `deduction-model.js` (an `iconBoard` block), `systems/deduction-strings.js`, the model test and its fixture | §9 contract |
| A2 Placeholder art | `tools/make_deduction_icons.py`, `assets/icons/deduction/*.png`, the clue-to-icon table | §4 |
| A3 PixelLab art | the same PNG names, after A2 | Q3 |
| B1 View and CSS | new `deduction-icon-view.js`; `deduction-view.js` (dispatch in `DeductionBoard.render`, :571, plus `getTestState`, :725); new `css/intel-board-deduction-icons.css`; its `<link>` in `intel-board-minigame.js` beside :772; the view test; the harness copy lists | §9 contract |
| B2 Schema, validator, server | `scripts/scenario-schema.json`, `scripts/validate_social/deduction.rb`, `deduction_case.rb` PUBLIC_KEYS, their tests | none |
| B3 Runtime and toast | `deduction-runtime.js` (the in-memory last answer per suspect), `apply-actions.js:333` (the icon in the toast) | §9 contract |
| C1..C9 Scenario data | one scenario per packet: SC1 to SC6, SC7c, the lodge (with its ink, mapping and TTS), and the new test fixture's scenario if one is wanted | B2, A2 |
| D1 Bridges and proofs | `bridge-sc1-board.jsonl`, the new SC7c and lodge proofs, screenshots | B1, B3, C1, C7, C8 |
| D2 Blind check BC4 | its report only | D1 |
| E Flip | `boardView` in C2 to C7, plus the default in `deduction-model.js` | BC4 pass |

A1, A2, B1, B2 and B3 run in parallel, and the C packets run in parallel after A2 and B2. No packet touches a file
the cult-penalty plan owns.

## 9. Model contract (so A1, B1 and B3 can run side by side)

```
model.iconBoard = {
  guiltyCount: n | null,
  keyLines: [{ profile, label, icon, aria, alts: [ [Term] ] }],
             // Term = { kind: 'has'|'not'|'marked'|'anyOf', icon?, alt, n?, of?: [[Term]] }
  heads:    [{ slot, icon, short, label, supply: [{ clue, icon, alt, count, found, marked }] }],
  rows:     [{ suspect, tiles: [{ slot, state, icon?, alt, aria, badges: [] }],
               fits: { profile, tileIdx: [] } | null,
               result: { outcome, stamp, line: KeyLine | null, leaves: [{ term, ok }],
                         tide: { amount, reason, level } | null, live: bool } | null }],
  wordsDefault: false }
runtime.lastVerdict(s) -> { outcome, truth, doomEntry } | null      // B3: memory only
```

## 10. Questions for the owner (each with a recommendation)

1. **The Sherlock click.** It highlights the tiles that fit your chosen key line after you mark someone. The risk: a
   player could mark everyone and cycle the lines to test guesses. It reads only tiles you have found (never counts)
   and fires once per new evidence, so it saves reading rather than solving. *Recommend yes.* The alternative is to
   show fits only in the call's result strip.
2. **The supply pips.** Show them under the headers all the time? *Recommend yes*: counting is the best-liked step,
   and the pips never show names.
3. **Art.** About 46 icons (10 interface, 6 slots, 30 clues). Placeholders go to BC4 first. Then PixelLab: four style
   samples for you to pick from, then one batch call of about 10 generations, budgeting about 30 for rerolls.
   *Recommend that order*, and a style that matches the board's existing 16 px icons scaled up.
4. **SC1's poisoner rule.** "Not seen elsewhere" is the same as "in the corridor" for SC1. Rewrite it positively as
   `has in_corridor`, so the key shows a tile the player can find? The grading result is the same for the authored
   truth. *Recommend yes.*
5. **The strip after a reload.** After a reload the stamp and the reason stay, but the tide amount and "which line
   they were" are lost (choice b, §1.5). Keep that, rather than add a server field? *Recommend keep.*
6. **What the key is called.** "Key", or an in-fiction name per case ("Field brief"; the lodge's "The circle's
   marks")? *Recommend* `strings.keyHeading`, defaulting to "Key", with the lodge using "The circle's marks".
