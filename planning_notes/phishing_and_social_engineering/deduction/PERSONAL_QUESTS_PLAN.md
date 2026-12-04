# Personal Quests plan (owner batch 0312d items 1 and 2), rev 5

**Plan only, final revision.** Rev 5 (4 Dec 2026; rev 1 `de1b9cce0c`, rev 2 `9fd985dd57`, rev 3 `a1c0e073cc`, rev 4
`b68b3c48e6`). Nothing here is applied.

**Cites are pinned to build/deduction `fc2be05939`** (HEAD when this revision was written), checked there with
`git show fc2be05939:<path>`, never against the working tree (which holds other agents' room-dressing WIP). Every cited file
except `rt` is byte-identical at `463ec573d9`. Abbreviations: `dc` = `app/models/break_escape/deduction_case.rb`, `game` =
`app/models/break_escape/game.rb`, `gc` = `app/controllers/break_escape/games_controller.rb`, `erb` =
`scenarios/eh_lodge/scenario.json.erb`, `sc3` = `scenarios/showcase_deduction_favours/scenario.json.erb`, `val` =
`scripts/validate_social/deduction.rb`, `cm` = `lib/break_escape/capture_model.rb`, `fm` =
`app/models/break_escape/found_mail.rb`, `rt` = `public/break_escape/js/systems/deduction-runtime.js`, `ss` =
`public/break_escape/js/state-sync.js`, `db` = `public/break_escape/js/systems/doom-bar.js`, `T1` =
`missions/LODGE_T1_PLAN.md` rev 2 (ded/t1plan `138c611a2b`). Each cite names its method or key too.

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

**What changed in rev 5** (one line each; the body is self-contained):
- Oduya's insurer cover note grants nothing and her leaf has no mail route (§5.2); the opening rule covers found mailboxes.
- The opening is now a written rule with a start-kit table (§2.1); the vestry and the office are named real steps, and a
  second layout, opening + vestry + office, is measured and linted as a warning (§2, §2.2).
- The robing chest's sigil goes at T2 and Wrona's team photo moves to the organ loft, not the belfry, so the vestry step
  decides Quayle alone (§5.2, §5.6).
- E-RO is reordered around the in-chat hand-over: chat close, then link card, then the writes inside the bar hold, then the
  release in `rev` order (§8.1); with tests (§8.3).
- The honest collapse figure is stated (§2); `captureProof` links by password and counts raffle cards (§2.2); the existing
  validator favour branch is reworked (§2.2); DL-Q2 reworded; Siobhan's sign-out is a player action with a `once` trigger
  (§5.3); the notice board keeps the alarm firm (§5.2); `holdWrites` is defined against the case view (§8.1); the debrief
  line reads "Cultists you helped: N".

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
| Favour refreshed by winning a conversation | Nothing refreshes. Signing yourself out the archive key in Siobhan's log earns it (§5.3) |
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
6. **Hand-over** (`#deduction_favour`, server, inside the asker's chat). The facts arrive at once (one batch toast) and the
   item leaves your hands. Everything else waits for the chat to close: then the row's link card plays, and only after it
   (or 1.5 s after the chat closed) the consequence lands: the tide gauge and its toasts, the figure below, the boon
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
the neutral, non-cell intel fact `lodge_ops_default_signin`; **it grants no board cell** (T1 adds no `ops` route to
`lodge_menon_have_1`, §5.7). The hub line "I found out how they got in." shows once that fact is held (`readyFact`).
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
  on the server (`apply_doom_source!(…, server: true)`, dc:618-620). New source beside `vouched` (erb:5207):
  `"fed_favour": { "amount": <%= cp_vouched %>, "reason": "You trusted one of the circle: the tide surges", "repeat": 2, "toast": true }`.
  **A hand-over to a cultist is a vouch in deed**, so it rises as a vouch does (`cp_vouched`, 30 with `cp_fed`, erb:66),
  not as a wrong name (27): the player chose to trust them. Below, `eh_end_a/b` still raise the robed figure (50 HP / 4)
  and count in M.
- **Cultist reward:** `[]`. A cultist gives nothing back.
- **Innocent boon:** the `reward` list (§1.2). No tide change.
- **Mistake count** unchanged: M = V + `eh_end_a` + `eh_end_b` (erb:59); LOST at M >= 5.
- **Tide numbers** (start 23, erb:7; drift to 35, erb:5202; marks 50 / 70 / 100, erb:5215-5225): one backfire takes a
  drifted tide from 35 to 65 (past the wave); two take it to 95 (past the eye). The highest the tide can stand before any
  call is 38 (drift 35 plus Kwame's `word_out` +3), so backfires alone stop at 98 and never reach the skull; two backfires
  and one wrong name do (122), as three wrong names do today. Two backfires leave the player one wrong name from the
  skull: a sharp cliff, reachable only by spending both favours on the circle. `right_clear` (-3) still draws it back.

**Scoring: tide only, no points.** The quest tasks are `optional: true`, `scored: false` in the existing aim
`lodge_members_night` (E-A1, `task_unscored?`, game:7865), so helping nobody, or only innocents, with every call right
scores 100 as today, **and so does helping a cultist and then naming her right**. Reasons: (1) a backfire already costs
on three axes (two tide marks at most, a mistake towards LOST, a tougher fight below); (2) a points cost would make
"never help" the dominant play and empty the mechanic; (3) points stay the reward for right calls; (4) the owner's words
name "the doom/tide increase". So that a 100 with backfires does not read as flawless, the debrief's score line names
them: **"Cultists you helped: 1"** (a new `debrief.strings.circleFavours`, "Cultists you helped: {n}", in the case's
verdict noun, shown only when non-zero). Owner question 2.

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

**Method.** `DeductionEval.evaluate_all` on the lodge erb rendered from `fc2be05939` (17 cells, 5 suspects, 2 cultists,
`guiltyCount` not shown). The sim **encodes the opening rule of §2.1 as a walk**: each place has a lock kind, the walk opens
a place when its parent is open and its lock is open under the rule (or its real step is named by the layout), and collects
the cells there after the §5.2 moves. Script: `/data/tmp/scratch/pq_rev5/sim_rev5.rb` (`/usr/bin/ruby`; no argument for the
layouts, `subsets` for the help sets and collapse figures, `regress` for the two rev 4 routes the rule now catches);
outputs beside it (`out_layouts.txt`, `out_subsets.txt`, `out_regress.txt`). **Undecided** = the engine's status is
neither guilty nor clear (by profile or by counting the supply pips). A helped suspect is decided by the reveal; the
question is what else falls. The ten neutral cells (wants, traces) are left out: no rule names them; PQ-V re-runs with
them present to confirm. The sim models the lodge without T1's rooms; T1 rev 2's own sim (`sim_t1r2.rb`, T1 §19) shows the
same decided sets with them (its secretariat and AV room hold no cell).

**Before §5.2 (today's data), the opening decides all five**, without the pick and without any quest: Oduya's and
Hargreaves's phones open by their Tidings post dates (PIN 0906, erb:1875; PIN 1403, erb:2414; "Twenty years of Oduya
Books today!", 9 June, erb:3695; "Biscuit is three today!!", 14 March, erb:3708), Menon's AV laptop by the keylogger or
his raffle card ("Brinesong", erb:1050-1065), and Oduya's mailbox by her phone's selfie (§2.1, row 9).

### 2.0 The numbers (final layout = T3)
| Layout (T3) | Cells | Decides | DL-Q3 |
|---|---|---|---|
| **the opening** (§2.1) | 10 | nobody | pass, 15 of 15 |
| opening + pick | 10 | nobody | pass, 15 of 15 |
| opening + vestry (prints) | 11 | Quayle | pass, 15 of 15 |
| opening + office (pretext call) | 12 | Quayle | pass, 15 of 15 |
| **opening + vestry + office** | 12 | **Quayle** | pass, 15 of 15 |
| full map, no quest | 17 | all five | - |

Quayle is decided by the vestry or the office **by design**: her wave tattoo is public (her own line, the barman) and the
reader log or the door log puts her at the vestry door, so she reads as tidemarked. That is the "strong lead" of §5.2,
earned by a real step, and it makes refusing her quest the right play, not a free boon.

**Help sets from the opening** (T3; D0 the same):
| Helped | Undecided among the rest |
|---|---|
| one (5 cases) | 4 of 4 (Menon, Oduya, Hargreaves); 3 of 4 (Quayle: Wrona clears by count; Wrona: Quayle falls by count) |
| two innocents (3 cases) | 3 of 3 (Menon+Hargreaves), 2 of 3 (Menon+Wrona, Wrona+Hargreaves) |
| one innocent and one cultist (6 cases) | 2 of 3 or 3 of 3 |
| both cultists | 2 of 3 |
| three (beyond the cap, 10 cases) | 8 cases leave fewer than 2 of 2 undecided, and 2 settle the whole case: this is why the cap is 2 |

**The honest collapse figure.** Cells arrive in room bundles, and each quest needs its own rooms, so random cell subsets
understate how fast favours end a case. Measured with the four T3 room bundles (office, vestry, loft, records):
- one help + one other room: full collapse 10 %; one help + two rooms: 37 %;
- two helps + one other room: 25 %; two helps + two rooms: 57 %;
- **two completed quests plus the rooms those quests need: nothing left to deduce in 6 of 10 pairs** (Quayle+Menon,
  Quayle+Oduya, Quayle+Wrona, Quayle+Hargreaves, Oduya+Hargreaves, Wrona+Hargreaves). In the other four pairs one or two
  suspects stay open (Menon+Oduya, Menon+Wrona, Oduya+Wrona: two; Menon+Hargreaves: Oduya).
- The reveals do real work: on their rooms alone, Quayle+Menon and Quayle+Wrona decide 2 of 5, Oduya+Hargreaves and
  Wrona+Hargreaves 3 of 5; with the reveals, 5 of 5. (Quayle+Hargreaves's rooms decide all five without the reveals.)

So **two favours finish the case in most runs**. That is acceptable: each help was a paid gamble taken while its asker was
undecided (the readiness table below), the cap stops a third, and the full map with no quest decides all five through a
chain of real steps, so the case never needs a quest. Owner question 1 states it.

**No free quest at readiness (measured, T3).** Each quest's suspect is undecided at the moment its hand-over first becomes
possible from the opening (S_q, §2.2 DL-Q4R), so every completion is a real gamble the first time:
| Quest | S_q = opening plus | Decided there |
|---|---|---|
| Wrona | the pick (cloakroom; nothing) | nobody |
| Menon | the AV room and the ops step (neutral fact only) | nobody |
| Quayle | the ops step, the loft key, the organ loft | Oduya, Hargreaves |
| Hargreaves | the office (pretext call; door log, Siobhan's PC and sign-out) and the records room | Quayle, Menon, Wrona |
| Oduya | the vestry (prints) and the belfry | Quayle |

**From opening + vestry + office** (a player who did both start-kit steps first): Wrona, Menon, Hargreaves and Oduya are
still undecided at their readiness (each decides Quayle only, Hargreaves's decides Quayle, Menon and Wrona). Quayle is
decided guilty at hers: refusing her is what the evidence says, and no innocent's quest is ever free.

### 2.0.1 PQ-D0 (and T2) numbers
| Layout | D0: cells, decides, DL-Q3 | T2: cells, decides, DL-Q3 |
|---|---|---|
| the opening | 10, nobody, 15/15 | 10, nobody, 15/15 |
| opening + pick | 10, nobody, 15/15 | 10, nobody, 15/15 |
| opening + vestry | 13, Quayle, Wrona, Hargreaves; fails 12/15 | 11, Quayle; 15/15 |
| opening + office | 13, Quayle, Menon; fails 10/15 | 13, Quayle, Menon; fails 10/15 |
| opening + vestry + office | 15, all five; fails 15/15 | 13, Quayle, Menon; fails 10/15 |
| full map, no quest | all five | all five |

DL-Q4R from the opening passes 5 of 5 at D0 (Oduya's S_q, the vestry, decides Quayle, Wrona and Hargreaves, not her) and
at T2. **D0 and T2 are transitional.** Before the loft and the records room exist, the full map can only decide all five if
the vestry keeps the sigil and Wrona's photo and the office keeps Menon's key-loan book (measured: drop any of them and
D0's full map decides three of five). So at D0 the two start-kit steps decide the case; at T2 the office still decides
Menon by the key-loan book until it moves to the records room at T3. The strict opening passes everywhere. These gaps are
why PQ-D0, PQ-D2 and PQ-D3 reach players in one train (owner question 7); DL-Q3S warns on them in the build log (§2.2).

### 2.1 The opening, written as a rule
**A place is open in the opening when it has no lock, or its lock's secret is**
1. **text**: a code or password in a loose item's text or observations, or on a free line, in a room of the walk
   (today's `code_given?`, val:2401);
2. **an OSINT date** (`codeFrom`): the lock names an OSINT post whose site is readable in a room of the walk;
3. **captured by a start-inventory device**: a `captureProof` entry of the account holder whose password is the lock's
   `requires` is `planted` (a start-inventory or walk-held device on a dock in a room of the walk) or `dropped` (an item
   reachable in the walk, scanned at an object in a room of the walk);
4. **a found mailbox opened by an `onEarn`**: its `unlockedBy` global is set by `deduction.onEarn` of a cell held in the
   walk (today's `onearn_mail_facts`, val:2560).

**A place is closed in the opening (a real step) when its lock is** a biometric lock (prints are lifted and spoofed with
the start kit: a taught puzzle, not a read); a code spoken only behind a gated ink choice (a social-engineering win); a key
lock (pickable: the pick layout; warded or given: a key step); or a server ops finding. **Why the line falls there:** the
opening is everything a player gets by reading, and by placing a device and letting the owner's routine do the rest; a
captured password arrives as text in the capture log. A real step asks the player to solve something. Both sides of the
line are measured (§2.0), and at T3 neither decides anyone but Quayle.

**Every start-kit step, classified** (start inventory erb:130-190; tutorials erb:249-270):
| # | Start kit or free source | What it reaches | Class |
|---|---|---|---|
| 1 | Lockpick (erb:132) | the five bags (duplicates and lore after §5.2), the cloakroom (Wrona's tin) | real step **pick** (DL46's pick opening; measured, decides nobody) |
| 2 | Fingerprint kit (erb:146; the handler teaches it, erb:264) on Quayle's sherry glass (bar, `lodge_print_a`, erb:1733-1749) or Menon's AV-desk cup (hall, `lodge_print_b`, erb:1137-1151) | the vestry's biometric (erb:2878-2880): the reader log, and the belfry beyond | real step **vestry** |
| 3 | The lodge desk phone (foyer): the pretext call to Siobhan's line, which names "Saltgate Security" only after the notice board (`lodge_alarm_firm_seen`), and reads 3917 only behind gated choices (`ded_l_secretary_line.ink` header) | the key safe (erb:651-661) -> the spare staff card -> the office (rfid, erb:2493): the door log, Siobhan's PC, the booking sheet | real step **office** (the key safe is not dustable) |
| 4 | Hardware keylogger a / b (erb:161-176) on `lodge_av_dock` (hall) | Menon's AV laptop ("Brinesong"): the recording, `menon_where` | **opening** (capture, `planted`) |
| 5 | The same keyloggers on `lodge_siobhan_dock` (office) | Siobhan's PC, once in the office | inside the office step |
| 6 | Raffle cards (loose in the foyer, erb:831-897; drum in the foyer, erb:719) | each suspect's password: Menon's opens the AV laptop (row 4, a second route); the others open portal profiles (online cells only, `t_lodge_20`-`24`) | **opening** (capture, `dropped`) |
| 7 | Capture log (erb:178) | shows rows 4 and 6 | opening |
| 8 | The library's catalogue PC: the Tidings posts | Oduya's phone (0906, `codeFrom: lodge_tid_a`): the selfie, `oduya_where`; Hargreaves's phone (1403, `codeFrom: lodge_tid_b`): `hargreaves_where` | **opening** (OSINT date) |
| 9 | The foyer Guest PC's found mail (erb:592-607; `found_mail_claim_ok?`, fm:30-33, 66-74) | Menon's mailbox (`onEarn.lodge_menon_where`, erb:4677): `menon_online` and lore; Oduya's mailbox (`onEarn.lodge_oduya_where`, erb:4678, so opened by row 8): **lore only after §5.2** (her cover note grants nothing) | **opening** (onEarn) |
| 10 | Your phone: the handler (erb:151-160) | lines and tips, no cell | opening |

**The rev 5 opening (T3, pick = plain): 10 cells**, the eight free ones (`quayle_have_1`, `quayle_online`,
`menon_online`, `oduya_online`, `wrona_have_2`, `wrona_online`, `hargreaves_where`, `hargreaves_online`) plus
`oduya_where` (row 8) and `menon_where` (rows 4 and 6). It decides nobody.

### 2.2 The lints (PQ-V)
- **The opening walk** (shared by DL-Q3, DL-Q4R, DL8 and DL46) implements §2.1. Today's walk already closes biometric and
  rfid locks (`lock_open?`, val:2386, opens a key lock only by a held key or the pick, a code lock only by
  `code_given?`), and already follows onEarn mailboxes (`onearn_mail_facts`, val:2560). It learns two sources:
  1. **`codeFrom`** on a lock: an OSINT post id (`"codeFrom": { "osint": "lodge_tid_a" }`). The validator checks that the
     post exists and that its site is readable from a room in the walk; the lock then opens in that walk. **DL-Q6**
     (warning): a PIN lock whose code appears as a date in an OSINT post (`9 June` -> `0906`, either order) and has no
     `codeFrom` is flagged, so an unmarked birthday PIN is caught.
  2. **`captureProof`**, linked by password: a password lock opens in the walk when some account holder NPC's
     `creds.password` equals its `requires` (checked per lock with `password_opens_lock?`, cm:384; the proof list sits on the holder NPC, cm:23, read
     through `proofs_for`, cm:163, `proof_kind`, cm:392, and `proof_satisfiable?`, cm:488), and one of that NPC's proofs is met in the walk: `planted` names a device
     held in the start inventory (or the walk's held items) and `on` a dock in a room of the walk; `dropped` names an
     item reachable in the walk. In the lodge this opens the AV laptop by the hall keylogger or Menon's raffle card, and
     Siobhan's PC only once the office is walked. No other suspect password opens an object holding a deciding cell.
- **The favour branch, reworked (one rule, the existing code).** `route_opens?` already has a `favour` branch
  (val:2658-2664) that opens every favour whose `unlockFact` is held and whose room is walked, with no cap, no
  exemption and no item check; `reach_room` repeats it (val:2900-2903). Once the lodge drops `favourGrants: "reward"`,
  `favour_cells?` (val:171) turns true, `routes_of` (val:178-181) gives every suspect cell a favour route, and that
  branch would open Menon's whole row in the plain walk and the cloakroom rows in the pick walk. **Rework both call
  sites through one helper, `favour_route_open?(d, route, held, state)`:** the route opens only when the walk carries a
  favour set (`state[:favours]`, at most `favourLimit` suspects) that names `route['id']`, and that suspect's
  `unlockFact` is held. A walk with no favour set (DL8, DL46, every other caller) opens no favour route, as today with
  `favourGrants: "reward"`. DL-Q3 is the only caller that sets a favour set; DL-Q4R reaches the item itself.
- **DL-Q3 "no collapse by favours" (error).** Run on the plain and the pick opening. For every set H of quest suspects with
  |H| <= `favourLimit` (every subset, innocent or not, item reachable or not; with no `favourLimit`, up to the number of
  quests), the walk runs with favour set H. The hand-over's boon facts are not cells and add nothing. At least 2 of the
  suspects outside H must be undecided (at least 3 when |H| = 1). The lodge passes 15 of 15 on both.
- **DL-Q3S (warning).** The same check on the opening plus every start-kit real step whose source is in the walk (the
  pick, a biometric lock whose print objects are in walked rooms, a gated ink code whose phone or NPC is in a walked
  room). Measured: the lodge passes 15 of 15 at T3 and warns at D0 and T2 (§2.0.1).
- **DL-Q4R "no free quest at readiness" (error).** For each quest q, S_q = the opening plus every cell reachable through
  what q's hand-over strictly needs: the room of q's item and its containers, and the rooms on the way when locked; for
  each key on that path, its giver's room and the gate's object or room (`giveRequires`), opened; `needsOps`'s grants. A
  **non-key lock on the path** is forced open for S_q, and the place of its secret (the print object's room, the code's
  phone or NPC, the capture dock) joins S_q. q's suspect must be undecided in S_q. "Reachable in a room" covers loose
  objects, containers in the room and npc or trigger routes whose place is that room.
- **DL-Q4S (warning).** DL-Q4R from opening + start-kit steps, for innocent askers only (a guilty asker decided there is a
  refusal the evidence earned, not a free boon). The lodge passes at T3.
- **DL-Q1 (error):** no quest's item, key or `needsOps` comes only from another quest's boon.
- **DL-Q2 (error):** a quest item, an item held (`itemsHeld`) with a `giveRequires`, and the key a `pickable: false` lock
  requires may not sit in a container or room behind a PIN, password or combination lock (codes leak; keys and server
  steps don't). A gate object may itself be a code lock (Siobhan's PC): what it gates is a give, and DL-Q4R walks it.
- **Fixtures (pass and fail each):** an OSINT-dated PIN phone holding a deciding cell fails DL-Q3 (with `codeFrom`) and
  warns DL-Q6 (without); a keylogged laptop holding a deciding cell fails DL-Q3; a raffle-card (`dropped`) capture of the
  same laptop fails DL-Q3; **an onEarn-opened mailbox whose message grants a deciding cell fails DL-Q3**; a biometric room
  holding a deciding cell passes DL-Q3 and warns DL-Q3S; a records-room-style count decision of the asker fails DL-Q4R; an
  ops grant that decides the asker fails DL-Q4R; a three-row favour set is never walked when `favourLimit` is 2; DL8 and
  DL46 open no favour route.

## 3. What replaces what (migration)
| Today | Becomes |
|---|---|
| `favourGrants: "reward"` (erb:4680) | **removed** from the lodge (engine default: the hand-over reveals the row). The engine key stays |
| `favours.<s>` (erb:4681) | kept as the quest record (route, `deduction_favour_<s>`, `doFavour`, bridges unchanged); player-facing word "quest" via `strings` |
| no `unlockFact` (lodge) | `unlockFact: lodge_<s>_wants` |
| `room`, `item` | new items and rooms per §1.2; Menon drops `item` and gains `needsOps`; each gains `task` (E-QT) |
| `reward` | innocents: the boon; cultists: `[]` |
| `onBackfire` | `doom_add fed_favour` then `eh_end_a/b` |
| `debriefLine` | rewritten for the new items; `debrief.strings.circleFavours` "Cultists you helped: {n}" |
| SC3 price (`sc3_pass_off`, `revoke_card`) | removed from both askers |
| Narrator warning in each ask, `lodge_favour_warned` | moves into each quest's reminder overlay; the global stays |
| `lodge_h_cover` highlight `grants: lodge_oduya_have_1` (erb:4944-4946) | the highlight stays (lore), **no `grants`** |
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
- **Reveal moment:** the hand-over's facts arrive as one batch; the row's find-and-link moment (ICON_BOARD §11) plays when
  the chat closes and emits `deduction_link_shown { suspect }`; E-RO waits for it before any consequence.
- Icons: five want and five trace icons and the badges, placeholders now, then the 48x48 stylised batch (owner decision 1).

## 5. The lodge: rooms, keys, cells (LODGE_REDRESS_PLAN rev 8 delta, kept here)

### 5.1 Warded locks
- **`pickable: false`** on a key lock (room or container), E-NP. The name is already in the schema and DL46 (merged from
  ded/vpk) and **does not clash** with the needs layer's `pickable`: that one is a runtime field of the needs world's own
  object records, computed from sprite state in `describe()` (`npc-needs.js:5708`: visible, active, not carried, not
  placed, not destroyed) and read at `:1011`, `:3488`, `:3888`, `:4354` and `:4431`; it never reads the scenario object's
  key, and nothing spreads `scenarioData` into it. A JS regression test pins it: a scenario object with `pickable: false`
  on its lock is still a needs carry candidate when its sprite is.
- **E-NP is a hard prerequisite of every data change that adds the flag**: today the server ignores it (room lockpick,
  game:5329-5333; object lockpick, game:5457-5460; `has_lockpick_in_inventory?`, game:936), while DL46 already treats it
  as closed. PQ-D2/PQ-D3 cannot merge before PQ-E.
- **Organ loft:** key lock, `pickable: false`, `requires: lodge_loft_key`, `wardedMessage`. **Records room:** the same with
  `lodge_archive_key`. **Belfry:** reached only through the vestry (biometric). **Cloakroom:** unchanged.

### 5.2 Which cells and routes move
Measured on today's data: with only the start lockpick, the cloakroom and the five bags open, and the AV laptop opens by
the code card in Menon's bag (erb:1344); four cells then decide the case. With the §2.1 sources (phones, keylogger, raffle
card, Oduya's mailbox), the plain opening decides all five too.

| Cell (clue) | Leaves | Keeps | Gains |
|---|---|---|---|
| `lodge_quayle_have_2` (drowned_sigil) | handbag (`lodge_item_10`, erb:2345); **the vestry robing chest at T2** (`lodge_item_09`, erb:2948, trigger `t_lodge_10`; the robe stays as lore with no grant) | the robing chest at D0 only | records room: the sigil pressed into her register notes (T3). No route at T2 (measured: T2's full map still decides all five) |
| `lodge_oduya_have_1` (codex_leaf) | briefcase (`lodge_item_13`, erb:1854); her phone's "Insurer: leaf 213" note (`lodge_item_14`, erb:1888, route `t_lodge_14`); **the insurer's cover note in her mailbox** (`lodge_o_cover`, highlight `lodge_h_cover`, erb:4930-4950: the `grants` goes, the note stays as lore) **and the cell's `mail` route** (erb:4040-4045, whose `room: lodge_office` was a stale label: the mailbox opens on the foyer Guest PC as soon as `oduya_where` is earned) | none | organ loft: the leaf in the organ's music satchel, her bookshop's stamp on it (T2). At D0 no route: decided by count only |
| `lodge_oduya_where` (in_hall) | none | her phone's selfie (`t_lodge_08`; the PIN stays, with `codeFrom: lodge_tid_a`); the door log | none |
| `lodge_menon_have_1` (spare_keys) | bag (`lodge_item_06`, erb:1332); the AV laptop's key-loan log (`lodge_item_07`, erb:1255, route `t_lodge_07`) | none | office: the AV key-loan book on Siobhan's desk (D0, T2), which moves to the records room at T3 |
| `lodge_menon_where` (in_hall) | none | AV laptop recording (`t_lodge_17`; the laptop opens by keylogger, raffle card or the booking sheet); the door log | none |
| (code card) "AV laptop: Brinesong" (`lodge_item_19`, erb:1340) | Menon's bag | the booking sheet (office, erb:2700), the hall keylogger, Menon's raffle card | none |
| `lodge_wrona_where` (on_terrace) | the barman's line | the door log (`t_lodge_04`, office) | none. T1's CCTV wall shows the terrace camera **fogged out** at 21:13 (no figure, no route); its hooded figure at the sea-steps door at 21:22 stays (lore). A CCTV route to this cell would decide Quayle at her readiness (by counting where-cells) |
| `lodge_wrona_have_1` (wave_tattoo) | Wrona's own line; **the foyer notice board's photo caption and its `grant_fact`** (erb:686-687, 693). The board keeps "ALARM SERVICE: Saltgate Security Systems, 24-hour line." and its `set_global lodge_alarm_firm_seen` (erb:685), which the office pretext needs | none | the harbour pilots' choir photo, sleeves rolled: the vestry (D0), moving to **the organ loft** at T2 (framed above the console). Not the belfry (the vestry step reaches it) and not the records room (Hargreaves's readiness) |
| `lodge_hargreaves_have_1` (codex_leaf) | her own line, Oduya's line, the tote (`lodge_item_15`, erb:2393); her phone's photographed leaf (`lodge_item_16`, erb:2427, route `t_lodge_16`) | none until T2 | organ loft: her pencilled transcription of a leaf (T2) |
| `lodge_hargreaves_where` (at_vestry) | none | the steward; her phone's "creepy door" photo (`t_lodge_18`; the PIN stays, `codeFrom: lodge_tid_b`) | none |

The phones, the mailboxes and the Tidings OSINT beat stay: they now give where-cells and lore only. The bags keep only
duplicates of opening cells and lore, so the pick still has work and decides nothing new. Lines change in PQ-T: the barman
no longer places Wrona, Wrona no longer shows his tattoo in the bar, Hargreaves and Oduya no longer volunteer her leaf.
Quayle's tattoo stays visible: with her at-vestry cell from the door log or the reader log she reads as tidemarked, a
strong lead and a real temptation.

**No suspect's deciding cell shares a room with their own quest item:** the loft holds Quayle's item with Oduya's,
Hargreaves's and Wrona's cells; the records room Hargreaves's item with Quayle's sigil and Menon's key-loan book; the
belfry Oduya's item and no deciding cell.

### 5.3 Key chains (each key one real step, checked on the server)
An NPC give today checks only that the NPC was met (npc branch, gc:4137; `find_accessible_item`, gc:4287). New opt-in key
**E-GH**: an `itemsHeld` entry's `giveRequires`, one of `{ "serverGlobal": <name> }` (a server-written global, the DL33
list), `{ "ops": <finding id> }` or `{ "unlocked": <object or room id> }` (`object_unlocked?`, game:739, written only by a
server-validated unlock; `room_unlocked?`, game:161). **No `fact` kind**: an npc-route cell is claimable once the NPC is met
(`deduction_claim_ok?`, dc:1073, `when 'npc'`, dc:1086), so a fact gate would mean only "met". E-GH sits in the npc branch,
which serves gives and pickpockets alike (the only `record_npc_gift!` caller is gc:1523).

| Key | Holder | Real step | Server gate | Ink gate | Ships with |
|---|---|---|---|---|---|
| `lodge_loft_key` | AV technician `ded_l_av_tech` (T1, `koImmune`) | scan, test, confirm and use the booking server's default sign-in; she then says the loft key was signed out to the AV set-up and never went back | `{ "ops": "lodge_booking_srv.booking.default_creds" }` | `lodge_booking_signed_in` (T1) | the organ loft (T2) |
| `lodge_archive_key` | Siobhan Doyle `ded_l_secretary` (office, `koImmune`, erb:2513) | get into the office and her PC, and sign yourself out the key in her archive log (below) | `{ "unlocked": "lodge_siobhan_pc" }` (erb:2616) | `lodge_archive_signed` | the records room (T3) |
| vestry (for the belfry) | - | the prints | today's biometric | - | - |

**Siobhan's step.** Her PC holds the membership roll and **the archive sign-out log**.
- **The refusal names the log.** Asked for the archive key before the player has signed: "That key goes to whoever's
  signed out for it in the archive log, love, and the log's on my PC. I don't put guests in it." (PQ-T words it; it must
  name the log and where it is, and she never offers to sign anyone.)
- **The player's action.** Once the PC is open (the password on the sticky note in her unlocked drawer, erb:2677-2696,
  or a keylogger on her dock, her `captureProof`, erb:2545-2554), its contents gain a takeable notes item
  **`lodge_archive_signout`**, "Archive sign-out log", text "ARCHIVE KEY. 12 Oct: A. Pike, returned 14 Oct." and
  observations "You add a line under it, on her login: Archive key, tonight, signed out to you. You print the page."
  Taking it is the sign-out. Opening the PC alone signs nothing.
- **The trigger.** A top-level trigger, the same shape as `t_lodge_10` (erb:6129-6140):
  `{ "id": "t_lodge_signout", "on": "item_picked_up:notes", "where": { "itemId": "lodge_archive_signout" }, "once": true,
  "actions": [ { "type": "set_global", "key": "lodge_archive_signed", "value": true } ] }`, with `lodge_archive_signed`
  declared false. It fires whether the player signs before or after first speaking to her.
- **The hand-over.** With `lodge_archive_signed` true her hub offers "[I've signed the archive key out in your log.]"; she
  checks the screen: "So it says. On my own login, too. Fine. Back by close." and `# give_item:key|lodge_archive_key`.
  The teaching beat is that a record anyone can write is not proof.
- **Server side.** The give is refused until `lodge_siobhan_pc` is in the server's unlocked objects (E-GH); a tampered
  client that forges `lodge_archive_signed` skips only the click, never the PC. She is never locked out, so the keylogger
  beat (it captures her typing when she sits down) stays true. The archive key does not depend on Hargreaves, so calling
  her first never strands the records room. rev 4's `lodge_siobhan_pc_open` trigger is withdrawn: nothing reads it.

**The KO drop.** A knocked-out NPC drops its `itemsHeld`, and a room add from a defeated NPC is always allowed
(`npc_ko_drop_pending_ids`, game:2337; `npc_room_drop_allowed?`, game:2371). E-GH leaves an entry with an unmet
`giveRequires` out of the KO drop and refuses its room add while the gate is unmet; both holders are `koImmune` as well.

### 5.4 Room contents (story-neutral)
| Room | Quest item | Deciding cells (§5.2) | Traces (neutral, slot `trace`) | Lore kept |
|---|---|---|---|---|
| organ loft | Quayle's tide book | Oduya's leaf, Hargreaves's transcription, Wrona's choir photo | Menon: an AV patch lead labelled "R.M."; Hargreaves: pencilled verse numbers on the hymn board copy; Oduya: an Oduya Books bookmark in the hymnals | hymn board "TIDE 21.13" |
| belfry | Oduya's ringers' book (its Drowned Star page stays inside the closed book) | none | Wrona: pipe ash on the louvre ledge | wet rope only (the kelp goes) |
| records room | Hargreaves's provenance file ("Leaf 213 removed ..." inside it) | Quayle's sigil, Menon's key-loan book | Quayle: her spectacles case on the 1846 drowned-crews register | the registers |
| vestry | none (Oduya's stand-in at D0) | the reader log (Quayle's where) | none | the robe (no grant from T2) |
| cloakroom | Wrona's tin | none | none | coat rail |

Rules, checked by PQ-T in each room: (1) a trace never shares a room with its own suspect's quest item; (2) at most one
sinister object is visible in a room with a trace, and none on the same object (loft: the 21.13 board; belfry: the wet
rope; records: the drowned registers); (3) a trace reads as a place or a habit, never a motive. Ten new fact ids.

### 5.5 V-PK and DL8 re-run (PQ-V, on `fc2be05939` or later)
- DL46 is merged (`PICK_BASELINE`, val:2729, keyed by suspect set, verdict-only rows; `baseline_of`, val:2746, falls back to
  the plain walk; `dl46`, val:2753). **Remove the eh_lodge row** (its own comment asks for this); the baseline becomes the
  plain walk.
- With the reworked favour branch (§2.2) DL8 and DL46 open no favour route; DL-Q3 checks favour sets on the plain and the
  pick opening.
- Expected after the moves (with the §2.1 sources): plain opening decides none; pick opening decides none (DL46 clean);
  DL-Q3 15 of 15 on both (helping Wrona decides Quayle by count, 3 of 4 left, within the bar). PQ-V pastes the measured
  sets and the DL-Q3, DL-Q3S, DL-Q4R and DL-Q4S results into the build log for D0, T2 and T3; if they differ from §2, the
  §5.2 table is fixed before the next tranche.

### 5.6 Tranches (each leaves a playable lodge)
- **T1** (ded/t1plan): the AV room and its ops chain (neutral grant only) and the technician with an empty give slot.
  **Nothing changes on Siobhan in T1**: she is an existing NPC, and her give, sign-out item and trigger ship with T3.
  Each give ships with its door.
- **PQ-D0** (after T1 and PQ-E): every §5.2 move that needs no new room: the bag, phone and laptop items, the code card,
  the barman, Wrona's and Hargreaves's lines, the notice board (caption and grant only), the cover note's `grants` and
  Oduya's `mail` route; Wrona's photo in the vestry (the robing chest keeps the sigil); Menon's key-loan book on Siobhan's
  desk; `codeFrom` on both phones. All five quests: Quayle's and Hargreaves's items in the cloakroom as stand-ins,
  Oduya's in the vestry (behind the biometric, as the belfry will be). The Wants column. Numbers: §2.0.1 (opening decides
  nobody; DL-Q3 15/15; DL-Q4R 5/5; full map 5/5; DL-Q3S warns, a stated D0 gap).
- **T2:** organ loft (warded) and belfry; the loft key's give; tide book and ringers' book move; Oduya's and Hargreaves's
  loft cells; **Wrona's photo moves from the vestry to the loft; the robing chest's sigil grant goes**; four traces; the
  Traces column appears.
- **T3:** records room (warded); the archive key's give, Siobhan's sign-out item and `t_lodge_signout`; provenance file
  moves; Quayle's sigil; the key-loan book moves from the office; Quayle's trace.
- `lock_key_diff.rb` gains exactly: two warded doors, two gated gives, the item moves and the route removals.

### 5.7 What T1 must use
- **P2** Menon's quest stays information: `t_lodge_27` grants only `lodge_ops_default_signin`. **No `ops` route on
  `lodge_menon_have_1`** (it would decide Menon at his readiness). T1 rev 2 has this.
- **P4** E-GH forms are `{ "ops" }`, `{ "serverGlobal" }` and `{ "unlocked" }`. There is no `{ "fact" }`.
- **P5** The archive key's holder is **Siobhan** with `giveRequires: { "unlocked": "lodge_siobhan_pc" }`. **Its ink gate is
  `lodge_archive_signed`** (set by `t_lodge_signout`, §5.3), not `lodge_siobhan_pc_open`: T1 §11's table updates its ink
  gate cell (PQ-DOC). The clerk holds no key.
- **P6** Unchanged: the reveal covers every cell of the asker.
- **P8** The lock flag stays `pickable: false`; no clash (§5.1).
- **Ids:** the technician is **`ded_l_av_tech`** (T1 rev 2 §1, as built). The finding id is
  `lodge_booking_srv.booking.default_creds`.
- **CCTV wall:** the terrace still shows fog at 21:13 and grants no cell (§5.2).
- **T2 content** (redress plan): the choir photo hangs in the organ loft, not the belfry.

## 6. SC3: the two-asker showcase
SC3 already reveals the row and backfires at once (no `favourGrants`), so it now matches the lodge's order.
- Wren (innocent) and Pike (guilty) keep `unlockFact` (their desk cells, written as wants); each gets a `quest` block,
  reminder on, a locked task each.
- **Price removed** from both (`sc3_pass_off`, `revoke_card sc3_it_card`); CP-3's planned Wren parity write is dropped.
- **Pike's reward becomes `[]`.** No softlock: the reception drawer (`sc3_master_lock`) also opens with the master key in
  the IT cupboard (`sc3_master_key`, sc3:975). Wren's reward keeps the drawer and her tip.
- Pike's `onBackfire` keeps `sc3_drop_away`, `sc3_developer_left` and the tamper. SC3 has no doom bar, so no tide; E-RO
  still orders the reveal before the effects.
- No `favourLimit` (two askers). HaX's three `sc3_pass_off` mappings are edited in place (condition `false` plus a
  `_why`), then `tools/check_mapping_index_drift.rb`. DL-Q3 and DL-Q4R run on SC3 too.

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
`wardedMessage` (`pickable` is already there, scenario-schema.json:5493, :6791).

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
- **E-RO, the reveal before the consequence (client).**
  **Today.** `request()` (rt:260-269) applies `serverGlobals` and `doom` through `stateSync.applyServerWrites`
  (rt:263-265; ss:372, whose doom line calls `doomBar.applyAnswer`, ss:427-429, db:233) the moment the answer lands, then
  assigns `kase` and calls `reconcileEarned()` (rt:266) and `syncPoll()` (rt:267). `doFavour` (rt:1371) then grants the
  facts (`grantFavourFacts`, rt:1355), awaits `whenFree()` (rt:1354, which resolves once **no minigame other than a chat**
  is open, `minigameBlocks`, rt:1141) and runs the effects. Every hand-over happens inside the asker's chat, so the gauge,
  its toast, `doom_changed`/`doom_threshold:<id>` and the `eh_end_a/b` write all land in the chat, before the link card,
  which is held while a chat is open (ICON_BOARD §11.3) and shows on `minigame_ended`. Lodge drift pauses in conversation
  (`pauseIn`, erb:5202), and the bar sends a **resume tick when the chat closes** (`watchPause`, db:412-425); that tick's
  answer carries the risen level, a newer `rev` and the `fed_favour` entry in `recent`.
  **The change.**
  1. **`holdWrites`.** `request(route, body, opts)` and `queued(route, body, opts)` (rt:841) take
     `{ holdWrites: true }`. With it, `request` skips `applyServerWrites` and nothing else: it still assigns `kase` from
     `answer.case` (`favourDone`, rt:1350, needs it), still calls `reconcileEarned()` and `syncPoll()`. That is safe:
     `reconcileEarned` grants only cells whose intel entry the client already has (rt:248), and a cell the hand-over just
     earned has none until `grantFavourFacts` merges it from `answer.facts` (the case view sends no entry for an unearned
     cell, dc:186-197), so it cannot pre-empt the batch toast; `syncPoll` only polls a closed case. `queued` resolves
     `{ answer, clientTs }` for every call (`clientTs` from `request`'s dispatch; existing callers ignore it).
  2. **A bar hold.** `doomBar.hold(token)` / `doomBar.release(token)` (db). While any hold is open, `applyAnswer(answer,
     clientTs)` queues the pair instead of applying it. `release` (when the last hold closes) replays the queue **sorted by
     `answer.doom.rev` ascending**, answers without a `rev` after them in `clientTs` order, each through the normal
     `applyAnswer`. A hold has **no timer at creation**. It has two safety releases: 60 s from `hold` while the request is
     unanswered (a lost request), and **3 s from the chat closing**, re-armed when the chat closes. It also releases on a
     request error, on the runtime's `uninstall` and on the bar's.
  3. **`doFavour(s)`, in order:**
     1. `doomBar.hold('favour:' + s)`;
     2. `const { answer, clientTs, error } = await queued('favour', { suspect: s }, { holdWrites: true })`; on error,
        `doomBar.release`, warn, return;
     3. `grantFavourFacts(s, answer.facts)`: the batch toast, the row fills; the link card is queued (held by the chat);
     4. `await whenFree()`, then run the answer's leading `remove_item` effects (the item leaves the hand in the chat, as
        today's F2 rule, rt:1139-1140);
     5. `await whenChatClosed()`: new, resolves at once when no chat is open, else on the `minigame_ended` that leaves no
        chat open (the same hook as `freeWaiters`, rt:1455-1458);
     6. re-arm the hold's 3 s safety from now, and **start the 1.5 s link timer from now** (the chat closing);
     7. wait for `deduction_link_shown { suspect: s }` (emitted by the link card when it has shown) or the 1.5 s timer;
     8. in one synchronous block: `stateSync.applyServerWrites(answer, clientTs)` **while the hold is still open** (its
        `serverGlobals`, `eh_end_a/b` among them, are written; its `doom` joins the bar's queue), then
        `doomBar.release('favour:' + s)`: the favour's doom applies first (its `rev` is the older), with its `doomEffects`
        toast text, so the rise toast and then the mark with the handler's line show; a resume tick queued behind it then
        applies as a no-op for the toasts (the entry and the mark are already in the view and announced);
     9. `runEffects` of the rest of `answer.effects` (the boon, or the backfire's client parts).
     For an innocent the same order holds: the boon waits for the link card.
  4. **Reload mid-hold.** No state is lost and nothing repeats: the server committed the cells, the record, the doom, the
     globals and the effect token before answering; a replayed POST returns the stored answer with no new rise (the
     `rec['favours'].include?(s)` branch, dc:502-505); `favourDone(s)` blocks a second `doFavour`; `game_loaded` replays
     unrun effects by token. What is lost is the presentation: `reconcileEarned` restores the row silently
     (`deduction_restore`, no card), and the gauge loads risen with `announced = view.crossed` (db:120), so no rise or mark
     toast. Accepted (owner question 8): the row is full, the gauge is high, and the debrief names it.
  5. **The server still owns the doom.** `doom_add` runs in the favour request (dc:618-620); `holdWrites` sends nothing and
     changes only when the client shows what the server already wrote.
- **E-QG** quest givers (§7). **Client board:** `D.neutralSlots`, badges, `rowFound`, the favours-left chip, row-full
  exclusion, `circleFavours` in the debrief (`deduction-model.js`, `deduction-icon-view.js`, `deduction-view.js`,
  `deduction-strings.js`), and the link card's `deduction_link_shown` event.
- **Withdrawn:** E-BD and the lodge's `favourGrants: "reward"`; `needsFact`; E-GH's `fact` kind; `lodge_siobhan_pc_open`.

### 8.2 Server-side enforcement (what a tampered client cannot do)
A completion exists only as `rec['favours']` plus `deduction_favour_<s>`, written under `with_game_lock` after these
checks, in order: case open, offered (`unlockFact` earned), quest not closed, under the cap, `needsOps`, item held. The
reveal and the backfire come only from the server (`deduction_truth`). Quest tasks complete and skip only on the server.
Warded locks refuse a forged `lockpick` (E-NP). Both warded keys come only through `giveRequires`, and not through a KO.
A forged `lodge_archive_signed` shows Siobhan's line but the give still needs her PC unlocked on the server.

### 8.3 Tests
- **Rails** (under the tests lock): E-NP (pick refused on `pickable: false`, room and object; key accepted); E-NF
  (`needsOps` with a decoy host's finding refused; the cap refuses the third hand-over before any cell is earned; a call
  closes the quest; after a retry it stays closed); **order**: one hand-over's answer has the facts, then effects with
  `remove_item`, reward, and for a guilty asker a tide record risen by 30 and `eh_end_a` in `serverGlobals`; nothing for
  an innocent; a replayed hand-over returns the same answer and no second rise; E-QT (a forged complete or skip of a quest
  task is refused; the hand-over completes it; a close skips it); E-GH (each kind refused before, accepted after; a KO'd
  holder drops nothing gated; a same-id copy does not bypass; the archive key refused before `lodge_siobhan_pc` is
  unlocked even with `lodge_archive_signed` forged true); **scoring**: help nobody, only innocents, or one cultist then
  name her right, every call right: 100 each, and the debrief's "Cultists you helped: 1" shows in the last case;
  `lodge_members_night` completes with quest tasks in any state.
- **Validator:** DL-Q1, DL-Q2, DL-Q3, DL-Q3S, DL-Q4R, DL-Q4S, DL-Q6 and QG1-QG10 fixture pairs (§2.2); the walk sources
  (`codeFrom`, `captureProof` `planted` and `dropped` linked by password, the onEarn mailbox fixture); the reworked favour
  branch (DL8 and DL46 open no favour route; DL-Q3 walks every set up to the cap and never three); `freely_given` ignores
  gated gives; DL46 on the lodge with its row removed.
- **Sim** (`test/js/lodge-tide-sim.test.mjs`): `fed_favour` counted as a tide-bearing mistake; every (w, m, a, b) with
  a + b <= 2 gives the same fed rows as before; backfires alone never reach the skull (38 + 60 < 100).
- **JS, E-RO** (fake transport, fake chat open/close, the real doom bar with a fake transport, a fake link card):
  1. **chat held open 10 s after the give, resume tick on close** (tick answer: newer `rev`, risen level, `fed_favour` in
     `recent`): the observed order is fact toast, (chat closes), link card, rise toast, mark toast **with its handler
     line**, effects; no gauge change, `doom_changed`, `doom_threshold:*` or `eh_end_a` write before the link card; one
     rise toast, not two;
  2. **a tick queued behind the favour answer** (it lands during the hold, before the release): the replay applies the
     favour's doom first; the mark keeps its `doomEffects` text; the favour answer is not dropped as stale;
  3. a tick whose `rev` is older than the favour's (the server ran it first): no rise toast from it, order unchanged;
  4. no link card (list view): release 1.5 s after the chat closes, never earlier;
  5. a link card that never emits: the hold's 3 s safety releases 3 s after the chat closes, and the 1.5 s timer has
     already fired; a chat held open 60 s after an **answered** request does not trip the 60 s cap;
  6. a request error: the hold releases at once, queued answers apply, no facts;
  7. an innocent answer: the boon's effects run only after the link card;
  8. `remove_item` runs with the chat still open (F2), the rest of the effects after the release;
  9. `uninstall` mid-hold releases; a blocking minigame open at the give delays step 4;
  10. reload mid-hold: on `game_loaded` the row is full with no card, the gauge is risen with no toast, no second POST.
  Also: neutral slots, badges with no truth input, `rowFound`, the favours-left chip, `questState` for every state, marker
  stacking and depth, the tags, the overlay (one close control, reload re-queue), `wardedMessage`, the needs-world
  `pickable` regression (§5.1).
- **Ink:** inkcheck over every quest path, both readings, accept and decline at every offer, the give choice only after
  accept, the last-favour line; Siobhan's hub: the refusal (names the log and its place) before `lodge_archive_signed`,
  the hand-over choice only after it, signed before and after the first talk; ask parity per `<s>_quest_ask`;
  dialoguelint, loopcheck, npc-dialog-review.
- **Data:** the notice board still sets `lodge_alarm_firm_seen` and names "Saltgate Security" (the pretext call's
  gate), and grants no cell.

### 8.4 Live proofs (Haiku, one game at a time)
L-Q1 Wrona: "!" at start; decline keeps it; accept shows "?", the task, and the reminder after the chat; gold "?" with the
tin; give: the facts in the chat, his row fills, then (after the chat closes and the link card) the sea-door boon; no tide.
L-Q2 Quayle: give, then **stay in her chat for 10 s**, then close: the link card plays **before** the gauge moves and the
rise toast and the mark (with the handler's line) show (screen recording, frame order checked), then the figure below.
L-Q3 Menon refused before the ops step (forged POST 422), given after. L-Q4 warded doors: pick refused with
`wardedMessage`, forged `lockpick` refused, key opens; loft key after the ops chain; archive key: Siobhan refuses and names
the log; open her PC, take the sign-out page, ask again, the key (forged `/inventory` add before the PC unlock: 422).
L-Q5 the cap: two hand-overs, the other quests close, a forged third is 422. L-Q6 a call closes that quest; after a retry
it is still closed. L-Q7 board at desktop and 360 px. L-Q8 SC3: no price anywhere; Pike's give reveals him and backfires.
L-Q9 the opening: lift a print and enter the vestry first: Quayle is decided, Wrona is not (board shows him open).

### 8.5 Build packets (no two edit one file at once)
| Packet | Model | Owns | Depends |
|---|---|---|---|
| PQ-T text | opus55 | `handovers/PQ-T_lines.md`: wants, offers, give prompts, last-favour line, reminders, boons, cause lines, debriefs, "Cultists you helped: {n}", Siobhan's refusal, sign-out page and hand-over, the technician's give, the §5.2 line removals and new object texts (choir photo, key-loan book, fogged CCTV still, notice board without the caption), ten clue labels, `wardedMessage`s, `questClosed*`, retry line; the §5.4 story-neutral read | none |
| PQ-E engine | Sonnet | `game.rb` (E-NP, KO part of E-GH), `games_controller.rb` npc branch (E-GH), `dc` (E-NF, E-QT), `unlock-system.js`, `scripts/scenario-schema.json`, Rails tests | E-A1 on the engine branch |
| PQ-Q quest givers | Sonnet | `systems/quest-givers.js`, `ui/quest-reminder.js`, `chat-helpers.js` tags, `npc-talk-icons.js` stack hook, marker placeholders, `quests.rb`, `scenarios/test_quest_givers/`, §7 tests and proof | PQ-E schema |
| PQ-V validator | Sonnet | `val` (walk sources, the favour branch rework, DL-Q1 to DL-Q6 with DL-Q3S and DL-Q4S, the eh_lodge `PICK_BASELINE` row, gated gives), fixtures, known-keys tests; the §5.5 measured sets | PQ-E schema |
| PQ-B board and pacing | Sonnet | `deduction-model.js`, `deduction-icon-view.js`, `deduction-view.js`, `deduction-strings.js`, `rt` (E-RO), `db` (hold/release), the link card's event, placeholder icons, JS tests | PQ-Q `questState` |
| PQ-D0 lodge data | Sonnet | `erb` (quests, tasks, `favourLimit`, `favourClosesOnVerdict`, favours per §3, `fed_favour`, `codeFrom`, the cover note's `grants` and Oduya's `mail` route removed, the notice board's caption and grant, §5.2 D0 moves), suspect, barman and Siobhan inks (D0 parts), `ded_l_foes.ink` cause lines, `.json`, sim edits; DL-Q3/DL-Q4R results in the build log | PQ-T, PQ-E, PQ-V, T1, CP-D |
| PQ-D2 / PQ-D3 | Sonnet | `erb` rooms, items, cells, traces, the two gives, the photo's move to the loft and the robing chest's grant (T2), Siobhan's sign-out item, `t_lodge_signout` and hub (T3), with redress T2 / T3; DL-Q3/DL-Q4R results | T2 / T3, PQ-E (E-NP) |
| PQ-3 SC3 | Sonnet | `sc3`, SC3 inks and bridges | PQ-T |
| PQ-DOC | opus55 | redress plan rev 8 header line and the T2 photo; CULT_PENALTY §2/§5/§6 notes; the T1 dependency answers (§5.7, the archive key's ink gate) into T1 | this plan |
| PQ-L live | Haiku | scratch logs | all |
Then a TTS top-up for new lines and a dungeon graph refresh.

## 9. Build must-settle
Each item is settled in the build by the packet named. None needs another design round.
- **M1. PQ-T (then PQ-D0, PQ-D2).** Rewrite the Oduya cover note (erb:4938, "Leaf 213 ... covered") to name no leaf and no
  Codex ("Your transit cover for tonight's consignment is confirmed."), and drop the highlight and `lodge_h_cover`. From T2
  the robe (erb:2952, "H. QUAYLE" with the sigil) is a plain officer's robe: no name tape, or a name tape with no sigil.
  Record both in the §3 rows, the §5.2 Leaves cells and the PQ-T and PQ-D2 lists. Rule (§5.2): a grant removed from an item
  means its text is rewritten or the item goes. Data test (§8.3): no kept lore item or message contains its moved clue's
  words ("Leaf 213", "Codex", "three wavy lines", "wave tattoo", "spare keys") where that cell has no route.
- **m1. PQ-B (E-RO).** Wrap steps 2-9 in `try { ... } finally { doomBar.release(token) }`; `release` is safe to call twice
  (the 60 s safety may have released it). `doFavour` arms the 3 s safety at step 6 with `doomBar.armSafety(token, 3000)`;
  the bar arms only the 60 s unanswered cap. Reword test 5: "doFavour stalls after the chat closes (a fake throw or a
  blocked step): the safety releases at 3 s".
- **m2. PQ-B (E-RO).** Subscribe to `deduction_link_shown{suspect}` before step 3, and define it as firing when the card
  appears. Start the 1.5 s timer only when `linkCardPending(s)` is false; otherwise the 3 s safety bounds the wait.
- **m3. PQ-T and PQ-B.** Ink in the same chat after `#deduction_favour` must not read `deduction_favour_<s>`,
  `deduction_favour_count` or `deduction_quest_closed_*` (use an ink-local flag, as `hargreaves_given`,
  `ded_l_hargreaves.ink:142`); PQ-T states the rule and the inkcheck tests it. Add to §8.3 E-RO: (11) a verdict in the same
  chat after the give (doom replayed in `rev` order after the favour's, `verdictBeat` still shows); (12) a throw between
  steps 3 and 7 releases the hold; (13) two overlapping holds (a second give within 1.5 s): release per token, replay waits
  for the last; (14) `serverCompletedTasks` and the quest-task toast arrive after the card.
- **m4. PQ-V (§2.1 and §2.2).** rfid locks go in the key class (a held key or card; pickable: the pick layout; warded or
  given: a key step; cf. val:2386-2398). The `session` proof kind (cm:31, cm:488) is classified as a read: opening when the
  session PC is in a walked room. `dropped` has one wording in §2.1 and §2.2: the item is reachable and the holder NPC is in
  a walked room. DL-Q3S's finder for codes behind gated ink choices is `gated_code_given?`, like `code_given?` (val:2401)
  but over every line of the NPC or phone. DL-Q3S loops to a fixed point (the office's third print, `lodge_print_c`,
  erb:2609, feeds the vestry step).
- **m5. PQ-V and the train script.** A `deduction.strictOpening: true` scenario setting, set on eh_lodge at T3, makes DL-Q3S
  and DL-Q4S errors. One-train guard: PQ-D0, D2 and D3 stay on one lodge branch, or the train-cut refuses eh_lodge while
  DL-Q3S warns. Expected DL-Q4S warnings (§2.0.1): at D0 all four innocents' quests are decided from opening + vestry +
  office; at T2 Menon's is (the key-loan book in the office).
- **m6. PQ-V.** Done in place in §2.2 item 2: `password_opens_lock?` (cm:384), not `proofs_for` (cm:163), links an account to
  a lock.
- **m7. PQ-V.** Re-run SC3 and `test_social_deduction_a` for the DL6 change (with no favour set, DL6 measures the no-quest
  full map, which is what the lodge wants); fix or accept new DL6 findings in the build log. Remove the dead
  `[false, true].each` loops (val:2541, :2884).
- **m8. PQ-D3.** `lodge_archive_signout` is `readable: true` with `text` and no `readDisplay`: only that route emits
  `item_picked_up:notes` with the id (interactions.js:2186-2196; the non-readable take skips it,
  container-minigame.js:2888-2891; `gameDisplay` does not emit, interactions.js:2141-2149). The server gate
  `{unlocked: lodge_siobhan_pc}` stands.
- **m9. PQ-V.** Fix `t2_options.rb` to add a `robing_chest` place at T2 so the record shows the sigil-kept case (vestry
  decides Quayle and Wrona; DL-Q3 fails 9/15). The walk is a hand-built place graph; PQ-V's fixtures and the §5.5 measured
  sets are the real check.
- **m10. PQ-T.** Photo caption: "Harbour Pilots' Choir, lodge carol service" (today's is a pilots' annual dinner, erb:693).
  The robe text has no sigil (M1). At T3 the sigil is a seal impression on Quayle's research notes marked H.Q., beside the
  spectacles-case trace on the same register.
- **m11. Accepted (owner question 9).** There is no clock, so a thorough player can solve first and then help innocents
  risk-free.

## 10. Owner questions (each with a recommendation)
1. **Cap completions at two per game?** (a) Yes, `favourLimit: 2`; (b) no cap. **Recommend (a).** Honestly measured, two
   favours with the rooms they need finish the case in 6 of 10 pairs, and three helps leave fewer than 2 of 2 undecided in
   8 of 10 sets, so without a cap the end game disappears. With it, each favour is still a gamble when it is taken (no
   asker is decided at readiness) and the full map decides all five without any quest.
2. **Does a backfire cost points?** (a) Tide only (+30, as a vouch; a mistake towards LOST; a figure below), with the
   debrief line "Cultists you helped: N"; (b) also a points deduction. **Recommend (a):** it already costs three ways,
   and a points cost would make "never help" the best play.
3. **Does a call close that suspect's quest, for good (through a retry)?** (a) Yes; (b) only a guilty call closes it.
   **Recommend (a):** the lodge shows each call's truth, so an open quest after a call is a free boon.
4. **Rebalance the lodge's evidence (§5.2)?** The sigil leaves the handbag and (from T2) the robing chest; both leaves leave
   the bags, phones and Oduya's mailbox; Menon's spare keys leave the bag and laptop; Wrona's whereabouts and tattoo leave
   the opening, and his photo hangs in the organ loft; the phones and mailboxes stay with where-clues and lore only.
   (a) Yes; (b) keep today's evidence. **Recommend (a):** today the opening alone decides all five, and two quests were
   always free boons.
5. **The archive key from Siobhan once you have signed yourself out in her log (her PC)?** (a) Yes: she names the log when
   she refuses, the player takes the sign-out page from her PC, the server checks the PC unlock, two routes in (the
   sticky note or the keylogger), and a "records anyone can write aren't proof" beat; (b) the membership clerk on a
   dialogue win (client-only, so a tampered client could take the key). **Recommend (a).**
6. **Two new board columns, Wants and Traces?** (a) Yes, counted in "k of n found", not in the full-row check; (b) traces
   in Has and wants only as a badge. **Recommend (a).**
7. **Where does the opening end, and do D0 and T2 reach players alone?** (a) The opening is what a player reads, or
   captures with a planted or dropped device (keyloggers, raffle cards, OSINT dates, onEarn mailboxes); prints and the
   pretext call are real steps, measured as a second layout and warned on; PQ-D0, PQ-D2 and PQ-D3 reach players in one
   train; (b) count prints and the pretext call as opening too and make DL-Q3S an error, which D0 and T2 cannot pass
   (their full maps need the vestry's sigil and photo and the office's key-loan book). **Recommend (a), with the m5 guard** (PQ-D0, D2 and D3 on one lodge branch, or the train-cut refuses eh_lodge while
   DL-Q3S warns; `strictOpening` at T3): at T3 both layouts pass every lint and decide Quayle alone, by design; the gaps
   exist only in builds no player sees, and the guard makes that true.
8. **A reload in the middle of a hand-over's pacing shows no rise or mark toast** (the state is all there: the row, the
   gauge, the record). (a) Accept it; (b) show the `fed_favour` cause once on load from the bar's `recent`, with a
   seen-mark. **Recommend (a):** a reload inside a 1.5 to 3 s window is rare, nothing is lost or repeated, and (b) adds a
   second seen-state for one edge case.
9. **Should quests expire, given there's no clock and a thorough player can solve first and then help risk-free?**
   (a) No expiry: the quest is an optional shortcut and the reveal is its reward; (b) open quests close at a story beat,
   for example when the first final verdict is recorded. **Recommend (a):** the gamble is real for players who help early
   as a shortcut, solving first is the designed "trust earned by evidence" path, and a clock adds a new system. Question
   1's "each favour is a gamble" holds only at readiness from the opening.
