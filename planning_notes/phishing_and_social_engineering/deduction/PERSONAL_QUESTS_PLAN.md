# Personal Quests plan (owner batch 0312d items 1 and 2), rev 3

**Plan only, for review rounds.** Rev 3 (4 Dec 2026; rev 1 `de1b9cce0c`, rev 2 `9fd985dd57`). Nothing here is applied.
Cites are on build/deduction at `cf3ec236c5`, checked there: `dc` = `app/models/break_escape/deduction_case.rb`, `game` =
`app/models/break_escape/game.rb`, `gc` = `app/controllers/break_escape/games_controller.rb`, `erb` =
`scenarios/eh_lodge/scenario.json.erb` (committed lines), `sc3` = `scenarios/showcase_deduction_favours/scenario.json.erb`,
`val` = `scripts/validate_social/deduction.rb`, `rt` = `public/break_escape/js/systems/deduction-runtime.js`. DL46 (the
pick-mode walk) is on `ded/vpk` (`ac4928d784`). Line numbers move; each cite names its method or key too.

Sources, quoted exactly:
- `OWNER_ANSWERS_2026-12-03d.md` items 1 and 2: Personal Quests adapted from Horror on the Orient Express ("Fulfilling it
  helps if they're innocent and backfires if they're a cultist"); real clue cells behind non-pickable locks with keys
  earned by a real step; "clues can be neutral"; "players can see how many clues they haven't uncovered for each NPC";
  "rooms can hold devices, tools or items that suspects need for their personal quests".
- `HANDOFF_2026-12-03.md` owner decision 2: "a "!" over the head; the NPC offers the quest in ink; an optional "only help
  them if you trust them" overlay; accepting unlocks the objective. A reusable engine feature."
- Owner decision 3 (authoritative): "Completing the quest results in the trust decision, not accepting the quest -- i.e.
  handing the fetched item, handing them info, or whatever they asked for. I.e. the quest completion should trigger reveal
  any unrevealed clues for that NPC and then the consequences: the doom/tide increase, etc".

Read with `HOTOE_FAVOURS_OPTIONS.md` (L1-L6), `CULT_PENALTY_PLAN.md` (closed), `ICON_BOARD_PLAN.md` (§1.1, §1.9, §11) and
`missions/LODGE_REDRESS_PLAN.md` (rev 7, reopened by item 2). Answers `cp_sc3_price`: **no price on any quest**.

---

## 1. How a Personal Quest plays

**One sentence.** Each suspect wants one thing; accepting costs nothing; handing it over is the trust decision, and it
shows you everything about that suspect at once, then the consequence lands: a boon if they are innocent, the tide and a
robed figure if they are of the circle. You can do this twice a night.

| HotOE | Ours |
|---|---|
| First Desire clue puts a Quest face up | The suspect's **want** is a cell in a neutral `wants` column, earned in their offer; it opens the quest (`unlockFact`, server-checked by `deduction_favour_offered?`, dc:531-536) |
| Bring an Artifact | Four wants are **items**, one is **information** (§1.3). The suspect says roughly where it is |
| Fulfilling reveals all the suspect's clues | **Kept, per the owner.** The hand-over reveals every unrevealed cell of that suspect (engine default, `deduction_favour_cells`, dc:524-529); the lodge drops `favourGrants: "reward"` (erb:4707) |
| Card back: reward if innocent, cultist effect if not | Innocent: a **boon** (a tip and a route). Cultist: **no reward**, the **backfire**: the tide rises at once, M + 1, a robed figure below (§1.4) |
| One quest per suspect, favours scarce | One quest each, one-shot (`rec['favours']`), and **at most two completions per game** (§1.5) |
| Later Desire clues are evidence | **Traces**: neutral cells in the warded rooms, a second neutral column. They never open a quest |
| Favour refreshed by winning a conversation | Nothing refreshes. Doing the clerk a good turn earns the archive key instead (§5.3) |
| Known cultist: alternate resolution | **Any call on a suspect closes their quest for good** (§1.6) |

### 1.1 The loop (an RPG quest giver)
1. **"!" over the head** of every suspect with a quest, all alike: an invitation, not a clue.
2. **The offer, voiced, in their ink.** The want cell is granted (`#grant_fact:lodge_<s>_wants`); two honest readings
   each (the Necronomicon test). Choices **"[I'll see what I can do.]"** (`#accept_quest:q_<s>`) and **"[Not tonight.]"**
   (`#decline_quest:q_<s>`).
3. **Accept is free.** "!" becomes a grey "?", the quest task unlocks, and (lodge: on) the **reminder overlay** shows once
   the chat closes (§7.4): "Only help Prof. Quayle if you trust her. Handing it over shows you the truth about her, and if
   she is one of the circle the tide rises at once. Two favours a night." Decline keeps the "!".
4. **Find it** (a warded room, a real step, or the ops chain). Holding it turns the "?" gold.
5. **Decide.** Hub: "I've brought your <item>." then "Give it to her? Only if you trust her." -> **Give** / **Not yet**.
   When one favour is left the prompt adds "It's the last favour you can do tonight." Not yet keeps the quest open.
6. **Hand-over** (`#deduction_favour`, server). In this order: the reveal (every unrevealed cell of that suspect, one
   batch toast, the row fills on the board), then the consequence (§1.4). The client holds the consequence until the
   revealed row's link card has shown, at most 1.5 s (E-RO, §8.1), so the player reads the truth first, then feels it.
7. The debrief names each quest and what came of it (`debriefLine`s, rewritten).

**What is the same for everyone, and what is not.** The offer, "!", "?", accept, reminder and give prompt are identical
for innocent and guilty askers (no truth in any of them; the favour's public keys, dc:28, carry none). The hand-over is
the tell, by design: it is what the player pays the risk for.

### 1.2 The five lodge quests
| Suspect (truth) | Want (two readings) | Kind | Where | How you get in | Innocent boon / cultist backfire |
|---|---|---|---|---|---|
| Wrona (innocent) | his tobacco tin with the old harbour chart: "I need to know when the tide really turns tonight" (to warn, or to time) | item `lodge_fav_tin` | cloakroom (plain pickable key lock) | Gwen's cloak keys (erb:453-458) or the pick | boon: sea-door tip, `eh_sea_door_known` (today's reward) |
| Menon (innocent) | to know how someone has been signing in to the booking server as the IT volunteer: "Find out how and I'll lock it" (to lock out an intruder, or to hide one) | **information**: the booking server's default sign-in | AV room, the ops chain | the ops session | boon: the culvert gate tip `lodge_gate_tip`, `eh_gate_known` (moved from Quayle), plus the hall projector lighting the undercroft stair (dressing) |
| Hargreaves (innocent) | the Codex provenance file: "If I know what leaf 213 said, I can finish the ward" (a ward, or the rite's text) | item `lodge_q_provenance` | records room (warded) | archive key from Siobhan (§5.3) | boon: ward tip, `eh_player_warded` (today) |
| Quayle (cultist) | the organist's tide book: "Someone here keeps a different time" (to expose a rite, or to time it) | item `lodge_q_tide_book` | organ loft (warded) | loft key from the AV technician after the ops step (§5.3) | backfire A: tide +27, `eh_end_a` |
| Oduya (cultist) | the ringers' book from the belfry: "A collector wants the old ringers' signatures" (a sale, or the circle's roll) | item `lodge_q_ringers_book` | belfry (through the vestry) | the vestry's biometric (three prints) | backfire B: tide +27, `eh_end_b` |

Guilt is spread across depths and kinds (a cultist's item in a warded room and behind the biometric; an innocent's in
the shallowest room, a warded room, and as information). No quest needs another quest's boon. Oduya's laptop tip
(`lodge_oduya_laptop_tip`, erb:4300) is dropped; the laptop's password stays on the office booking sheet (erb:2709). The old favour items
`lodge_fav_cane`, `_cable`, `_umbrella`, `_notebook` retire.

### 1.3 The information quest
Menon's answer names no one: the booking server's IT account still has its default sign-in. The hub line "I found out
how they got in." shows once the ops step is done (`readyFact: "lodge_ops_default_signin"`, a non-cell intel fact the
ops session grants). The server refuses the hand-over unless `player_state['opsUsed']` holds that finding's full id
(`lodge_booking_srv.<service>.<weaknessId>`, written only by `use_technique!`), through the new favour key `needsOps`
(E-NF). His quest ships with lodge T1, which builds the ops chain; there is no stand-in (§5.6).

### 1.4 The consequence
**Server order** (`do_deduction_favour!`, dc:480-522, already in this order): refusals first (§8.2), then
`earn_cells!` of every cell of that suspect (dc:511), the record and `deduction_favour_<s>` (dc:512-513), then one action
list run in order: `remove_item` (dc:516), `reward` (dc:517), and `onBackfire` for a guilty asker (dc:518). The client
grants the facts with one batch toast, waits until free, then runs the effects (`doFavour`, rt:1339-1354).
- **Cultist backfire** (lodge `onBackfire`):
  `[{ "type": "doom_add", "source": "fed_favour", "condition": "globalVars.deduction_closed !== true" },
  { "type": "set_global", "key": "eh_end_a", "value": true }]` (Oduya: `eh_end_b`). `doom_add` in a deduction list runs
  on the server (dc:609-615, `apply_doom_source!`). New source in `doom.sources` (beside `wrong_call`, erb:5233):
  `"fed_favour": { "amount": 27, "reason": "You armed one of the circle: the tide surges", "repeat": 2, "toast": true }`.
  27 is a wrong name's rise, so the line "a favour for one of the circle weighs as much as a wrong name" is literally true.
  Below, `eh_end_a/b` still raise the robed figure (50 HP / 4, `cp_backfire_hp`, `fb_backfire_damage`) and count in M.
- **Cultist reward:** `[]`. A cultist gives nothing back (the owner's "backfires if they're a cultist").
- **Innocent boon:** the `reward` list (§1.2). No tide change.
- **Mistake count** unchanged: M = V + `eh_end_a` + `eh_end_b` (erb:59); LOST at M >= 5 (`cp_fed_at`).
- **Tide numbers** (start 23, `doom_start`, erb:7; drift to 35, erb:5229; marks 50 / 70 / 100, erb:5242-5252): one
  backfire takes a drifted tide from 35 to 62 (past the wave: Dagon wakes stronger); two take it to 89 (past the eye:
  robes on the stair). Backfires alone never reach the skull (89 < 100); two backfires and one wrong name do (116), as
  three wrong names do today. `right_clear` (-3) still draws it back.

**Scoring: tide only, no points.** The quest tasks are `optional: true`, `scored: false` in the existing aim
`lodge_members_night` (E-A1, `task_unscored?`, game:7865), so `total_aims` is unchanged and helping nobody, or only
innocents, with every call right scores 100 as today. Reasons: (1) a backfire already costs on three axes (a tide mark,
a mistake towards LOST, a tougher fight below); (2) a points cost would make "never help" the dominant play for any
score-minded student and empty the mechanic the owner asked for; (3) points stay what they are today, the reward for
right calls; (4) the owner's words name "the doom/tide increase". Owner question 2.

### 1.5 Two favours a night (the cap)
New opt-in case key **`favourLimit`** (lodge: 2), E-NF. The server counts completions in `rec['favours']` and writes
`deduction_favour_count`. A hand-over at the cap is refused (`422 limit`) **before** any reveal. The completion that
reaches the cap closes every other quest (§1.6 mechanism; tooltip "Closed: two favours done tonight"). The reminder and
the last-favour line say so in advance; the board shows a chip "Favours left: 2" (§4). This is HotOE's scarcity (L5), and
§2 shows why 2 is the number.

### 1.6 Closing quests
One server-written global per suspect, **`deduction_quest_closed_<s>`**, set by: a call on that suspect
(`favourClosesOnVerdict: true`, in `record_deduction_verdict!` / `store_deduction_verdict!`, dc:356, dc:699), the cap
(§1.5), and the case close (`close_deduction_case!`, dc:409). **A retry does not clear it** (`retry_deduction_case!`,
dc:448-478, deletes the verdicts but leaves this global and `rec['questClosed']`), so a retry never reopens a quest; the
retry prompt gains one line, "Favours you didn't do tonight are gone." The server refuses a hand-over for a closed quest
(`422 closed`). On closing, the server skips that quest's task with `skip_task!(task, trusted: true)` (game:6077), since
the task is server-completed only (§8.1 E-QT). Why a call closes the quest: the lodge says each call's truth at once
(`verdictBeat`), so an open quest after a call would be a risk-free boon and the trust choice would vanish.

## 2. Is it too easy? Numbers, and the rule that keeps it fair

The sim is `DeductionEval.evaluate_all` on the rendered lodge (17 cells, 5 suspects, 2 cultists, `guiltyCount` not shown;
scripts `/data/tmp/scratch/pq_rev3/sim_rev3_today.rb` and `sim_rev3.rb`, run with `/usr/bin/ruby`). "Decided" is the
engine's own status (guilty or clear, by profile or by counting the supply pips). A helped suspect is decided by the
reveal; the question is what else falls.

**Today's data is too easy before any quest.** The plain opening (bar, foyer, hall, library, terrace) holds 11 cells and
already clears Wrona and Hargreaves. With the start lockpick (DL46 walk on `ded/vpk`), the five suspects' bags open and
four more cells decide the case outright (§5.2). With today's opening, two helps collapse it: Quayle+Menon, Quayle+Oduya
and Menon+Oduya each leave 0 of 3 undecided; and Wrona, the cheapest quest, is already cleared, so the first help is
always a free boon.

**Rev 3 opening (after the §5.2 moves; pick = plain): 8 cells, decides nobody.** Every help set within the cap:
| Helped | Undecided among the rest |
|---|---|
| any one (5 cases) | 4 of 4, except Quayle: 3 of 4 (Wrona clears by count) |
| two innocents (3 cases) | 3 of 3 |
| one innocent and one cultist (6 cases) | 2 of 3 or 3 of 3 |
| both cultists | 2 of 3 |
| three (beyond the cap, 10 cases) | 6 cases leave 0 or 1 of 2, and 2 settle the whole case: this is why the cap is 2 |

Mixed with other findings (all states with k helps plus m other unknown cells found): k = 1, m = 2: full collapse 2.7%;
k = 2, m = 2: 27.5%; k = 2, m = 4 (nearly the whole board): 86.7%. So helping speeds the end game but never replaces it.

**Warded rooms matter** (decided, from the opening plus): the door log only, Quayle; the AV laptop only, Menon; door log
and laptop, Quayle and Menon; plus the organ loft, four; plus the records room, all five; the loft alone, Oduya and
Hargreaves; the records room alone, Quayle and Hargreaves.

**First help is no longer free.** Wrona's tin is still the cheapest quest (the cloakroom), but in the rev 3 opening Wrona
is undecided: his whereabouts at 21:13 and his tattoo are no longer in the opening (§5.2). Taking the tin to him is a
real gamble the first time; the reveal is what clears him.

**The lint (PQ-V), DL-Q3 "no collapse by favours":** for every set H of quest suspects with |H| <= `favourLimit`, with
held = the pick-mode opening facts (DL46's walk) plus every cell of H, at least 2 of the suspects outside H stay
undecided (and at least 3 when |H| = 1). An error, over every subset, innocent or not (the lodge passes all 15). With no
`favourLimit`, H ranges up to the number of quests. **DL-Q4 "no free quest":** a quest whose hand-over is possible in the
pick-mode opening (its item reachable there and no `needsOps`) has its suspect undecided there. **DL-Q5:** no cell that
a profile rule names (a deciding cell) of suspect s sits in the room that holds s's own quest item, so fetching it never
answers the question it asks.

## 3. What replaces what (migration)
| Today | Becomes |
|---|---|
| `favourGrants: "reward"` (erb:4707) | **removed** from the lodge (engine default: the hand-over reveals the row). The engine key stays for other scenarios |
| `favours.<s>` (erb:4708) | kept as the quest record (route, `deduction_favour_<s>`, `doFavour`, bridges unchanged); player-facing word "quest" via `strings` |
| no `unlockFact` (lodge) | `unlockFact: lodge_<s>_wants` |
| `room`, `item` | new items and rooms per §1.2; Menon drops `item` and gains `needsOps`; each gains `task` (§8.1 E-QT) |
| `reward` | innocents: the boon; cultists: `[]` |
| `onBackfire` | `doom_add fed_favour` then `eh_end_a/b` |
| `debriefLine` | rewritten for the new items |
| SC3 price (`sc3_pass_off`, `revoke_card`) | removed from both askers |
| Narrator warning in each ask, `lodge_favour_warned` | moves into each quest's reminder overlay; the global stays |
| (none) | `favourLimit: 2`, `favourClosesOnVerdict: true`, `npcs[].quest` on the five suspects |

No save migration (no players; new games).

## 4. The board (ICON_BOARD_PLAN fit)
- **"How many clues you haven't uncovered":** already true (unfound cells show `?`, ICON_BOARD §1.1; the link card's
  meter, §11.3). Add the row's accessible name and Words caption "k of n found" (`rowFound`).
- **Two neutral columns** after a divider, icons only: **Wants** (`slot-wants`) and **Traces** (`slot-trace`), one cell per
  suspect each (DL21 uniform). Neutral = named by no profile rule, derived (`D.neutralSlots`). They count in "k of n" and
  the link meter but not in the `row-full` frame or the count tip (ICON_BOARD §1.9).
- **Quest badge** on the Wants tile, repeating the head marker (words in the accessible name, never colour alone):
  offered "!", accepted grey "?", ready gold "?", given ribbon, closed grey seal (tooltip from `questClosedCalled`, or
  `questClosedLimit` "Closed: two favours done tonight"). Read from `questState` (§7.1), so board and world agree.
- **"Favours left: n"** chip in the board header, from `favourLimit` and `deduction_favour_count` (hidden without
  `favourLimit`).
- **Reveal moment:** a hand-over's facts arrive as one batch; the find-and-link moment (ICON_BOARD §11) plays for the row,
  and E-RO waits for it before the consequence.
- Icons: five want and five trace icons and the badges, placeholders now, then the 48x48 stylised batch (owner decision 1).

## 5. The lodge: rooms, keys, cells (LODGE_REDRESS_PLAN rev 8 delta, kept here)

### 5.1 Warded locks
- **`pickable: false`** on a key lock (room or container), E-NP. **E-NP is a hard prerequisite of every data change that
  adds it**: today the server ignores the flag (room lockpick, game:5329-5333; object lockpick, game:5457-5460; the only
  test is `has_lockpick_in_inventory?`, game:936-950), while DL46 already treats it as closed (`val` on `ded/vpk`), so
  the lint would pass a door the server lets a pick open. PQ-D2/PQ-D3 cannot merge before PQ-E.
- **Organ loft:** key lock, `pickable: false`, `requires: lodge_loft_key`, `wardedMessage`.
- **Records room:** key lock, `pickable: false`, `requires: lodge_archive_key`.
- **Belfry:** reached only through the vestry (biometric, three prints).
- **Cloakroom:** unchanged (pickable; Gwen's keys).

### 5.2 Which cells move (the pick-mode fix and the counting slack)
Measured on today's data (DL46 walk): with only the start lockpick the cloakroom and the five bags open, and the AV
laptop opens by the code-given rule once Menon's bag gives "AV laptop: Brinesong" (erb:1344). Four cells then decide
the case by profile: `lodge_quayle_have_2` (sigil, handbag `t_lodge_09`), `lodge_oduya_have_1` (codex leaf, briefcase
`t_lodge_13`), `lodge_menon_have_1` (spare keys, bag `t_lodge_06` or laptop `t_lodge_07`) and `lodge_menon_where` (laptop
recording `t_lodge_17`). The office, vestry, sea steps and undercroft are never needed.

| Cell (clue) | Leaves | Keeps | Gains |
|---|---|---|---|
| `lodge_quayle_have_2` (drowned_sigil) | handbag item (`lodge_item_10`, `t_lodge_09`) | vestry robing chest (`t_lodge_10`, biometric) | records room: the sigil pressed into her register notes (T3) |
| `lodge_oduya_have_1` (codex_leaf) | briefcase item (`lodge_item_13`, `t_lodge_13`) | her phone (PIN), the office mail | organ loft: the leaf in the organ's music satchel, her bookshop's stamp on it (T2) |
| `lodge_menon_have_1` (spare_keys) | bag item (`lodge_item_06`, `t_lodge_06`) | AV laptop key-loan log (`t_lodge_07`) | none |
| (code card) "AV laptop: Brinesong" (`lodge_item_19`) | Menon's bag | the password stays on the office booking sheet as the band's name (erb:2709), a real step behind the office card | none: the laptop becomes a real step, not a pick |
| `lodge_wrona_where` (on_terrace) | the barman's line | the door log (`t_lodge_04`, office) | none |
| `lodge_wrona_have_1` (wave_tattoo) | Wrona's own line, the foyer notice board (erb:676) | none | vestry: the ringers' team photo, sleeves rolled (D0), which moves up to the belfry at T2; records room: his pilot's licence card, "distinguishing marks" (T3) |
| `lodge_hargreaves_have_1` (codex_leaf) | her own line, Oduya's line, the tote item (`t_lodge_15`) | her phone (PIN, `t_lodge_16`) | organ loft: her pencilled transcription of a leaf (T2) |

After the moves the bags hold only cells that are in the opening anyway (online and flask duplicates) plus neutral lore,
so the pick still has work to do and decides nothing new; the rev 3 opening is 8 cells and decides nobody (§2). Lines
change in PQ-T: the barman no longer places Wrona, Wrona no longer shows his tattoo in the bar, and Hargreaves and Oduya
no longer volunteer her leaf. Quayle's tattoo stays visible (barman, herself): with her at-vestry cell from the door log,
she reads as tidemarked, so the door log is a strong lead and her quest a real temptation.

**DL-Q5 check:** the loft holds Quayle's item with Oduya's and Hargreaves's deciding cells; the records room holds
Hargreaves's item with Quayle's and Wrona's; the belfry holds Oduya's item with Wrona's. No suspect's deciding cell shares
a room with their own quest item.

### 5.3 Key chains (each key one real step, checked on the server)
An NPC give today checks only that the NPC was met (gc:4137-4160; the item is found in that NPC's `itemsHeld` in any room,
`find_accessible_item`, gc:4287). New opt-in key **E-GH**: an `itemsHeld` entry's `giveRequires`, one of
`{ "serverGlobal": <name> }` (a server-written global, the DL33 list), `{ "ops": <finding id> }` or
`{ "unlocked": <object or room id> }` (`object_unlocked?`, game:739; `room_unlocked?`, game:161). There is **no `fact`
kind**: an npc-route cell is claimable as soon as the NPC is met (`deduction_claim_ok?`, dc:1033-1046, `when 'npc' then
npc_encountered?`), so a fact gate means only "met".

| Key | Real step | Gate |
|---|---|---|
| `lodge_loft_key` | AV room: scan, test, confirm and use the booking server's default sign-in (E-OPS). The AV technician (`ded_l_staff_av`, T1) says the loft key was signed out to the AV set-up and never went back, and hands it over | `{ "ops": "lodge_booking_srv.<service>.<weaknessId>" }` |
| `lodge_archive_key` | Siobhan Doyle (`ded_l_secretary`, office) has locked herself out of the members' PC, where archive sign-outs are kept. Get her back in (her password is on a sticky note in her own desk drawer, erb:2694: a teaching beat) and she signs the archive key out to you | `{ "unlocked": "lodge_siobhan_pc" }` (erb:2616) |
| vestry (for the belfry) | the three prints | today's biometric |

The archive key no longer depends on Hargreaves (no offer, no want cell), so calling her first never strands the records
room and its deciding cells. The clerk's honest/bluff exchange stays as flavour in her ink; the server gate is the PC.

**The KO drop.** A knocked-out NPC drops its `itemsHeld`, and a room add from a defeated NPC is always allowed
(`npc_ko_drop_pending_ids`, game:2337-2346; `npc_room_drop_allowed?`, game:2371-2376). E-GH closes it twice: the engine
leaves an entry with an unmet `giveRequires` out of the KO drop and refuses its room add while the gate is unmet; and the
data marks the technician and Siobhan `koImmune: true` (as Gwen is, erb:435).

**No guessable codes. DL-Q2 (error):** a quest item, and an item named by any `giveRequires` or by a `pickable: false`
lock's `requires`, may not sit behind a PIN, password or combination lock. (Codes leak; keys and server steps don't.)

### 5.4 Room contents (story-neutral)
| Room | Quest item | Deciding cells (§5.2) | Traces (neutral, slot `trace`) | Lore kept |
|---|---|---|---|---|
| organ loft | Quayle's tide book | Oduya's leaf, Hargreaves's transcription | Menon: an AV patch lead labelled "R.M."; Hargreaves: pencilled verse numbers on the hymn board copy; Oduya: an Oduya Books bookmark in the hymnals | hymn board "TIDE 21.13" |
| belfry | Oduya's ringers' book (its Drowned Star page stays inside the closed book) | Wrona's team photo (from T2) | Wrona: pipe ash on the louvre ledge | wet rope only (the kelp goes) |
| records room | Hargreaves's provenance file ("Leaf 213 removed ..." inside it) | Quayle's sigil, Wrona's licence card | Quayle: her spectacles case on the 1846 drowned-crews register | the registers |
| cloakroom | Wrona's tin | none | none | coat rail |

Rules, checked by PQ-T in each room: (1) a trace never shares a room with its own suspect's quest item; (2) at most one
sinister object is visible in a room with a trace, and none on the same object (loft: the 21.13 board; belfry: the wet
rope; records: the drowned registers); (3) a trace reads as a place or a habit, never a motive. Ten new fact ids (five
wants, five traces).

### 5.5 V-PK and DL8 re-run (PQ-V)
- **The hand-over is a route.** With the reveal back, every quest is a route to its suspect's whole row. DL8 and DL46
  learn favour routes: a favour is open in a walk when its item is reachable (or its `needsOps` is met) and its quest is
  offered; its suspect's cells join the held set. The suspect itself is exempt (that decision is the paid gamble);
  anyone else it decides counts.
- **DL46 baseline:** remove `eh_lodge` from `PICK_BASELINE` (`val` on `ded/vpk`); the lodge then must not decide beyond
  the plain walk, which after §5.2 is nobody. Expected rev 3 result: plain opening decides none; pick opening decides
  none; pick opening plus Wrona's quest decides Wrona only (exempt). PQ-V pastes the measured sets into the build log;
  if they differ, the §5.2 table is wrong and is fixed before T2.
- DL8 and DL46 learn `needsOps`, gated gives (a give with `giveRequires` is never "freely given", so neither key enters
  the opening) and warded rooms. **DL-Q1:** no quest's item, key or `needsOps` comes only from another quest's boon.
- DL-Q3, DL-Q4, DL-Q5 as §2.

### 5.6 Tranches (each leaves a playable lodge)
- **T1** (lodge T1 plan): the AV room's ops chain, the technician's and Siobhan's gated gives.
- **PQ-D0** (after T1 and PQ-E): the §5.2 moves that need no new room (handbag, briefcase, bag, code card, barman,
  Wrona's lines and notice board, Hargreaves's leaf lines and tote; Wrona's photo in the vestry); all five quests, with
  Quayle's and Hargreaves's items in the cloakroom as stand-ins; the Wants column. Menon's quest is live (T1 built the
  ops chain), so no deciding cell is reused as a stand-in answer.
- **T2:** organ loft (warded) and belfry; tide book and ringers' book move; Oduya's and Hargreaves's loft cells; the
  photo moves up; four traces; the Traces column appears.
- **T3:** records room (warded); provenance file moves; Quayle's sigil and Wrona's licence card; Quayle's trace.
- `lock_key_diff.rb` gains exactly: two warded doors, two gated gives, the item moves, the bag and line removals.
  DL-Q3 must pass after every tranche.

## 6. SC3: the two-asker showcase
SC3 already reveals the row and backfires at once (no `favourGrants`), so it now matches the lodge's order.
- Wren (innocent) and Pike (guilty) keep `unlockFact` (their desk cells, written as wants); each gets a `quest` block,
  reminder on, a locked task each.
- **Price removed** from both (`sc3_pass_off`, `revoke_card sc3_it_card`); CP-3's planned Wren parity write is dropped.
- **Pike's reward becomes `[]`** (a cultist gives nothing). No softlock: the reception drawer (`sc3_master_lock`, sc3 ~:800)
  also opens with the master key in the IT cupboard (sc3:975). Wren's reward keeps the drawer and her tip.
- Pike's `onBackfire` keeps `sc3_drop_away`, `sc3_developer_left` and the tamper. SC3 has no doom bar, so no tide.
- `favourLimit` is not set (two askers). HaX's three `sc3_pass_off` mappings are edited in place (condition `false` plus
  a `_why`), then `tools/check_mapping_index_drift.rb`.

## 7. Quest givers: a reusable engine feature (E-QG)

### 7.1 Data: `npcs[].quest`
```
"quest": { "id": "q_quayle", "task": "lodge_q_quayle",                 // a task, status "locked", in any aim
  "offerWhen": "true", "doneWhen": "<cond>", "closedWhen": "<cond>",        // global conditions (the shared grammar)
  "readyItem": "lodge_q_tide_book",                                        // or "readyFact": "<intel fact id>"
  "marker": true,
  "reminder": { "show": true, "title": "A favour", "text": "Only help Prof. Quayle if you trust her. ..." } }
```
`questState(quest, globals, inventory)` (pure, `systems/quest-givers.js`), first that holds: `done` (`doneWhen`),
`closed` (`closedWhen`), `ready` (accepted and `readyItem` held or `readyFact` known), `active` (accepted), `offer`
(`offerWhen`), else `none`. Accepted = `quest_accepted_<id>` (declared false). Display only; nothing on the server reads
it. Lodge: `doneWhen` `globalVars.deduction_favour_<s> === true`; `closedWhen`
`globalVars.deduction_quest_closed_<s> === true` (§1.6, sticky through a retry).

### 7.2 The head marker
Unchanged from rev 2 in substance: three 16x16 pixel PNGs ("!" gold, "?" grey, "?" gold; placeholders until the icon
batch), drawn at native size, 1 px bob on `offer`/`ready` (none under reduced motion); anchored by `npcIconAnchor`
(`systems/npc-office-visuals.js:241`); one stack above the head (action icon, then talk icon, then marker); the talk
icon keeps its fixed `ICON_OFFSET` (`npc-talk-icons.js:17`) on every NPC without a visible marker (regression test);
hidden under a bark (`speechCovers`, `npc-action-icons.js:349`), in other rooms and dark rooms (`iconShown`,
`roomIsDark`, `npc-office-visuals.js:174-186`); depth `overlayDepth(sprite.depth + 1)` (`utils/constants.js:19`), never
the action icon's fixed 5000 (`npc-action-icons.js:400`); `questMarkers: false` hides all. `installQuestMarkers(scene)`
beside `installNpcActionIcons` (`npc-action-icons.js:650`).

### 7.3 Offer, accept, decline (ink)
`#accept_quest:<id>` and `#decline_quest:<id>` in `chat-helpers.js` beside `unlock_task` (`:560`), dispatched through
`window.questGivers` (no new static import, so no test harness copy list changes; absent, the tags log and do nothing).
Accept sets `quest_accepted_<id>`, unlocks the task (`objectivesManager.unlockTask`, the `#unlock_task` path) and queues
the reminder; idempotent. Decline records nothing. **Forged unlocks are harmless:** `POST /objectives/unlock` is
ungated (gc:2434, `unlock_objective!`, game:6285) and only moves a task to active; completing or skipping a quest task
is server-only (§8.1 E-QT), and the marker reads `quest_accepted_<id>`, not the task.

### 7.4 The reminder overlay
`ui/quest-reminder.js`: a gameplay card, not speech. Pixel rules (square, 2 px border, `--se-font-pixel` at a whole-pixel
size, the "!" icon at native size), `role="dialog"`, `aria-modal="false"`, labelled by the title, fits 360 px with 16 px
gutters. **One close control:** the house X in the corner, plus Escape; focus goes to the X and returns after (no second
"Understood" button). Shown after the chat closes (`minigame_ended`), held during combat, forced minigames and open dialog
layers (`dialogLayerOpen`, `ui/hud-lanes.js:118`). Shown-once is `quest_reminded_<id>`, set when it is **shown**. **On
load**, every quest with `quest_accepted_<id>` true and `quest_reminded_<id>` false is queued again, so a reload between
accept and display still shows it once.

### 7.5 Schema and validator (`scripts/validate_social/quests.rb`)
Errors: **QG1** `quest.id` unique, `^[a-z0-9_]+$`; **QG2** `task` exists and starts `locked`; `quest_accepted_<id>`
and `quest_reminded_<id>` declared; **QG3** conditions parse in the shared grammar; `readyItem` names an item,
`readyFact` an intel fact; **QG4** the NPC's ink has `#accept_quest:<id>` and `#decline_quest:<id>` as sibling choices,
both reachable; **QG5** no accept tag names another NPC's quest; **QG6** `reminder.text` 1-200 characters, no markup,
`title` at most 40; **QG8** each `giveRequires` names a server-written global, a declared ops finding or an existing
object/room id; **QG9** a quest on a case suspect has `task` equal to that suspect's `favours.<s>.task`. Warning: **QG7**
the task is also unlocked by something else, or the NPC can turn hostile **while the quest can be open** (a hostile switch
whose condition does not imply `closedWhen`; the lodge suspects turn hostile only below, after the close, so no warning).
Schema: `npcs[].quest`, `questMarkers`, `favourLimit`, `favourClosesOnVerdict`, `favours.<s>.needsOps`, `.task`,
`itemsHeld[].giveRequires`, `pickable`, `wardedMessage`.

## 8. Engine, enforcement, tests, proofs, packets

### 8.1 Engine (all opt-in; absent means today)
- **E-NP** `pickable: false` on a key lock: `validate_unlock` refuses `lockpick` for it, rooms (game:5329) and objects
  (game:5457); `unlock-system.js` offers no pick and shows `wardedMessage` (default in `strings`). Hard prerequisite of
  PQ-D2/PQ-D3.
- **E-NF** in `do_deduction_favour!`: `needsOps` (`422 not ready` unless `opsUsed` holds it); `favourLimit` (`422 limit`
  at the cap; `deduction_favour_count` written after each completion); `favourClosesOnVerdict` and the closing rules of
  §1.6 (`deduction_quest_closed_<s>`, `rec['questClosed']`, `422 closed`), kept through `retry_deduction_case!`. All
  refusals come **before** `earn_cells!` (dc:511), so a refused hand-over reveals nothing. New server globals join
  `deduction_global_names_in` (dc:319-330). `PUBLIC_FAVOUR_KEYS` (dc:28) gains `needsOps` and `task`; `PUBLIC_KEYS` gains
  `favourLimit`.
- **E-QT** (small): `favours.<s>.task` joins `deduction_task_ids_in` (dc:332-340), so the quest task is server-completed
  only (`completed_only_task_ids_in`, game:440-461; guards in `complete_task!`, game:5949, and `skip_task!`, game:6093).
  `do_deduction_favour!` completes it with `trusted: true` after the reveal (a locked task completes; `complete_task!`
  does not check status); the closing rules skip it with `trusted: true`. No new guard code.
- **E-GH** `itemsHeld[].giveRequires` (§5.3) in the npc branch (gc:4137-4160), on the held entry itself (a same-id copy
  elsewhere does not bypass it); the KO drop and its room add honour it (game:2337, game:2371).
- **E-RO** client pacing in `doFavour` (rt:1339): after `grantFavourFacts`, wait for the row's link card (ICON_BOARD §11.3)
  or 1.5 s, whichever is first, then `runEffects`.
- **E-QG** quest givers (§7). **Client board:** `D.neutralSlots`, badges, `rowFound`, the favours-left chip, row-full
  exclusion (`deduction-model.js`, `deduction-icon-view.js`, `deduction-view.js`, `deduction-strings.js`).
- **Withdrawn:** E-BD (deferring the backfire to the close) and the lodge's `favourGrants: "reward"`; `needsFact` (no
  user).

### 8.2 Server-side enforcement (what a tampered client cannot do)
A completion exists only as `rec['favours']` plus `deduction_favour_<s>`, written after these checks, in order: case
open, offered (`unlockFact` earned), quest not closed, under the cap, `needsOps`, item held. The reveal and the backfire
come only from the server (`deduction_truth`). Quest tasks complete and skip only on the server. Warded locks refuse a
forged `lockpick` (E-NP). Both warded keys come only through `giveRequires` gates, and not through a KO.

### 8.3 Tests
- **Rails** (under the tests lock): E-NP (pick refused on `pickable: false`, room and object; key accepted); E-NF
  (`needsOps` with a decoy host's finding refused; the cap refuses the third hand-over before any cell is earned; a call
  closes the quest; after a retry it stays closed); **order**: one hand-over's answer has the facts, then effects with
  `remove_item`, reward, `doom_add` (guilty only) in that order, the tide record rose by 27 for a guilty asker and not
  for an innocent; a replayed hand-over returns the same answer and no second rise (`repeat` and the `f:<s>` token);
  E-QT (a forged complete or skip of a quest task is refused; the hand-over completes it; a close skips it); E-GH (each
  kind refused before and accepted after; a KO'd holder drops nothing gated; a same-id copy does not bypass); scoring
  (help nobody, or only innocents, every call right: 100; `lodge_members_night` completes with quest tasks in any state).
- **Validator:** DL-Q1 to DL-Q5 and QG1-QG9 fixture pairs; DL8/DL46 with a favour route (exempt suspect, spill-over
  counted); `freely_given` ignores gated gives; DL46 on the lodge with `eh_lodge` out of `PICK_BASELINE`.
- **Sim** (`test/js/lodge-tide-sim.test.mjs`): `fed_favour` counted as a tide-bearing mistake; every (w, m, a, b) with
  a + b <= 2 gives the same fed rows as before; backfires alone never reach the skull (35 + 54 < 100).
- **JS:** neutral slots, badges with no truth input, `rowFound`, favours-left chip, `questState` for every state, marker
  stacking and depth, the tags, the overlay (one close control, reload re-queue), E-RO ordering (effects never before
  the link card or 1.5 s), `wardedMessage`.
- **Ink:** inkcheck over every quest path, both readings, accept and decline at every offer, the give choice only after
  accept, the last-favour line; ask parity (same counts of lines, choices and tags per `<s>_quest_ask`); dialoguelint,
  loopcheck, npc-dialog-review.

### 8.4 Live proofs (Haiku, one game at a time)
L-Q1 Wrona: "!" at start; decline keeps it; accept shows "?", the task, and the reminder after the chat; gold "?" with the
tin; give: his row fills, then (after the link card) the sea-door boon; no tide. L-Q2 Quayle: give: her row fills, then
the tide toast and gauge +27, then the figure below. L-Q3 Menon refused before the ops step (forged POST 422), given
after. L-Q4 warded doors: pick refused with `wardedMessage`, forged `lockpick` refused, key opens; loft key after the ops
chain; archive key after Siobhan's PC (forged `/inventory` add before either gate: 422). L-Q5 the cap: two hand-overs,
the other quests close ("Closed: two favours done tonight"), a forged third is 422. L-Q6 a call closes that quest; after a
retry it is still closed. L-Q7 board at desktop and 360 px. L-Q8 SC3: no price anywhere; Pike's give reveals him and
backfires.

### 8.5 Build packets (no two edit one file at once)
| Packet | Model | Owns | Depends |
|---|---|---|---|
| PQ-T text | opus55 | `handovers/PQ-T_lines.md`: wants, offers, give prompts, last-favour line, reminders, boons, cause lines, debriefs, Siobhan's PC exchange, the technician's give, the §5.2 line removals and new object texts, ten clue labels, `wardedMessage`s, `questClosed*`, retry line; the §5.4 story-neutral read | none |
| PQ-E engine | Sonnet | `game.rb` (E-NP, KO part of E-GH), `games_controller.rb` npc branch (E-GH), `dc` (E-NF, E-QT), `unlock-system.js`, `scripts/scenario-schema.json`, Rails tests | E-A1 on the engine branch |
| PQ-Q quest givers | Sonnet | `systems/quest-givers.js`, `ui/quest-reminder.js`, `chat-helpers.js` tags, `npc-talk-icons.js` stack hook, marker placeholders, `quests.rb`, `scenarios/test_quest_givers/`, §7 tests and proof | PQ-E schema |
| PQ-V validator | Sonnet | `val` (DL-Q1 to DL-Q5, favour routes in DL8/DL46, `PICK_BASELINE`, gated gives), fixtures, known-keys tests; the §5.5 measured sets | PQ-E schema, `ded/vpk` merged |
| PQ-B board | Sonnet | `deduction-model.js`, `deduction-icon-view.js`, `deduction-view.js`, `deduction-strings.js`, `rt` (E-RO), placeholder icons, JS tests | PQ-Q `questState` |
| PQ-D0 lodge data | Sonnet | `erb` (quests, tasks, `favourLimit`, `favourClosesOnVerdict`, favours per §3, `fed_favour`, §5.2 D0 moves), five suspect inks, barman/Siobhan/foes inks, `.json`, sim edits | PQ-T, PQ-E, PQ-V, T1, CP-D |
| PQ-D2 / PQ-D3 | Sonnet | `erb` rooms, items, cells, traces, with redress T2 / T3 | T2 / T3, PQ-E (E-NP) |
| PQ-3 SC3 | Sonnet | `sc3`, SC3 inks and bridges | PQ-T |
| PQ-DOC | opus55 | redress plan rev 8 header line; CULT_PENALTY §2/§5/§6 notes (tide at the hand-over now, answered here) | review rounds |
| PQ-L live | Haiku | scratch logs | all |
Then a TTS top-up for new lines and a dungeon graph refresh.

## 9. Owner questions (each with a recommendation)
1. **Cap completions at two per game?** (a) Yes, `favourLimit: 2`; (b) no cap. **Recommend (a):** with the rev 3 opening,
   any two helps leave at least 2 of the other 3 undecided, but three helps leave at most 1 of the other 2 undecided in 6
   of 10 sets (and settle the whole case in 2).
2. **Does a backfire cost points?** (a) Tide only (+27, a mistake towards LOST, a figure below); (b) also a points
   deduction. **Recommend (a):** it already costs three ways, and a points cost would make "never help" the best play.
3. **Does a call close that suspect's quest, for good (through a retry)?** (a) Yes; (b) only a guilty call closes it.
   **Recommend (a):** the lodge shows each call's truth, so an open quest after a call is a free boon.
4. **Rebalance the lodge's opening evidence (§5.2)?** Wrona's whereabouts and tattoo and Hargreaves's leaf leave the
   opening; the sigil, Oduya's leaf, Menon's spare keys and the laptop code leave the pickable bags. (a) Yes; (b) keep
   today's evidence and accept that the pick, or two helps, solves the case. **Recommend (a):** today the start lockpick
   alone decides all five, and the first quest is always a free boon.
5. **The archive key: Siobhan's locked-out PC instead of a dialogue win?** (a) Yes (server-checked, no softlock, a
   password-on-a-sticky-note teaching beat); (b) keep the dialogue win (client-only, so a tampered client could take it).
   **Recommend (a).**
6. **Two new board columns, Wants and Traces?** (a) Yes, counted in "k of n found", not in the full-row check; (b) traces
   in Has and wants only as a badge. **Recommend (a).**
