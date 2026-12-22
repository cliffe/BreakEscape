# m08 PX lift plan: R2 adversarial review

Plan: `scenarios/m08_the_mole/PX_LIFT_PLAN.md` v2 at 83b23cafe4. Read-only review against the mi3 worktree; erb = `scenarios/m08_the_mole/scenario.json.erb`. Findings are appended per check.

## Check 1: does every naming route pass the lobby beat?

Topology holds for doors: `security_archives` opens only north to `operations_floor` (erb:2426), `director_office` only south to `main_lobby` (erb:1737), the lobby joins north, east and west (erb:639-643), and the audit fires `found_badge_audit` only when the printout is read in the archives (erb:2464; notes read on interact, interactions.js:2247-2260). No route rooms, vents or teleports exist in m08 (grep of the erb). The routes still break the claim in three places.

**B1 (blocker). The tip-off-first route, which most VM players take, shows no act at all.** VM flags are required, so nearly every player enters the server room, which latches `breach_logged` and starts the 240 s tip-off (erb:1335-1346). When that tip-off comes before the audit, C1 sets `ns_move = "locker"` (PX_LIFT_PLAN.md:25). The player is in the server room, three rooms away. The tidy latch includes `operations_floor` and `server_room` (erb:762), and the plan makes `ns_move == "locker"` count as tipped off (PX_LIFT_PLAN.md:35), so the tidy completes on the very next room entry and sets `done`. Nobody can follow, and with `ns_move` no longer `""` the audit trigger never fires (PX_LIFT_PLAN.md:24), so there is no lobby beat either. What this player sees is what they see today: HaX texts and an emptied holdall. Plan line 46 ("he walks out of the lab and is at the locker. A player who follows has the chat") cannot happen from the server room. The same applies to every tip-off made away from the lab: accusing Vector on the ops floor, or knocking down the analyst or the watch officer (erb:1205-1314). This is R1's B1 again on a different route. Fix: send every trigger through the waiting beat. A tip-off sets `ns_move = "lobby"` as the audit does (except when the player is in the lab, where he walks out on `conversation_closed`). Count the tidy latch only from `locker`, never from `lobby`. Or let the audit beat run even after a tidy has finished, with him back from the locker and checking the archive reads.

**M1 (major). The phone naming route never crosses the lobby.** With the Director knocked out or hostile, HaX takes the name by phone once the audit and a clock are in (ink/m08_phone_agent_0x99.ink:100-101 -> `hax_read_1`, :237-287, which sets `mole_identified` and `named_by_hax`). A player can read the audit, walk to Vector on the ops floor or skip him (the both-down case), and name from the archives or the ops floor without entering the lobby. `mole_identified` then sets `done` (PX_LIFT_PLAN.md:41), so he stands at ATHENA's desk until the naming and then vanishes. Credits erb:258-262 show the route is real. The claim "every naming route" (PX_LIFT_PLAN.md:13, :19, :107) is false for the rough route. Fix: say so and accept it as the KO route's cost, or have the naming call show the beat afterwards (he is walked out past ATHENA's desk).

## Check 2: double fire, reload, and his other states

Double fire is covered. Re-reading the printout emits `global_variable_changed:found_badge_audit` again (interactions.js:2249-2262), but the `ns_move === ""` guard and the forward-only phases stop a second run. On a reload, globals are restored without events, so the audit trigger does not fire again. A mapping's `setGlobal` emits `global_variable_changed:<name>` (npc-manager.js:3246-3270), so records can chain on `ns_move`. The gaps are below.

**M2 (major). The tidy fires while he is still waiting at ATHENA's desk.** The latch condition stays `nightshade_tipped_off === true && ...` (erb:766). The plan adds only `clearout_met !== true` and the `locker` trigger (PX_LIFT_PLAN.md:35), with no `ns_move !== 'lobby'`. Any tip-off between the audit and the lobby entry leaves `ns_move` at `lobby`, because the tip-off mapping needs `""` (PX_LIFT_PLAN.md:25). That covers the 240 s breach clock running out, an accusation of Vector on the ops floor, or a bystander KO. The next room entry (ops floor, out of the archives) then sets `nightshade_tidied`, and HaX texts "One of the break-room lockers was opened in the last ten minutes, and not by you." (erb:1399-1403) while he is still standing in the lobby. Plan line 29 then has him walk off with nothing to do. Fix: add `globalVars.ns_move !== 'lobby'` to the latch, and keep the latch from counting until he has left the lobby.

**M3 (major). Hostility is per record, and the plan does not guard it.** The triggers guard `!nightshade_ko` only (PX_LIFT_PLAN.md:24-25). Take a player who punched him in the lab and left him standing. `nightshade_hostile` is set and the engine's hostility is on `agent_nightshade` alone. The audit then hides the hostile lab record and shows a calm `nightshade_lobby` record at ATHENA's desk, who barks and walks. The reverse is also possible: punch `nightshade_lobby`, and the engine fades a hostile walker in place (npc-walk.js:1096-1100). Later `done` shows a calm, talkable `agent_nightshade` in the lab while the credits read `nightshade_hostile`. Fix: guard every phase move and every show on `!nightshade_hostile` as well. Copy the hostile latch and its Restart clear (erb:1038-1060 loop, both mappings) for each new id, and name the list they are appended to (HaX's `agent_0x99`; the plan's anchors at PX_LIFT_PLAN.md:52 never name it).

**M4 (major). "He shows again when `ns_move` is `done`" brings the lab copy back while he sits in the suite.** The lab record already hides on `all_flags_submitted` plus `mole_identified` and on lab entry (erb:2549-2563), because he has been walked to the interrogation suite. The plan's re-application is appended after those (PX_LIFT_PLAN.md:28), so on every later lab entry it runs last and shows him again with `ns_move == "done"`. `done` is the end state on every route, so after the naming there are two Nightshades, one in the lab and one in the suite. The same race runs on the naming itself: ATHENA's `mole_identified -> done` write emits before the lab record's own `mole_identified` hide. Fix: the show condition must carry `!(all_flags_submitted && mole_identified)`. Add a probe item for lab entry after the suite move.

**m1 (minor). `ns_move` changes in the middle of a chat.** An accusation sets `accused_nightshade` while the hub is still open, so `ns_move = "locker"` happens at once (PX_LIFT_PLAN.md:25). Any `global_variable_changed:ns_move` hide on `agent_nightshade` would then remove him mid-chat. Meanwhile `nightshade_clearout` turns visible in the next room, which is loaded and on camera through the open west door. Fix: in the lab case, set `locker` from the walk (`npc_left:agent_nightshade`), not from the tip-off.

**m2 (minor). Pop-ins in front of the player.** The plan's own lab case applies `setVisible:false` "on room_entered:cryptography_lab" (PX_LIFT_PLAN.md:28), so he vanishes as the player walks in. In the break room the same happens to HaX and the clear-out record whenever `locker` begins with the player present. An example is a KO of the Off-Duty Agent there (tip-off `offduty`, erb:1232-1236): Nightshade appears beside the body and HaX disappears. Use `walkOut` or `walkIn` when the player is in the room, and `setVisible` only off camera. The off-duty bark must also guard `!offduty_agent_ko`.

**m3 (minor). Walk and bark order in the lobby.** ATHENA's bark and his `walkOut` are on two NPCs' lists for the same `room_entered:main_lobby` (PX_LIFT_PLAN.md:29), and nothing orders them. ATHENA's existing route-log bark is also `onceOnly` on the same event with `delayMs` 2000, guarded only on `!nightshade_tipped_off` (erb:786-791). Both barks can fire on one entry, 0.5 s apart. Gate the old bark on `ns_move !== 'lobby'`, or order them. A walk with no delay also runs under the Mission Brief popup after a reload in the lobby, where the player spawns.

**m4 (minor). The `walkOut` destination.** Plain `walkOut` picks the first passable door (npc-walk.js:949-995). Pass `to: "cryptography_lab"` so the walk goes west as the plan says.

## Check 3: `ns_move` and re-application against the engine

The design matches how the engine works:
- m08 has no `roomPreload` (grep empty), so the break room and lab records register only when their rooms load (npc-manager.js:450-456).
- `room_entered:<room>` is emitted only once that room's map exists (rooms.js:3762, :3806-3815), so a record's own room-entry mapping hears its room's first entry.
- `setVisible` results are saved and win on register (npc-manager.js:330, :429-433), and `walkOut` saves the hide when it starts (npc-walk.js:1093-1095). A reload therefore keeps the visibility state even before the re-application runs.
- String conditions such as `globalVars.x === 'lobby'` already work in m08 (credits, erb:266-267).

**m5 (minor). Wrong citation.** The rule the plan cites for room-entry re-application is README_scenario_design.md:3162 ("only hears events once its room has loaded"). The cited range, :3196-3219, is the opt-in room preload section, which m08 does not use.

**m6 (minor). A `whenInView` bark needs `delayMs`.** `whenInView` is read only with `delayMs` (npc-manager.js:1934, :1180-1181). The witness bark (PX_LIFT_PLAN.md:32) gives none. It also races the clear-out chat, which opens on the same room entry: once the chat closes and `ns_move` is `done`, the bark's condition is false and it never plays. Give it a short delay and fire it before the chat opens, or drop it, because line 2 already tells the player the same thing (see check 7).

## Check 4: the locker handover

There is no soft-lock. The locker is `lockType: key` (erb:2966-2968), and the server accepts only a key or a lockpick (`unlock_method_matches_lock?`, game.rb:5960, called at :6287). Picks are start kit (erb:1326, :2907), so outcome A always leaves the player a way in, and the locker evidence is not needed for the naming.

**m7 (minor). The key is not always "already handed over".** `gave_locker_key` is set only when the player asks during the interview (ink/m08_suspect_nightshade.ink:108-114), and the interview can be skipped (PX_LIFT_PLAN.md:42). Without the key, picks are the only way in, and picking in view of the Off-Duty Agent sets `locker_seen_picked` and shows the "Seen picking one" credit (erb:264). Say so in the plan. If `nightshade_lobby` or `nightshade_clearout` carries a copy of the key for its KO drop, guard it on `gave_locker_key` so the player cannot end up with two keys.

**M5 (major). The looted case contradicts itself and the bag.** Plan line 29 says the lobby mapping sets `done` when the locker is "already tidied or looted", so he never reaches the locker. Plan line 40 and proof item 6 ("Looted locker, then the audit: lines 9-10 at the locker") expect the looted knot on that same route. A builder will follow one of the two, and the proof cannot pass both. Line 9 ("holding the holdall you already emptied") also contradicts the locker. The holdall is a takeable `notes` item that the player reads, not empties (erb:3048-3070, `onRead` sets `found_go_bag`). "Looted" also counts taking only the stick or only the brief (erb:766), and in that case the holdall is still packed. Fix: pick one behaviour. Then write line 9 to fit any of the three finds, for example: "Nightshade is at locker 0x47, looking at what is left in it."

## Check 5: the KO wiring and the order of the new mappings

The interview task completes from the `nightshade_ko` and `nightshade_hostile` globals (erb:1612-1626), so a KO on either new record still completes it. The KO texts are keyed by id in HaX's list (erb:1000-1013), so they do need copies, as the plan says. `tools/check_mapping_index_drift.rb` exists.

**m8 (minor). The anchors do not name the list for the KO and hostile copies.** PX_LIFT_PLAN.md:33 says "appended last" but never says on which list. The KO texts and the hostile openers sit in HaX's `agent_0x99` list, not ATHENA's (erb:995-1060). Name that list in the anchors at :52 and run the drift check on it.

**m9 (minor). Only one of the two lab credits lines is made room-neutral.** PX_LIFT_PLAN.md:33 replaces "Struck in his lab" (erb:293, `nightshade_hostile && !nightshade_ko`). The KO line next to it, "NIGHTSHADE: Knocked down in his lab before the evidence was in." (erb:292, `nightshade_ko`), is left as it is. A KO in the lobby or the break room would then credit the lab. Both lines need the room-neutral wording (or a room global set by the copied KO mappings), and the anchor at PX_LIFT_PLAN.md:52 should read erb:292-293.

## Check 6: a visible cost on both sides

**M6 (major). A still dominates, and choice 4 promises a cost that never arrives.** A keeps all the evidence and costs nothing. B loses it and gains nothing (PX_LIFT_PLAN.md:38-39, and the plan concedes it at :118). R1's M7 asked for a cost on A or a benefit on B. The planner marked it fixed by dropping row 3, which changes the claim but leaves the choice flat, and the aims ask for choices whose cost the player sees. Choice 4's tag "(Out loud. The off-duty agent is watching.)" (PX_LIFT_PLAN.md:58) follows the pattern of the accusation tag "(Out loud. The whole floor will hear.)" (ink/m08_suspect_nightshade.ink:117), and that one does carry a tip-off. Here nothing follows from it. Fix: give A the cost the tag promises. The witness spreads it: a `tipoff_source` value with its own confrontation line, and Nightshade on guard in the suite (for example, the Tomb Gamma offer withheld). Or give B a benefit: he thinks he has got away with it, so the confrontation opens on his slip. Otherwise drop the tag.

**M7 (major). The tidy that follows the audit beat reads as "you tipped him off", with no tip-off recorded.** The lobby beat moves him without setting `nightshade_tipped_off` or `tipoff_source`. On the fast route and after B, `nightshade_tidied` is then true with source `""`. Three lines read wrong as a result:
- The confrontation falls to "Word reached me before you did." (ink/m08_nightshade_confrontation.ink:159-160), the branch kept for old saves (:134).
- The credits read "GO-BAG: Emptied the night you tipped him off" and "THE USB STICK: Wiped after you tipped him off" (erb:273, :275), and "Never used" (erb:272) is lost.
- HaX says "after you tipped them off" (erb:1394).

Meanwhile "NIGHTSHADE: Tipped off before he was named" (erb:265) and the Director's debrief line (ink/m08_closing_debrief.ink:227-229) stay silent, although he plainly was. Fix: the audit beat sets `nightshade_tipped_off` and a new `tipoff_source` (for example `"archive"`), with its own confrontation line ("ATHENA counts archive reads. One read, tonight."). The plan's tip-off mapping is guarded on `ns_move === ""`, so this new write cannot fire it.

**M8 (major). R1 M8 is only half fixed: HaX still re-tells outcome B.** B sets `nightshade_tidied` in front of the player, and HaX's text then fires 2.5 s later: "One of the break-room lockers was opened in the last ten minutes, and not by you." (erb:1399-1403). Hiding HaX in person (PX_LIFT_PLAN.md:31) does not stop a phone text. The fix R1 asked for, gating the text on the player not having seen it, is not in the plan. Fix: add `globalVars.clearout_met !== true` to erb:1401.

## Check 7: the 14 spoken lines

Lines 3, 5, 6, 8, 10 and 13 read well. They are short, plain and in character.

**M9 (major). Line 1 gives the answer away before the clock step.** The audit printout leaves two suspects inside CL-1 during the window: 0x47 NIGHTSHADE (10:15-11:43) and 0x23 VECTOR (10:24-10:32, then LIB-2) (erb:2463). Phantom is out on the travel desk. The clock step is what separates the two. On the beat's trigger, `found_badge_audit`, ATHENA says "Archive terminal reads for tonight, Agent Nightshade: one." in the lobby (PX_LIFT_PLAN.md:55). He then walks to his go-bag. That hands the player the mole at the moment the deduction should start. PX's own suggestion for row 11 names only the account class "so it gives no suspect away" (tmp/handover/px/LIFT_LIST.md, m08 section). Fix: ATHENA reads the count to the room by class ("Archive terminal reads for tonight, planning staff: one."), and he is one of several who hear it. Better still, move the trigger to the clock evidence (or to `mole_identified`'s precondition set minus the naming), so the act confirms a deduction instead of replacing it. The act stays, and it is the payoff.

**m10 (minor). Line 2 is hard to picture.** A go-bag holds a change of clothes, a wash bag, cash and documents (erb:2976-3070). "Emptying it into his coat pockets" works for cash and papers, not clothes. Use: "...is taking the papers and cash out of it and into his coat."

**m11 (minor). Line 7 contradicts outcome A.** He "zips the holdall shut, puts it back on the shelf", but line 2 had him emptying it into his pockets, so the bag goes back empty. Outcome A says the locker stays not tidied (PX_LIFT_PLAN.md:38), so the go-bag evidence should still be there. Use: "He puts it all back in the holdall, zips it, shuts the locker and walks back to the lab." Relocking needs no unlock action and keeps M5's locker states simple.

**m12 (minor). Line 11 re-tells line 2 in the same scene.** The witness bark fires as the player walks in on the same act that line 2 has just described (story repetition rule: no cross-NPC re-tells). Either cut it or give it something the narration does not say ("That's the second time tonight he's been in that locker.").

**m13 (minor). Line 12 is vague.** "After that I stopped pretending" does not say what changed. Plain version: "You made me put the bag back in front of a witness. I knew then I wasn't walking out of here."

**m14 (minor). Line 14 can be false.** The changed breach text says "he'll be moving" (erb:1488). If `ns_move` is already `lobby` or `done`, or he is KO'd or named, it reads wrong. Gate the extra clause on `ns_move === ""`, or keep the old text and add the clause as a second, conditional message.

## R1 fixes confirmed

| R1 | Status in v2 | Where |
|---|---|---|
| B1 | Not confirmed. The new trigger misses the tip-off-first route and the phone naming route | R2 B1, M1 |
| M1 | Confirmed | PX_LIFT_PLAN.md:35 |
| M2 | Fixed in the design (phase global, re-applied on room entry) | Check 3 |
| M3 | Fixed: no soft-lock, picks are start kit (erb:1326, :2907) | Check 4 |
| M4 | Fixed in the design | PX_LIFT_PLAN.md:33 |
| M5 | Partly fixed. The hostile and tidy guards are still open | R2 M2, M3 |
| M6 | Partly fixed. Looted states contradict, and lines 2 and 7 contradict the bag | R2 M5, m10, m11 |
| M7 | Not fixed. Row 3 was dropped, and A still dominates | R2 M6 |
| M8 | Partly fixed. HaX in person is hidden, but her phone text still re-tells B | R2 M8 |
| m1 | Not confirmed. Plan :29 and :40 disagree | R2 M5 |
| m2, m3 | Confirmed | |
| m4 | Partly fixed (plan says so) | R2 m1 |
| m5-m9 | Confirmed | |

## Severity table

| Severity | Count | Findings |
|---|---|---|
| Blocker | 1 | B1 |
| Major | 9 | M1, M2, M3, M4, M5, M6, M7, M8, M9 |
| Minor | 14 | m1-m14 |

## Verdict: revise

B1 and M4 break the beat on real routes. M9 gives the answer away. M6 and M7 leave the choice without a cost the player can see. The engine supports the design (Check 3), so all of these can be fixed in the plan without engine work.

## Planner response (v3)

| Finding | Outcome |
|---|---|
| B1 | Fixed. One setter rule: ATHENA's `room_entered` loop over six rooms, on audit read or tip-off, plus the lab accusation close. The route table in C1 shows every route reaching the lobby after the setter, using erb:2426, :639-643, :2486-2490 and :2643. The exceptions are KO first (he cannot act) and hostile (he fights on screen). |
| M1 | Fixed. Phone naming needs the audit (phone ink:100-101), so the setter fires on operations_floor first; beat (e) plays with the named ATHENA bark. |
| M2 | Fixed. The tidy latch erb:766 is keyed on `ns_move === 'locker'` and `clearout_met !== true`, so it cannot fire while he is in the lobby. |
| M3 | Fixed. Hostile latch and KO texts are copied for both new ids on HaX's `agent_0x99` list; each new record has `globalVarOnKO: nightshade_ko`; the setter and beats guard `!nightshade_hostile`. |
| M4 | Fixed. The done-phase walkIn is split into two mappings (`!all_flags_submitted`, `!mole_identified`), and there is no `room_entered` show; probe item 7. |
| M5 | Fixed. The looted knot is dropped. With a looted locker, beat (c)/(d) sends him back to the bench. |
| M6 | Fixed. A keeps the evidence but ENTROPY is warned (on screen: the phone line); B loses the passport but no warning is sent. The cost is named in the confrontation, debrief and credits for each outcome. |
| M7 | Fixed. Beats (a)/(c) set `tipoff_source: 'archive'`; there is a new confrontation line for it; credits erb:273/275 are reworded so they hold for any source. |
| M8 | Fixed. `clearout_met !== true` is added at erb:1401 and erb:1392. |
| M9 | Fixed. ATHENA's unnamed line gives the account class only; the clock step still decides who. |
| m1 | Fixed. The phase is set at the start of each walk, and beats wait for `whenPerceivable`, so `ns_move` never changes inside a chat the player has open. |
| m2 | Fixed. walkIn mappings have delays and room backstops; probe item 1. The witness bark (and its `!offduty_agent_ko` need) is cut. |
| m3 | Fixed. ATHENA's bark runs at 1500 ms and the walk at 4000 ms; erb:788 is gated on `ns_move !== 'lobby'`; probe item 3 covers the popup on reload. |
| m4 | Fixed. Walks use `{to:'cryptography_lab'}`, `{to:'main_lobby'}` and `{to:'break_room'}`. |
| m5 | Fixed. The cite is now README_scenario_design.md:3162. |
| m6 | Fixed. The witness bark is cut; all beat mappings use `whenPerceivable` with delayMs. |
| m7 | Fixed. The new records hold no key; the plan relies on either key route (suspect_nightshade.ink:108-114 or picking, credit erb:264). |
| m8 | Fixed. HaX's `agent_0x99` list is named as the target for the copies. |
| m9 | Fixed. erb:292 and :293 are now room-neutral. |
| m10 | Fixed. The narration line is adopted in close to the suggested form. |
| m11 | Fixed. Adopted, and extended with the phone line that shows A's cost. |
| m12 | Fixed. The old line 11 (witness re-tell) is cut. |
| m13 | Fixed. The old line 12 is replaced by the stopped/let confrontation lines. |
| m14 | Fixed. The old line 14 is dropped; erb:1488 is unchanged. |
| BE0 requirement | Fixed. The cost is on screen in narration A/B, and the debrief line for each outcome is in the plan (C1, "Where the cost is named later"). |
| PX note 1 | Adopted: the leash + stopped debrief line. |
| PX note 2 | Declined: it is not row 11. |
