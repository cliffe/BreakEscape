# Personal Quests plan (owner batch 0312d items 1 and 2), rev 4

**Plan only, for review rounds.** Rev 4 (4 Dec 2026; rev 1 `de1b9cce0c`, rev 2 `9fd985dd57`, rev 3 `a1c0e073cc`). Nothing
here is applied. Cites are on build/deduction at `463ec573d9` (after the merge of ded/vpk), checked there: `dc` =
`app/models/break_escape/deduction_case.rb`, `game` = `app/models/break_escape/game.rb`, `gc` =
`app/controllers/break_escape/games_controller.rb`, `erb` = `scenarios/eh_lodge/scenario.json.erb`, `sc3` =
`scenarios/showcase_deduction_favours/scenario.json.erb`, `val` = `scripts/validate_social/deduction.rb`, `rt` =
`public/break_escape/js/systems/deduction-runtime.js`, `ss` = `public/break_escape/js/state-sync.js`, `db` =
`public/break_escape/js/systems/doom-bar.js`, `T1` = `missions/LODGE_T1_PLAN.md` (ded/t1plan `a483c48cc9`). Line numbers
move; each cite names its method or key too.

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

Read with `HOTOE_FAVOURS_OPTIONS.md` (L1-L6), `CULT_PENALTY_PLAN.md` (closed), `ICON_BOARD_PLAN.md` (§1.1, §1.9, §11),
`missions/LODGE_REDRESS_PLAN.md` (rev 7, reopened by item 2) and T1. Answers `cp_sc3_price`: **no price on any quest**.
**This plan is authoritative for T1's Personal Quests dependencies; §5.7 lists what T1 must use.**

---

## 1. How a Personal Quest plays

**One sentence.** Each suspect wants one thing; accepting costs nothing; handing it over is the trust decision, and it
shows you everything about that suspect at once, then the consequence lands: a boon if they are innocent, the tide and a
robed figure if they are of the circle. You can do this twice a night.

| HotOE | Ours |
|---|---|
| First Desire clue puts a Quest face up | The suspect's **want** is a cell in a neutral `wants` column, earned in their offer; it opens the quest (`unlockFact`, server-checked, `deduction_favour_offered?`, dc:540) |
| Bring an Artifact | Four wants are **items**, one is **information** (§1.3) |
| Fulfilling reveals all the suspect's clues | **Kept, per the owner.** The hand-over reveals every unrevealed cell of that suspect (engine default, `deduction_favour_cells`, dc:533); the lodge drops `favourGrants: "reward"` (erb:4680) |
| Card back: reward if innocent, cultist effect if not | Innocent: a **boon** (a tip and a route). Cultist: **no reward**, the **backfire**: the tide rises at once, M + 1, a robed figure below (§1.4) |
| Favours scarce | One quest each, one-shot, and **at most two completions per game** (§1.5) |
| Later Desire clues are evidence | **Traces**: neutral cells in the warded rooms, a second neutral column |
| Favour refreshed by winning a conversation | Nothing refreshes. Getting Siobhan's sign-out logged earns the archive key (§5.3) |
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
   With one favour left the prompt adds "It's the last favour you can do tonight." Not yet keeps the quest open.
6. **Hand-over** (`#deduction_favour`, server). The player sees, in this order: the reveal (every unrevealed cell of that
   suspect, one batch toast, the row fills and its link card plays), then the consequence (§1.4). The client holds every
   part of the consequence, including the tide gauge and its toast, until the link card has shown or 1.5 s have passed
   (E-RO, §8.1).
7. The debrief names each quest and what came of it (`debriefLine`s, rewritten).

**Same for everyone, until the hand-over.** The offer, "!", "?", accept, reminder and give prompt are identical for
innocent and guilty askers, and the favour's public keys (dc:28) carry no truth. The hand-over is the tell, by design:
it is what the player pays the risk for.

### 1.2 The five lodge quests
| Suspect (truth) | Want (two readings) | Kind | Where | How you get in | Innocent boon / cultist backfire |
|---|---|---|---|---|---|
| Wrona (innocent) | his tobacco tin with the old harbour chart: "I need to know when the tide really turns tonight" (to warn, or to time) | item `lodge_fav_tin` | cloakroom (plain pickable key lock) | Gwen's keys (erb:456) or the pick | boon: sea-door tip, `eh_sea_door_known` (today's reward) |
| Menon (innocent) | to know how someone has been signing in to the booking server as the IT volunteer: "Find out how and I'll lock it" (to lock out an intruder, or to hide one) | **information**: the booking server's default sign-in | AV room, the ops chain (T1) | the ops session | boon: the culvert gate tip `lodge_gate_tip`, `eh_gate_known` (moved from Quayle), plus the hall projector lighting the undercroft stair (dressing) |
| Hargreaves (innocent) | the Codex provenance file: "If I know what leaf 213 said, I can finish the ward" (a ward, or the rite's text) | item `lodge_q_provenance` | records room (warded) | archive key from Siobhan (§5.3) | boon: ward tip, `eh_player_warded` (today) |
| Quayle (cultist) | the organist's tide book: "Someone here keeps a different time" (to expose a rite, or to time it) | item `lodge_q_tide_book` | organ loft (warded) | loft key from the AV technician after the ops step (§5.3) | backfire A: tide +30, `eh_end_a` |
| Oduya (cultist) | the ringers' book from the belfry: "A collector wants the old ringers' signatures" (a sale, or the circle's roll) | item `lodge_q_ringers_book` | belfry (through the vestry) | the vestry's biometric (three prints) | backfire B: tide +30, `eh_end_b` |

No quest needs another quest's boon. Oduya's laptop tip (`lodge_oduya_laptop_tip`, erb:4273) is dropped. The old favour
items `lodge_fav_cane`, `_cable`, `_umbrella`, `_notebook` retire.

### 1.3 The information quest
Menon's answer names no one: the booking server's IT account still has its default sign-in. The ops session grants only
the neutral, non-cell intel fact `lodge_ops_default_signin`; **it grants no board cell** (T1 must not add an `ops` route
to `lodge_menon_have_1`, §5.7). The hub line "I found out how they got in." shows once that fact is held (`readyFact`).
The server refuses the hand-over unless `player_state['opsUsed']` holds **`lodge_booking_srv.booking.default_creds`**
(T1's finding id, written only by `use_technique!`), through the favour key `needsOps` (E-NF). His quest ships with T1's
ops chain; there is no stand-in.

### 1.4 The consequence
**Server order** (`do_deduction_favour!`, dc:489, already in this order): refusals first (§8.2), then `earn_cells!` of
every cell of that suspect (dc:520), the record and `deduction_favour_<s>`, then one action list run in order:
`remove_item` (dc:525), `reward` (dc:526), and `onBackfire` for a guilty asker (dc:527).
- **Cultist backfire** (lodge `onBackfire`):
  `[{ "type": "doom_add", "source": "fed_favour", "condition": "globalVars.deduction_closed !== true" },
  { "type": "set_global", "key": "eh_end_a", "value": true }]` (Oduya: `eh_end_b`). `doom_add` in a deduction list runs
  on the server (dc:618). New source beside `vouched` (erb:5207):
  `"fed_favour": { "amount": <%= cp_vouched %>, "reason": "You trusted one of the circle: the tide surges", "repeat": 2, "toast": true }`.
  **A hand-over to a cultist is a vouch in deed**, so it rises as a vouch does (`cp_vouched`, 30 with `cp_fed`, erb:66),
  not as a wrong name (27): the player chose to trust them. Below, `eh_end_a/b` still raise the robed figure (50 HP / 4)
  and count in M.
- **Cultist reward:** `[]`. A cultist gives nothing back.
- **Innocent boon:** the `reward` list (§1.2). No tide change.
- **Mistake count** unchanged: M = V + `eh_end_a` + `eh_end_b` (erb:59); LOST at M >= 5.
- **Tide numbers** (start 23, erb:7; drift to 35, erb:5202; marks 50 / 70 / 100, erb:5215-5225): one backfire takes a
  drifted tide from 35 to 65 (past the wave); two take it to 95 (past the eye). The highest the tide can stand before any
  call is 38 (drift 35 plus Kwame's +3), so backfires alone stop at 98 and never reach the skull; two backfires and one
  wrong name do (122), as three wrong names do today. `right_clear` (-3) still draws it back.

**Scoring: tide only, no points.** The quest tasks are `optional: true`, `scored: false` in the existing aim
`lodge_members_night` (E-A1, `task_unscored?`, game:7865), so helping nobody, or only innocents, with every call right
scores 100 as today, **and so does helping a cultist and then naming her right**. Reasons: (1) a backfire already costs
on three axes (two tide marks at most, a mistake towards LOST, a tougher fight below); (2) a points cost would make
"never help" the dominant play and empty the mechanic; (3) points stay the reward for right calls; (4) the owner's words
name "the doom/tide increase". So a 100 with backfires does not read as flawless, the debrief's score line names them:
"Favours done for the circle: 1" (a new `debrief.strings.circleFavours`, shown only when non-zero). Owner question 2.

### 1.5 Two favours a night (the cap)
New opt-in case key **`favourLimit`** (lodge: 2), E-NF. The server counts completions in `rec['favours']` and writes
`deduction_favour_count`. A hand-over at the cap is refused (`422 limit`) **before** any reveal; the favour route runs
under `with_game_lock` (gc:121), so two concurrent hand-overs cannot both pass. The completion that reaches the cap closes
every other quest (§1.6). The reminder and the last-favour line say so in advance; the board shows "Favours left: 2" (§4).

### 1.6 Closing quests
One server-written global per suspect, **`deduction_quest_closed_<s>`**, set by: a call on that suspect
(`favourClosesOnVerdict: true`, in `record_deduction_verdict!`, dc:362), the cap (§1.5), and the case close
(`close_deduction_case!`, dc:415). **A retry does not clear it**: `retry_deduction_case!` (dc:454) deletes the verdicts
(dc:468) but leaves this global and `rec['questClosed']`, so a retry never reopens a quest; the retry prompt gains one
line, "Favours you didn't do tonight are gone." The server refuses a hand-over for a closed quest (`422 closed`). On
closing, the server skips that quest's task with `skip_task!(task, trusted: true)` (game:6077), since the task is
server-completed only (§8.1 E-QT). Why a call closes the quest: the lodge says each call's truth at once
(`verdictBeat`), so an open quest after a call would be a risk-free boon.

## 2. Is it too easy? Numbers, and the rules that keep it fair

**Method.** `DeductionEval.evaluate_all` on the rendered lodge (17 cells, 5 suspects, 2 cultists, `guiltyCount` not
shown), with hand-built held sets for each layout; scripts `/data/tmp/scratch/pq_rev3/sim_rev4.rb` (layouts, DL-Q3 and
DL-Q4R) and `sim_rev4_subsets.rb` (every help set), run with `/usr/bin/ruby`. **Undecided** = the engine's status is
neither guilty nor clear (by profile or by counting the supply pips). A helped suspect is decided by the reveal; the
question is what else falls. The ten neutral cells (wants, traces) are left out: no rule names them; PQ-V re-runs with
them present at D0 to confirm.

**The opening is everything reachable without an earned key or gate, including every code whose source is readable
there.** Today's lodge has three such codes the earlier walk missed: Oduya's phone (PIN 0906, erb:1875) and Hargreaves's
phone (PIN 1403, erb:2414) from the Tidings post dates on the library's Catalogue PC (erb:2303; "Twenty years of Oduya
Books today!", 9 June, erb:3695; "Biscuit is three today!!", 14 March, erb:3708), and Menon's AV laptop ("Brinesong")
from a start-inventory keylogger on the hall dock (`captureProof`, erb:1059). **Today, the plain opening plus those three
decides all five suspects, without the pick and without any quest.**

**Rev 4 opening (after §5.2; pick = plain): 10 cells, decides nobody.** Every help set (the full table is the
`sim_rev4_subsets.rb` output):
| Helped | Undecided among the rest |
|---|---|
| one (5 cases) | 4 of 4 (Menon, Oduya, Hargreaves); 3 of 4 (Quayle: Wrona clears by count; Wrona: Quayle falls by count) |
| two innocents (3 cases) | 3 of 3 (Menon+Hargreaves), 2 of 3 (Menon+Wrona, Wrona+Hargreaves) |
| one innocent and one cultist (6 cases) | 2 of 3 or 3 of 3 |
| both cultists | 2 of 3 |
| three (beyond the cap, 10 cases) | 8 cases leave fewer than 2 of 2 undecided, and 2 settle the whole case: this is why the cap is 2 |

Mixed with other findings (k helps, m other unknown cells found, all states): k = 1, m = 2: full collapse 4.6%;
k = 2, m = 2: 39.1%. Helping speeds the end game but never replaces it.

**No free quest at readiness (measured).** Each quest's suspect is undecided at the moment its hand-over first becomes
possible (S_q below), so every completion is a real gamble the first time:
| Quest | S_q = opening plus | Decided there |
|---|---|---|
| Wrona | the cloakroom (nothing) | nobody |
| Menon | the AV room and the ops step (neutral fact only) | nobody |
| Quayle | the AV room, the ops step, the organ loft | Oduya, Hargreaves |
| Hargreaves | the office (Siobhan and her PC; door log, mail) and the records room | Quayle, Menon, Oduya, Wrona |
| Oduya | the vestry and the belfry | Quayle, Wrona, Hargreaves |

Hargreaves is the last open suspect at her own readiness: by then the player has worked hard, and the case says "she
may be tidemarked" (her at-vestry cell is in the opening and her have cell is unknown) until her row is revealed or the
loft is read. **The full map with no quest decides all five**, so the case never needs a quest.

### 2.1 The lints (PQ-V)
- **The opening (shared by DL-Q3, DL-Q4R, DL8 favour routes and DL46).** Today's walk opens a code lock only when its code
  is in loose item text or a free NPC line (`code_given?`, val:2401). It learns two more sources:
  1. **`codeFrom`** on a lock: an OSINT post id (`"codeFrom": { "osint": "lodge_tid_a" }`). The validator checks that the
     post exists and that its site is readable from a room in the walk; the lock then opens in that walk. New check
     **DL-Q6** (warning): a PIN lock whose code appears as a date in an OSINT post (`9 June` -> `0906`, either order) and
     has no `codeFrom` is flagged, so an unmarked birthday PIN is caught.
  2. **`captureProof`**: a password-locked object opens in the walk when one of its `captureProof` entries names a planted
     device in the start inventory (or the walk's held items) and a dock in a room of the walk.
- **DL-Q3 "no collapse by favours" (error).** For every set H of quest suspects with |H| <= `favourLimit` (every subset,
  innocent or not; with no `favourLimit`, up to the number of quests), held = the opening's facts plus every deduction
  cell of H. The hand-over's boon facts are not cells and add nothing. At least 2 of the suspects outside H must be
  undecided (at least 3 when |H| = 1). The lodge passes all 15.
- **DL-Q4R "no free quest at readiness" (error).** For each quest q, S_q = the opening plus every cell reachable through
  what q's hand-over strictly needs: the room of q's item and its containers (and the rooms on the way, when locked);
  for each key on that path, its giver's room and the gate's object or room (`giveRequires`), opened; and `needsOps`'s
  grants. q's suspect must be undecided in S_q. "Reachable in a room" covers loose objects, containers in the room and
  npc or trigger routes whose place is that room. Replaces rev 3's DL-Q4 and DL-Q5 (it includes the opening case and
  catches count effects of other suspects' cells).
- **DL8 and DL46 learn favour routes.** A favour is open in a walk when its item is reachable (or `needsOps` met) and it is
  offered there; its suspect's cells join the held set. At most `favourLimit` favour rows are combined at once, every
  subset; the suspects in the subset are exempt (that decision is the paid gamble), anyone else it decides counts.
- **DL-Q1 (error):** no quest's item, key or `needsOps` comes only from another quest's boon.
- **DL-Q2 (error):** a quest item, an item named by any `giveRequires` and the `requires` of a `pickable: false` lock may
  not sit behind a PIN, password or combination lock (codes leak; keys and server steps don't).
- **Fixtures (pass and fail each):** an OSINT-dated PIN phone holding a deciding cell fails DL-Q3 (with `codeFrom`) and
  warns DL-Q6 (without); a keylogged laptop holding a deciding cell fails DL-Q3; a records-room-style count decision of
  the asker fails DL-Q4R; an ops grant that decides the asker fails DL-Q4R; a three-row favour subset is never walked
  when `favourLimit` is 2.

## 3. What replaces what (migration)
| Today | Becomes |
|---|---|
| `favourGrants: "reward"` (erb:4680) | **removed** from the lodge (engine default: the hand-over reveals the row). The engine key stays |
| `favours.<s>` (erb:4681) | kept as the quest record (route, `deduction_favour_<s>`, `doFavour`, bridges unchanged); player-facing word "quest" via `strings` |
| no `unlockFact` (lodge) | `unlockFact: lodge_<s>_wants` |
| `room`, `item` | new items and rooms per §1.2; Menon drops `item` and gains `needsOps`; each gains `task` (E-QT) |
| `reward` | innocents: the boon; cultists: `[]` |
| `onBackfire` | `doom_add fed_favour` then `eh_end_a/b` |
| `debriefLine` | rewritten for the new items |
| SC3 price (`sc3_pass_off`, `revoke_card`) | removed from both askers |
| Narrator warning in each ask, `lodge_favour_warned` | moves into each quest's reminder overlay; the global stays |
| (none) | `favourLimit: 2`, `favourClosesOnVerdict: true`, `npcs[].quest` on the five suspects, `codeFrom` on the two phones |

No save migration (no players; new games).

## 4. The board (ICON_BOARD_PLAN fit)
- **"How many clues you haven't uncovered":** already true (unfound cells show `?`; the link card's meter). Add the row's
  accessible name and Words caption "k of n found" (`rowFound`).
- **Two neutral columns** after a divider, icons only: **Wants** and **Traces**, one cell per suspect each (DL21 uniform).
  Neutral = named by no profile rule, derived (`D.neutralSlots`). They count in "k of n" and the link meter but not in the
  `row-full` frame or the count tip (ICON_BOARD §1.9).
- **Quest badge** on the Wants tile, repeating the head marker (words in the accessible name, never colour alone):
  offered "!", accepted grey "?", ready gold "?", given ribbon, closed grey seal (tooltip `questClosedCalled`, or
  `questClosedLimit` "Closed: two favours done tonight"). Read from `questState` (§7.1), so board and world agree.
- **"Favours left: n"** chip in the board header, from `favourLimit` and `deduction_favour_count` (hidden without the key).
- **Reveal moment:** the hand-over's facts arrive as one batch; the row's find-and-link moment (ICON_BOARD §11) plays;
  E-RO waits for it before any consequence.
- Icons: five want and five trace icons and the badges, placeholders now, then the 48x48 stylised batch (owner decision 1).

## 5. The lodge: rooms, keys, cells (LODGE_REDRESS_PLAN rev 8 delta, kept here)

### 5.1 Warded locks
- **`pickable: false`** on a key lock (room or container), E-NP. The name is already in the schema and DL46 (merged from
  ded/vpk) and **does not clash** with the needs layer's `pickable`: that one is a runtime field of the needs world's own
  object records, computed from sprite state in `describe()` (`npc-needs.js:5708`: visible, active, not carried, not
  placed, not destroyed) and read at `:1011` and `:4354`; it never reads the scenario object's key. A JS regression test
  pins it: a scenario object with `pickable: false` on its lock is still a needs carry candidate when its sprite is.
- **E-NP is a hard prerequisite of every data change that adds the flag**: today the server ignores it (room lockpick,
  game:5329-5333; object lockpick, game:5457-5460; `has_lockpick_in_inventory?`, game:936), while DL46 already treats it
  as closed. PQ-D2/PQ-D3 cannot merge before PQ-E.
- **Organ loft:** key lock, `pickable: false`, `requires: lodge_loft_key`, `wardedMessage`. **Records room:** the same with
  `lodge_archive_key`. **Belfry:** reached only through the vestry (biometric). **Cloakroom:** unchanged.

### 5.2 Which cells and routes move
Measured on today's data: with only the start lockpick, the cloakroom and the five bags open, and the AV laptop opens by
the code card in Menon's bag (erb:1344); four cells then decide the case. With the phones' OSINT PINs and the hall
keylogger, the plain opening decides all five too (§2).

| Cell (clue) | Leaves | Keeps | Gains |
|---|---|---|---|
| `lodge_quayle_have_2` (drowned_sigil) | handbag (`lodge_item_10`, erb:2345) | vestry robing chest (biometric) | records room: the sigil pressed into her register notes (T3) |
| `lodge_oduya_have_1` (codex_leaf) | briefcase (`lodge_item_13`, erb:1854); **her phone's "Insurer: leaf 213" note** (`lodge_item_14`, erb:1888, route `t_lodge_14`) | the office mail | organ loft: the leaf in the organ's music satchel, her bookshop's stamp on it (T2) |
| `lodge_oduya_where` (in_hall) | none | her phone's selfie (`t_lodge_08`; the PIN stays, with `codeFrom: lodge_tid_a`); the door log | none |
| `lodge_menon_have_1` (spare_keys) | bag (`lodge_item_06`, erb:1332); **the AV laptop's key-loan log** (`lodge_item_07`, erb:1255, route `t_lodge_07`) | none | office: the AV key-loan book on Siobhan's desk (D0), which moves to the records room at T3 |
| `lodge_menon_where` (in_hall) | none | AV laptop recording (`t_lodge_17`; the laptop stays a keylogger or booking-sheet step); the door log | none |
| (code card) "AV laptop: Brinesong" (`lodge_item_19`, erb:1340) | Menon's bag | the booking sheet (office, erb:2700) and the hall keylogger | none |
| `lodge_wrona_where` (on_terrace) | the barman's line | the door log (`t_lodge_04`, office) | none. T1's CCTV wall shows the terrace camera **fogged out** at 21:13 (no figure, no route); its hooded figure at the sea-steps door at 21:22 stays (lore). Measured: a CCTV route to this cell makes Quayle decided at her readiness (by counting where-cells) |
| `lodge_wrona_have_1` (wave_tattoo) | Wrona's own line, the foyer notice board (erb:676) | none | the ringers' team photo, sleeves rolled: vestry (D0), moving up to the belfry (T2). Not in the records room |
| `lodge_hargreaves_have_1` (codex_leaf) | her own line, Oduya's line, the tote (`lodge_item_15`, erb:2393); **her phone's photographed leaf** (`lodge_item_16`, erb:2427, route `t_lodge_16`) | none until T2 | organ loft: her pencilled transcription of a leaf (T2) |
| `lodge_hargreaves_where` (at_vestry) | none | the steward; her phone's "creepy door" photo (`t_lodge_18`; the PIN stays, `codeFrom: lodge_tid_b`) | none |

The phones and the Tidings OSINT beat stay: they now give where-cells only. The bags keep only duplicates of opening cells
and lore, so the pick still has work and decides nothing new. Lines change in PQ-T: the barman no longer places Wrona,
Wrona no longer shows his tattoo in the bar, Hargreaves and Oduya no longer volunteer her leaf. Quayle's tattoo stays
visible: with her at-vestry cell from the door log she reads as tidemarked, a strong lead and a real temptation.

**No suspect's deciding cell shares a room with their own quest item:** the loft holds Quayle's item with Oduya's and
Hargreaves's cells; the records room Hargreaves's item with Quayle's sigil and Menon's key-loan book; the belfry Oduya's
item with Wrona's photo.

### 5.3 Key chains (each key one real step, checked on the server)
An NPC give today checks only that the NPC was met (npc branch, gc:4137; `find_accessible_item`, gc:4287). New opt-in key
**E-GH**: an `itemsHeld` entry's `giveRequires`, one of `{ "serverGlobal": <name> }` (a server-written global, the DL33
list), `{ "ops": <finding id> }` or `{ "unlocked": <object or room id> }` (`object_unlocked?`, game:739; `room_unlocked?`,
game:161). **No `fact` kind**: an npc-route cell is claimable once the NPC is met (`deduction_claim_ok?`, dc:1073, `when
'npc'`, dc:1086), so a fact gate would mean only "met".

| Key | Holder | Real step | Gate | Ships with |
|---|---|---|---|---|
| `lodge_loft_key` | AV technician `ded_l_av_tech` (T1, `koImmune`) | scan, test, confirm and use the booking server's default sign-in; she then says the loft key was signed out to the AV set-up and never went back | `{ "ops": "lodge_booking_srv.booking.default_creds" }` | the organ loft (T2) |
| `lodge_archive_key` | Siobhan Doyle `ded_l_secretary` (office, already `koImmune`, erb:2513) | see below | `{ "unlocked": "lodge_siobhan_pc" }` (erb:2616) | the records room (T3) |
| vestry (for the belfry) | - | the three prints | today's biometric | - |

**Siobhan's step.** Her PC holds the membership roll **and the archive sign-out log** (the PC's observation and a new
"Archive sign-outs" note in its contents: "Archive key: signed out 12 Oct (A. Pike), returned 14 Oct."). She hands the
archive key only to a name in that log, and she will not log anyone herself ("Members only, love, and you're not on my
roll"). So the player gets into her PC (the password on the sticky note in her unlocked drawer, erb:2694, or the
keylogger on her dock, erb:2547), signs themselves out the key, and asks again: "It says you're signed out for it. Fine."
The teaching beat is that a record anyone can write is not proof. She is never locked out, so the keylogger beat (it
captures her typing when she sits down) stays true. **Ink signal:** a top-level trigger on `item_unlocked` with
`where: { itemId: "lodge_siobhan_pc" }` sets `lodge_siobhan_pc_open` (declared false), so her hub sees the PC was opened
whether that happened before or after you first spoke to her; the server gate stays `unlockedObjects`. The archive key
does not depend on Hargreaves, so calling her first never strands the records room.

**The KO drop.** A knocked-out NPC drops its `itemsHeld`, and a room add from a defeated NPC is always allowed
(`npc_ko_drop_pending_ids`, game:2337; `npc_room_drop_allowed?`, game:2371). E-GH leaves an entry with an unmet
`giveRequires` out of the KO drop and refuses its room add while the gate is unmet; both holders are `koImmune` as well.

### 5.4 Room contents (story-neutral)
| Room | Quest item | Deciding cells (§5.2) | Traces (neutral, slot `trace`) | Lore kept |
|---|---|---|---|---|
| organ loft | Quayle's tide book | Oduya's leaf, Hargreaves's transcription | Menon: an AV patch lead labelled "R.M."; Hargreaves: pencilled verse numbers on the hymn board copy; Oduya: an Oduya Books bookmark in the hymnals | hymn board "TIDE 21.13" |
| belfry | Oduya's ringers' book (its Drowned Star page stays inside the closed book) | Wrona's team photo (from T2) | Wrona: pipe ash on the louvre ledge | wet rope only (the kelp goes) |
| records room | Hargreaves's provenance file ("Leaf 213 removed ..." inside it) | Quayle's sigil, Menon's key-loan book | Quayle: her spectacles case on the 1846 drowned-crews register | the registers |
| cloakroom | Wrona's tin | none | none | coat rail |

Rules, checked by PQ-T in each room: (1) a trace never shares a room with its own suspect's quest item; (2) at most one
sinister object is visible in a room with a trace, and none on the same object (loft: the 21.13 board; belfry: the wet
rope; records: the drowned registers); (3) a trace reads as a place or a habit, never a motive. Ten new fact ids.

### 5.5 V-PK and DL8 re-run (PQ-V, on `463ec573d9` or later)
- DL46 is merged (`val:2729` `PICK_BASELINE`, keyed by suspect set, verdict-only rows; `baseline_of`, val:2746, falls back
  to the plain walk). **Remove the eh_lodge row** (its own comment asks for this); the baseline becomes the plain walk.
- The plain walk does not open the cloakroom (Gwen's keys are not freely given), so the pick walk adds Wrona's favour
  route. `dl46` (val:2753) applies the favour exemption of §2.1 before its "beyond the baseline" test, or it errors on
  the exempt suspect.
- Expected after the moves (with the §2.1 code sources): plain opening decides none; pick opening decides none; pick
  opening plus Wrona's quest decides Wrona only (exempt). PQ-V pastes the measured sets and the DL-Q3/DL-Q4R results into
  the build log for D0, T2 and T3; if they differ from §2, the §5.2 table is fixed before the next tranche.

### 5.6 Tranches (each leaves a playable lodge)
- **T1** (ded/t1plan): the AV room and its ops chain (neutral grant only), the technician and Siobhan as holders with an
  empty give slot (T1's own Q1 (a), adopted here: each give ships with its door).
- **PQ-D0** (after T1 and PQ-E): every §5.2 move that needs no new room: the bag, phone and laptop items, the code card,
  the barman, Wrona's and Hargreaves's lines, the notice board; Wrona's photo in the vestry; Menon's key-loan book on
  Siobhan's desk; `codeFrom` on both phones. All five quests: Quayle's and Hargreaves's items in the cloakroom as
  stand-ins, Oduya's in the vestry (behind the biometric, as the belfry will be). The Wants column. **Hargreaves's leaf
  has no route until T2**, so at D0 she is decidable only by count; measured, the full D0 map still decides all five,
  and DL-Q3 (15 of 15) and DL-Q4R (all five undecided at readiness) pass.
- **T2:** organ loft (warded) and belfry; the loft key's give; tide book and ringers' book move; Oduya's and Hargreaves's
  loft cells; the photo moves up; four traces; the Traces column appears.
- **T3:** records room (warded); the archive key's give; provenance file moves; Quayle's sigil; the key-loan book moves
  from the office; Quayle's trace.
- `lock_key_diff.rb` gains exactly: two warded doors, two gated gives, the item moves and the route removals.

### 5.7 What T1 must use
- **P2** Menon's quest stays information: `t_lodge_27` grants only `lodge_ops_default_signin`. **No `ops` route on
  `lodge_menon_have_1`** (T1 §10 "a third route to Menon's spare keys" is withdrawn; it would decide Menon at his
  readiness).
- **P4** E-GH forms are `{ "ops" }`, `{ "serverGlobal" }` and `{ "unlocked" }`. There is no `{ "fact" }`.
- **P5** The archive key's holder is **Siobhan** with `giveRequires: { "unlocked": "lodge_siobhan_pc" }`, not the
  membership clerk on `{ "fact": "lodge_hargreaves_wants" }`. T1's clerk (`ded_l_staff_clerk` in T1 rev 1) holds no key;
  her give slot and conversation-win text go.
- **P6** Unchanged: the reveal covers every cell of the asker.
- **P8** The lock flag stays `pickable: false`; no clash (§5.1).
- **Ids:** the technician is `ded_l_av_tech` (the voice cast's id, `LODGE_VOICE_CAST.md:59`). T1 rev 1 names her
  `ded_l_staff_av`; whichever T1 builds, PQ-D uses the same id. The finding id is
  `lodge_booking_srv.booking.default_creds`.
- **CCTV wall:** the terrace still shows fog at 21:13 and grants no cell (§5.2).

## 6. SC3: the two-asker showcase
SC3 already reveals the row and backfires at once (no `favourGrants`), so it now matches the lodge's order.
- Wren (innocent) and Pike (guilty) keep `unlockFact` (their desk cells, written as wants); each gets a `quest` block,
  reminder on, a locked task each.
- **Price removed** from both (`sc3_pass_off`, `revoke_card sc3_it_card`); CP-3's planned Wren parity write is dropped.
- **Pike's reward becomes `[]`.** No softlock: the reception drawer (`sc3_master_lock`) also opens with the master key in
  the IT cupboard (`sc3_master_key`, sc3:975). Wren's reward keeps the drawer and her tip.
- Pike's `onBackfire` keeps `sc3_drop_away`, `sc3_developer_left` and the tamper. SC3 has no doom bar, so no tide.
- No `favourLimit` (two askers). HaX's three `sc3_pass_off` mappings are edited in place (condition `false` plus a
  `_why`), then `tools/check_mapping_index_drift.rb`. DL-Q3/DL-Q4R run on SC3 too.

## 7. Quest givers: a reusable engine feature (E-QG)

### 7.1 Data: `npcs[].quest`
```
"quest": { "id": "q_quayle", "task": "lodge_q_quayle",                 // a task, status "locked", type "manual"
  "offerWhen": "true", "doneWhen": "<cond>", "closedWhen": "<cond>",        // global conditions (the shared grammar)
  "readyItem": "lodge_q_tide_book",                                        // or "readyFact": "<intel fact id>"
  "marker": true,
  "reminder": { "show": true, "title": "A favour", "text": "Only help Prof. Quayle if you trust her. ..." } }
```
The quest task is `"type": "manual"`, `optional: true`, `scored: false`: a type with no type-specific client completion
path (not `collect_items`, whose progress path is `update_task_progress!`, game:6129; not `submit_flags`, game:7563).
`questState(quest, globals, inventory)` (pure, `systems/quest-givers.js`), first that holds: `done` (`doneWhen`),
`closed` (`closedWhen`), `ready` (accepted and `readyItem` held or `readyFact` known), `active` (accepted), `offer`
(`offerWhen`), else `none`. Accepted = `quest_accepted_<id>` (declared false). Display only. Lodge: `doneWhen`
`globalVars.deduction_favour_<s> === true`; `closedWhen` `globalVars.deduction_quest_closed_<s> === true`.

### 7.2 The head marker
Three 16x16 pixel PNGs ("!" gold, "?" grey, "?" gold; placeholders until the icon batch), drawn at native size, 1 px bob
on `offer`/`ready` (none under reduced motion); anchored by `npcIconAnchor` (`systems/npc-office-visuals.js:241`); one
stack above the head (action icon, then talk icon, then marker); the talk icon keeps its fixed `ICON_OFFSET`
(`npc-talk-icons.js:17`) on every NPC without a visible marker (regression test); hidden under a bark (`speechCovers`,
`npc-action-icons.js:349`), in other rooms and dark rooms (`iconShown`, `roomIsDark`, `npc-office-visuals.js:174-186`);
depth `overlayDepth(sprite.depth + 1)` (`utils/constants.js:19`), never the action icon's fixed 5000
(`npc-action-icons.js:400`); `questMarkers: false` hides all. `installQuestMarkers(scene)` beside
`installNpcActionIcons` (`npc-action-icons.js:650`).

### 7.3 Offer, accept, decline (ink)
`#accept_quest:<id>` and `#decline_quest:<id>` in `chat-helpers.js` beside `unlock_task` (`:560`), dispatched through
`window.questGivers` (no new static import; absent, the tags log and do nothing). Accept sets `quest_accepted_<id>`,
unlocks the task (the `#unlock_task` path) and queues the reminder; idempotent. Decline records nothing. **Forged unlocks
are harmless:** `POST /objectives/unlock` is ungated (gc:2434; `unlock_objective!`, game:6285) and only moves a task to
active; completing or skipping a quest task is server-only (E-QT), and the marker reads `quest_accepted_<id>`.

### 7.4 The reminder overlay
`ui/quest-reminder.js`: a gameplay card, not speech. Pixel rules (square, 2 px border, `--se-font-pixel` at a whole-pixel
size, the "!" icon at native size), `role="dialog"`, `aria-modal="false"`, labelled by the title, fits 360 px with 16 px
gutters. **One close control:** the house X in the corner, plus Escape; focus goes to the X and returns after. Shown after
the chat closes (`minigame_ended`), held during combat, forced minigames and open dialog layers (`dialogLayerOpen`,
`ui/hud-lanes.js:118`). Shown-once is `quest_reminded_<id>`, set when it is **shown**. **On load**, every quest with
`quest_accepted_<id>` true and `quest_reminded_<id>` false is queued again.

### 7.5 Schema and validator (`scripts/validate_social/quests.rb`)
Errors: **QG1** `quest.id` unique, `^[a-z0-9_]+$`; **QG2** `task` exists, starts `locked`, is `type: "manual"`;
`quest_accepted_<id>` and `quest_reminded_<id>` declared; **QG3** conditions parse in the shared grammar; `readyItem`
names an item, `readyFact` an intel fact; **QG4** the NPC's ink has `#accept_quest:<id>` and `#decline_quest:<id>` as
sibling choices, both reachable; **QG5** no accept tag names another NPC's quest; **QG6** `reminder.text` 1-200 characters,
no markup, `title` at most 40; **QG8** each `giveRequires` names a server-written global, a declared ops finding or an
existing object/room id; **QG9** a quest on a case suspect has `task` equal to `favours.<s>.task`; **QG10** a `codeFrom`
names an existing OSINT post whose text or date yields the lock's code. Warning: **QG7** the task is also unlocked by
something else, or the NPC can turn hostile while the quest can be open (a hostile switch whose condition does not imply
`closedWhen`; the lodge suspects turn hostile only below, after the close). Schema: `npcs[].quest`, `questMarkers`,
`favourLimit`, `favourClosesOnVerdict`, `favours.<s>.needsOps`, `.task`, `itemsHeld[].giveRequires`, `codeFrom`,
`wardedMessage` (`pickable` is already there).

## 8. Engine, enforcement, tests, proofs, packets

### 8.1 Engine (all opt-in; absent means today)
- **E-NP** `pickable: false`: `validate_unlock` refuses `lockpick` for it, rooms (game:5329) and objects (game:5457);
  `unlock-system.js` offers no pick and shows `wardedMessage`. Hard prerequisite of PQ-D2/PQ-D3.
- **E-NF** in `do_deduction_favour!`: `needsOps` (`422 not ready`); `favourLimit` (`422 limit`;
  `deduction_favour_count`); `favourClosesOnVerdict` and the closing rules of §1.6 (`422 closed`), kept through a retry.
  All refusals come **before** `earn_cells!` (dc:520). New server globals join `deduction_global_names_in` (dc:325).
  `PUBLIC_FAVOUR_KEYS` (dc:28) gains `needsOps` and `task`; `PUBLIC_KEYS` (dc:25) gains `favourLimit`.
- **E-QT** (small): `favours.<s>.task` joins `deduction_task_ids_in` (dc:338), so the quest task is server-completed only
  (`completed_only_task_ids_in`, game:440; guards in `complete_task!`, game:5949, and `skip_task!`, game:6093).
  `do_deduction_favour!` completes it with `trusted: true` after the reveal (`complete_task!` does not check status); the
  closing rules skip it with `trusted: true`.
- **E-GH** `itemsHeld[].giveRequires` (§5.3) in the npc branch (gc:4137), on the held entry itself; the KO drop and its room
  add honour it (game:2337, game:2371).
- **E-RO, the reveal before the consequence (client).** Today `request()` (rt:260-269) applies `serverGlobals` and `doom`
  through `stateSync.applyServerWrites` (rt:263-265; ss:372, whose doom line calls `doomBar.applyAnswer`, ss:427-429,
  db:233) the moment the answer lands, before `doFavour` (rt:1371) grants the facts (`grantFavourFacts`, rt:1355). The
  backfire's tide rise is server-run with no client effect (dc:618) and `eh_end_a/b` ride `serverGlobals`, so the gauge
  and its toast would show before the row fills. The change:
  1. `request(route, body, { holdWrites })` and `queued(route, body, opts)` (rt:841): with `holdWrites` the answer is
     returned with its `clientTs` and **nothing** is applied.
  2. A hold on the doom bar: `doomBar.hold(token)` / `doomBar.release(token)` (db). While any hold is open,
     `applyAnswer` queues `(answer, clientTs)` instead of applying it; `release` replays the queue in order (the bar
     already orders by the record's `rev`). A hold auto-releases after 3 s. This catches a drift tick or any other answer
     that lands in the window carrying the risen level.
  3. `doFavour`: `doomBar.hold('favour:<s>')`, then `queued('favour', ..., { holdWrites: true })`; `grantFavourFacts`;
     wait for the row's link card (ICON_BOARD §11.3; a new dispatcher event `deduction_link_shown { suspect }` that the link
     card emits when it has shown) or 1.5 s; then
     `doomBar.release(...)`, then `stateSync.applyServerWrites(answer, clientTs)`, then `runEffects(answer.effects)`. On a
     request error the hold is released at once.
- **E-QG** quest givers (§7). **Client board:** `D.neutralSlots`, badges, `rowFound`, the favours-left chip, row-full
  exclusion, `circleFavours` in the debrief (`deduction-model.js`, `deduction-icon-view.js`, `deduction-view.js`,
  `deduction-strings.js`).
- **Withdrawn:** E-BD and the lodge's `favourGrants: "reward"`; `needsFact`; E-GH's `fact` kind.

### 8.2 Server-side enforcement (what a tampered client cannot do)
A completion exists only as `rec['favours']` plus `deduction_favour_<s>`, written under `with_game_lock` after these
checks, in order: case open, offered (`unlockFact` earned), quest not closed, under the cap, `needsOps`, item held. The
reveal and the backfire come only from the server (`deduction_truth`). Quest tasks complete and skip only on the server.
Warded locks refuse a forged `lockpick` (E-NP). Both warded keys come only through `giveRequires`, and not through a KO.

### 8.3 Tests
- **Rails** (under the tests lock): E-NP (pick refused on `pickable: false`, room and object; key accepted); E-NF
  (`needsOps` with a decoy host's finding refused; the cap refuses the third hand-over before any cell is earned; a call
  closes the quest; after a retry it stays closed); **order**: one hand-over's answer has the facts, then effects with
  `remove_item`, reward, and for a guilty asker a tide record risen by 30 and `eh_end_a` in `serverGlobals`; nothing for
  an innocent; a replayed hand-over returns the same answer and no second rise; E-QT (a forged complete or skip of a quest
  task is refused; the hand-over completes it; a close skips it); E-GH (each kind refused before, accepted after; a KO'd
  holder drops nothing gated; a same-id copy does not bypass); **scoring**: help nobody, only innocents, or one cultist
  then name her right, every call right: 100 each, and the debrief's `circleFavours` line shows 1 in the last case;
  `lodge_members_night` completes with quest tasks in any state.
- **Validator:** DL-Q1, DL-Q2, DL-Q3, DL-Q4R, DL-Q6 and QG1-QG10 fixture pairs (§2.1); the two new walk sources (`codeFrom`,
  `captureProof`); DL8/DL46 favour routes with the exemption and the subset cap; `freely_given` ignores gated gives; DL46 on
  the lodge with its row removed.
- **Sim** (`test/js/lodge-tide-sim.test.mjs`): `fed_favour` counted as a tide-bearing mistake; every (w, m, a, b) with
  a + b <= 2 gives the same fed rows as before; backfires alone never reach the skull (38 + 60 < 100).
- **JS:** E-RO order, with a fake transport, a fake doom bar and a fake link card: for a guilty answer the calls run
  fact toast, link card, doom `applyAnswer`, tide toast, `eh_end` write, effects, never another order; a drift-tick
  answer arriving during the hold is applied after the release, not before; the 3 s auto-release; an errored request
  releases at once; an innocent answer still waits for the link card before its boon. Also neutral slots, badges with no
  truth input, `rowFound`, the favours-left chip, `questState` for every state, marker stacking and depth, the tags, the
  overlay (one close control, reload re-queue), `wardedMessage`, the needs-world `pickable` regression (§5.1).
- **Ink:** inkcheck over every quest path, both readings, accept and decline at every offer, the give choice only after
  accept, the last-favour line, Siobhan's hub on `lodge_siobhan_pc_open` (opened before and after first talk); ask parity
  per `<s>_quest_ask`; dialoguelint, loopcheck, npc-dialog-review.

### 8.4 Live proofs (Haiku, one game at a time)
L-Q1 Wrona: "!" at start; decline keeps it; accept shows "?", the task, and the reminder after the chat; gold "?" with the
tin; give: his row fills, then (after the link card) the sea-door boon; no tide. L-Q2 Quayle: give: her row fills and the
link card plays **before** the gauge moves and the tide toast shows (screen recording, frame order checked), then the
figure below. L-Q3 Menon refused before the ops step (forged POST 422), given after. L-Q4 warded doors: pick refused with
`wardedMessage`, forged `lockpick` refused, key opens; loft key after the ops chain; archive key after Siobhan's PC is
opened and the sign-out logged (forged `/inventory` add before either gate: 422). L-Q5 the cap: two hand-overs, the other
quests close, a forged third is 422. L-Q6 a call closes that quest; after a retry it is still closed. L-Q7 board at
desktop and 360 px. L-Q8 SC3: no price anywhere; Pike's give reveals him and backfires.

### 8.5 Build packets (no two edit one file at once)
| Packet | Model | Owns | Depends |
|---|---|---|---|
| PQ-T text | opus55 | `handovers/PQ-T_lines.md`: wants, offers, give prompts, last-favour line, reminders, boons, cause lines, debriefs, `circleFavours`, Siobhan's sign-out exchange and PC note, the technician's give, the §5.2 line removals and new object texts (photo, key-loan book, fogged CCTV still), ten clue labels, `wardedMessage`s, `questClosed*`, retry line; the §5.4 story-neutral read | none |
| PQ-E engine | Sonnet | `game.rb` (E-NP, KO part of E-GH), `games_controller.rb` npc branch (E-GH), `dc` (E-NF, E-QT), `unlock-system.js`, `scripts/scenario-schema.json`, Rails tests | E-A1 on the engine branch |
| PQ-Q quest givers | Sonnet | `systems/quest-givers.js`, `ui/quest-reminder.js`, `chat-helpers.js` tags, `npc-talk-icons.js` stack hook, marker placeholders, `quests.rb`, `scenarios/test_quest_givers/`, §7 tests and proof | PQ-E schema |
| PQ-V validator | Sonnet | `val` (walk sources, DL-Q1 to DL-Q6, favour routes, the eh_lodge `PICK_BASELINE` row, gated gives), fixtures, known-keys tests; the §5.5 measured sets | PQ-E schema |
| PQ-B board and pacing | Sonnet | `deduction-model.js`, `deduction-icon-view.js`, `deduction-view.js`, `deduction-strings.js`, `rt` (E-RO), `db` (hold/release), placeholder icons, JS tests | PQ-Q `questState` |
| PQ-D0 lodge data | Sonnet | `erb` (quests, tasks, `favourLimit`, `favourClosesOnVerdict`, favours per §3, `fed_favour`, `codeFrom`, `lodge_siobhan_pc_open` trigger, §5.2 D0 moves), suspect, barman and Siobhan inks, `ded_l_foes.ink` cause lines, `.json`, sim edits; DL-Q3/DL-Q4R results in the build log | PQ-T, PQ-E, PQ-V, T1, CP-D |
| PQ-D2 / PQ-D3 | Sonnet | `erb` rooms, items, cells, traces, the two gives, with redress T2 / T3; DL-Q3/DL-Q4R results | T2 / T3, PQ-E (E-NP) |
| PQ-3 SC3 | Sonnet | `sc3`, SC3 inks and bridges | PQ-T |
| PQ-DOC | opus55 | redress plan rev 8 header line; CULT_PENALTY §2/§5/§6 notes; the T1 dependency answers (§5.7) into T1 | review rounds |
| PQ-L live | Haiku | scratch logs | all |
Then a TTS top-up for new lines and a dungeon graph refresh.

## 9. Owner questions (each with a recommendation)
1. **Cap completions at two per game?** (a) Yes, `favourLimit: 2`; (b) no cap. **Recommend (a):** any two helps leave at
   least 2 of the other 3 undecided, but three helps leave fewer than 2 of 2 in 8 of 10 sets.
2. **Does a backfire cost points?** (a) Tide only (+30, as a vouch; a mistake towards LOST; a figure below), with the
   debrief naming favours done for the circle; (b) also a points deduction. **Recommend (a):** it already costs three
   ways, and a points cost would make "never help" the best play.
3. **Does a call close that suspect's quest, for good (through a retry)?** (a) Yes; (b) only a guilty call closes it.
   **Recommend (a):** the lodge shows each call's truth, so an open quest after a call is a free boon.
4. **Rebalance the lodge's opening evidence (§5.2)?** The sigil, both leaves and Menon's spare keys leave the bags, phones
   and laptop; Wrona's whereabouts and tattoo and Hargreaves's leaf leave the opening; the phones and their OSINT PINs stay
   with where-clues only. (a) Yes; (b) keep today's evidence. **Recommend (a):** today the opening (OSINT PINs and the
   hall keylogger) or the start lockpick alone decides all five, and two quests were always free boons.
5. **The archive key from Siobhan once you've logged yourself in her sign-out record (her PC)?** (a) Yes (server-checked,
   no softlock, two routes: the sticky note or the keylogger, and a "records anyone can write aren't proof" beat); (b) the
   membership clerk on a dialogue win (client-only, so a tampered client could take the key). **Recommend (a).**
6. **Two new board columns, Wants and Traces?** (a) Yes, counted in "k of n found", not in the full-row check; (b) traces
   in Has and wants only as a badge. **Recommend (a).**
