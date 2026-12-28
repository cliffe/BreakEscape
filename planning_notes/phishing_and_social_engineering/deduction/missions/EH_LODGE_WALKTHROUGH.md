# Eldritch Hacker lodge, "Members' Night" (`scenarios/eh_lodge`): QA walkthrough

> Written by the walkthrough-scenario skill, 3 Dec 2026, against `/data/be-deduction` at `4557b7d16` (the key-safe phone fix is `29569a7d9`).
> **Static trace, not a play.** Every step below is read from `scenario.json.erb` (line numbers are that file unless a file is named), the ink, `lib/break_escape/deduction_eval.rb` (run against the rendered scenario) and `app/models/break_escape/deduction_case.rb`. Nothing here was driven in a browser; `L6_LIVE_RUN.md` and `L7_LIVE_RUN.md` hold the live results.
> Reconciled against a freshly generated dungeon graph. The mission folder has no tracked `dungeon_graph.*` (the build brief forbids writing them), so the graph was generated into scratch: `/data/tmp/scratch/ded-lodge-walk/scenarios/eh_lodge/dungeon_graph.md`. Its "Critical Path" is empty (0 hops) because the generator does not model the deduction case, triggers, the favours or the stage logic; see the reconciliation table.

## Prerequisites

- `ruby scripts/validate_scenario.rb scenarios/eh_lodge/scenario.json.erb --no-graph`: **0 errors, 75 warnings**. The ones that matter here: DL22 (aim `lodge_stop_the_rite` waits on `lodge_gone_below`, set at Finish; intended), DL12 (witnesses `ded_l_secretary` and `ded_l_steward` have no `reports` threshold), two unread phishing globals (`lodge_lure_*_landed`), five facts with two award paths, `lodge_snacks_out` never set.
- All ten `ded_l_*` inks compile (the validator ran the ink check); `.ink.json` for eight of them is untracked in the tree.
- Player kit (`startItemsInInventory`, line 46): lockpick, fingerprint kit, phone (handler only), two hardware keyloggers, capture log tablet. **No RFID cloner and no weapon** (fists only).
- Mini-games used: lock pick (bags, cloakroom), PIN pad (key safe, two phones), password (AV laptop, Siobhan's PC), biometric (vestry), ops-log row flag (door controller, vestry reader), OSINT workstation (library), case board (deduction), esd button (tide gate). All are existing engine minigames.

## The case, in one table

Suspects (`social.deduction.solution`): **Quayle = guilty (Sworn)**, **Oduya = guilty (Scribe)**, **Menon, Wrona, Hargreaves = clear**. Profiles: Sworn = holds the sigil; Scribe = posts as DeepOne and holds a Codex leaf or copy; Tidemarked = wave tattoo and at the vestry door at 21:13.

The engine (`DeductionEval`, run on the rendered scenario) says these are the **smallest sets of clues that decide each suspect**:

| Suspect | Truth | Smallest deciding sets | Clues and where each comes from (route list from `intelFacts`) |
|---|---|---|---|
| Quayle | guilty | `quayle_have_2` (sigil) alone; or `at_vestry` + `wave_tattoo` (Tidemarked) | **Sigil:** her handbag, library (lockpick, owner away; trigger on taking "Heavy ring"), or the robing chest in the vestry (biometric door). **At vestry:** door controller log (office), or vestry reader log (vestry). **Tattoo:** her "What's on your wrist?" show-me (free), or Kwame "Seen any tattoos?" (free). **Own name:** catalogue PC, Wrona gossip, roll, portal. There is **no conversation route to the sigil or to "at the vestry"**. |
| Menon | clear | `spare_keys` alone | **Spare keys:** his laptop bag, hall (lockpick, owner away; take "Ring of keys"), or the key-loan log on the AV laptop (password needed). **DeepOne:** his show-me, Siobhan, Hargreaves gossip, copier printout, portal, mailbox. **In hall:** door log (office) or the AV recording (laptop). **No conversation route to the keys.** |
| Oduya | guilty | `posts_as_deepone` + `codex_leaf` | **DeepOne:** her show-me "Do you sell through the forum?" (free), Siobhan, Quayle gossip, catalogue PC live post, portal, copier. **Codex leaf:** her briefcase, bar (lockpick, owner away; take "Brittle sheet"), her phone (PIN pad), or her mailbox (portal sign-in, read in the office). **No conversation route to the leaf.** |
| Wrona | clear | `on_terrace` + `wave_tattoo` + `hip_flask`; or `where` + `not_on_forum` + the sigil fact | **Terrace:** Kwame "Who stepped out?" (free) or door log. **Tattoo:** his show-me, or the foyer notice board (free). **Flask:** Menon gossip (free, after one small-talk), his duffel (bar), or the smokers' bench (terrace, take the Flask). **Not on forum:** catalogue PC directory, roll, portal. |
| Hargreaves | clear | `own_name` + `codex_leaf` (copy) | **Own name:** catalogue PC posts, roll, portal. **Codex copy:** her show-me "Can I see what you're working on?" (free), Oduya gossip (after one small-talk), her tote, her phone (PIN), or her tote or her phone (PIN). **At vestry:** Gwen (free), her phone. |

**Engine check, important (see Problem 3):** with only conversation, the catalogue PC and the notice board, Wrona and Hargreaves are decided clear, but **Quayle, Menon and Oduya are not**. Each needs exactly one locked fact (sigil or door log; spare keys; Codex leaf).

## Aim 1: Members' Night
[Unlocks at start. Task `lodge_case_solved`, "Get every call right", is completed by the case's `solvedTask` at Finish, only when `deduction_solved` is true.]

### Part A: the foyer and the brief
1. **Foyer (start)** — read the scenario brief and the profile card → three profiles shown (Sworn, Scribe, Tidemarked). Player at foyer, `startRoom` `lodge_foyer`.
2. **Handler, in person on the quay** — the opening plays by itself on load; when it closes, the casebook opens on its key → `eh_briefing_done` true (tag and `~`), the tide bar appears at 23 ft (`doom.showWhen`), drift +0.25 a minute begins and stops at 35. *Skipping the call means no tide bar and no drift, and nothing else is blocked.*
3. **Handler** — "Where do I start?" (four-step hint, `stopping`) and "How does the kit work?" (five topics) → each topic sets `lodge_taught_*` through its `eventMappings`. **Opt-in only** (Problem 8).
4. **Foyer notice board** (`lodge_notice_board`, line 404) — interact → `grant_fact lodge_wrona_have_1` (Wrona's tattoo) and a panel naming "Saltgate Security Systems". Needed later for the key safe pretext.

### Part B: the free clues (conversation, notice board, catalogue PC)
5. **Bar, Kwame** — "Seen any tattoos tonight?" → `lodge_quayle_have_1` (Quayle's tattoo); "Who stepped out when the tide bell went?" → `lodge_wrona_where` (terrace).
6. **Foyer, Gwen** — "Did anyone slip out during the lecture?" → `lodge_hargreaves_where` (at the vestry).
7. **Library, Catalogue PC** (`lodge_catalogue_pc`) — OSINT, forum "Latest posts" and "Directory" pages → `lodge_quayle_online`, `lodge_hargreaves_online`, `lodge_wrona_online`, and the live post's device details → `lodge_oduya_online`. The "Tidings" site (line 3042) on the same PC holds the two birthdays used as PINs (Problem 4).
8. **Library, Hargreaves** — "Can I see what you're working on?" → `lodge_hargreaves_have_1` (Codex copy).
9. **Bar, Oduya** — "Do you sell through the forum?" → `lodge_oduya_online` (DeepOne). *(Granted from either her show-me or the catalogue PC; two award paths, validator warning.)*
10. **Bar, Wrona** — "Are those tattoos from your time at sea?" → `lodge_wrona_have_1`. **Hall, Menon** — one small-talk topic, then "Who here likes a drink on the quiet?" → `lodge_wrona_have_2` (the flask); "Can I see how the forum works…" → `lodge_menon_online`.
 - **Expected after step 10:** Wrona and Hargreaves are decidable clear. Quayle, Menon and Oduya are still `undetermined` on the board.

### Part C: the three locked facts (each needs one)
Needed: Quayle (sigil, or door/vestry log), Menon (spare keys), Oduya (Codex leaf). Pick **one route per suspect**:

11. **Get the owner away from the bag (the carry lever).** Take one of the owner's lure items (copies: foyer `lodge_lv_*_1`, Gwen `_2`, Kwame `_3`; ask "Anything of … ?" in each's lost property), leave it well inside the owner's room, not in a doorway, and step back → owner leaves post (`npc_left_post:<owner>` sets `lodge_away_<owner>`); a pair-leaves hint fires once per room pair. Proved in play for Siobhan (16 Dec, game 24330): Gwen's `lodge_lv_siobhan_2` dropped in the foyer, Siobhan left her post within 5 s, carried it to the visitors' stand and returned. The owner's room must already be loaded (visited once), or the owner is not simulated and ignores the drop. Menon's floor copy `lodge_lv_menon_1` dropped in the hall was NOT fetched in two 60 s runs (games 24333, 24334); see `SPIKE_CARRY_LEVER.md`.
12. **Library, Quayle's handbag** (`lodge_quayle_handbag`) — pick with the lockpick while she is away → take "Heavy ring" (`lodge_item_10`) → trigger `t_lodge_09` grants `lodge_quayle_have_2` (sigil). *(If caught in view: `lockpick_used_in_view` mapping sets `ded_l_quayle_wary`, a tone change only.)*
13. **Hall, Menon's laptop bag** (`lodge_menon_bag`) — pick while he is away → take "Ring of keys" (`lodge_item_06`) → `t_lodge_06` grants `lodge_menon_have_1`. The same bag holds a card that gives the AV laptop password.
14. **Bar, Oduya's briefcase** (`lodge_oduya_briefcase`) — pick while she is away → take "Brittle sheet" (`lodge_item_13`) → `t_lodge_13` grants `lodge_oduya_have_1`.
 - **Alternatives to 12 to 14:** AV laptop (password, then take the "Key-loan log", `t_lodge_07`); Oduya's phone (PIN pad, then take the "Note", `t_lodge_14`); vestry (see Part E) robing chest "Officer's robe", `t_lodge_10`; the two ops-log terminals (flag the odd row, Part D).
 - **Expected:** the case board shows Quayle, Menon, Oduya decidable. After one wrong call a first-route fact can fade (`deduction_faded_*`, tamper at `escalation[0]`); each faded fact has a second route above.

### Part D: the office (optional for the case; needed for the roll and the door log)
15. **Foyer, lodge phone** (`lodge_phone`, line 366; phone fixed in `29569a7d9`: it now has `phoneId` and `npcIds ["ded_l_secretary_line"]`) — dial "Siobhan's desk line". → The call opens.
16. **On the call (knot `hub`)** — choose "This is Saltgate Security, your alarm engineer." → `eh_called_alarm` true. Then "My engineer's at the panel; he needs the spare card to test the loop." (shown only once the first is made) → she reads the key-safe code. Other choices give a refusal. `eh_called_alarm` resets on every new call, so both choices must happen in one call.
17. **Foyer, Key safe** (`lodge_key_safe`, line 381) — enter the code → "Spare staff card" (`card_id lodge_office_card`) → take it.
18. **Foyer west door** — swipe the card (`lodge_office` RFID, `requires lodge_office_card`) → office opens (Siobhan is inside, `needsPrivateTo`).
19. **Office, desk drawer** (unlocked) — take the "Sticky note" → Siobhan's PC password. *(Or clip a keylogger on `lodge_siobhan_dock` and let her unlock it.)*
20. **Office, Siobhan's PC** (`lodge_siobhan_pc`, line 2197) — enter the password → take "Membership roll" (`lodge_item_28`) → `t_lodge_19` grants `lodge_quayle_online`, `lodge_wrona_online`, `lodge_hargreaves_online`, `oduya_address`.
21. **Office, Door controller** (`lodge_door_log`, line 2281) — select the row that does not fit (`s7`, the unnamed sea-steps swipe at 21:22), Flag it, CONFIRM → `lodge_door_log_done` → `t_lodge_01..04` grant Quayle at the vestry (unless faded), Menon in the hall, Oduya in the hall (unless faded), Wrona on the terrace. A wrong pick says "NOT THIS ONE" and costs nothing.

### Part E: the vestry before Finish (optional)
22. **Fingerprint kit on a glass or cup** — Menon's cup on the AV desk (hall, `lodge_print_b`), Quayle's sherry glass (bar, `lodge_print_a`), Siobhan's mug (office, `lodge_print_c`) → a print is lifted.
23. **Hall north door** (`lodge_vestry`, biometric, any of the three prints, threshold 0.7) → vestry opens; `t_lodge_print_*` sets `lodge_vestry_print`; entering sets `eh_by_sea` false. Inside: **Vestry reader log** (flag `s2`, the denied swipe → `lodge_vestry_log_done` → `t_lodge_05` grants Quayle at the vestry), **Robing chest** (take "Officer's robe" → `t_lodge_10`, sigil), **Codex lectern** (flavour; text changes with the tide).

### Part F: the favours chain (optional for the verdicts; the only way to the sea door and the ward)
Five favours (`social.deduction.favours`). Order matters (Problem 6): **ask, fetch, hand over, all before any verdict on that member, and before Finish.**

| Member | Ask appears after | Item (cloakroom) | Reward | Innocent? |
|---|---|---|---|---|
| Wrona | `lodge_wrona_online` (catalogue PC, roll, portal) | tobacco tin | `eh_sea_door_known` | yes |
| Hargreaves | `lodge_hargreaves_online` | notebook | `eh_player_warded` (ward charm) | yes |
| Menon | `lodge_menon_where` (door log or AV recording only) | projector cable | print tip (no flag) | yes |
| Quayle | `lodge_quayle_online` | cane | `eh_gate_known`; **backfire** `eh_end_a` | **no, cultist** |
| Oduya | `lodge_oduya_where` (door log or phone selfie) | umbrella | laptop password tip; **backfire** `eh_end_b` | **no, cultist** |

24. **Bar, Wrona** — after `lodge_wrona_online`: "Anything I can do for you?" → `wrona_asked`; he says the tin is in his coat in the cloakroom and he will "show you another way down".
25. **Foyer east door, Cloakroom** (`lodge_cloakroom`, key lock, easy, 4 pins; line 2306) — either pick it with the lockpick, or take Gwen's key ("I'll mind the desk if you want a break", offered only while `eh_circle_warned` is false) → cloakroom opens.
26. **Cloakroom, Tobacco tin** (`lodge_fav_tin`, line 2387) — take it → `lodge_got_tin` true.
27. **Bar, Wrona** — "I've brought your tobacco tin." (tag `#deduction_favour`) → server checks the item is held, earns his cells, removes the tin, runs the reward → `eh_sea_door_known` true, fact `lodge_wrona_sea_door_tip`, `deduction_favour_ded_l_wrona` true, and he gives the harbour lamp.
28. **Optional, Hargreaves** — same shape with the notebook → `eh_player_warded`; handing it over is what makes `lodge_ward_up` true on entering the undercroft.

### Part G: verdicts (the minimum is two names)
29. **Handler, "I want to name someone."** → "Prof. Harriet Quayle" → "Report her." → `#verdict:report:ded_l_quayle` → outcome `right_guilty`; `deduction_right` +1, tide +1 (`right_call`), Quayle `lose_ally` (`ded_l_quayle_named`). *(Alternatives: say "I know what you are." to her face; or the handler's "About the sigil." knot, offered once `se_intel_lodge_quayle_have_2` is held: "Confront her now" or "Have it taken off her", both name her and set `lodge_sigil_confront` or `lodge_sigil_taken`.)*
30. **Same, Oduya** → right_guilty, tide +1.
31. **Optional: vouch Menon, Wrona, Hargreaves** (each: "something's bothering you" topic, then the trust ask, then "Vouch for …") → `right_clear`, tide **-3** each. An unnamed member is graded `clear` at the close, so skipping the vouch gives the same grade but not the tide cut.
 - **Expected state:** `deduction_wrong_calls` 0, `deduction_missed` 0, `deduction_right` 2 to 5. **A wrong name or a vouched cultist** is +27 tide (50 is "The circle stirs", 70 is "Robes on the stairs", 100 is a forced "Go below" prompt).

### Part H: the close and Finish
32. **Handler, "I'm ready to go below."** — offered only after at least one call has been made (`calls_made()`) or the tide has reached the rite mark. Shows the unnamed count; "Not yet" is first → "Go below." → `#verdict_close` → the case closes, `deduction_closed` true; the debrief opens.
33. **Debrief** — read the case file (closing line; "Finish closes your case file. The way below opens; the night isn't over."), press **Finish**. → `stakes.onClose` runs (line 3973):
 - `unlock_door lodge_vestry` and `unlock_door lodge_undercroft`;
 - `unlock_door lodge_sea_steps` **only if `eh_sea_door_known`**, plus its hint "the sea door swings on its chain";
 - one Dreamer is revealed: dim if `deduction_solved`; waking if the robes mark was not crossed; risen if robes but not rite; stands if rite;
 - doormen revealed and `lodge_stair_held` set only if the robes mark was crossed;
 - mirrors `eh_lodge_wrong_calls`, `eh_lodge_missed`, `eh_lodge_solved`, `eh_lodge_tide`;
 - `lodge_gone_below` true → aim 2 unlocks. `lodge_case_solved` completes only if solved.

## Aim 2: Stop the rite
[Unlocks after `lodge_gone_below` = true (Finish). `missionConclusion`, `concludeRequires {}`.]

### Part I: the two ways down
34. **Vestry stair.** Hall → north door `lodge_vestry` (now open) → east door → undercroft. `t_lodge_not_by_sea` sets `eh_by_sea` false on entering the vestry.
35. **Sea door.** Hall → bar → east to terrace → north door `lodge_sea_steps` (RFID, opened by Finish only if the tin was handed over) → `t_lodge_by_sea` sets `eh_by_sea` true and `t_lodge_sea_hint` shows a hint → west door → undercroft.
 - Without the tin there is no card and no tool for this door (`requires lodge_sea_seal`, nothing carries it); the lockedHint reads "Members of the inner circle only."
36. **Undercroft, on entry (once each):** `t_lodge_go_down` completes `lodge_go_down` (also by the enter-room task), `lodge_find_gate` if `eh_gate_known`, sets `lodge_ward_up` if `eh_player_warded`. `t_lodge_stair_wake` (stair, doormen held) starts the doormen's patrol. `t_lodge_stage_open` sets `lodge_stair_clear` at once if the stair was not held **or** the player came by sea.

### Part J: the staged finale (`fb_staged` true, `fb_doormen` 2, `fb_figures` 2)
| Beat | Fires when | Effect |
|---|---|---|
| 1 Doormen | Robes mark crossed (tide 70+): both doormen hidden at the stair foot, wake within 3.5 tiles | Punch both (30 HP each) → `lodge_ko_doorman_1` and `_2` → `lodge_stair_clear` (either order, the second KO fires it) |
| 2 The circle | `lodge_stair_clear` true | Dip and hint "The chant breaks"; figure 1 revealed if `deduction_missed` >= 1, figure 2 if >= 2; if missed is 0 the circle is clear at once. KO them → `lodge_circle_clear` |
| 3 The sent | `lodge_circle_clear` true **and** `eh_end_a` or `eh_end_b` | Backfire figures revealed ("the favours you did tonight sent them"); no KO flag is needed |
| 4 The Dreamer | Walk within 3 tiles of (7.0, 7.6) | One revealed variant, 30/80/140/160 HP; a ring (radius 3, 2 s wind-up) that `lodge_ward_up` blocks. Punch it down → `lodge_dreamer_down` → hint "It is down. The gate is yours." |
37. **Undercroft, The font** (read) — "The tide gate's panel is set in the wall beside it." Points to the gate.
38. **Undercroft, Tide gate** (`lodge_tide_gate`, line ~2742) — interact → `t_lodge_gate_found` completes `lodge_find_gate`. Until `lodge_dreamer_down`, the panel says "NOT ARMED. The gate will not answer while the thing in the circle is on its feet."
39. **Tide gate, after the Dreamer is down** — flip the cover, "CLOSE THE GATE" → `lodge_gate_closed`, `lodge_rite_ended`, `lodge_ending` true, `lodge_close_gate` complete, lights dip 0.2 for 6 s → the credits and closing card ("CASE CLOSED") roll. **This is the win condition.** All three tasks of aim 2 are then complete.

## Global state at the end of the critical path

| Global | Set by | Value |
|---|---|---|
| `eh_briefing_done` | handler briefing | true |
| `se_intel_*` | each clue (ink sync) | true for each clue held |
| `deduction_right` / `_wrong_calls` / `_missed` | server, at each verdict | 2 to 5 / 0 / 0 on a clean run |
| `deduction_verdict_<id>`, `deduction_outcome_<id>` | server | per member |
| `deduction_closed`, `deduction_solved` | Finish | true, true on a clean run |
| `eh_sea_door_known` | Wrona favour reward | true if the tin was handed over |
| `eh_player_warded` | Hargreaves favour reward | optional |
| `eh_gate_known`, `eh_end_a`, `eh_end_b` | Quayle and Oduya favours | only if the cultists' favours were done |
| `lodge_gone_below` | `onClose` | true |
| `eh_by_sea`, `lodge_stair_held`, `lodge_stair_clear`, `lodge_circle_clear` | triggers | by route and tide |
| `lodge_ko_*`, `lodge_dreamer_down` | `globalVarOnKO` | true as each falls |
| `lodge_gate_closed`, `lodge_rite_ended`, `lodge_ending` | tide gate completion | true (the win) |

## Testing checklist

- [ ] Handler briefing sets `eh_briefing_done`; tide bar shows 23 ft; it never drifts past 35.
- [ ] Notice board grants Wrona's tattoo and shows the alarm firm's name.
- [ ] Kwame, Gwen, Wrona, Hargreaves, Oduya, Menon show-me and gossip grants each fire once (no repeat toast).
- [ ] Catalogue PC grants the four "online" facts.
- [ ] Engine check: after the free clues alone the board shows Wrona and Hargreaves decidable, Quayle, Menon, Oduya not.
- [ ] Each of the three bags opens with the lockpick once the owner is away; taking the named item grants the fact.
- [ ] Lodge phone dials the desk line; the pretext works in one call; a cold ask is refused; the code never appears before the second choice.
- [ ] Key safe gives the spare card; the card opens the office; drawer note and PC password; roll grants four facts.
- [ ] Door controller: wrong row says "NOT THIS ONE"; the right row grants four "where" facts.
- [ ] Fingerprint kit lifts the three prints; each opens the vestry; entering sets `eh_by_sea` false.
- [ ] Cloakroom opens by pick and by Gwen's key; Gwen stops offering the key after the first wrong call.
- [ ] Wrona: ask, fetch, hand over, in that order, before any verdict on him; `eh_sea_door_known` true.
- [ ] Report Quayle and Oduya: `right_guilty`, `lose_ally` text, tide +1 each.
- [ ] "I'm ready to go below" is hidden until a call is made; "Not yet" first.
- [ ] Finish: vestry and undercroft open; sea steps open only with the tin; aim 2 appears.
- [ ] Stair route and sea route both reach the undercroft; the sea route skips the doormen.
- [ ] Gate says NOT ARMED until the Dreamer is down; then closes; credits roll.

### Optional paths
- Phishing lures (`social.phishTargets` `lodge_lure_forum`, `lodge_lure_collector`) and the mail client: set `lodge_lure_*_landed`, which nothing reads.
- Raffle cards, the drum, the capture log and the members' portal: sign-in as a member after their card is scanned; portal profile grants "online" facts through `t_lodge_20..24`; Menon's and Oduya's mailboxes open after `acct_lodge_menon` and `acct_lodge_oduya`.
- Copier printout (`lodge_item_35`): grants Menon's and Oduya's DeepOne facts.
- Keyloggers on `lodge_av_dock` and `lodge_siobhan_dock`: capture the passwords when the owners return.
- Fights: starting a fight with a member names them (`ko` verdict).

### Edge cases
- **Tide:** one wrong call = +27 (23 to 50, "The circle stirs"); two = 77 (robes, doormen hold the stair); three crosses 100 and prompts "Go below" with Not yet / Go below.
- **No calls made:** "I'm ready to go below" never appears and the tide does not reach 100 by drift (stops at 35). The player can always make a call (vouch), so this is not a lock, but it is silent (Problem 9).
- **First wrong call:** `eh_circle_warned` set, Gwen stops offering her key, three facts may fade; the notebook tells the player.
- **A member named or vouched before their favour:** the ask and hand-over lines are gated on `verdict == ""`, so the favour is lost (and the sea door, if Wrona).
- **Hidden tab:** the tide drift pauses in a hidden tab, in conversation, minigames and VM.
- **Sea door after the robes mark:** doormen face the stair; the sea player arrives behind them and the circle turns at once.
- **Quayle's or Oduya's favour done:** backfire figures come after the circle falls; they have no KO flag and do not gate the Dreamer or the gate.
- **Dying in the undercroft:** not traced here; see `L7_LIVE_RUN.md` Part 5.

## Reconciliation against the dungeon graph

| Graph node (Puzzle Graph) | Walkthrough step | Status |
|---|---|---|
| `lockpick` (start item) | 12 to 14, 25 | covered |
| `lock_lodge_quayle_handbag`, `_menon_bag`, `_oduya_briefcase`, `_wrona_duffel`, `_hargreaves_tote` | 12, 13, 14, (duffel, tote optional) | covered; the owner-away lever is not a graph edge |
| `door_lodge_cloakroom` | 25 | covered |
| `door_lodge_office` | 18 | covered; **no graph edge from the phone, the pretext or the key safe card to this door** |
| `lock_lodge_key_safe` | 17 | covered; **the PIN's source (the phone call) is not in the graph** |
| `lock_lodge_siobhan_pc`, `lock_lodge_av_laptop` | 19, 20, alternatives | covered; passwords come from notes and a keylogger, not graph nodes |
| `lock_lodge_oduya_phone`, `lock_lodge_hargreaves_phone` | alternatives to 14 and 8 | covered; PIN source is OSINT dates, not a graph edge |
| `lock_lodge_portal_pc` and the five `signin_*` | optional (raffle, portal) | covered as optional |
| `door_lodge_vestry` | 22, 23, 34 | covered; the graph shows a biometric lock, but the Finish `unlock_door` is not modelled |
| `door_lodge_sea_steps` | 35 | covered; graph shows an RFID lock with no key. The real opener is the Finish row gated on `eh_sea_door_known` |
| `door_lodge_undercroft` | 34, 35 | covered; same (opened by Finish, `lodge_rite_seal` exists nowhere) |
| `reader_lodge_door_log`, `reader_lodge_vestry_reader` | 21, 23 | covered |
| `aim_lodge_members_night` | Part A to H | **no puzzle edge**: the case is not in the graph |
| `aim_lodge_stop_the_rite` | Part I to J | only the dashed edge from `door_lodge_undercroft`; the gate and the Dreamer are not nodes |
| (no node) | favours, the Wrona tin, the ward | ⚠️ walkthrough step has no graph node |
| (no node) | verdicts, close, Finish, the debrief | ⚠️ no graph node |
| (no node) | the staged finale, the tide gate (`authVar lodge_dreamer_down`) | ⚠️ no graph node |

Graph summary: 36 puzzle nodes, 41 edges, 0 critical-path hops, two story aims with no dependency edges. The generator reads locks and keys only, so everything in Aim 1's actual dependency chain (clues, favours, verdicts, Finish) and Aim 2's gate (a KO flag, not a lock) is invisible to it. **The reconciliation is therefore not clean**, for a reason in the generator, not in the scenario. Nothing in the graph contradicts the walkthrough.

## Softlock sweep (SOFTLOCK_PATTERNS S1 to S8)

- **S1 (burnt first-call gate):** none found. The pretext call resets each call; the handler's "go below" is a sticky choice; Gwen's lost-property topic is re-askable.
- **S2 (order):** the sea door needs the tin before Finish and before any verdict on Wrona; a different order loses it silently (Problem 6). Vestry, cloakroom, office and bags can be done in any order.
- **S3 (said but not set):** the Wrona ask says "another way down"; the reward sets `eh_sea_door_known`; Finish reads it. Consistent.
- **S4 (premature completion):** `lodge_find_gate` completes on entering the undercroft when `eh_gate_known`; otherwise on interacting with the gate. Not premature.
- **S6 (unreachable setter):** every clue has at least two routes except the three in Problem 3 and the sea door (one route).
- **S7:** `once` triggers whose condition is false are not consumed (`scenario-triggers.js` lines 110 to 117), so the figure and doorman KO triggers work in either order.
- **S8 (advice that hides a bug):** the handler's "Don't do favours for anyone you haven't cleared" (Problem 6) and the handler's "Clone Siobhan's" (Problem 1).

## Dependency problems found

**Must fix**
1. **A tool the text promises does not exist.** The handler says "Clone Siobhan's [card] when she's out from behind her desk" (`ded_l_handler.ink:184`, knot `tool_office_text`), and the plan (§ player kit) gives the player an RFID cloner. The scenario has no cloner anywhere (start items line 46; Siobhan's `itemsHeld` is empty; no `rfid_cloner` object). The key safe is the **only** way into the office. Either add a cloner and a card on Siobhan, or change the handler line.
2. **The key-safe code can only be reached by knowing a pretext the game never states.** The player has to (a) read the notice board for the firm's name (a clause at the front of a panel about Wrona's tattoo), (b) decide to ring the desk phone, (c) claim to be the alarm engineer, then (d) pick the second, gated line, all in one call. The only nudges are the phone's observation ("Siobhan's desk line is on it") and an opt-in handler topic ("People do tell callers things."). The call itself works (fixed in `29569a7d9`). The office is optional for the verdicts, so this is a gap, not a blocker, but a player who skips the kit menu has no way to learn it.
3. **Three of the five suspects cannot be decided from conversation alone.** Quayle, Menon and Oduya each need one locked fact (engine check above), and the objectives say nothing about it. The routes are the owner-away bag lever (taught only in the opt-in kit menu and the one-line `tips`), or knowing a code (Problem 4, 5). Menon's only conversation-free route is the bag or the AV laptop, so a player who never learns the lever and never finds the password can never see Menon marked decidable on the board. An unnamed or vouched Menon is still graded `clear`, so the case can still be solved, but only by guessing. Make the lever or a hint part of the early flow.

**Should fix**
4. **PINs by inference.** The two phone PINs are DDMM of the dates on the "Tidings" posts (9 June, 14 March). Nothing says DDMM or that these posts are the PIN; the handler says "people use dates" and the print kit gives the digits. Reachable without prior knowledge, but only by inference.
5. **The AV laptop password is not independent of the bag.** "Brinesong" is on a card **inside Menon's bag** (the same bag that already gives the keys), in Oduya's favour tip (a cultist's favour, which backfires: `eh_end_b`), or from a keylogger on the dock (Menon must leave and return). A player who reaches the laptop by the tip pays for it with a backfire figure.
6. **Favour order and the handler's advice contradict.** The handler says "Don't do favours for anyone you haven't cleared", but each favour's ask and hand-over are gated on `deduction_verdict_<id> == ""` (e.g. `ded_l_wrona.ink:52,53`) and `not deduction_closed`. Vouching (clearing) first kills the favour; so does naming. Wrona's tin must be handed over before any call on him and before Finish, or the sea door never opens, with no message. Menon's favour also needs `lodge_menon_where`, whose only routes are the office door log or the AV laptop recording (no conversation route); Oduya's needs `lodge_oduya_where` (door log or phone selfie).
7. **The door log has two unnamed rows.** Seeds `s6` (vestry, 21:21) and `s7` (sea steps, 21:22) both have no name; the anomaly is `s7`. Harmless (free retries) but ambiguous. Also the sea-steps swipe is a hint to the sea door that nothing pays off.
8. **Opt-in teaching.** Everything the player needs for bags, devices, raffle cards, the vestry and the office lives in "How does the kit work?" (`tool_*_text`). The briefing mentions it only as a menu. `eh_briefing_done` also depends on the player opening the handler (the validator warns there is no `timedConversation`).
9. **Silent close gate.** "I'm ready to go below" is hidden until a call has been made (`calls_made()`); the tide never reaches 100 by drift. A player who has not called anyone sees no way down and no message (`closeHint` shows only when every member has a verdict).

**Minor / text**
10. Menon's favour tip ("Kwame never washes his cup") matches no object; the prints are the hall coffee cup (Menon), bar sherry glass (Quayle) and office mug (Siobhan).
11. Aim 1's task "Get every call right" stays open after any wrong or missed call; the mission still ends through aim 2 (`concludeRequires {}`), so the objectives panel finishes with one aim open.
12. DL12: Siobhan and Gwen have no `reports` threshold; two `lodge_lure_*_landed` globals and `lodge_snacks_out` are set or declared but never read.
13. The unlock of both `lodge_undercroft` and `lodge_vestry` at Finish is a `unlock_door` row, not a lock: the validator's "No item opens" warning on the undercroft and sea steps is expected, and the graph shows both as unopenable.

## Summary

Critical path: 39 numbered steps (Part A to J), 2 aims, 5 suspects, 5 favours (3 safe, 2 traps). The scenario looks completable end to end by a static trace: the minimum is the free clues, one locked fact for each of Quayle, Menon and Oduya, two reports, the close, Finish, either way down, a Dreamer KO and the gate. No **[TRIGGER UNKNOWN]** or **[DEAD ZONE RISK]** items. The most actionable findings are Problem 1 (handler promises a cloner that does not exist), Problem 3 (three suspects need a locked fact the objectives never mention), Problem 6 (favour ordering and the handler's contradicting advice) and Problem 2 (the key-safe pretext is discoverable only by inference). The reconciliation with the graph is not clean, but only because the generator does not model the case, the favours or the finale.

Run `/scenario-design-review` for full objectives scaffolding analysis.
