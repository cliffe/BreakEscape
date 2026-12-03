# Icon board plan (rev 2, 3 Dec 2026)

Status: design plan; nothing is built. Sources: `OWNER_ANSWERS_2026-12-03b.md` (deduction_board_default,
lodge_profiles_lore b), the owner note "Getting calls wrong and seeing the doom/tide progress should provide useful
feedback", and `missions/DAGON_STORY_PLAN.md` §2.8 and §4.2 for the lodge's art.

## 0. The aim

The board becomes a picture you read at a glance, like the *Horror on the Orient Express* board game: each clue is
an icon, each suspect a row with a fixed number of clue slots, and one clear key shows which icon combinations make
a cultist. Putting the clues together is quick and satisfying ("feel like Sherlock"), not hard; the real puzzle is
getting the clues through social engineering, physical pentesting and tools. The board never makes the player read
paragraphs and never does the deduction for them. Fit and result states are always worked out from held cells and
the case view; none of them is stored.

## 1. Player-facing design

### 1.1 Layout (wide, 700 px and up)

```
+------------------------------------------------------------------------------------------+
| MEMBERS' NIGHT                       [wave Tide 3.1 ft] [i]  [Aa Words]   [X]            |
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

- **Rows** are suspects: headshot, name (role in the tooltip and Words mode), one column per `slot`, the mark control.
- **Slots per suspect.** Every cell a suspect has is a tile, found or not: one for an `exactlyOne` slot, as many as
  the suspect has cells for `oneOrMore` (Quayle and Wrona show two HAS tiles). This is the board game's "slots per
  suspect", and it is already public (the client knows each suspect's cells, not their clues). Because tile counts
  show from the start, DL21 (guilty rows have more or fewer cells in a slot than every innocent) is an error under
  icons.
- **The key** is on top and always visible: a guilty-count chip "[hood] x N to find" when `guiltyCount` is set, then
  one line per profile (badge, one-word name, `=`, the icon combination), drawn from `rule` (§2.2) so it cannot
  disagree with the grading.
- **Supply pips** under each column header: every clue icon in that slot with one pip per copy, filled once found.
  Pips only, never names: the player still looks along the rows to see whose it is.
- **Header**: title, the tide chip (scenarios with a top-level `doom`, §1.5), the (i) stakes button, Words, close.
- **Footer**: one notes line with the pencil in notes mode; the call button where the board makes the call.

### 1.2 What text remains

Title, names, one-word slot headers (`short`) and profile names, one footer line, button words, outcome words after
a call, and the stakes line and `briefText` behind the (i) button. Gone from the default view: profile prose, clue
labels on tiles, "still hidden" sentences, nudge lines and the profiles intro. **Words mode** adds a caption under
every tile and key icon; its toggle is a real `<button>` with `aria-pressed` and the visible word "Words", remembered
per viewer in `localStorage` inside try/catch. The debrief keeps its text: it is the payoff players praise.

### 1.3 Tile states (never colour alone)

| State | Look | Accessible name |
|---|---|---|
| Found | `tile-found` frame (PNG), the clue icon | "<slot label>: <clue label>" (the existing `aria`) |
| Not found | `tile-unknown` frame (dotted edge drawn in the PNG), `?` glyph | "<slot label>: not found yet" |
| New since last look | Found tile plus 16 px `badge-new` | adds ", new" |
| Destroyed (tamper) | `tile-destroyed` frame (hatched), 16 px cross badge | "<slot label>: destroyed" |
| Recovered | Found tile plus 16 px `badge-recovered` | the existing `cellRecoveredAria` |
| Authored negative clue (`no_code`) | In the tile frame: base icon under the `overlay-none` slash | the clue label ("no study code") |
| Cult sign (`marked`) | 16 px star badge, only where a rule uses `markedAtLeast` (§5) | adds ", <markedLabel>" |

Hidden and destroyed tiles carry no clue, icon or fact id in the DOM. Badges sit on the tile's top-right corner at
whole-pixel offsets. A tile is 44 px: a 32 px icon, 4 px padding, a 2 px border.

### 1.4 Marks, the Sherlock click, calls

- **Marks**: the existing three-way radio group as icon buttons (`?`, the hood, the tick). The selected one has a
  filled background, a 2 px border and a corner pip, plus the verdict word in its accessible name and tooltip. Words
  come from `verdictNoun` and `strings`, never engine literals.
- **Guilty** opens the popover with the key lines as chips; the player picks the line they mean. **Clear** opens the
  clear-reasons chips (held tiles as toggles), optional as today.
- **The Sherlock click.** When the chosen line holds on found tiles alone, i.e.
  `D.evalRule(p.rule, s, D.buildContext(held, ded, intel), { counting: false }) === 'T'` (so `not` leaves work: SC1's
  poisoner fits once his corridor tile is found), the tiles and the key line get a linked outline and a "Fits" stamp
  (icon plus word); the live region says "Quayle: sigil fits Sworn". A line that holds only by counting gets nothing,
  which is not a "wrong" signal: a count call stays the player's own. It fires at most once per suspect and held set,
  so cycling the lines without new evidence repeats nothing. Respects `prefers-reduced-motion`. Guess-testing risk: Q1.
- **Calls** are unchanged: `verdicts.allowed` decides whether they happen in the world (the lodge, `verdictBeat:
  "ink"`) or on the board (SC1's final call).

### 1.5 A call's outcome and the tide

The cult-penalty plan owns tide numbers, sources and toasts; the board shows only what the server already sends.

- **Inputs.** Under `reveal: "now"` the verdict answer carries `outcome` and `truth { status, profile }`
  (`deduction_case.rb:960-965`; read at `deduction-runtime.js:380`). An answer that moves the tide carries the doom
  state (`deduction-runtime.js:243`), whose `recent` entries are `{ source, amount, reason, level }`
  (`doom_model.rb:87-92`). Doom `sources` stay server-only (`doom.rb:125-135`); the board never reads them.
- **Session memory (choice b).** The runtime keeps the last verdict answer per suspect in memory only, never in
  globals or `player_state`: outcome, truth profile, and the newest `recent` entry that answer added.
- **On the row.** As soon as the call lands (lodge calls happen in dialogue, so: the next board open in the session),
  an outcome stamp replaces the mark control, and a result strip appears under the row. Only the newest strip is
  expanded; older ones fold to their stamp.
- **Wrong call** (`wrong_guilty`): cross badge, the clear noun, then why in icons from `D.brokenClause` on the held
  set (when it already rules them out) or the failing leaves of the line the player picked. A failed `has` shows the
  icon dimmed with a cross badge ("no sigil found"); a failed `not has` shows the "no" chip crossed; a failed
  `markedAtLeast` shows "n x star" with "k of n". If nothing found contradicts any line: "None of the key lines fit
  what you had found."
- **Vouched a cultist** (`missed_guilty`): cross badge, the guilty noun, and the key line named by `truth.profile`
  drawn with the row's tiles, found ones solid and the rest `?`: which clue they did not chase, opening nothing hidden.
- **Right call**: tick badge and the matched line from `D.matchedClause`, linked like the Sherlock click.
- **Tide chip**: the strip ends with the wave icon, the signed `amount` and the `reason` from the matched `recent`
  entry ("+27 Wrong call: the circle was warned", "-3"). The header chip animates from old level to new; a crossed
  threshold flashes its own icon and label (shape and words). No doom entry, no chip. The strip is announced once.
- **After a reload** the stamp survives (the client case keeps `outcomes` under reveal "now",
  `deduction_case.rb:121-125`) and the why is rebuilt from the held set; `truth.profile` and the tide chip are gone,
  so a vouched cultist's strip shows every key line that fits the row's found tiles.
- **Why (b), not (a).** Option (a), a per-suspect profile on the client case plus a doom delta on the verdict record,
  is a second server edit and a fresh leak review to keep two details across a reload. The feedback matters at the
  moment of the call; the stamp and rebuilt why survive, and the debrief tells the whole story. Q5 asks the owner.
- **Reveal "end"** (SC1): nothing until the close, as today; the debrief carries the why.

### 1.6 Phone width (below 700 px; tested at 390 px)

The key becomes a sticky bar of profile badges; tapping opens it as a sheet (with the supply pips grouped by slot)
that closes with an X button or Escape. Rows become cards: headshot and name on one line, then the tiles in one
wrapping line with each slot's 16 px icon before its group, then the mark buttons. Tap or focus on a tile opens a
label popover that closes with X, Escape or another tap; no hover needed. No horizontal scroll; 16 px gutters.

### 1.7 Accessibility

- Every icon `img` has `alt` = the clue's full `label`; badges have `alt=""` and their meaning goes into the tile's
  accessible name. `+` and `or` joiners are visible glyphs with `aria-hidden`.
- Each key line's accessible sentence is built from `rule` with each clue's `clause` (or `notClause` for a `not`),
  e.g. "Scribe: posts as DeepOne and holds a leaf of the Codex, or a copy of one"; `markedAtLeast` reads "at least n
  <markedLabel>". Never from free-text `parts`.
- States differ by frame and badge shape and by accessible name. Focus rings stay visible.
- Keyboard: Tab moves row to row; arrow keys move within a row (roving tabindex over tiles and the mark group).
- All text via `textContent`. The existing single live region carries the Sherlock click and the call result.

### 1.8 Teaching the icons

When a deduction cell is earned under the icon view, the "Noted: <label>" toast (`apply-actions.js:333`) shows the
clue's icon beside the label, so each icon is learned as it is earned. Words mode covers anyone who wants captions.

## 2. Data model

### 2.1 New keys (all optional, view-only)

| Key | Meaning |
|---|---|
| `deduction.boardView` | `"icons"` or `"text"`. Absent means text until the flip (§6 step 4) |
| `clues.<id>.icon` | Icon id, `^[a-z0-9-]+(/none)?$`; `/none` adds the in-tile slash, for authored negative clues only |
| `clues.<id>.short` | Plain text, at most 16 characters, for the Words caption; falls back to `label` |
| `slots[].icon`, `slots[].short` | Column header icon and one word |
| `profiles[].icon` | Key-line badge; default `suspect-guilty` (the hood) |

Reused as they are: `suspects`, `slots` and `perSuspect` (rows, tile counts); cells in `intelFacts` (tiles);
`clues.count` (pips); `rule` with `clause` / `notClause` (key and sentences); `marked` and `markedLabel` (star);
`verdictNoun` and `strings` (words). `text` stays schema-required and feeds the text view and the debrief.

### 2.2 Key grammar (exact)

```
Rule := Term | All | Any
Term := {has: clue} | {not: {has: clue}} | {markedAtLeast: n}
All  := {all: [Term | {any: [Term | AllOfTerms]}]}   any inside all: a bracket joined by "or"
Any  := {any: [Term | AllOfTerms]}                    top-level any: stacked sub-lines joined by "or"
AllOfTerms := {all: [Term]}
```

`not` over `all`, `any` or `markedAtLeast`, and any deeper nesting, are rejected under icons. Every current rule
fits: SC1's poisoner is all of a `not`, a `has` and an any; fixture C's sleeper is `any[has, all[has, not has]]`.
Drawing: `has` is the icon in a key frame; `not has` is a **"no" chip** (the word "no" and the icon in a round chip
with no tile frame), so it never looks like a tile one could find; `markedAtLeast` is "n x" and the star. A rule that
cannot be drawn makes the board fall back to the text view at run time, and is a validator error if `boardView` is
`"icons"`.

### 2.3 Validator and schema (packet B2)

Schema: the new keys, `boardView` as an enum. Errors under icons: unknown icon file; one icon on two clues; `short`
over 16 characters or with markup; a rule outside the grammar; DL21; a `markedAtLeast` profile while `showMarked` is
false (the key would be unreadable). New warning: `not has X` where X's slot is `exactlyOne` with exactly one other
clue, which reads better written positively (Q4).

### 2.4 Server

`deduction_eval.rb`, the grading, the client case and the doom view do not change. The one edit: `boardView` joins
`PUBLIC_KEYS` (`deduction_case.rb:25-26`); `clues`, `slots` and `profiles` already pass whole, so `icon` and `short`
ride along. Leak check: these keys describe clues the client already sees; the board reads only held cells, the case
view and doom `recent`.

## 3. The lodge (pick b: checklist profiles, as icons)

| Profile | Key line | Checklist `parts` (`text` is the same items joined) |
|---|---|---|
| Sworn | `[sigil]` | "Carries the Drowned Star sigil, Dagon's seal" |
| Scribe | `[@fin] + [leaf]` | "Posts as DeepOne", "holds a leaf of the Codex, or a copy of one" |
| Tidemarked | `[wave] + [vestry]` | "Has a wave tattoo", "was at the vestry door when the tide bell rang (21:13)" |

Art per DAGON_STORY_PLAN §4.2: `sigil` is the most dominant shape on the board (a five-point star half under three
wavy lines); `handle` is an @ with a fin, clearly a login, not a person; `leaf` is a torn, stained page with tide-table
lines, never confusable with the sigil; `wave-tattoo` is one curling wave on a wrist; `door-vestry` a chapel door with
the tide bell above.

Rows: **Quayle** vestry, own name, wave, sigil (fits Sworn and Tidemarked; any profile she fits grades right,
`deduction-model.js:592`). **Oduya** hall, DeepOne, leaf (Scribe). **Menon** hall, DeepOne, keys: the shared-login
trap shows as a half-match, the "clever, not lucky" clear. **Hargreaves** vestry, own name, leaf: two half-matches.
**Wrona** terrace, not on the forum, wave, flask (two HAS cells).

Other lodge changes: the `scenario_brief` swaps its profile prose for "The key on your board shows the circle's
three marks" (DAGON_STORY_PLAN §2.8: S2 then applies to `profiles[sworn].text` only); `showMarked` and `countsView`
are removed.

**Plain-reading offer, repurposed.** The plain reading (`plain_read`, `lodge_hint_taken`, the hub choice at
`ded_l_handler.ink:163`) is retired, since the key is the plain reading. The wrong-call mapping
(`scenario.json.erb:335-357`, setting `lodge_hint_offered` on `deduction_wrong_calls` / `deduction_missed`) stays,
retargeted from `plain_offer` to a new knot `wrong_call_look`: one "how to look" line that names no one ("Open the
board and look at what they lacked against the key."). Needs: one TTS line; recompile, dialoguelint and
npc-dialog-review; `tools/check_mapping_index_drift.rb`; the lodge route checks; a dungeon graph refresh.

## 4. Icons

**Rules.** 32x32 PNG, transparent, shown at 1x (32 px) or 2x (64 px) only, never in between; 1 px dark outline; one
shared 16-colour palette. Frames (44 px) and badges (16 px) are PNGs too; CSS adds only 2 px solid selection borders
and `border-radius: 0`. Captions use `--se-font-pixel` at a whole-pixel size. Files in
`public/break_escape/assets/icons/deduction/`.

**The set (46).** Frames and interface (10): `tile-found`, `tile-unknown`, `tile-destroyed`, `badge-new`,
`badge-recovered`, `overlay-none`, `chip-no`, `suspect-guilty`, `suspect-clear`, `tide` (reusing `star`, `pencil`,
`mark-tick`, `mark-cross`). Slots (6): `slot-where`, `slot-when`, `slot-online`, `slot-has`, `slot-money`,
`slot-access`. Clues (30): places `door-vestry`, `hall`, `terrace`, `corridor`, `stairs`, `shelf`, `weir`, `station`;
time `moon`, `sun`; identity `handle`, `name-tag`, `forum`, `eye`; objects `keypad`, `key`, `keyring`, `coin`,
`will`, `briefcase`, `book`, `leaf`, `flask`, `ring`, `wave-tattoo`, `sigil`, `lantern`, `usb`, `laptop`,
`laptop-shield`. `envelope-out` and `parcel-signed` make 48 if SC6 and SC3 need them; packet A2's table pins every
clue's mapping.

**Telling them apart (art acceptance).** Confusable pairs get distinct silhouettes, not just colours: key vs keyring
(one key vs a hoop of three), sun vs moon (rayed disc vs crescent), laptop vs laptop-shield (the shield breaks the
outline), and the eight places (arch, columns, railing, corridor, steps, shelving, weir, roofline). Every icon must
still be told apart in greyscale and in a deuteranopia simulation.

**Making them.** Placeholders first (A2): a script draws each as a frame with a simple shape and a two-letter
monogram, so code and data do not wait. PixelLab (A3): four style samples for the owner (Q3), then one
`create_1_direction_object` call at 32 px with every `item_descriptions` entry (64 slots, 10 generations a call);
budget two or three calls with rerolls (about 30 generations); cut the grid into the same file names.

## 5. Older features

| Feature | Fate |
|---|---|
| `countsView` | **Adapt**: icon view always shows nameless pips under the headers, whatever `countsView` says; text view unchanged |
| `nudge` | **Retire in the icon view** (not drawn); text view unchanged |
| `showMarked` | **Adapt**: icon view draws the star only where a profile uses `markedAtLeast` (SC2, fixtures A and D), still gated by `showMarked`, with marked supply icons starred too. The lodge drops it |
| Lodge plain-reading offer | **Repurpose** as wrong-call feedback (§3); the plain reading itself retires |
| Profile `text` / `parts` | **Keep** for the text view and debrief; the icon view uses `rule` and clauses |
| Clear reasons, favours, verdicts | **Keep**; clear reasons become icon chips |
| Text view | **Keep** as the fallback and for fixtures A to D |

## 6. Rollout and migration

1. Engine, schema and placeholders land; the absent default is still text.
2. Data packets author icons in every shipped case. SC1 (C1) and the lodge (C8) set `boardView: "icons"` as BC4's
   subjects; SC2 to SC6 and SC7c set `"text"` for now. The main SC7 file has no profiles.
3. Blind check BC4 (§7).
4. After BC4 passes, one commit (packet E) flips SC2 to SC6 and SC7c to `"icons"` and makes the absent default
   "icons when every clue has an icon". Fixtures A to D stay pinned to `"text"`.

Migration: marks are `ded_mark:<s>` globals and do not change. A game created before its scenario gains icons keeps
its stored `scenario_data` and the text view; new games get icons. No save migration.

## 7. Tests and live proofs

- **JS model** (new `social-deduction-board-icons-model.test.mjs`, fixture `fixtures/social/deduction-icons.json`
  covering has, not, any, all-in-any, markedAtLeast, an authored negative clue and a `oneOrMore` slot): the grammar and
  fallback; tile counts; nothing on hidden or destroyed tiles; nameless pips; the Sherlock click once per held set and
  only after a mark; each result strip from a canned verdict answer, the reload form, no chip without a doom entry.
  **Property test**: over random held sets in every deduction scenario, the icon model's fits equal `evaluateAll`'s
  `profiles[p] === 'T'` with counting off.
- **JS view** (new `social-deduction-board-icons-view.test.mjs`): alt text and names per state; hidden joiners; the
  Words button (`aria-pressed`) with throwing storage; Escape closes the key sheet and popover; roving tabindex; no
  `innerHTML`; the kept data-controls (`mark-guilty`, `profile-<id>`, `reason-<fact>`, `make-call`, `view-debrief`)
  and kept classes (`.ded-card`, `.ded-radio`, `.ded-cell` with `data-state`, `.ded-marked`, `.ded-outcome`,
  `.ded-confirm`).
- **Harness**: the new view file joins the copy lists in `social-deduction-board.test.mjs:27-31` and
  `social-deduction-board-showmarked.test.mjs`. `getTestState().board.deduction` (`deduction-view.js:725`) gains
  `boardView`, `tiles` (per suspect: slot, state), `fits` and `result`.
- **Validator and Rails**: §2.3's errors and warning; `boardView` in the public view; doom `sources` still not
  public; the client case unchanged.
- **Tests to update**: `lodge-plain-hint` (rewritten for `wrong_call_look`); `lodge-circle-hints`, `lodge-delta-r1`,
  `lodge-call-beat`, `lodge-tide-sim` (re-run, repinned where they read profile text or `showMarked`).
  `social-deduction-board-model.test.mjs:1192` uses its own SC1 copy and stays.
- **Bridges**: `bridge-sc1-board` reads `.ded-count-grid` and `.ded-nudge-summary`, which the icon view does not
  draw; it is rewritten to check pips, tiles and the Sherlock click. The `.ded-confirm` bridges (SC1 retry and
  decline, six SC3 favours, SC5 kit, `deduction-d` end and fail) keep working. The fixture B, C and D bridges
  (`.ded-card`, `.ded-radio`, `.ded-outcome`, `.ded-marked`) stay on the text view.
- **Live**: SC1 and lodge screenshots at 1280, 768 and 390 px (key, rows, popover, a result strip); **SC7c** proves
  the tide strip (a wrong call moves chip and header); a bootstrap check that `boardView` arrives and hidden tiles
  carry no clue in the DOM; a lodge reload after an in-world call (stamp and rebuilt why return); keyboard-only and
  reduced-motion passes; the lodge sim and DL checks re-run.
- **Blind check BC4** (Sonnet plays, opus55 reviews) on SC1 and the lodge. Pass: right people named; "I worked it
  out"; the key read without asking; after a wrong lodge call the player can say why and that the tide rose.

## 8. Build packets (no two edit the same file at once)

| Packet | Files it owns | Needs |
|---|---|---|
| A1 Model and strings | `deduction-model.js` (`iconBoard` block), `systems/deduction-strings.js`, model test and fixture | §9 |
| A2 Placeholder art | `tools/make_deduction_icons.py`, `assets/icons/deduction/*.png`, the clue-to-icon table | §4 |
| A3 PixelLab art | the same PNG names, after A2 | Q3 |
| B1 View and CSS | new `deduction-icon-view.js`; `deduction-view.js` (dispatch in `DeductionBoard.render` :571, `getTestState` :725); new `css/intel-board-deduction-icons.css` and its `<link>` beside `intel-board-minigame.js:772`; view test; harness copy lists | §9 |
| B2 Schema, validator, server | `scripts/scenario-schema.json`, `scripts/validate_social/deduction.rb`, `deduction_case.rb` PUBLIC_KEYS, their tests | none |
| B3 Runtime and toast | `deduction-runtime.js` (in-memory last answer per suspect), `apply-actions.js:333` (toast icon) | §9 |
| C1..C8 Scenario data | one scenario each: SC1 to SC6, SC7c, the lodge (ink, mapping, TTS) | A2, B2 |
| D1 Bridges and proofs | `bridge-sc1-board.jsonl`, new SC7c and lodge proofs, screenshots | B1, B3, C1, C7, C8 |
| D2 Blind check BC4 | its report only | D1 |
| E Flip | `boardView` in C2 to C7's files, the default in `deduction-model.js` | BC4 pass |

A1, A2, B1, B2 and B3 run in parallel; the C packets run in parallel after A2 and B2. No packet touches a file the
cult-penalty plan owns.

## 9. Model contract (so A1, B1 and B3 can run side by side)

```
model.iconBoard = {
  guiltyCount: n | null,
  keyLines: [{ profile, label, icon, aria, alts: [[Term]] }],
             // Term = { kind: 'has'|'not'|'marked'|'anyOf', icon?, alt, n?, of?: [[Term]] }
  heads: [{ slot, icon, short, label, supply: [{ clue, icon, alt, count, found, marked }] }],
  rows:  [{ suspect, tiles: [{ slot, state, icon?, alt, aria, badges: [] }],
            fits: { profile, tileIdx: [] } | null,
            result: { outcome, stamp, line: KeyLine | null, leaves: [{ term, ok }],
                      tide: { amount, reason, level } | null, live: bool } | null }],
  wordsDefault: false }
runtime.lastVerdict(s) -> { outcome, truth, doomEntry } | null      // B3: memory only
```

## 10. Questions for the owner (each with a recommendation)

1. **The Sherlock click.** After you mark someone, highlight the tiles that fit your chosen key line? Risk: a player
   could mark everyone and cycle the lines to test guesses. It reads only found tiles (never counts) and fires once
   per new evidence, so it saves reading rather than solving. *Recommend yes*; the alternative is fits only in a
   call's result strip.
2. **Supply pips always on?** *Recommend yes*: counting is the best-liked step, and the pips never show names.
3. **Art.** About 46 icons (10 interface, 6 slots, 30 clues). Placeholders go to BC4; then four PixelLab style
   samples for you to pick, then one batch call (10 generations), about 30 with rerolls. *Recommend that order*, in a
   style matching the board's existing 16 px icons scaled up.
4. **SC1's poisoner rule.** "Not seen elsewhere" equals "in the corridor" in SC1. Rewrite it as `has in_corridor`, so
   the key shows a tile the player can find? Grading of the authored truth is the same. *Recommend yes.*
5. **The result strip after a reload.** The stamp and why stay; the tide amount and "which line they were" go (choice
   b, §1.5). Keep that rather than add a server field? *Recommend keep.*
6. **The key's name.** "Key", or in-fiction per case? *Recommend* `strings.keyHeading`, default "Key", the lodge
   using "The circle's marks".
