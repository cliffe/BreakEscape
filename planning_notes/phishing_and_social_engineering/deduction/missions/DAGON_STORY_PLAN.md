# eh_lodge: the Dagon story (plan, rev 2)

**Rev 2** applies review R1 (`reviews/DAGON_STORY_R1.md`, 2e3906d71, GO with changes): DS-01 new §2.9 (the cult
penalty plan's strings, including the fifth stage); DS-02 S2 dropped, S1 and S3 marked "re-check at apply time";
DS-03 icon constraints; DS-04 S1 trimmed; DS-05 H4 reworded; DS-06 S7 reworded; DS-07 packet order (§5.1); DS-08
line numbers. Build order: after the checklist-profile restore, before the board's lodge packet (C8) and the cult
penalty's lodge packet (CP-D).

Written 3 Dec 2026 for BE0. Source: the owner's `lodge_art_page` answer in `../OWNER_ANSWERS_2026-12-03b.md`
("Monster: ... 'Dagon, lovecraftian deep one, fish man' ... (And update the story to be about Dagon)").
Read against `scenarios/eh_lodge/scenario.json.erb`, every `scenarios/eh_lodge/ink/*.ink`, `EH_LODGE_PLAN.md`,
`L8_ART_NEEDS.md`, `L9_TTS_PLAN.md` and `../ICON_BOARD_PLAN.md`, all at 59cd71dc0 (rev 2 re-checked at 2e3906d71,
and against `../CULT_PENALTY_PLAN.md` 7fcfea9f9). Line numbers are at those commits; the key or knot is the real
anchor. **Plan only: nothing in the scenario or ink is edited here.**

## 1. The story change

### 1.1 What stays

The mechanics and almost every line. The tide bar, its marks and drift, the brass tide board, the tide bell at
21:13, the Drowned Star sigil, the DeepOne handle, the Codex leaf, the wave tattoo, the three profiles and their
logic, "the circle", "the rite", the robes, the font, the tide gate and the sea door all stay. The cult keeps the
name players already see ("the circle"); no clue id, fact id, global, NPC id or knot is renamed.

### 1.2 Who Dagon is in this lodge

**Father Dagon** is the harbour's old god: the Father of the Deep Ones, a fish-man the size of a chapel door,
scaled, finned and webbed, who sleeps in the trench beyond the harbour mouth. The lodge was a seamen's chapel
built over something older; the fishing families of the town kept a bargain with him (good catches, and the sea
left their boats alone) and called him "Old Father Dagon" in the way people say "touch wood". The Society is the
respectable face. Its inner circle still keeps the bargain.

Dagon can come up only at high water, and only if he is called by enough voices. The chapel's font, in the
undercroft, is fed from the sea by a culvert nobody has found ("brimming with seawater that has no way in"): it
is his door.

### 1.3 How the circle's signs fit Dagon

| Sign (unchanged id) | What it is now |
|---|---|
| **Drowned Star** (`drowned_sigil`; the ring and the robe: a star sinking under three wavy lines) | Dagon's seal: the star that fell into the sea. Given only to those sworn to him (the Sworn profile). |
| **Codex** (`codex_leaf`; the vestry lectern) | The chapel's old book of Dagon: rites and tide tables that say when the water stands high enough for him. The tide-table page the lectern shows is the circle's own timetable. |
| **DeepOne** (the forum handle) | The scribe's name. The Deep Ones are Dagon's children; the scribe posts the circle's notices under it. Unchanged text, now plainly on theme. |
| **Wave tattoo** (Tidemarked, with the vestry door at 21:13) | The mark of those promised to the tide: they go down at the turn when the bell rings. Unchanged. |
| **The tide** (doom bar) | How close the water is to the height at which Dagon can come through. Every wrong call warns the circle and speeds the rite; the drift is the real tide. Unchanged numbers. |
| **The rite and the circle's voices** | The rite opened at 21:13, the turn of the tide. It calls Dagon up through the font; each sworn member is a voice. Every cultist named is one fewer voice (as now). |
| **The tide gate** | The rite holds the gate open so the circle stays dry. Closing it sends the sea through the circle, the call breaks, and Dagon goes back down with the water ("Nothing comes back up", as now). |

### 1.4 What the rite summons: Dagon's stages

The four hidden variants (five once the cult penalty plan adds `ded_l_manifest_fed`, §2.9) (`ded_l_manifest_dim/_waking/_risen/_stands`) become four stages of Dagon coming
through the font. The tier logic, numbers, positions and `spriteStyle` alpha ramp stay; only names and lines move.

| NPC id | Tier (unchanged trigger) | Story | `displayName` (new) | KO screen reads |
|---|---|---|---|---|
| `ded_l_manifest_dim` | solved case | Too few voices: only his shadow comes up, see-through and flickering | **The shadow of Dagon** | "Knocked out by the shadow of Dagon." |
| `ded_l_manifest_waking` | unsolved, tide below the robes mark | He is in the font, waking | **Dagon** | "Knocked out by Dagon." |
| `ded_l_manifest_risen` | robes mark, not the rite | Risen out of the font | **Dagon of the Deep** | "Knocked out by Dagon of the Deep." |
| `ded_l_manifest_stands` | rite mark (full tide) | Standing in the circle, whole | **Father Dagon** | "Knocked out by Father Dagon." |
| `ded_l_manifest_fed` (CP, not yet built) | five or more mistakes | Fed on every mistake: the full tide and every voice behind him | **Father Dagon in full flood** | "Knocked out by Father Dagon in full flood." |

No commas in the names (the validator's speaker regex, `validate_scenario.rb:1350`, takes letters, spaces, `.'-`
only, up to 31 characters, and an unresolved prefix fails silently; the name registry is at `:1559`). So the cult
penalty plan's "The Dreamer, fed" cannot stand either way. `knockoutMessage` (`game-over-screen.js:27`) lowercases only a
leading "The", so the four KO lines above are what it prints.

### 1.5 Where the player meets the name

Named up front, as the premise (not a reveal): the brief, the handler's first call, and one folk line from Gwen
(a witness, not a suspect). Then the vestry's Codex, the go-below hints, the boss's name and the credits. No
suspect says "Dagon" before a verdict on them, except in the cult penalty plan's shared tide-mark beat, which is
identical for all five and names no member (§2.9, §6.1). The profiles stay plain checklist wording: no lore in them.

## 2. Every string that changes

Format: where, current text, new text. "Keep" rows are listed only where a reader might expect a change.
Shared lines across the five suspects are **not** touched (section 2.4).

### 2.1 `scenarios/eh_lodge/scenario.json.erb`

| # | Line / key | Current | New |
|---|---|---|---|
| S1 | 59 `scenario_brief`, first paragraph, last two sentences. **Re-check at apply time**: the checklist-profile restore is in the working tree but not committed (no "checklist" or "profiles" commit in `git log` at 2e3906d71). This sentence is outside the profile block and was still word for word in the working tree | "Look around, talk to people, and find out who belongs to the circle. Then go below and stop the rite." | "Look around, talk to people, and find out who serves Father Dagon. Then go below and send him back to the deep." (about the original length) |
| S2 | **Dropped in rev 2** (DS-02). The profiles and the brief's profile lines stay plain checklist wording, whatever the restore commits; the "Dagon's seal" lore lives in H4 and S4/S5 | | |
| S3 | 59 `scenario_brief`, Stakes, and 4333 `stakes.briefText` (keep the two identical). **Re-check at apply time** (as S1). If CP-D has landed, also apply §2.9 C2 to the same paragraph | "...brings the tide in sooner, and what rises will be stronger for it. ..." | "...brings the tide in sooner, and Dagon will rise stronger for it. ..." (rest unchanged) |
| S4 | 2790 `lodge_codex_lectern.observations` | "A lectern holding the Codex." | "A lectern holding the Codex, the chapel's old book of Dagon." |
| S5 | 2797 Codex `textVariants`, `eh_lodge_missed === 0` row | "...in the same brown ink: TOO FEW. THE DEEP WILL NOT ANSWER TOO FEW." | "...in the same brown ink: TOO FEW. FATHER DAGON WILL NOT ANSWER TOO FEW." |
| S6 | 3122, 3141, 3160, 3179 the four `ded_l_manifest_*` `displayName` | "The Dreamer" (all four) | dim "The shadow of Dagon"; waking "Dagon"; risen "Dagon of the Deep"; stands "Father Dagon" |
| S7 | 3243 `lodge_tide_gate.minigameData.unauthorizedText` | "NOT ARMED. The gate will not answer while the thing in the circle is on its feet." | "NOT ARMED. The gate will not answer while Dagon is in the circle." (true of every stage, the shadow included) |
| S8 | 3245 `lodge_tide_gate.minigameData.confirmDesc` | "Closing it sends the sea through the circle. Nothing comes back up. Close this window with the × to wait." | "Closing it sends the sea through the circle, and Dagon goes back down with it. Nothing comes back up. Close this window with the × to wait." |
| S9 | 3295 credits, `eh_lodge_missed === 0` | "The circle was too few, and the sea took back what stirred." | "The circle was too few, and the sea took Dagon back." (keeps "circle": the sim counts it, test 548) |
| S10 | 3328 credits, handler, tide 0 | "Your handler: Whatever it was, the sea has it back." | "Your handler: Dagon's gone back down. I'll file him under weather." |
| S11 | 3329 credits, handler, tide 1 or 2 | "Your handler: It's gone out again, at least. I'll write that down, and nobody will believe it." | "Your handler: He's gone back down, at least. I'll write that down, and nobody will believe it." |
| S12 | 3330 credits, handler, tide 3 | "Your handler: You walked out of it, all the same. I'd rather not do that again." | "Your handler: You walked away from Father Dagon. I'd rather not do that again." |
| S13 | 4489 `stakes.onClose` hint "Below", waking row | "Something below is waking." | "Below, the font is brimming. Dagon is waking." |
| S14 | 4490 hint "Below", risen row | "Something below has risen. The stairs are wet." | "Dagon has risen out of the font. The stairs are wet." |
| S15 | 4491 hint "Below", stands row | "Something below is standing. The water is at the top of the gauge." | "Father Dagon stands in the circle. The water is at the top of the gauge." |
| S16 | **New row** in `stakes.onClose`, straight after 4488 (the "chant is thin" hint) | (none) | `{ "type": "hint", "title": "Below", "message": "Too few voices called. Only the shadow of Dagon came up.", "condition": "globalVars.deduction_solved === true" }`. Optional but recommended: today the solved tier is the only one with no line of its own. It is a hint, not a reveal row, so "exactly one manifestation row matches" still holds |
| S17 | 5036 `doom.description` (today's text; CP-D replaces the whole string, and its final wording is §2.9 C3) | "The tide is rising in the undercroft. Mistakes bring it in sooner." | "The tide is rising in the undercroft. At full tide, Dagon comes up through the font. Mistakes bring it in sooner." |
| S18 | 5402 objective `lodge_stop_the_rite.description` | "Go below, find the tide gate and close it." | "Go below, find the tide gate and close it to send Dagon back down." (title "Stop the rite" kept) |
| S19 | 6558 `t_lodge_go_down` hint "Behind the circle" (sea door, solved) | "It has not seen you. It is looking at the stairs." | "The shadow of Dagon has not seen you. It is watching the stairs." |
| S20 | 6658 `t_lodge_dread_line` hint | title "The Dreamer", message "The dark presses in." | title "Dagon", message "The font heaves. The dark presses in." |

Kept on purpose: the tide board and gauge texts; doom marks and toasts ("The circle stirs", "Robes on the
stairs", "The rite begins"; "They've moved the rite up."); the rite's confirm texts; "The chant is thin and
ragged..."; every "steps out of the circle in a robe" hint; the doormen and favour hints; "THE WATER HAS HEARD
YOUR NAME" and "THE STAIRS ARE WET" margin lines; the gate's `observations`, `confirmedText` and
`alreadyActiveText`; the closing card; the ticker; every walked-free, thrown-out, stood-up-for and named credit;
the favour `debriefLine`s; the debrief `closingLine`; the font, hook, ring and robe texts; the handler's timed
messages ("the damned", "temples", "scripture": already in tone); the `t_lodge_dreamer_down` hint "It's down. The
gate's yours." (true of every stage).

Internal names stay: `ded_l_manifest_*`, `lodge_dreamer_down`, `fb_dreamer_aggro`, the `rlyeh-society.example`
domain and "Rlyeh Society" sender (the Deep Ones serve both; renaming touches the mail lure judge and its tests
for no player gain). Comment-only tidy (optional, no player effect): the ERB comments at 33, 41-42, 49, 53-55,
3049-3052 and the `_why` of `t_lodge_dread_dip` say "Dreamer"; change to "Dagon" in the same commit if wanted.

### 2.2 `scenarios/eh_lodge/ink/ded_l_foes.ink`

| # | Knot | Current | New |
|---|---|---|---|
| F1 | header comment, line 2 | "...the backfire figures and the Dreamer's four tiers..." | "...the backfire figures and Dagon's four stages..." |
| F2 | `dim` | `The Dreamer: ...too few... #exit_conversation` | `The shadow of Dagon: ...too few... #exit_conversation` |
| F3 | `waking` | `The Dreamer: ...who is awake... #exit_conversation` | `Dagon: ...who calls me up... #exit_conversation` |
| F4 | `risen` | `The Dreamer: ...here... #exit_conversation` | `Dagon of the Deep: ...my children... here... #exit_conversation` |
| F5 | `stands` | `The Dreamer: ...I am here. #exit_conversation` | `Father Dagon: ...I am here. #exit_conversation` |

`doorman`, `figure`, `backfire` unchanged. Each prefix must equal its NPC's new `displayName` exactly.

### 2.3 `scenarios/eh_lodge/ink/ded_l_handler.ink` (the handler: a man, deadpan, at most 25 words a line)

| # | Knot | Current | New |
|---|---|---|---|
| H1 | `brief_call` (102-103), the "Go on." reply | "Cultists, a rising tide and a bar. I've had worse evenings." | "Cultists, a sea god and a bar. I've had worse evenings." |
| H2 | `brief_call` (107), the tide line (keeps `#delivery: slow, dry`) | "The tide's coming in slowly on its own, and the circle's rite rides it. Every wrong name brings it in fast." | "The tide's coming in slowly on its own. At high water the rite calls up Dagon. Every wrong name brings the tide in fast." (24 words) |
| H3 | `start` (126), the same tide line (no tag) | as H2 current | as H2 new (identical text) |
| H4 | `sigil` (418), first line | "A Drowned Star, in a members' lodge. Whoever carries one has made their choice." | "A Drowned Star in a members' lodge. That's Dagon's seal. Whoever carries one has made their choice." (18 words) |

Unchanged: the header comment's "one fact each" still holds (H2 is the tide fact, with what the tide is for);
`plain_read` (the icon board plan retires it anyway); every `report_*` beat; `close_check`, `go_below`,
`after_close`, `signing_off` ("Mind the water. It's wetter than it looks." stays).

### 2.4 The five suspects (`ded_l_quayle/menon/oduya/wrona/hargreaves.ink`)

**Existing parity lines: no change.** (The cult penalty plan adds new shared lines; §2.9 C8 gives their Dagon
wording, identical in all five.) The shared Narrator lines (the favour warning "one more robe waiting below", the
vouch and accuse confirms, "One fewer voice at the rite", "The water draws back a little", "the circle has one
more voice", "Getting every call right is off the table now") already fit Dagon and stay word for word in all
five, so parity cannot drift.

One character line, reached only after a right accusation (the verdict is already out, so it leaks nothing):

| # | File, knot | Current | New |
|---|---|---|---|
| Q1 | `ded_l_quayle.ink` (228), `quayle_accuse_go`, `right_guilty` | "Prof. Harriet Quayle: Clever. Rather late, but clever. The tide keeps its own appointments. #delivery: quiet, unbothered" | "Prof. Harriet Quayle: Clever. Rather late, but clever. Father Dagon keeps his own appointments. #delivery: quiet, unbothered" |

Oduya's matching line ("Some books only open once, and you've missed the page.") stays: it already lands. No
Dagon line is added to Hargreaves (the folklore student with the Codex copy): it would make the innocent decoy
read guiltier by tone alone (section 6.1).

### 2.5 `scenarios/eh_lodge/ink/ded_l_steward.ink` (Gwen, a witness)

| # | Knot | Current | New |
|---|---|---|---|
| G1 | `gwen_talk_night`, line 52 | "Gwen Pryce: And the tide bell went at thirteen minutes past nine, right on time. Gives me the shivers every turn of the tide. #delivery: cheerful, a little spooked" | "Gwen Pryce: And the tide bell went at thirteen minutes past nine, right on time. My nan said it rang for Old Father Dagon. Gives me the shivers. #delivery: cheerful, a little spooked" |

The only seed of the name in the open rooms. Small talk, no grant; her witness grant (`gwen_witness`, Hargreaves at
the vestry corridor) is untouched.

### 2.6 `scenarios/eh_lodge/mission.json` (optional)

| Key | Current | New |
|---|---|---|
| `description` | "An open evening at a harbour-town society. Something is wrong with some of the members. Find out who." | "An open evening at a harbour-town society. Some of its members answer to something in the sea. Find out who." |

No name of Dagon on the Hacktivity card: the listing stays a mystery, the brief says it.

### 2.7 Count

19 scenario strings (S1, S3-S20; S2 dropped; S16 is one new hint row; S3 is two copies kept identical),
5 foes lines, 4 handler lines, 1 Quayle line, 1 Gwen line, 1 optional mission.json line. No ink line added or
removed; one hint action added.

### 2.8 Coordination with the icon board plan (`../ICON_BOARD_PLAN.md` §3, §5)

That plan replaces the brief's three profile lines with "The key on your board shows the circle's three marks."
and retires `plain_offer`/`plain_read`. With S2 dropped, this plan touches no profile text, `parts`, `clause` or
label, and none of the brief's profile lines. The two meet only in `ded_l_handler.ink`, at different knots (this
plan: `brief_call`, `start`, `sigil`; C8: `plain_offer`, `plain_read`, the hub choice), so run them one after the
other (§5.1).

### 2.9 Strings from the cult penalty plan (`../CULT_PENALTY_PLAN.md`, 7fcfea9f9)

CP-D adds new player text in the old story's words. This table is their final wording: CP-D writes these, not the
CP plan's drafts (the CP plan carries a note pointing here). Ids, globals and conditions are CP's, unchanged.

| # | Where (CP section) | CP draft | Dagon text |
|---|---|---|---|
| C1 | `ded_l_manifest_fed.displayName` (CP §3, §5), and its `ded_l_foes.ink` knot if CP adds one | "The Dreamer, fed" (KO: "Knocked out by The Dreamer, fed") | **"Father Dagon in full flood"** (the reviewer's recommendation; no comma; KO "Knocked out by Father Dagon in full flood."). Foes knot, if any: `Father Dagon in full flood: ...every one of you... mine... #exit_conversation` |
| C2 | Brief and `stakes.briefText`, the added sentence (CP §5) | "Vouch for one of the circle, or do one of them a favour, and they will be stronger below. Get every call wrong and you may not stop what rises." | "Vouch for one of the circle, or do one of them a favour, and they will be stronger below. Get every call wrong and you may not stop Dagon." (same text in both copies) |
| C3 | `doom.description`, the replacement (CP §5; supersedes S17) | "Wrong names and vouching for the circle bring the tide in; clearing an innocent draws it back. Each mark makes what waits below stronger. Click the gauge for the marks." | "Wrong names and vouching for the circle bring the tide in; clearing an innocent draws it back. Each mark makes Dagon stronger. Click the gauge for the marks." |
| C4 | Doom mark label, stirs (CP §5 gauge legend) | "Wave, 2.5 ft: the circle stirs (it wakes stronger)" | "Wave, 2.5 ft: the circle stirs (Dagon wakes stronger)" (eye and skull labels unchanged) |
| C5 | The way-out `confirm_action` in the vestry after a fed KO (CP §3) | "It has fed on every mistake tonight. It won't tire, and it won't let you rest. Go again, or pull out and let the sea take the lodge?" | "Dagon has fed on every mistake tonight. He won't tire, and he won't let you rest. Go again, or pull out and let the sea take the lodge?" (labels "Pull out" and "Go again" unchanged) |
| C6 | Finale cause lines, the header hint (CP §3) | "It has fed on every mistake tonight:" | "Dagon has fed on every mistake tonight:" (the per-mistake lines, "Tomasz Wrona, named for nothing." and so on, unchanged) |
| C7 | The LOST credits line, and the tide-band credits line (CP §3) | "The rite was finished. The sea took the lodge and everything in it." / "It fed on every mistake." | "The rite was finished. Father Dagon took the lodge and everything in it." / "Dagon fed on every mistake." (`statusText` "LOST" unchanged; neither line starts "Your handler", and the band must keep exactly one match per tide value, sim test 546) |
| C8 | The five suspects' first-latch beat, stirs (CP §5 "At each call"), identical in all five inks | "It's past the wave on the gauge: whatever waits below wakes stronger." | "It's past the wave on the gauge: Dagon wakes stronger." (robes "Past the eye: there are robes on the stair below now." and rite "At the skull: the rite has begun." unchanged) |
| C9 | Rite confirm, unjudged variant, the added sentence (CP §5) | "Every mistake tonight is down there with it." | "Every mistake tonight is down there with Dagon." |
| C10 | The handler's new briefing line naming the three glyphs (CP §5; no draft text yet) | (not drafted) | If it says what the marks do, name "Dagon", never "it" or "what rises"; at most 25 words, in his voice |

Kept as drafted (no old-story words): the per-call beats for `right_clear`, `right_guilty`, `wrong_guilty` and
`missed_guilty`; the favour-ask line; the vouch-confirm addition; the backfire hint "More robes step out of the
dark. A favour you did tonight sent them, and each one weighs on the circle like a wrong name."; the robes and rite
mark labels.

Parity: C8 and the four per-call beats are new shared suspect lines. They must be identical across the five inks
apart from the name, and they name Dagon, not a member, so they leak nothing.

## 3. Names and labels

| Thing | Current | New |
|---|---|---|
| Finale NPC names | "The Dreamer" x4 (CP adds "The Dreamer, fed") | "The shadow of Dagon", "Dagon", "Dagon of the Deep", "Father Dagon", and CP's fifth "Father Dagon in full flood" (section 1.4, §2.9 C1) |
| Dread-wave hint title | "The Dreamer" | "Dagon" |
| Cult name in play | "the circle" | unchanged |
| Sigil label (board, facts) | "The Drowned Star sigil", "Quayle: the Drowned Star sigil" | unchanged |
| Codex labels | "A leaf of the Codex, or a copy of one" etc. | unchanged |
| Profiles | Sworn, Scribe, Tidemarked | unchanged labels |
| Doom bar | label "Tide"; marks "The circle stirs" (wave), "Robes on the stairs" (eye), "The rite begins" (skull) | unchanged (the owner's doom bar note is about size and layout, not words) |
| Aim | "Stop the rite" | unchanged title; description S18 |

## 4. Effect on art, the icon board and TTS

### 4.1 Art

- **Dagon (replaces A1, rank 1 in `L8_ART_NEEDS.md`).** One creature, generated from the owner's prompt ("Dagon,
  lovecraftian deep one, fish man. Character design against a plain background"): a hulking fish-man, scaled,
  finned crown, webbed hands, sea-green glow kept (`spriteStyle.glow` `#4fbf9a` stays). Because he is a biped,
  the normal PixelLab character pipeline fits (8 directions, the standard six animations), plus the ring's
  wind-up (a raised-arms pose) and a defeat (sinking). Drawn larger than the cast (about 1.5x to 2x). The four
  stages stay one sprite set: dim is the existing alpha 0.5 plus flicker (the "shadow"), then 0.7, 0.9, full,
  as now; no second sheet. The fed stage (C1) is the full sheet with a stronger glow and larger scale, not new art. Needed files: the walk sheet (replacing `male_spy_v2` on all four), a talk portrait
  (replacing `male_hacker_hood_v2_talk.png`, which is the player's own face) and a `_headshot.png` for the KO
  screen and any boss bar.
- **Retire** `art_prompts/eh_lodge_dreamer_a/b/c_prompt.txt` (tentacled sleeping god): superseded. The art agent
  adds `eh_lodge_dagon_a_prompt.txt` from the owner's wording.
- **Matching touches (low priority, prompt edits only):** `eh_lodge_codex_lectern_object` and
  `eh_lodge_robing_chest_object` say "squid-and-wave" carving: change to fish-scale and wave carving with the
  Drowned Star; the font may get webbed handprints on its rim. The cultist robes (owner picked Cultist A, male
  and female, no pouch) do not change: the circle are people.
- `L8_ART_NEEDS.md` row 1 and `EH_LODGE_PLAN.md` A1 and §1 ("a Cult of Cthulhu") need a one-line update when
  this lands.

### 4.2 Icon board (for the agent designing it)

The cult signs that become icons, with the Dagon reading so the art agrees:

| Icon (ICON_BOARD_PLAN name) | Sign | Look under the Dagon story |
|---|---|---|
| `sigil` | Drowned Star (Sworn) | **A dominant five-point star**, with at most one low wave line under it, in a different colour family from the tattoo (for example tarnished gold against the tattoo's blue). The one sign that damns alone: at 24 px it must never read as half of the Tidemarked pair |
| `handle` (@ mask) | DeepOne (Scribe, half) | **An @ with a fin.** No face: the suspects are the faces on this board |
| `leaf` | Codex leaf (Scribe, half) | A torn, stained page with tide-table lines and a small seal; must not be confused with the sigil |
| `wave-tattoo` | Wave tattoo (Tidemarked, half) | A single curling blue wave on a wrist |
| `door-vestry` | At the vestry door at 21:13 (Tidemarked, half) | A chapel door with the tide bell above it |
| `tide` / doom marks | The tide bar | Keep wave, eye, skull. Optional: the rite mark's skull could become Dagon's fish-head, but the owner asked only for a bigger skull, so leave it |

No icon for Dagon himself is needed on the board: he is the stakes, not a clue. Hand this table to packet A3 with
the two constraints above (a dominant star; an @ with a fin).

### 4.3 TTS

- No lodge audio exists yet (`tts_cache/` has no `eh_lodge` folder; L9 is a dry run). So nothing to prune.
- **Voiced line count unchanged by this plan** (L9's core 333): no ink line is added or removed. CP-D adds its
  own suspect beats (C8 and the per-call lines) and possibly a handler line (C10); count those with CP-D. The texts that differ from
  L9's dry run: handler H1, H2, H3, H4 (4 clips; H2 and H3 are the same text, one clip if the cache key ignores
  the delivery tag, two if not), Quayle Q1 (1), Gwen G1 (1). About 6 clips of new text, same total.
- The foes lines (F2-F5, and C1's knot) stay unvoiced per L9's recommendation. If the owner wants Dagon heard: one deep, wet,
  slow whisper voice for all four stages, 4 short clips.
- Hints, credits, the brief and the gate texts are not voiced.
- Re-run `app:break_escape:tts:office_lines[eh_lodge]` after the edits, before any batch.

## 5. How to apply (for the dialogue writer)

### 5.1 Order and shared files

Build order: **(1) the checklist-profile restore** (in flight: uncommitted in the erb at 2e3906d71), **(2) this
plan**, then **(3) the board's lodge packet C8** and **(4) the cult penalty's lodge packet CP-D**, one at a time, in
whichever order they are ready. Three files are shared, so no two of these packets run at once on them:

| File | Edited by |
|---|---|
| `scenarios/eh_lodge/ink/ded_l_handler.ink` | Dagon (H1-H4: `brief_call`, `start`, `sigil`), C8 (removes `plain_offer`, `plain_read` and the hub choice), CP-D (the glyph line C10 and any call beats) |
| `test/js/lodge-tide-sim.test.mjs` | Dagon (the `assert.match(n.displayName, ...)` regex, line 505), CP-S/CP-D (the fed tier; the same regex gains C1), possibly C8 |
| erb `scenario_brief` and `stakes.briefText` | the profile restore, Dagon (S1, S3), C8 (the profile lines become the key line), CP-D (C2) |

If BE0 builds CP-D before this plan after all, this plan needs a short rev 3 that sweeps CP's landed strings before
anything here is applied.

### 5.2 Steps

1. Re-read every cited line (S1 and S3 especially, after the restore). Edit the scenario (S1, S3-S20), the four inks
   (F, H, Q1, G1) and optionally mission.json, in one commit.
2. Recompile the inks: `scripts/compile-ink.sh` for `ded_l_foes`, `ded_l_handler`, `ded_l_quayle`,
   `ded_l_steward` (the `.json` next to each).
3. Update the `assert.match(n.displayName, ...)` line in `test/js/lodge-tide-sim.test.mjs` (505 at 2e3906d71):
   `/^(Robed doorman|One of the circle|The Dreamer)$/` becomes
   `/^(Robed doorman|One of the circle|The shadow of Dagon|Dagon|Dagon of the Deep|Father Dagon)$/`; CP-D adds
   `|Father Dagon in full flood`. Its test titles and comments that say "Dreamer" can stay.
4. Run the checks in section 6.3.
5. When CP-D is built, it writes §2.9's text directly.

## 6. Risks

### 6.1 Fairness

- **No suspect line gains Dagon before a verdict.** The only suspect change (Q1) plays after a right accusation.
  The handler's sigil line (H4) shows only once the sigil cell is held and says what the Sworn profile already
  says. Gwen's line (G1) is a witness's and names nobody.
- **Hargreaves stays clean.** She is the innocent near-miss (Codex copy, vestry corridor, folklore thesis). A
  Dagon line from her would read as guilt by tone; none is added.
- **Profiles untouched.** With S2 dropped, no profile text, logic, label or clause changes.
- **Parity:** this plan leaves the five suspects' existing shared lines untouched; Q1 is Quayle's own voice line
  (each suspect already has a distinct `right_guilty` reaction). The cult penalty plan's new shared beats (§2.9 C8
  and the per-call lines) must be identical in all five apart from the name; C8 names Dagon, not a member.

### 6.2 Spoilers

- Naming Dagon in the brief is the premise, not a solution: who serves him is still the case.
- The stage names show only after Finish, when the tier is already decided. The go-below hints (S13-S16) say the
  same thing the reveal shows.
- The Codex margin (S5) is in the locked vestry and fires only on a full house of cultists named, as now.
- mission.json (2.6) does not name Dagon on the public card.
- One small tell to accept: a player who knows Lovecraft hears "Father Dagon keeps his own appointments" as a
  confession. It is after the verdict, so it is flavour, not a clue.

### 6.3 Validator and tests

- `ruby scripts/validate_scenario.rb scenarios/eh_lodge/scenario.json.erb`: must stay at 0 errors. The new
  speaker prefixes resolve because each equals a `displayName` (`validate_scenario.rb:1559`); a typo would only
  warn (the foes file uses each prefix once), so check the four by eye.
- `ruby scripts/validate_area_attack.rb` (the `hitMessage` and areaAttack keys are untouched; run it anyway).
- Ink compiles with no new warnings; handler lines stay at 25 words or fewer (H2 is 24).
- `bin/test-js test/js/lodge-tide-sim.test.mjs test/js/lodge-circle-hints.test.mjs test/js/lodge-delta-r1.test.mjs
  test/js/lodge-call-beat.test.mjs test/js/validator-social-deduction.test.mjs`. Known pins: line 505 (update,
  §5.2 step 3); line 546 (every handler credit starts "Your handler": S10-S12 keep it); line 548 (two credit lines
  keyed on `eh_lodge_missed` contain "circle": S9 keeps it); line 316 (the plan's 10.2 table keeps its
  condition strings: do not edit those cells when updating the plan's wording); the onClose test (one reveal
  row per run, last action `lodge_gone_below`: S16 adds a hint, not a reveal, before the last action).
- Rails: `lodge_p10_profiles_test.rb` and `lodge_bootstrap_fixture_test.rb` under the tests lock; they read
  profile logic, not prose, but run them since S2 touches profile text.
- After the edit (and again after CP-D), grep the erb and every lodge ink for `Dreamer`, `what rises` and `waits
  below` outside ERB comments, ids and globals (`ded_l_manifest_*`, `lodge_dreamer_down`, `fb_dreamer_aggro`):
  none may remain in player text.
- `test/js/ko-restart-clarity.test.mjs:85` uses "The Dreamer" as a generic example; leave it.
- Render the four KO messages and the boss name in one live run of each tier (the solved and stands tiers at
  least) once the art lands.
