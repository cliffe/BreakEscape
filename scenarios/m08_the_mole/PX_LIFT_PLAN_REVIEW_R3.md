# m08 PX lift plan: R3 review

Plan: `scenarios/m08_the_mole/PX_LIFT_PLAN.md` v3 at 6b3f643397. Read-only review in the mi3 worktree; erb = `scenarios/m08_the_mole/scenario.json.erb`. Findings are appended per check.


## Check 1: the B1 trigger

Engine facts checked:
- rooms.js:3806-3815 emits `room_entered` and `room_entered:<id>` on every room change, re-entry included. After a load or reload, the first position tick emits the room the player is in. A chat or minigame pauses movement, so no room change can happen while a chat is open. The trigger cannot fire mid-chat, and it fires again on the next entry.
- npc-manager.js:1994-2045 evaluates each handler's condition at dispatch, one handler after another. The first setter to match sets `ns_move: 'lobby'`. Its sibling (audit/tip-off pair) is then evaluated against `ns_move === ''` and fails. There is no double fire, and the 5000 ms default cooldown is not needed for this.
- ATHENA (`receptionist_ai`, erb:710) is a person who is always loaded (lesson 43), so the owner NPC is registered from the start. KO skips person-chat and barks (npc-manager.js:3687, 2120, 3476) but not `setGlobal`, so the setter still works if ATHENA is KO'd. That is correct here, since ATHENA's own state is not part of the trigger.
- The guards `!nightshade_ko && !nightshade_hostile && !fate_decided`, together with `ns_move === ''`, stop any move out of KO, hostile or a later phase. `fate_decided` covers the suite.
- Appended last: plan lines 20 and 78-80 say so for ATHENA, agent_nightshade and HaX's phone. agent_0x99_person (erb:2791) has no mappings today, so its list is new and index drift does not apply.

Route table against the doors: the lobby joins director_office, operations_floor and cryptography_lab (erb:639-643). The ops floor joins intel, server and archives (about erb:1938-1943). The lab joins interrogation and the break room (erb:2486-2490). The audit is read in security_archives, whose only door is operations_floor (erb:2426), a setter room. The suite (interrogation_room) is reached only through cryptography_lab, which is reached only from the lobby or the break room, and the break room is reached only through the lab. Every route to the suite or to Netherton therefore crosses a setter room after the audit, and then the lobby. Naming needs audit + clock + confirmed row (STORY_FACTS:69), so every naming path passes the setter first. There is no route that avoids the lobby. **B1 is closed.**

Findings on the trigger and its staging:

- **MAJOR 1: the lobby staging gives the answer away** (plan:21, :52-64; LTH brief "No answers given away"). The setter fires on the audit read alone, before the clock step. On the player's very next lobby entry, Nightshade, the only suspect who moves, walks to ATHENA's desk while she says "a planning-access account is reading your log … From this desk." He then walks to locker 0x47. The line names only the account class (M9), but the staging names the man. On the tip-off-first routes (breach timer at erb:1331-1353, KO tip-offs, the Director) this happens before the audit is even read, so a tip-off, which is meant to be a cost, hands the player the mole. The audit's clock step, which the plan says "separates Vector from Nightshade", no longer has anything to separate. Fix, either of:
  - (a) gate the audit setter on a derived `clock_known` (set by ATHENA mappings on `found_timeline`, `found_access_logs_hint` or `found_access_logs`), and gate the tip-off setter on `found_badge_audit && clock_known` or on `mole_identified`, so the walk follows the deduction instead of leading it; or
  - (b) keep the timing and make the beat non-identifying: no desk visit before naming, and the clear-out read as "an agent emptying a locker" until named, matching the go-bag's existing pre-naming text (erb:3065).
  Option (a) is smaller and keeps the cost scene.
- **MAJOR 2: KO or hostile in the lobby leaves `ns_move` stuck at `'lobby'`** (plan:68). The phase exits only cover `'locker'`. If the player KOs or angers `nightshade_lobby` at the desk, `ns_move` stays `'lobby'` for the rest of the run. ATHENA's bark (plan:63) has no `onceOnly` and no `!nightshade_ko`/`!nightshade_hostile` guard, so "From this desk" replays at 1500 ms on every lobby entry over a body. HaX's break-room return (plan:78) waits on `'done'`, so she never comes back. The route bark at erb:788 stays muted by the new `ns_move !== 'lobby'` term. Proof item 10 (KO in the lobby) would hit this. Fix: add exits from `'lobby'` on KO and hostile (`→ 'done'`), add `!nightshade_ko && !nightshade_hostile` to both ATHENA barks, and make each bark `onceOnly`.
- minor 1: the lab bark at about erb:2570 ("Server room had a visitor tonight…") is guarded on `route_log_requested`, `!named` and `!ko`, but has no `ns_move === ''` term. If the setter fires while the player is in the lab (route table row 6), the bark can play as he walks out. Add `ns_move === ''`.
- minor 2: the lab backstop (agent_nightshade mapping 2, plan:46) walks him out toward main_lobby when the lab is first loaded during the `'lobby'` phase. For the walk's length he is visible at the bench while `nightshade_lobby` stands at the desk next door, so there are two copies on two screens. Use an instant hide (setVisible false) for the backstop; the walk only matters when the player sees it start.

## Check 2: the R2 fixes

| R2 item | Status | Note |
|---|---|---|
| B1 trigger | closed | see check 1 |
| M2 tidy guard | closed | the latch at erb:766 is keyed on `ns_move === 'locker' && clearout_met !== true` (plan:67), so a lobby stop cannot tidy |
| M4 second copy | mostly closed | no `room_entered` show; the done-phase walkIn is split into `!all_flags` and `!mole_identified` (plan:48-49). The lab backstop leaves a short double (minor 2). The lobby walkIn (plan:52) has no named+all_flags guard, but the setter always fires before naming, so it cannot be hit in practice |
| M7 tip-off source | open, see major 3 | (a) is fine; (c) adds a false tip-off |
| M9 account class only | wording closed, staging open | see major 1 |
| others (M1, M3, M5, M6, M8, minors) | closed | checked against the response table in R2 |

- **MAJOR 3: beat (c) marks a careful player as having tipped him off** (plan:57). (c) fires when the player looted the locker before the setter (`locker_looted`) and sets `nightshade_tipped_off: true, tipoff_source: 'archive'`. Thorough players often loot first, because the break room holds the archives post-it. Three things then go wrong:
  - the debrief (closing_debrief.ink:227-229) says "And he knew we were coming before we came. Whatever he had time to clear, we will never see now", but the player already holds everything;
  - the warning credit at erb:265 ("NIGHTSHADE: Tipped off before he was named") shows for a player who did nothing wrong;
  - the confrontation has no line for this case: `nightshade_tidied` is false, so the "archive" line at plan:101 never plays and the flag is never explained.
  Fix: (c) sets only `ns_move: 'done'` with no tip-off. The walk back to the bench is enough; he finds nothing to clear. If a tip-off is wanted, give (c) its own `tipoff_source: 'archive_empty'` with a confrontation line ("I went to my locker and it was already empty. So I knew.") and keep it out of the debrief's "whatever he had time to clear" line.
- minor 3: `locker_looted` (plan:60) is derived by three ATHENA mappings, so a save made after looting but before this build has it false. Beats (a)/(b) can use the direct terms (`found_go_bag !== true && found_architect_comms_local !== true && found_deep_state_manual !== true`) instead, which needs no derived flag; (c)/(d) need one mapping per item because conditions have no `||`. The old-save note (plan:189) covers only the tidy.

## Check 3: cost on both sides

- A (stopped): visible in play (the phone line in the narration, plan:88); named in the confrontation (plan:99), the debrief (plan:105), the leash line (plan:108) and the credits (plan:111). Pass.
- B (let): visible in play (the holdall left unzipped, the choice tag "(The papers go with him.)"); named in the confrontation (plan:100), the debrief (plan:106) and the credits (plan:112). Pass.
- Neither dominates. A keeps the evidence and burns him to ENTROPY; B loses the passport and keeps ENTROPY blind. That reads as a real choice.

- **MAJOR 4: B breaks m09 canon.** Under B, `nightshade_tidied` is true. m09_briefing.ink:57-58 and :69-70 read `m08_nightshade_tidied` as "Nightshade cleared his locker before we reached it. The airline kept his booking." Under B the player stood beside him and let him do it, so m09 opens with a false line. Fix, either of:
  - carry `clearout_outcome` into m09 and add a branch there ("You let him clear his locker. The airline kept his booking."); or
  - make B set a separate flag (`nightshade_cleared_in_view`) and leave `nightshade_tidied` for the unseen tidy, with the go-bag variants keyed on either. The first is the smaller change, but it edits m09, so it needs the m09 owner's sign-off.
- minor 4: A's ENTROPY warning has no echo in m09/m10. That is not a contradiction. But the leash line "Whatever he feeds us now, they'll have chosen" (plan:108) is undercut when m09 treats his Tomb Gamma coordinate as genuine (m09_closing_debrief.ink:354; m09 erb:443). Either soften the line ("We'll have to check everything he gives us") or note it for the m09 pass.
- minor 5: the A narration says he moves "the papers and cash into his coat" (plan:86). The go-bag text says "No cash" (erb:3058). Drop "cash".
- minor 6: B's narration has him take "the last of the papers". The tidied go-bag variants (erb:3063-3064) show the bag empty ("No passport, no ticket, no change of clothes"), and the tidy variants also wipe the stick and the brief (erb:3040-3042, credit 275). Either the narration says he takes the lot ("the clothes, the papers, a USB stick from the door shelf"), or B sets a narrower flag than `nightshade_tidied`. This ties in with major 4.

## Check 4: spoken lines

- The new lines are short and in a plain register. The clear-out lines ("Agent. Personal things. I'll be a minute." / "As you like.") fit his voice in suspect_nightshade.ink. The confrontation and debrief lines say plainly what the choice cost.
- The KO and hostile credits at erb:292-293 become room-neutral (plan:115-116). The confrontation's KO/hostile lines (nightshade_confrontation.ink:119-124) are listed as changed; their new text names no room. Pass.
- minor 7: the named ATHENA line "Please wait here for security" (plan:65) is followed by his "I know the way" and a walkOut. Then agent_nightshade mapping 4 walks him back to the lab bench when `!all_flags` (plan:48). Security never comes, and he goes back to work after being suspended. Either change ATHENA's line ("Agent Nightshade, your access is suspended. Security will meet you in the interview suite.") and send the named walk toward the suite (hide on arrival), or have mapping 4 skip `mole_identified`.
- minor 8: the unnamed ATHENA line "a planning-access account is reading your log for tonight" near-repeats the existing route bark at erb:791 ("Your server-room entry has been read from a planning-access account"). A player who hears both hears the same fact twice from the same speaker (story repetition rule). The m3 guard stops them stacking in one visit, not across visits. Reword the new line so it adds something the old one does not, for example "Agent, your access log has been pulled again. From this desk."
- The go-bag state matches: A leaves the full text (erb:3058); B gives the tidied variants (erb:3063-3064), apart from minor 6.

## Check 5: LTH brief compliance

- **MAJOR 5: "New features considered" does not meet the brief** (plan:196-202). For each family the brief asks what the mission already uses, what it could use and which rows, and what was chosen and why. The table:
  - does not say what m08 already uses (the Off-Duty witness, the timed tip-off at erb:1331-1353, the ATHENA route tell at erb:786-791, KO/hostile states);
  - gives no reason for declining physical security devices;
  - does not take up the PX row 11 suggestion in LIFT_LIST (the ops log, A24, with a line naming the account class only) or its fallback (object text, in-room lines). The plan uses in-room lines, which is the fallback, but it does not say so or why.
  Fix: one row per family with those three parts, plus a line that A24 cannot take runtime rows yet, so the fallback is used.
- Probe slice first (C2, plan:145-159): pass. Use the test scenario `test_ns_move`, never a game row. Add to the probe the KO-in-lobby exit (major 2) and the looted-first route (major 3).
- VM flags: untouched. Pass.
- Old-save note (plan:189): present, but it covers only the tidy. Add `locker_looted` (minor 3) and the `ns_move` phase for a save made mid-walk (delayed mappings are lost on reload, npc-manager.js:1145-1210; the room_entered backstops recover it).
- minor 9: the brief asks for a check of HaX's existing break-room mappings before adding new ones. There are none (erb:2791), but the plan should say so.

## Severity table

| Severity | Count | Items |
|---|---|---|
| Blocker | 0 | |
| Major | 5 | 1 staging names the mole; 2 lobby KO/hostile stuck phase + repeating bark; 3 beat (c) false tip-off; 4 B contradicts m09 briefing; 5 New features considered incomplete |
| Minor | 9 | 1 lab bark guard; 2 lab backstop double; 3 locker_looted old saves; 4 leash line vs m09; 5 "cash"; 6 B narration vs tidied variants; 7 "wait here for security" vs walk back; 8 ATHENA line repeats erb:791; 9 HaX mappings check not stated |

## Verdict

**Revise.** B1 is closed: the room-entry setter covers every route, cannot double fire and cannot fire out of KO, hostile or a later phase. The remaining majors are the staging, which points at the mole before the clock step, the stuck lobby phase after a KO, the false tip-off on a looted locker, the m09 contradiction under B, and the brief's features section. All five have small, stated fixes. Under the plan-round rule (plans stop at R3), the planner can apply these fixes without a further full round. A Sonnet delta check on majors 1-4 is enough.

## Planner response (v4)

Plan v4 rewrites `PX_LIFT_PLAN.md` as it now stands. Every finding is fixed; no owner calls.

| Finding | Outcome |
|---|---|
| MAJOR 1 staging names the mole | Fixed with option (a), simplified. New derived `clock_known` (ATHENA: three `global_variable_changed` mappings on `found_timeline`, `found_access_logs_hint`, `found_access_logs`, plus three `game_loaded` twins for old saves). The setter is one rule, 6 rooms, on `found_badge_audit && clock_known`. The tip-off variant is dropped: gated on audit + clock it would be the same rule. The accusation setter is dropped too (it also contradicted "I'll be here when you come back"). A tip-off before the deduction keeps today's off-screen tidy (latch split into an early and an at-the-locker pair), so it still costs. Route table now lists each naming route and shows the walk or lobby beat after both are known; the one exception (phone naming with all four flags in, before leaving the room) is stated. Every naming path needs audit + clock already (director ink:290-302, phone ink:100, erb:893). |
| MAJOR 2 lobby KO/hostile stuck | Fixed. Exits on `nightshade_ko` and `nightshade_hostile` from both `lobby` and `locker` set `done`; HaX returns on `done` with `!hax_ko`. Both ATHENA barks are onceOnly and guarded on `!nightshade_ko && !nightshade_hostile`. Probe item 7. |
| MAJOR 3 beat (c) false tip-off | Fixed. The searched-locker beats (c1-c4) set only `ns_move: 'done'`. No tip-off, no credit, no debrief line. Probe item 8. |
| MAJOR 4 B breaks m09 | Fixed without touching m09. B sets only `clearout_outcome: 'let'`; `nightshade_tidied` stays for the unseen tidy. The go-bag gets its own `let` variants; the lining mappings and credit 272 exclude `let`. A table in the plan walks A, B, both tidies, tipped-and-searched, clean, KO/hostile and triple agent through every m09 reader of `m08_nightshade_tidied` (briefing :57-73, Sorensen door :59 and hatch :127, phone :374-379, debrief :271-287) and each line is true. |
| MAJOR 5 New features considered | Fixed. One row per family with what m08 already uses, what it could use and the rows, and the choice with a reason. Physical security declined (staff in own HQ; revoke_card would dead-end the server room and the VM flags). A24 recorded as PX's suggestion, withdrawn because A24 cannot take an authored runtime row before appendLogRow; the fallback (in-room line, object text on a global, the walk) is named. |
| minor 1 lab bark guard | Fixed: `ns_move !== 'lobby' && ns_move !== 'locker'` (undefined-safe for old saves). |
| minor 2 lab backstop double | Fixed: both lab backstops are instant setVisible false. |
| minor 3 locker_looted old saves | Fixed: no derived flag. Beats (a)/(b) use the direct terms; (c1-c4) use one mapping per item, `nightshade_tidied` included, with the fire-time re-check stopping a second one. Old-save handling now: all "not started" tests are undefined-safe, `clock_known` has `game_loaded` twins, mid-walk reloads have room_entered backstops including the `done` shows. |
| minor 4 leash line vs m09 | Fixed: "We'll have to check everything he gives us." |
| minor 5 "cash" | Fixed: dropped; the narration says papers. |
| minor 6 B narration vs tidied variants | Fixed: B takes the holdall only, and has its own variants; the stick and the brief stay. |
| minor 7 "wait here for security" | Fixed: "Return to your desk. The Director will send for you." His walk back to the bench now matches it and the existing named-before-flags design. |
| minor 8 ATHENA line repeats erb:791 | Fixed: "Agent, your door log for tonight is being read. From this desk." |
| minor 9 HaX mappings | Stated: agent_0x99_person (erb:2789-2815) has no eventMappings today; the new list is all new. |

Other changes found while fixing: HaX's tidy texts (erb:1113-1123, 1389-1403) need no `clearout_met` edits now, since only the latch sets `nightshade_tidied` and it never fires after a meeting. The tidy at the locker waits 15 s (re-checked at fire time) so a player who follows him can meet him. The suite exit (named + all flags) sets `done` so no record walks after he is in the suite. Spoken lines: 11 new voiced (v3 said 12; it was 11 then too), 2 changed voiced, the rest text only. Engine items: none expected; the probe adds `game_loaded` on ATHENA, the 15 s re-check and the suite exit in view.
