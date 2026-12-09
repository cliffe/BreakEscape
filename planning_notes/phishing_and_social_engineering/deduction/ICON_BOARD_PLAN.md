# Icon board plan (rev 4, 3 Dec 2026)

Status: design plan; nothing is built. Sources: `OWNER_ANSWERS_2026-12-03b.md` (deduction_board_default,
lodge_profiles_lore b), the owner note "Getting calls wrong and seeing the doom/tide progress should provide useful
feedback", and `missions/DAGON_STORY_PLAN.md` §2.8 and §4.2 for the lodge's art.

## 0. The aim

The board becomes a picture you read at a glance, like the *Horror on the Orient Express* board game: each clue is
an icon, each suspect a row with a fixed number of clue slots, and one clear key shows which icon combinations make
a cultist. Putting the clues together is quick and satisfying ("feel like Sherlock"), not hard; the real puzzle is
getting the clues through social engineering, physical pentesting and tools. The board never makes the player read
paragraphs and never does the deduction for them. Fit and result states are worked out from held cells, the case
view and in-session memory; none of them is written to globals or `player_state`.

## 1. Player-facing design

### 1.1 Layout (wide, 700 px and up)

```
+------------------------------------------------------------------------------------------+
| MEMBERS' NIGHT                       [wave Tide 3.1 ft] [i]  [Aa Words]   [X]            |
+---------------------------------- THE CIRCLE'S SIGNS ------------------------------------+
| [hood] x 2 to find                                           [magnifier] x 1 ready       |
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

(The lodge sets `nudge: "afterTip"`, so its chip appears only after the count tip, §1.9.)

- **Rows** are suspects: headshot, name (role in the tooltip and Words mode), one column per `slot`, the mark control.
- **Slots per suspect.** Every cell a suspect has is a tile, found or not: one for an `exactlyOne` slot, as many as
  the suspect has cells for `oneOrMore` (Quayle and Wrona show two HAS tiles). This is the board game's "slots per
  suspect", and it is already public (the client knows each suspect's cells, not their clues). Because tile counts
  show from the start, DL21 (guilty rows have more or fewer cells in a slot than every innocent) is an error under
  icons.
- **The key** is on top and always visible, headed by `strings.keyHeading` (default "Key"; the lodge "The circle's
  signs"). A guilty-count chip "[hood] x N to find" shows when `guiltyCount` is set, then one line per profile (badge,
  one-word name, `=`, the icon combination), drawn from `rule` (§2.2) so it cannot disagree with the grading.
- **The ready chip** is the summary nudge in icon form: a magnifier and "x N ready", naming nobody, under the same
  guards as today's nameless line (`deduction-model.js:255-261`: hidden at 0, while fewer than two cards hold a clue,
  and while fewer than two cards are unmarked). `nudge: false` hides it.
- **Supply pips** under each column header: every clue icon in that slot with one pip per copy, filled once found.
  Pips only, never names: the player still looks along the rows to see whose it is.
- **Header**: title, the tide chip (§1.5), the (i) stakes button, Words, close.
- **Footer**: one notes line with the pencil in notes mode; the call button where the board makes the call.

### 1.2 What text remains

Title, names, one-word slot headers (`short`) and profile names, one footer line, button words, outcome words after
a call, and the stakes line and `briefText` behind the (i) button. Gone from the default view: profile prose, clue
labels on tiles, "still hidden" sentences, per-card nudge lines and the profiles intro. **Words mode** adds a caption
under every tile and key icon; its toggle is a real `<button>` with `aria-pressed` and the visible word "Words",
remembered per viewer in `localStorage` inside try/catch. The debrief keeps its text: it is the payoff players praise.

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
- **The Sherlock click.** `fits(s, p)` is `D.evalRule(p.rule, s, D.buildContext(held, ded, intel), { counting: false })
  === 'T'`: the line holds on found tiles alone, so `not` leaves work. When the picked line fits, the tiles and the key
  line get a linked outline and a "Fits" stamp (icon plus word); the live region says "Quayle: sigil fits Sworn". A
  line that holds only by counting gets nothing, which is not a "wrong" signal: a count call stays the player's own.
  It fires at most once per suspect and per change in that suspect's own held cells, so cycling lines repeats
  nothing. Respects `prefers-reduced-motion`. Guess-testing risk: Q1.
- **Calls** are unchanged: `verdicts.allowed` decides whether they happen in the world (the lodge, `verdictBeat:
  "ink"`) or on the board (SC1's final call). An in-world call keeps a board mark's profile if there is one, else none
  (`matchMark`, `deduction-runtime.js:348-353`).

### 1.5 A call's outcome and the tide

The cult-penalty plan owns tide numbers, sources and toasts; the board shows only what the server already sends.

**Inputs**
- Under `reveal: "now"` the verdict answer carries `outcome` and `truth { status, profile }`
  (`deduction_case.rb:960-965`; read at `deduction-runtime.js:380`). Grading is by status (`gradeVerdict`,
  `social-deduction.js:312`): a named cultist is a right call whichever profile they fit.
- An answer that moves the tide carries the doom state, applied inside `request()` before the caller sees it
  (`deduction-runtime.js:243`). Doom `sources` stay server-only (`doom.rb:125-135`).

**Session memory (choice b).** Inside the queued verdict job, just before its POST (not at enqueue, so earlier
queued jobs cannot pollute it), B3 snapshots `window.doomBar?.getView().recent` and the suspect's held cells. After
the answer it diffs the snapshot with a small local helper in `deduction-runtime.js` that mirrors `newEntries`
(`doom-bar.js:52`). The runtime gains **no new import**: four test harnesses load `deduction-runtime.js` with fixed import lists (a data:
URL with rewritten imports, or a temp copy; `social-deduction-runtime`, `-runtime-events`, `-runtime-hunks`,
`deduction-fight-gate`), and a `doom-bar.js` import would break them. It keeps per suspect, in memory only: outcome,
`truth.profile`, the call-time held set, and the new entries with `quiet !== true` (all of them if several; verdict
answers carry no `applied` flag, `doom-bar.js:253-256`). Known limit, shared with `newEntries` (`doom-bar.js:53`):
an entry is missed only when all three `recent` entries before and after the call are identical (same source, amount
and level, which can happen at the wall); one equal to just the last entry is still seen. That call shows no chip,
and the header readout still shows the wall. A parity test runs the local helper and `newEntries` over the same
generated pairs and requires equal results.

**On the row.** As soon as the call lands (lodge calls happen in dialogue, so: the next board open in the session),
an outcome stamp replaces the mark control and a result strip appears under the row. Only the newest strip is
expanded; older ones fold to their stamp.

**Leaves are tri-state**: each key term in a strip is `{ term, value: 'T'|'F'|'U', byCount }`. T is solid (with a
"by count" badge when it holds only with counting), F is the crossed form, U is a `?` with no cross. A crossed `not`
chip is never shown alone: the found tile that broke it sits beside it ("has [eye]"), so it does not read as a
double negative.

| Outcome | Strip |
|---|---|
| `wrong_guilty` | Cross badge and the clear noun, then the first that applies: (a) `D.brokenClause` leaves when the call-time held set already ruled them out; (b) the picked line's leaves; (c) no pick and the case has one profile: that profile's leaves; (d) "None of the key lines fit what you had found." |
| `missed_guilty` | Cross badge and the guilty noun, then the line named by `truth.profile` with the row's tiles: found ones solid, the rest `?`. Shows which clue they did not chase, opening nothing hidden |
| `right_guilty` | Tick badge, then the first that applies: the picked line when it fits (counting off); any other line that fits (counting off); `D.matchedClause` (counting on, so count-only leaves get the "by count" badge and an unfound tile stays `?`); if that is null and `evaluateAll(heldAtCall)[s].decidedBy === 'count'`, case `count`: "Settled by the count: N to find"; otherwise case (e): "Right, though no key line was complete on what you had found", with the picked line's tiles (tri-state) if there was a pick |
| `right_clear` | Tick badge and the clear noun, then `D.brokenClause` leaves if any, else nothing more |

**Tide chip.** The strip ends with one chip per kept entry: the wave icon, the signed `amount` and the `reason`
("+27 Wrong call: the circle was warned", "-3"). No entry, no chip. The header chip is drawn only while the doom bar
is shown (`getView().shown`, which honours `showWhen`: lodge `eh_briefing_done`, SC7c `sc7c_gauge_shown`), and takes
its readout and labels (including `hideLabelsUntilNear`) from that view. It animates from the old level to the new; a
crossed threshold flashes its own icon and label (shape and words). The strip is announced once.

**After a reload.** The stamp survives (the client case keeps `outcomes` under reveal "now",
`deduction_case.rb:121-125`). The why is rebuilt from today's held set and labelled "with what you hold now"; it stays
true, because tamper only fades unheld cells. `truth.profile` and the tide chip are gone, so a missed cultist's strip
shows the key lines their found tiles do not rule out (value not F).

**Why (b), not (a).** Option (a), a per-suspect profile on the client case plus a doom delta on the verdict record,
is a second server edit and a fresh leak review to keep two details across a reload. The feedback matters at the
moment of the call; the stamp and the why survive, and the debrief tells the whole story. Q5 asks the owner.

**Reveal "end"** (SC1): nothing until the close, as today; the debrief carries the why.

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

When a deduction cell is earned under the icon view, its "Noted" toast shows the clue's icon beside the label, so
each icon is learned as it is earned. There are three call sites: `apply-actions.js:335` and `:781`, and
`deduction-runtime.js:557`. `gameAlert` (`notifications.js:1167`) takes no icon today, so B3 adds `options.icon` (an
`img` with `alt=""`, built with DOM calls, not `options.html`) and changes all three sites. Words mode covers anyone
who wants captions all the time.

### 1.9 Teaching elimination (lightly, naming nobody)

Counting what is left is the best-liked step, but a player who is never shown it misses it, and then the debrief
praises a method they never used. The board teaches it through what it shows, with a visible cue whenever a hint
arrives:

- **Full rows look full.** A row whose tiles are all found (destroyed tiles count as not found) gets the `row-full`
  frame: one PNG with the lock drawn in its corner, not a separate badge. "Full: k of k" goes into its accessible
  name and Words caption. It can visibly take no other sign.
- **Supply pips say how many exist.** A header icon whose pips are all filled gets the tick badge ("all found"). A
  copy on a destroyed tile is not found, so a tamper keeps that icon unticked. Nothing on the board ever says which
  row holds a missing one: that step stays the player's.
- **A one-time count tip** (`countTip`, default true in the icon view). It fires when a row *becomes* full during
  play while some pip is still empty: rows already full on the first board open do not fire it, and it waits for the
  next fill. Then the full row's frame pulses once (reduced-motion: a static outline), a lightbulb lights in the
  key's corner, and a tip card opens under the key: "A full row has no room left. The dots show how many of each
  sign exist, so a sign not found yet must be in a row that still has room." It names no one and no sign, closes with
  X or Escape, and stays re-readable from the lightbulb. "Seen" means shown, not dismissed. B3 adds
  `markTipSeen('count')`, which reads first and writes `ded_tip:count = true` through `writeState` only if unset
  (idempotent). It uses its own prefix, not `ded_seen:`, because `getState()` builds `seen` from every `ded_seen:`
  key (`deduction-runtime.js:733`) and would list it as a fact.
- **The ready chip: one switch.** The chip's trigger is the `nudge` value alone:
  `false` (no chip), `true` (per-card, text view only), `"summary"` (from the start, as today), `"afterTip"` (once
  `ded_tip:count` is set) and `"afterFull"` (on the first row-full pulse, without waiting for the tip). When the chip
  first appears it pulses once and the live region says "Some rows can be settled now." The text view treats
  `"afterTip"` and `"afterFull"` like `false`. The owner's options map as follows: (a) chip after the tip = `nudge:
  "afterTip"`, `countTip: true` (the default until the owner answers, and the lodge's setting); (b) cues only =
  `nudge: false`, `countTip: false`; (c) cues and the tip, no chip = `nudge: false`, `countTip: true`; and the
  variant, the chip on the row-full pulse alone = `"afterFull"`. A lodge player who never fills a row never sees the
  tip and, under (a), never sees the chip.
- **The debrief matches play.** The engine's default lines that praise counting are reworded by A1 so a player who
  never counted is not praised for it: `truthGuiltyCount` (`deduction-strings.js:137`, "you named them by the
  count") and `pigeonholeUnfound` (`:210`, "You worked this out by count") say instead that the count settles it.
  C8 rewords the lodge's own notes in the same way; other cases' notes are checked in their C packets.

## 2. Data model

### 2.1 New keys (all optional, view-only)

| Key | Meaning |
|---|---|
| `deduction.countTip` | Boolean; the one-time count tip (§1.9). Default true in the icon view; ignored in the text view |
| `deduction.boardView` | `"icons"` or `"text"`. Absent means text until the flip (§6 step 4) |
| `clues.<id>.icon` | Icon id, `^[a-z0-9-]+(/none)?$`; `/none` adds the in-tile slash, for authored negative clues only |
| `clues.<id>.short` | Plain text, at most 16 characters, for the Words caption; falls back to `label` |
| `slots[].icon`, `slots[].short` | Column header icon and one word |
| `profiles[].icon` | Key-line badge; default `suspect-guilty` (the hood) |
| `strings.*` (new) | `keyHeading`, `keyGuilty`, `readyChip`, `wordsToggle`, `tileUnknown`, `tileDestroyed`, `fitsStamp`, `byCount`, `noneFit`, `settledByCount`, `holdNow`, `rowFull`, `allFound`, `countTip`, `readyLive`. B2 adds each to the schema's `strings` list |

Reused as they are: `suspects`, `slots` and `perSuspect` (rows, tile counts); cells in `intelFacts` (tiles);
`clues.count` (pips); `rule` with `clause` / `notClause` (key and sentences); `marked` and `markedLabel` (star);
`verdictNoun` (words); `nudge` (the ready chip, with the new values `"afterTip"` and `"afterFull"`, §1.9); new `countTip` (boolean, default true in the icon view). `text` stays schema-required and feeds the text view and the debrief.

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
Drawing: `has` is the icon in a key frame; `not has` is a **"no" chip** (`chip-no.png`, its roundness drawn in the
PNG, CSS `border-radius: 0`), with the word "no" and the icon and no tile frame, so it never looks like a tile one
could find; `markedAtLeast` is "n x" and the star. A rule that cannot be drawn makes the board fall back to the text
view at run time, and is a validator error if `boardView` is `"icons"`.

### 2.3 Validator and schema (packet B2)

Schema: the new keys, the new `strings` keys, `boardView` as an enum. Errors under icons: unknown icon file; one icon
on two clues in a case (a `/none` variant counts as its own icon); `short` over 16 characters or with markup; a rule
outside the grammar; DL21; a `markedAtLeast` profile while `showMarked` is false (the key would be unreadable). New
warning: `not has X` where X's slot is `exactlyOne` with exactly one other clue, which reads better written
positively (Q4). DL23 then needs the rewritten profile `text` to name the positive clue's label.

### 2.4 Server

`deduction_eval.rb`, the grading, the client case and the doom view do not change. The one edit: `boardView` and `countTip` join
`PUBLIC_KEYS` (`deduction_case.rb:24-25`); `clues`, `slots` and `profiles` already pass whole, so `icon` and `short`
ride along. Leak check: these keys describe clues the client already sees; the board reads only held cells, the case
view and the doom view's `recent`.

## 3. The lodge (pick b: checklist profiles, as icons)

| Profile | Key line | Checklist `parts` (`text` is the same items joined) |
|---|---|---|
| Sworn | `[sigil]` | "Carries the Drowned Star sigil, Dagon's seal" |
| Scribe | `[@fin] + [leaf]` | "Posts as DeepOne", "holds a leaf of the Codex, or a copy of one" |
| Tidemarked | `[wave] + [vestry]` | "Has a wave tattoo", "was at the vestry door when the tide bell rang (21:13)" |

Art per DAGON_STORY_PLAN §4.2: `sigil` is the most dominant shape on the board (a five-point star half under three
wavy lines); `handle-fin` is an @ with a fin, clearly a login, not a person; `leaf` is a torn, stained page with
tide-table lines, never confusable with the sigil; `wave-tattoo` is one curling wave on a wrist; `door-vestry` a
chapel door with the tide bell above.

Rows: **Quayle** vestry, own name, wave, sigil: she fits Sworn and Tidemarked, and either pick is a right call (the
grade is by status; the debrief's "other profile" note fires only for a profile she fits none of,
`deduction-model.js:590-593`). **Oduya** hall, DeepOne, leaf (Scribe). **Menon** hall, DeepOne, keys: the
shared-login trap shows as a half-match, the "clever, not lucky" clear. **Hargreaves** vestry, own name, leaf: two
half-matches. **Wrona** terrace, not on the forum, wave, flask (two HAS cells).

Other lodge changes: the key heading is "The circle's signs"; the `scenario_brief` swaps its profile prose for "The
key on your board shows the circle's three signs" (DAGON_STORY_PLAN §2.8: S2 then applies to `profiles[sworn].text`
only); `showMarked` and `countsView` are removed; `nudge` becomes `"afterTip"` (§1.9).

**Plain-reading offer, repurposed.** The plain reading (`plain_read`, `lodge_hint_taken`, the hub choice at
`ded_l_handler.ink:163`) is retired, since the key is the plain reading. The wrong-call mapping
(`scenario.json.erb:335-357`, setting `lodge_hint_offered` on `deduction_wrong_calls` / `deduction_missed`) stays,
retargeted from `plain_offer` to a new knot `wrong_call_look`: one "how to look" line that names no one ("Open the
board and look at what they lacked against the key."). Needs: one TTS line; recompile, dialoguelint and
npc-dialog-review; `tools/check_mapping_index_drift.rb`; the lodge route checks; a dungeon graph refresh.

## 4. Icons

**Rules.** 32x32 PNG, transparent, shown at 1x (32 px) or 2x (64 px) only, never in between; 1 px dark outline; one
shared 16-colour palette. Frames (44 px), badges (16 px) and the "no" chip are PNGs too; CSS adds only 2 px solid
selection borders and `border-radius: 0`. Captions use `--se-font-pixel` at a whole-pixel size. Files in
`public/break_escape/assets/icons/deduction/`.

**Clue-to-icon table** (51 shipped clues; 9 negatives reuse a base with `/none`; 39 distinct clue icons):

| Case | Clues: icon |
|---|---|
| SC1 (7) | in_corridor `corridor`; seen_elsewhere `eye`; had_code `keypad`; no_code `keypad/none`; inherits `will`; business_gain `briefcase`; no_gain `coin/none` |
| SC2 (7) | sigil_ring `ring`; lantern_tattoo `lantern-tattoo`; no_sign `bare-hand`; undercroft_stair `stairs`; in_hall `hall`; lantern_codex `lantern-book`; other_books `book` |
| SC3 (6) | near_shelf `shelf`; far_side `desk`; drop_handle `handle`; own_name `name-tag`; signed_drop `parcel-signed`; no_drop `parcel-signed/none` |
| SC4 (6) | closed_meeting `door-closed`; absent `chair-empty`; fund_paid `coin`; not_paid `coin/none`; crypt_key `key`; no_key `key/none` |
| SC5 (6) | after_hours `moon`; in_hours `sun`; paid `coin`; not_paid `coin/none`; own_device `usb`; no_device `usb/none` |
| SC6 (4) | unmanaged `phone`; managed `laptop-shield`; sent_out `envelope-out`; not_sent `envelope-out/none` |
| SC7c (4) | key_out `key`; key_back `key-hook`; at_weir `weir`; in_station `station` |
| Lodge (11) | at_vestry `door-vestry`; in_hall `hall`; on_terrace `terrace`; posts_as_deepone `handle-fin`; own_name `name-tag`; not_on_forum `forum/none`; drowned_sigil `sigil`; wave_tattoo `wave-tattoo`; codex_leaf `leaf`; hip_flask `flask`; spare_keys `keyring` |

`forum` exists only as the base of `forum/none`. Shared across cases: `coin`, `key`, `hall`, `name-tag`.

**Slots (10):** `slot-where`, `slot-when`, `slot-access`, `slot-money`, `slot-online`, `slot-has`, `slot-sign`,
`slot-want`, `slot-device`, `slot-sent`. **Interface (14):** `tile-found`, `tile-unknown`, `tile-destroyed`,
`badge-new`, `badge-recovered`, `badge-count`, `overlay-none`, `chip-no`, `suspect-guilty`, `suspect-clear`, `tide`,
`magnifier`, `row-full`, `lightbulb` (reusing `star`, `pencil`, `mark-tick`, `mark-cross`). **Total: 63** (39 clue, 10 slot, 14 interface).

**Slot-to-icon table** (the 18 slot ids in the shipped cases onto the 10 slot icons):

| Icon | Slot ids |
|---|---|
| `slot-where` | `where` (SC2, SC7c, lodge), `desk` (SC3), `meeting` (SC4) |
| `slot-when` | `at_nine` (SC1), `badge` (SC5: in the clean room after hours or in hours) |
| `slot-access` | `door_code` (SC1), `key` (SC4, SC7c) |
| `slot-money` | `gain` (SC1), `fund` (SC4), `money` (SC5) |
| `slot-online` | `handle` (SC3), `online` (lodge) |
| `slot-has` | `parcel` (SC3), `have` (lodge) |
| `slot-sign` | `sign` (SC2) |
| `slot-want` | `want` (SC2) |
| `slot-device` | `device` (SC5, SC6) |
| `slot-sent` | `sent` (SC6) |

No two slots in one case share an icon, and B2's validator error on duplicate icons covers slots as well as clues.
The icon test scenario (§7) reuses these.

**Telling them apart (art acceptance).** Confusable pairs get distinct silhouettes, not just colours: key vs keyring
vs key-hook (one key, a hoop of three, a key on a board hook), sun vs moon (rayed disc vs crescent), handle vs
handle-fin (the fin breaks the outline), book vs lantern-book vs leaf (closed book, book with a lantern, a single torn
page), lantern-tattoo vs wave-tattoo, door-closed vs door-vestry (the bell), and the places (corridor, hall, terrace,
stairs, shelf, desk, weir, station: each its own outline). Every icon must still be told apart in greyscale and in a
deuteranopia simulation.

**Making them.** Placeholders first (A2): a script draws each as a frame with a simple shape and a two-letter
monogram, so code and data do not wait. Final art (A3): the 14 interface pieces are drawn by hand with PixelLab's
free `pixelart_workbench` (exact frames, badges and the chip). The 49 clue and slot icons come from PixelLab: four
style samples for the owner (Q3), then one `create_1_direction_object` call at 32 px with all 49 `item_descriptions`
(64 slots, 10 generations a call); budget the sample call plus two or three batch calls for rerolls, about 40
generations in all; cut the grid into the file names above.

## 5. Older features

| Feature | Fate |
|---|---|
| `countsView` | **Adapt**: icon view always shows nameless pips under the headers, whatever `countsView` says; text view unchanged |
| `nudge` | **Adapt**: the summary form becomes the nameless ready chip (§1.1), and `"afterTip"` shows it only after the count tip (§1.9); the per-card form is not drawn in the icon view; text view unchanged |
| `showMarked` | **Adapt**: icon view draws the star only where a profile uses `markedAtLeast` (SC2, fixtures A and D, the icon test case), still gated by `showMarked`, with marked supply icons starred too. The lodge drops it |
| Lodge plain-reading offer | **Repurpose** as wrong-call feedback (§3); the plain reading itself retires |
| Profile `text` / `parts` | **Keep** for the text view and debrief; the icon view uses `rule` and clauses |
| Clear reasons, favours, verdicts | **Keep**; clear reasons become icon chips |
| Text view | **Keep** as the fallback and for fixtures A to D |

## 6. Rollout and migration

1. Engine, schema and placeholders land; the absent default is still text.
2. Data packets author icons in every shipped case. SC1 (C1), SC7c (C7) and the lodge (C8) set `boardView: "icons"`
   as BC4's subjects (SC7c is small: 2 suspects, 4 clues, and the doom strip's proof). SC2 to SC6 set `"text"` for
   now. The main SC7 file has no profiles. The new icon test scenario is `"icons"` from the start.
3. Blind check BC4 (§7).
4. After BC4 passes, one commit (packet E) flips SC2 to SC6 to `"icons"` and makes the absent default "icons when
   every clue has an icon". Fixtures A to D stay pinned to `"text"`. E re-runs the SC2 to SC6 bridges (they read
   `getTestState().board.deduction` profiles and cells and `.ded-*` classes) and takes SC2 star screenshots.

Migration: marks are `ded_mark:<s>` globals and do not change. A game created before its scenario gains icons keeps
its stored `scenario_data` and the text view; new games get icons. No save migration.

## 7. Tests and live proofs

- **Icon test scenario** (new `scenarios/test_social_deduction_icons`, packet C9, `boardView: "icons"`): `not`, `any`
  inside `all`, a top-level `any`, `markedAtLeast` with `showMarked`, a `oneOrMore` slot, a tamper, a `/none` tile, a
  small `doom` block with reveal "now", and a bridge `bridge-deduction-icons.jsonl`. No Hacktivity test loads the
  deduction fixtures today; if one comes to, add this case to its fixture list.
- **JS model** (new `social-deduction-board-icons-model.test.mjs`, built from that scenario): the grammar and
  fallback; tile counts; nothing on hidden or destroyed tiles; nameless pips; the ready chip's guards and `"afterTip"`; full rows and the all-found tick; the count tip shown once per game, only when a row becomes full during play while a pip is empty (not for rows full at first open), never naming a row's owner or a sign; `ded_tip:count` absent from `getState().seen`; destroyed tiles keep a sign unticked; each `nudge` value in both views; the Sherlock
  click once per change in the suspect's own held cells and only after a mark; every strip row in §1.5 from a canned
  verdict answer, including an ink call with no board mark, a `guiltyCount` call, a right call on undecided evidence
  (case e, never "Settled by the count"), a picked line that does not fit while another does, and the reload form;
  the doom snapshot taken in the job, not at enqueue, with two calls queued; tri-state
  leaves; no chip without a new non-quiet entry.
- **Soundness test**: over random held sets in every deduction scenario, `fits(s, p)` implies
  `evaluateAll(held).profiles[p] === 'T'` and `truth().profiles[p] === 'T'`. A second check: `fits` for a suspect
  changes only when that suspect's own held cells change.
- **JS view** (new `social-deduction-board-icons-view.test.mjs`): alt text and names per state; hidden joiners; the
  Words button (`aria-pressed`) with throwing storage; Escape closes the key sheet and popover; roving tabindex; no
  `innerHTML`; the kept data-controls (`mark-guilty`, `profile-<id>`, `reason-<fact>`, `make-call`, `view-debrief`)
  and kept classes (`.ded-card`, `.ded-radio`, `.ded-cell` with `data-state`, `.ded-marked`, `.ded-outcome`,
  `.ded-confirm`); the header tide chip hidden while the bar is not shown.
- **Harness**: the new view file, `systems/doom-bar.js` and its imports join the copy lists in
  `social-deduction-board.test.mjs:27-31` and `social-deduction-board-showmarked.test.mjs`.
  `getTestState().board.deduction` (`deduction-view.js:725`) gains `boardView`, `tiles` (per suspect: slot, state),
  `fits` and `result`.
- **Notifications**: a test that `gameAlert(..., { icon })` draws an `img` with `alt=""` and keeps plain text.
- **Validator and Rails**: §2.3's errors, warning and `strings` keys; `boardView` in the public view; doom `sources`
  still not public; the client case unchanged.
- **Tests to update**: `lodge-plain-hint` (rewritten for `wrong_call_look`); `lodge-circle-hints`, `lodge-delta-r1`,
  `lodge-call-beat`, `lodge-tide-sim` (re-run, repinned where they read profile text or `showMarked`).
  `social-deduction-board-model.test.mjs:1192` uses its own SC1 copy and stays.
- **Bridges**: `bridge-sc1-board` reads `.ded-count-grid` and `.ded-nudge-summary`, which the icon view does not
  draw; it is rewritten to check pips, the ready chip, tiles and the Sherlock click. The `.ded-confirm` bridges (SC1
  retry and decline, six SC3 favours, SC5 kit, `deduction-d` end and fail) keep working. The fixture B, C and D bridges
  (`.ded-card`, `.ded-radio`, `.ded-outcome`, `.ded-marked`) stay on the text view.
- **Live**: SC1 and lodge screenshots at 1280, 768 and 390 px (key, rows, popover, a result strip); SC7c proves the
  tide strip (a wrong call moves chip and header; the chip hidden before `sc7c_gauge_shown`); a bootstrap check that
  `boardView` arrives and hidden tiles carry no clue in the DOM; a lodge reload after an in-world call (stamp and "with
  what you hold now" why return); keyboard-only and reduced-motion passes; the lodge sim and DL checks re-run.
- **Blind check BC4** (Sonnet plays, opus55 reviews) on SC1, SC7c and the lodge. Pass: right people named; "I worked
  it out"; the key read without asking; after a wrong call the player can say why and that the tide rose. A stuck-player persona (as in
  `LODGE_PERSONA_STUCK_1.md`) notices the count tip when it appears and can explain "a full row has no room" in their
  own words.

## 8. Build packets (no two edit the same file at once)

| Packet | Files it owns | Needs |
|---|---|---|
| A1 Model and strings | `deduction-model.js` (`iconBoard` block, and the `nudge` parsing at :126 for `"afterTip"` / `"afterFull"`, text view as `false`), `systems/deduction-strings.js` (new strings; the :137 and :210 rewords), model and soundness tests | §9 |
| A2 Placeholder art | `tools/make_deduction_icons.py`, `assets/icons/deduction/*.png` (the §4 names) | §4 |
| A3 Final art | the same PNG names, after A2 | Q3 |
| B1 View and CSS | new `deduction-icon-view.js`; `deduction-view.js` (dispatch in `DeductionBoard.render` :571, `getTestState` :725); new `css/intel-board-deduction-icons.css` and its `<link>` beside `intel-board-minigame.js:772`; view test; harness copy lists | §9 |
| B2 Schema, validator, server | `scripts/scenario-schema.json` (incl. the `nudge` enum at :1994 and `countTip`), `scripts/validate_social/deduction.rb` (incl. DL1's `nudge` check at :389-390), `deduction_case.rb` PUBLIC_KEYS (`countTip` too), their tests (DL1 accepting the new values) | none |
| B3 Runtime and toast | `deduction-runtime.js` (snapshot in the job, a local diff helper with no new import, in-memory last call per suspect, the parity test, `markTipSeen`; the :557 toast), `apply-actions.js` :335 and :781, `notifications.js` (`options.icon`), the notifications test | §9 |
| C1..C8 Scenario data | one case each: SC1 to SC6, SC7c, the lodge (ink, mapping, TTS) | A2, B2 |
| C9 Icon test scenario | `scenarios/test_social_deduction_icons/*`, its bridge | A2, B2 |
| D1 Bridges and proofs | `bridge-sc1-board.jsonl`, the SC7c and lodge proofs, screenshots | B1, B3, C1, C7, C8, C9 |
| D2 Blind check BC4 | its report only | D1 |
| E Flip | `boardView` in C2 to C6's files, the default in `deduction-model.js`, bridge re-runs, SC2 screenshots | BC4 pass |

A1, A2, B1, B2 and B3 run in parallel; the C packets run in parallel after A2 and B2. No packet touches a file the
cult-penalty plan owns.

## 9. Model contract (so A1, B1 and B3 can run side by side)

```
model.iconBoard = {
  guiltyCount: n | null, ready: n | null, keyHeading,
  keyLines: [{ profile, label, icon, aria, alts: [[Term]] }],
             // Term = { kind: 'has'|'not'|'marked'|'anyOf', icon?, alt, n?, of?: [[Term]] }
  heads: [{ slot, icon, short, label, supply: [{ clue, icon, alt, count, found, marked }] }],
  rows:  [{ suspect, tiles: [{ slot, state, icon?, alt, aria, badges: [] }],
            fits: { profile, tileIdx: [] } | null,
            result: { outcome, stamp, line: KeyLine | null, case: 'a'|'b'|'c'|'d'|'e'|'count' | null,
                      leaves: [{ term, value: 'T'|'F'|'U', byCount, brokeBy?: tileIdx }],
                      tide: [{ amount, reason, level }], live: bool, heldNow: bool } | null }],
  tideChip: { shown, readout, labels } | null,
  wordsDefault: false }
runtime.lastVerdict(s) -> { outcome, truth, heldAtCall: [fact], doomEntries: [] } | null   // B3: memory only
```

## 10. Questions for the owner (form-ready text, each with a recommendation)

1. **The Sherlock click.** After you mark someone guilty and pick a key line, the board outlines the tiles that fit
   that line and stamps "Fits". It reads only tiles you have found (never counts), and fires once per new piece of
   evidence. The risk: a player could mark everyone and cycle the lines to test guesses, though that only saves
   reading what is already on the board. Recommended: yes. The alternative is to show fits only in a call's result.
2. **Supply pips.** Show, under each column header, how many of each clue exist and how many you have found (pips
   only, never whose)? Recommended: yes, always on. Counting is the step players liked best.
3. **Icon art.** 63 icons: 39 clue icons covering all 51 clues in SC1 to SC7c and the lodge (the "no ..." clues reuse
   a base icon with a slash), 10 column icons and 14 interface pieces. Placeholders go to the blind check first. Then
   the 14 interface pieces are drawn by hand in PixelLab's free editor, and the 49 clue and column icons come from
   PixelLab: four style samples for you to pick, then one batch call, about 40 generations in all with rerolls.
   Recommended: yes, in that order, in a style that matches the board's existing small icons.
4. **SC1's poisoner rule.** "Was not seen elsewhere at nine" is the same as "was in the study corridor" in SC1. Rewrite
   it as "in the study corridor", so the key shows a tile the player can actually find? The case's answer does not
   change; the profile text is updated to match, and the new icon test case keeps the "not" form tested.
   Recommended: yes.
5. **The call result after a reload.** Right after a call, the suspect's row shows the outcome, why (in icons) and
   the tide change. After a page reload the outcome and the why stay, but the exact tide amount and "which sign they
   matched" are gone, unless the server stores two extra details. Recommended: keep it as is, with no server change;
   the debrief tells the full story.
6. **The key's name.** Call the board's icon key "Key" by default, with each case free to name it in the fiction?
   Recommended: yes, and the lodge calls it "The circle's signs" (not "marks", which would clash with your marks on
   the board).

## 11. Find and link moments (addendum, 3 Dec 2026; owner notes on ib_icon_art and ib_sherlock_click)

Status: rev 4, for review. Cites are at `e98b60ec9` (B3 landed as `c57ca13bb`). Both moments run only in the icon view.

### 11.1 Where finds happen (one hook for all routes)

A clue object never reaches the examine panel: objects with `triggerOnInteract` return before it (`examine.js:9-12`,
`interactions.js:1110`). The routes are: objects (`source: 'object_interact'`, `interactions.js:1172`, `:1204`);
container items, taken (`container-minigame.js:1954`) or read through `handleObjectInteraction` (`:2470`, emitting
`item_picked_up`, `:2585`); NPC talk (`#grant_fact`, `chat-helpers.js:754`);
OSINT pins (`osint-browser-minigame.js:915`); mail highlights (`mail-client-minigame.js:1365`); device and document reads
through triggers (`trigger:<id>`, `claimFor`, `deduction-runtime.js:76`). A cell becomes a tile only when the server
answers the claim (`sendClaim`, `:525`; `grantEntries` runs one `grant_fact` per fact, `:513-519`), and every route
then meets in `social-intel.js` `grantFact`, which emits `intel_collected` (`:233`). Both moments listen to that one
event (as `onIntel` does, `deduction-runtime.js:1359`) and draw only for a fact that is a cell with a `clue`
(`D.cellsOf`) and whose `se_intel_` global is true (`intelGlobal`, `social-intel.js:23`), so a refused claim or a
forged emit draws nothing. The listener only queues; the drawing runs in a `setTimeout(0)`, after the grant's sync.

**Not on load, and only live claims.** `reconcileEarned` re-grants the server's earned cells at load
(`deduction-runtime.js:225`, source `deduction_server`, `:248`); `game_loaded` then replays server effects and resends
saved claims (`flushPending`, `:617`, via `:1064-1070`), and a sync can resend them too (`onSyncOk`, `:1077`). All of
these emit the same event, and `deduction_server` cannot be filtered alone, since live server effects use it too
(`:317`, `:324`). So B3b adds two tags and one promise:
- **`deduction_restore`** on `reconcileEarned`'s grant, and on every claim sent from `savedEntries` (`:603-609`: its
  `sendClaim(..., {})` calls pass `{ source: 'deduction_restore' }`, which `grantEntries`, `:513-519`, carries). That
  covers the load flush, `onSyncOk` retries and a close's inline retry. Only live claims (`claimCell`, route clicks)
  keep their route's source. F1 ignores `deduction_restore`. A live claim that failed and is answered later on a
  retry therefore gets its toast but no stamp or card; that is intended (the moment belongs to the click), and so is
  the silence of a cell `reconcileEarned` restores mid-session (`:263`), which was found earlier.
- **`runtime.loadSettled()`**, created at install, never on demand: the `game_loaded` chain (`:1064-1070`, which has
  no `.catch`) followed by a sentinel job on the one ordered queue (`enqueue(() => null)`, `:271`), so it waits for
  every claim already queued, including one `onSyncOk` sent before `game_loaded` that the load flush then skips as in
  flight; with an empty queue the sentinel runs at once. It resolves in a `.finally`, never rejects, and also resolves
  10 s after `game_loaded` (the cap starts there, not at install), since `request` (`:257`) has no timeout.
  `uninstall()` (`:1446`) clears the cap's timer and resolves it. F1 ignores every event until it resolves, and never
  listens for `game_loaded` itself, since its dynamic import can arrive after the event (`core/game.js:2767`).
  Accepted: a real find during that window (normally under a second, at most 10 s) gets only its toast.

### 11.2 The find moment

- **Stamp.** The clue's icon (2x, 64 px; 1x on phones; a `/none` clue keeps its slash) starts from the element the
  player last pressed in the open panel (the last `pointerdown` inside `MinigameFramework.currentMinigame`'s
  container within 3 s), else from the panel's title bar, never over its X; with no panel, from the player's screen
  position. Two whole-pixel frames: it appears 2 px high inside the `stamp-ring` dust ring and settles, with a short
  `playUISound('confirm')` (`systems/ui-sounds.js:60`; not `'item'`, which the interact click already plays,
  `interactions.js:1281`, `container-minigame.js:2849`). After 0.8 s it lands: in the new tile of the link card when the card
  shows at once (§11.3), else in the matching "Noted" toast's icon slot (`img.notification-icon` with the same `src`,
  `notifications.js:1052-1066`), on phones too; with neither, it fades. A route claim's batch has no such slot (its
  one "Case file" toast has no icon and can come up to 6 s later, `apply-actions.js:788`), so batched stamps land in
  the card or fade. It has `pointer-events: none` and `aria-hidden`; the text is the toast. Stamps are batched by time on the event stream
  (150 ms apart, at most three, then "+N"), since a route claim emits one event per cell. No stamp in combat
  (`window.playerInCombat`, `player-damage-interrupt.js:452`). Not drawn into the reader: it opens before the answer.

### 11.3 The link moment (the "level-up" card)

- **What it shows.** A card: headshot, name and a meter "3 of 4 found" (one segment per tile the suspect has, public
  per §1.1). Then the suspect's tiles in slot order: earlier ones in place, the new one(s) landing last with
  `badge-new`; unfound tiles are `?`, destroyed ones hatched. Then the key lines as a mini key, where only the
  icon(s) of the tile(s) just found get a lit pip, never earlier tiles, `not` chips, counts or stars. No line is ever
  shown as complete and the card has no "fits", hood or guilt word: the "Fits" stamp stays the Sherlock click after a
  mark (§1.4). The one fanfare is the meter filling: a full row gets the `row-full` frame, "Full" and its own sound
  (`playUISound('objective_complete')`); the count tip stays on the board.
- **When and how often.** On a live cell (§11.1), unless the board is open (it shows `badge-new`), the case is closed
  or the mission concluded (`mission_concluded`; queued cards are dropped), or the per-viewer setting "Case pop-ups"
  is off (off leaves stamp and toast). Cells gather by time on the event stream, in a window that restarts on each
  cell (700 ms, at most 3 s): one card per suspect, at most two stacked, the rest as "+N more on the board"; a card
  due within 8 s of the last closing waits and merges.
- **Never blocking.** A non-modal region with pointer events on the card only; it never moves focus or pauses input.
  It is held, merged per suspect, while a chat is open (the chat scene types, exported by B3b), in combat, while a
  dialog layer is open (`dialogLayerOpen`, `hud-lanes.js:118`), under a forced minigame
  (`inventoryBlockedByForcedMinigame`, `forced-minigame-guard.js:14`), or in any minigame but the reading scenes
  (container, text file, notes, examine, OSINT browser, mail); it shows on `minigame_ended`, or a 1 s re-check while
  combat holds it.
- **Placement.** Through `computeLanes` (`hud-lanes.js:148`): in the notify lane below the toasts and left of
  `rightRailLeft`, so it never covers the "Noted" toast, the doom strip or combat P1's boss bar; on phones the same
  lane, full width less 16 px gutters, 1x tiles, key lines as one row of badges.
- **Closing.** After 5 s (paused while hovered or focused), the X, Escape, or "Open board". Escape is caught by a
  `window` capture listener: with focus in the card it closes the card and calls `stopImmediatePropagation`, so the
  OSINT or mail overlay's own capture listener (`social-overlay.js:43`, `_onEscape` `:107`) does not also close the
  reader. "Open board" shows only when the player holds a case-file item, no minigame is open and
  `inventoryBlockedByForcedMinigame()` is false; it launches as an inventory click does,
  `startRegisteredMinigame('case-file', item, { mode: 'deduction' })` (`minigame-registry.js:72`), so
  `startIntelBoardMinigame` (`minigame-starters.js:1227-1250`) gets the item rather than defaulting to recon. Unlike a
  real click it skips the item menu and emits no `object_interacted` (`interactions.js:934`); the only shipped trigger
  on that event for a case file is the lodge's `t_lodge_board_read`, and the lodge has no button. F1 also hides the
  button whenever the scenario's `triggers` hold an `object_interacted` trigger on `objectType: "case-file"`, or any
  `eventMappings` entry has `eventPattern: "object_interacted"` with a condition that mentions `case-file`. Eighteen
  scenarios map that event (among them ca09, ca12, ca14, ceo_exfil and demo_access_tour); none targets a case file today. In the
  lodge the board is a room object (`lodge_board`, with its `t_lodge_board_read` trigger), so there is no button,
  just "+N more on the board".
- **Keyboard and screen readers.** Outside minigames the card's X and button sit in the tab order (nothing is
  focused for the player). Inside a reader the minigame focus trap (`minigame-manager.js:256`) keeps Tab in the
  reader and the card stays outside it: there the card is supplementary, and the toast and the card's own polite
  live region ("Quayle: 3 of 4 found") carry the text; the mouse, the timer and Escape-with-focus still close it.
- **Look.** The board's frame: a 2 px border (or the 9-slice frame PNG), `--se-font-pixel`, `border-radius: 0`, and
  the same card and tooltip classes and colours as the doom bar's (`doom-bar-ui.js:220-221`).
- **Reduced motion.** No drop, flight or fill: the stamp appears in place and fades, the card fades in, the new tile
  carries `badge-new`, the new segment is drawn filled with an outline.

### 11.4 Hover and tap text

One plain line, at most about 60 characters, the same text as the accessible name without its badges: tile
"Has: a wave tattoo", "Where: not found yet", "Online: destroyed"; key icon, its `clause` ("has a wave tattoo"); key
line, the §1.7 sentence; meter "3 of 4 found"; the Sherlock stamp "Sigil matches Sworn". No rule words (`not`, `any`,
"profile"). Desktop: a pixel tooltip on hover and keyboard focus after 300 ms (not `title`, which focus cannot reach);
it stays open while the pointer is over it and closes on Escape or leaving (WCAG 1.4.13). Phones: the tap popover.
One helper serves the card and the board.

### 11.5 Data and packets

**Data: none new.** The card reads A1's `model.iconBoard` (`rows[].tiles`, `keyLines`, `heads`), built by the same
call B1 uses, plus the held cells and the suspects' names and headshots; the stamp reads the toast icon through
`runtime.clueIcon` (`deduction-runtime.js:1430`). No new scenario keys, schema, server or saved state. The card's
words are engine constants in F1's module (overriding them would be a B2 schema change). New art: `stamp-ring` (two
64 px frames) and `meter-seg` (16 px, empty and filled), 65 pieces in all; placeholders via A2's script, final in A3.

| Packet | Files it owns | Needs |
|---|---|---|
| B3b Restore tag | `deduction-runtime.js`: source `deduction_restore` on `reconcileEarned`'s grant and on `savedEntries`' sends; `loadSettled()` (created at install: the `game_loaded` chain, a queue sentinel, resolved in `.finally`, a 10 s cap from `game_loaded`, cleared by `uninstall()`); the chat scene types exported (`CHAT_SCENES`, used by `isChat` at `:1087`); its runtime test | B3 (landed) |
| F1 Find and link moments | new `ui/deduction-moments.js` (listener, queue, stamp, card; injects its own `<link>`), new `css/deduction-moments.css`, new `ui/pixel-tooltip.js`, its install as its own try after the doom-bar block in `core/game.js` (`:1968-1969`); the setting: `casePopups` in `DEFAULTS` (`ui/display-settings.js:38`), its toggle in `ui/game-menu.js` (`:176-184`) and in the reset (`:204`); the two PNGs; `deduction-moments.test.mjs`; `tools/playtest/showcase/bridge-deduction-moments.jsonl` and `deduction-moments-reload-proof.mjs` | A1, A2, B1, B3b, C9; combat P1 first (it edits `display-settings.js` and `hud-lanes.js`), F1 rebases on it |
| F2 Board hover text | `deduction-icon-view.js` (tile, key and stamp tooltips through `pixel-tooltip.js`), its view test | B1, F1 |

C9 gains the moments objects in `scenarios/test_social_deduction_icons` (§11.6). Combat P1 also owns
`ui/game-menu.js` and a `DEFAULTS` key, and F1 follows it. "Case pop-ups" is a checkbox with its own listener, not a
`select[data-setting]`, because that handler parses every key but `theme` and `healthStyle` as an integer
(`game-menu.js:194-200`); Reset (`:204`) also sets `casePopups: true`. No packet here edits a file A1, B1 or B2 owns.

### 11.6 Tests and live proofs

- **`deduction-moments.test.mjs`** (jsdom, as the doom bar UI tests): one canned event per source draws a stamp and a
  card; nothing for a non-cell fact, an unheld cell (a forged emit), `deduction_restore`, events before
  `loadSettled()`, the text view, board open, case closed, or setting off; one suspect's three cells make one card,
  three suspects two cards and "+1"; held under chat, combat, an open dialog layer, a forced and a timed minigame,
  shown once after; `document.activeElement` unchanged, no input pause; X, Escape and the timer close it, and with an
  OSINT or mail overlay open Escape on the card closes only the card, and with focus outside the card Escape still
  closes the reader (the card stays); with a reader's focus trap active, Tab stays in
  the reader and the live region still reads the card; hover pauses it; only the just-found pips lit; reduced motion has no transforms; throwing storage.
- **Chat-scene parity**: F1 imports B3b's `CHAT_SCENES`; B3b's test pins `isChat` to it.
- **B3b's runtime test**: `loadSettled()` resolves at once on an empty queue; waits for a claim sent by `onSyncOk`
  before `game_loaded` (the load-time flush skipping it as in flight); resolves at 10 s with a request that never
  answers (the cap counted from `game_loaded`); resolves, never rejects, when the `game_loaded` chain throws;
  `uninstall()` resolves it and clears the timer; `reconcileEarned`'s grants and every `savedEntries` send (load
  flush, `onSyncOk`, inline retry) carry `deduction_restore`, live `claimCell` and route claims keep their source,
  and server effects keep `deduction_server`.
- **Settings**: the checkbox saves a boolean, Reset sets it back on, and storage that throws.
- **Leak checks**: `?` tiles carry no clue, icon or fact id in any attribute; no card text holds a `verdictNoun`
  value or "fits"; over random held sets, the card's tiles equal the board model's.
- **Moments bridge** (`bridge-deduction-moments.jsonl` over C9's scenario, which gets one object per route): a trigger
  grant, a container take, an ink `#grant_fact`, a route claim granting three suspects' cells, a wrong-route claim
  the server refuses (nothing drawn), a hostile to hold the card mid-fight. The jsonl bridge has no route, abort or
  reload commands, so the three reload and retry cases are a short Playwright script beside it,
  `tools/playtest/showcase/deduction-moments-reload-proof.mjs` (owned by F1), using `page.route` and `page.unroute`
  as `tools/playtest/fridge-drop-live-proof.mjs` does:
  - *Resent claim.* Route `POST /deduction/fact` (matched by pathname) to abort, click a route object, check the
    `ded_pf` entry is kept (`keepsEntry`, `deduction-runtime.js:543`), then unroute (a route outlives a reload) and
    reload. The load flush must answer the claim within the settle window (`ded_pf` cleared, the cell held) and draw
    no stamp or card; the toast may show.
  - *Restored cell.* Clear a held cell's global with a synced write (`writeGlobal(name, false)`, then wait for a
    confirmed sync), since saved globals merge before `game_loaded` (`core/game.js:1828`) and the server reads
    `se_intel_` from them (`deduction_eval.rb:649`). The bridge fails closed if the confirmed sync does not arrive or
    the global is true again after the reload. Then assert the `[deduction] restored server-earned cells` log line
    (`:251`) and no stamp or card.
  - *Late retry.* Without a reload: await `runtime.loadSettled()`, abort a live claim, unroute, then call
    `window.stateSync.sync()` so `onSyncOk` resends it. It is answered as a restoring claim: toast, no stamp or card (intended: §11.1).
- **Live (lodge, 1280, 390 and 360 px)**: an OSINT pin, the door log read (trigger), a barman talk grant (the card
  waits for the chat to close), a mail highlight; screenshots of the stamp in a reader and a full-row card;
  keyboard-only and reduced-motion passes. BC4 asks: "Did the pop-ups help, or get in the way?" and "Which moment
  felt best: the find, the card, or the board?"

### 11.7 Risks

- **Leaks.** The card shows only held cells, public tile counts and the public key, and draws only for a held cell.
  The suspect it names is already in the toast label. Lighting only the just-found pips keeps a one-icon line (the
  lodge's Sworn) from showing a complete match on an unmarked row.
- **Spam.** Cells only, one card per suspect per window, merging and 8 s spacing, the 5 s timer, nothing on load, an
  off setting. The lodge door log grants several cells at once (`t_lodge_01`, `t_lodge_02`, ...): one or two cards
  and "+N more on the board".
- **Focus stealing.** Non-modal, no focus move or input pause, held in chat, combat, dialogs and active minigames,
  placed in the notify lane; the stamp never covers a close button; a late answer (reader closed) lands in the toast.

### 11.8 The "Deduced" stamp (addendum, 4 Dec 2026; BE0's SC1 decision, option a)

Status: rev 3, final. Cites at `7064a3dcf7`. Paths: `SD` `js/systems/social-deduction.js`, `DE`
`lib/break_escape/deduction_eval.rb`, `DC` `app/models/break_escape/deduction_case.rb`, `GC` `games_controller.rb`, `RT`
`js/systems/deduction-runtime.js`, `DM`/`IV`/`DV` `intel-board/deduction-model.js`/`-icon-view.js`/`deduction-view.js`,
`CSS` `intel-board-deduction-icons.css`, `DCSS` `intel-board-deduction.css`.
**Fits** praises a line that holds on found tiles before the call (DM:861-872). **Deduced** praises the harder thing,
after the call: you named the right person when no line held on your tiles, and the count of dots closed it. SC1's
Thorne is the example: his corridor tile is unknown and only the pigeonhole puts it in his row.

**The rule.** Two parts. *Evaluation:* `countLines(e)` is the ids of the `T` profiles when `e.status == 'guilty' &&
e.decidedBy == 'count' && e.matched != nil`, else `[]` (also `[]` for a nil/`{}` evaluation, DC:703 `|| {}`).
`decidedBy: 'count'` means the reduced status was open (SD:259-263); counting only refines `U`, so every `T` profile
then is a count-only line; the guilty-count override sets `matched: nil` (SD:280). No trace step is required (a `not
markedAtLeast` that fails only by counting pushes none, SD:175), and the `count` step (SD:152-155) qualifies like a
pigeonhole. Pure, in SD (`countLines`, a test-only export: never wire it into the render path) and DE
(`count_lines`). *Gates, server only (DC):* `outcome == 'right_guilty'`, `kind != 'ko'`, the pick, and the retry rule.
A guess is open at the call, so it never qualifies. Fits and Deduced never share a row: Fits needs `!sx.locked`
(DM:862), a stored verdict locks the row (DM:195), and the view draws Fits only in the `else if` (IV:470).

**Decisions (provisional, logged for BE0 to overrule).**
- **Q1, the guilty count alone: no stamp.** No line holds, and the step reads the "x k to find" chip, not the tiles.
  The player still gets the tick "Right call", the strip's "Settled by the count: <k> to find" (DM:999-1002) and the
  debrief's guiltyCount line (DM:470-474). The stamp stays rare enough to mean something.
- **Q2/M1, frozen on the server at the call; the client only reads `cv.deduced[s]`.** `request()` adopts
  `answer.case` before the redraw (RT:266); the verdict, close and repeat answers and the bootstrap all carry
  `deduction_client_case` (DC:393, :958). No client computation, so no disagreement with the earned set (DC:702).
- **M3, the pick.** The stamp names the player's pick if it is in `countLines`, the first line if there is no pick,
  and nothing if the pick is not in the list. The pick travels as `profile`: the verdict POST (RT:453) and each close
  entry (RT:745-746) send `markOf(s).profile`; GC:2040's permit list gains `profile` (close passes `verdicts` whole,
  GC:2045). `store_deduction_verdict!(s, value, kind, pick = nil)`; the close loop (DC:417-424) passes `v['profile']`,
  the KO paths (DC:432, RT:1238) none. The server keeps a pick only if it is a String naming an id in
  `deduction_config['profiles']`, on a `guilty` verdict whose kind is not `ko`; anything else is dropped, and a pick on
  a repeat is ignored. **The pick is frozen with the first verdict:** a repeat (DC:366-367, :956-970) or a `ded_pv`
  resend never changes it, and `ded_pv` needs no new field because `setMark` refuses while it is pending (RT:366,
  :751-752). Ink accusations
  (`accuse`/`report`/`act`) use the board's saved guilty mark as the pick (RT:362-365); if that is an old theory whose
  line does not hold, no stamp is the honest answer, not a bug.
- **M4, retry, only under `reveal: now`.** At retry (DC:460-467) each cleared verdict's `deduced` (or nil) goes to
  `rec['deducedFirst'][s]`. If `reveal == 'now'` and `deducedFirst` has the key `s` (a retry cleared that suspect,
  after its outcome was shown), the new verdict stores `deduced` only when the rule holds and `deducedFirst[s]` is
  non-nil; it names the new pick. Otherwise the rule alone decides. Under `reveal: end` (SC1) the retry panel names
  nobody (`bridge-sc1-retry.jsonl:67`), so a retried right call reached by counting can still earn the stamp.
- **KO: no stamp.** A knockout (DC:432, RT:1238 `kind: 'ko'`) is not a deduction.

**Data.** `store_deduction_verdict!` (DC:699) adds `'deduced' => { 'profiles', 'pick', 'profile' }` only when awarded.
`deduction_client_case` (DC:117-134) sends `'deduced' => { sid => profile }` under the `outcomes` gate (DC:122-125);
the reveal slice (DC:151) adds `deduced`. The `verdicts` slice (DC:130) stays `value`/`kind`. RT's `emptyCaseView()`
gains `deduced: {}`. Client shapes: row `result.deduced = { profile }`, debrief card `deduced = { profile }`, test
state `deduced: <profile id> | null`. Old saves have no key and no stamp. After a reload the strip pins its line to
the stamp's profile; its leaves stay held-now (labelled "with what you hold now", DM:946-950), so a later find can
leave the line all found. The gold outline goes on the leaves whose term is in the stored call-time `byCount`
(DC:711, in the reveal at DC:151) when the stamp's profile is the stored `matched`; before disclosure (anytime board
rows under `reveal: now`) it falls back to leaves counted now. Only `final`/`none` verdicts are ever cleared, and
those come from a close with no `lastVerdicts` entry, so no stale live value can outlive its verdict; keep it so.

**Where it shows.** Two screens, one look. (1) The icon board's mark cell, after the outcome stamp (IV:461-469), for
anytime calls (the lodge) and the board reached by `view-debrief` after a close. (2) The debrief card `.ded-dcard`,
one placement: directly after `outcomeRow` (DV:442), from the reveal slice, for final calls (SC1's close goes
straight to the debrief, DV:552-554). Element: `<span class="ded-deduced" data-control="deduced-stamp" data-profile>`
with `<img class="ded-deduced-img" src="/break_escape/assets/icons/deduction/deduced.png">` (not `icon()`, which forces
16 px and the `assets/icons/` root, DV:30, :51-53, DCSS:130-134), the word and `sr('ded-deduced-for', deducedFor)`;
never the `ded-fits` class. **First show:** when either screen draws a stamp for `s` with no `ded_dseen:<s>` mark, it
flashes once and reads `deducedLive` in that screen's live region (independent of `liveForResult` and its live gate),
then calls a new runtime method `markDeducedSeen(s)` (through `writeState`, RT:173-177; `PREFIX.dseen = 'ded_dseen:'`,
RT:24-27; shown in `getState()`). The runtime clears `ded_dseen:<s>` when a retry removes `kase.verdicts[s]`. No sound.

**Art and CSS.** `deduced.png`, **48 px art** (the owner's 48 px decision), a magnifier over a tally. Explicit sizes:
48 x 48 (1x) in the mark cell and on phones; 96 x 96 (2x) only on the debrief card at `@media (min-width: 700px)`
(the icons sheet's 699/700 split, CSS:363; DCSS:302 uses 700, so the debrief rule lives in the icons sheet). Never
below 1x. The mark cell is a flex column (CSS:267) and a full line on phones (CSS:404), so the stamp does not widen
the `max-content` mark column (CSS:11). Rules: `.ded-root .ded-icons .ded-deduced` and `.ded-root .ded-debrief
.ded-deduced`, sharing the Fits frame by a grouped selector (CSS:253-263); `image-rendering: pixelated` on
`.ded-root .ded-debrief .ded-deduced img` (the debrief is outside CSS:19). `--ded-gold` on `.ded-root` (CSS:6-16),
border at least 3:1 on `--ded-paper`; the word in `--ded-ink`. `.ded-root .ded-icons .ded-deduced.just-deduced` and
`.ded-root .ded-debrief .ded-deduced.just-deduced` use `ded-flash` and both join the reduced-motion list
(CSS:354-359). Placeholder `mark-tick` (16 px, shown at 3x/6x) until A3. Words mode and text view: no change.

**Strings.** Overridable `deducedStamp: 'Deduced'` (`deduction-strings.js` :28-29; schema `scenario-schema.json:2061`,
held by `validator-social-deduction-icons-schema.test.mjs:49-55`). Fixed: `deducedFor: '<stamp> by counting: <profile
label>'`, `deducedLive: '<stamp>: you settled it by counting.'`.
Builder's addition (R1): the first-show announcement is prefixed with the suspect's name (`<name>. Deduced: you settled it by counting.`), because a board can hold several rows and the live line must say which suspect the stamp is for.
Decision (R1 C5): an unstamped row's strip is unchanged; there is no "prefers the pick when it holds with counting" rule for rows without a stamp.

**Tests.**
- *Conformance* (`conformance.json`, `deduction_eval_test.rb:13-50` and `social-deduction-eval.test.mjs:69-82`): key
  `countLines` per case: pigeonhole, markedForced, `count` (a `not has`), `not markedAtLeast`, card-decided,
  guiltyCount-only, open, clear.
- *Rails* (`deduction_routes_test.rb`, an integration test, beside P10 :280): `profile` posted through
  `/deduction/verdict` passes GC:2040; pick in list, not in list, none; non-String, clear-verdict and KO picks
  dropped; a repeat with another pick changes nothing; close entries carry their pick; card-held, wrong, count-only
  and KO calls store no key; no `deduced` before the `outcomes` gate; old save none; a later find leaves it; the
  repeat carries it; `verdicts` never does; retry under `reveal: now` moves it to `deducedFirst` and a corrected call
  gets none; under `reveal: end` the rule alone decides. Update the exact `deductionCase` hash in
  `deduction_bootstrap_test.rb:98`, and `deduced: {}` wherever a JS test compares `emptyCaseView()` (RT:70-71).
- *JS model* (beside `:472`/`:503`): `cv.deduced` stamps a live row, the close path (not live) and a reload with a
  later find (line pinned, outline from stored `byCount`); none without it; the strip names the pick; seeded random
  sets (as `:487-497`): never Fits and Deduced on one row. *JS view*: board and debrief each draw one stamp, img
  48/96 px, sr text, no `.ded-fits`; a non-live first show flashes and announces once and calls `markDeducedSeen`; a
  second render does not; Words mode unchanged. *Runtime*: `markDeducedSeen` writes `ded_dseen:<s>`; retry clears it.
- *Bridges*: `bridge-sc1-board.jsonl` J1.11 (:162): no `deduced-stamp`. J1.12 (:165): row test state
  `r.sc1_partner.deduced === 'poisoner'`, card `c('sc1_partner').deduced.profile === 'poisoner'`, and one
  `.ded-dcard[data-suspect="sc1_partner"] [data-control="deduced-stamp"]`. `bridge-sc1-reload.jsonl` after :99 (the
  debrief reopened): still `poisoner`, no `just-deduced`. `bridge-sc1-retry.jsonl`: Thorne's retried right call is
  stamped (`reveal: end`). `bridge-sc1-decline.jsonl`: `missed_guilty`, none. Re-run SC7c right and wrong.

**Packets.** G1 model, views, CSS, strings, runtime seen mark, JS tests (after F2). G2 server gates, GC permit, pick in
RT and DC, retry, `count_lines`/`countLines` with conformance and Rails tests, schema string (lands with G1). G3
bridges and one live run. Art to A3. Review on opus55.

**Risks.** Rare enough to miss: SC1 and the lodge have one counted call each, and the debrief carries it. Withheld
praise: under `reveal: now` a corrected retry, and an ink accusation on an old saved line, earn no stamp; the strip
and debrief count lines still credit the call. Guesses and KOs earn nothing, and the value is frozen at the call.

> Note (9 Dec 2026): `lodge_board` is now `lodge_casebook`, a carried start item (see the casebook plan); it is no longer a foyer wall object.
