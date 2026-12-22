# m10 Full Disclosure: PX lift plan (parts 1 and 2, R1 findings applied)

Status: parts 1 and 2, revised after review round 1 (PLAN_R1_REVIEW: M1 to M4, m1 to m6, n1, n2; each applied below, one-line list in the Part 3 handover). Rows 7 and 11 and the Ghost trim are specified with anchors, routes and test pins. Part 2 changed two part-1 calls, with reasons: the counter-trace fires on the console kill only (not on a second share dying in the gallery), and the debrief does not name it (Tesseract does, once). R1 changed more: the counter-trace now keys on Zero Day's kill alone, the recall splits into a state row and three bark rows, the banner moves to the schedule terminal, and the guards' back-off lines say only what the engine enforces. The skill read-through is still owed (Part 3 handover). Line numbers are `scenario.json.erb`, `ink/m10_guards.ink` and `ink/m10_phone_agent0x99.ink` on `design/m10-lift`, re-read at af6f9c1478. No codes, passwords or flag values appear here. All new player-facing lines are drafts for npc-dialog-review at build time, then TTS.

Kind of game: SAFETYNET campaign mission. TV spy thriller, HaX the handler, ENTROPY the enemy, VM flags 2 to 4 required and diegetic. m04 onward rule: recommended calls taken here, nothing goes to the owner.

Target rows (PX R6 scores, LIFT_LIST.md:220-227): 7 Progressing (3) and 11 Antagonist acts (3). Also PX's drag item: the Ghost call ends on a one-option "Understood." click.

## Row 7: the hall guard re-catch

### What holds on main now (checked)

- The hall guards are built in one ERB loop (`scenario.json.erb:4008-4050`). Each has a sight cone (`los`, 160 px, 110 degrees, `visualize: true`) and `challengeOnSight` with a 30 s cooldown (`:4028`).
- First sighting opens `hall_a` / `hall_b` once (`:4032`). After a Back off, every later sighting reopens `<id>_final` while `!_engaged && !_backed_off` (`:4034`, cooldown 30000).
- The #427 latch (`hall_a_backed_off`, set in ink `m10_guards.ink:229`) is cleared by leaving the hall (`:4039`), by itself 15 s later (`:4041`, MI1), and at once by touching any of the four consoles on the row (`:4043-4046`). So using the release console in plain view is meant to be a fresh sighting, and PX's catch at about 37 s (R7c) is the design working as written, not a bug.
- **What the engine enforces (M4, read this before any guard line):** the latch has no spatial boundary. Once it clears (leave the hall, 15 s grace, console touch) any new sighting in the cone reopens `_final`, subject to the 30 s sight cooldown. Leaving and re-entering the hall counts as a fresh sighting. No door and no row of consoles is a boundary the guard honours. So guard lines promise only "keep out of my sight" and a consequence for being seen again, never "stay by the door" or "stay off the row". Test pin: `test/js/m10-hall-guard-backoff.test.mjs:123-148` (latch clears, 15 s grace) stays as is.
- `hall_a_final` (`m10_guards.ink:249-266`) without the team opens on "I told you. Floor, now." with `#hostile` on the line itself; its one option is the fight. `hall_b_final` (`:308-325`) is the same for the east guard.
- The back-off lines: A "Get out of my hall. Come back in and it's the floor." (`:233`); B "Stay off the row. Come back and I won't ask." (`:297`).
- #487's "Take the call" lock and the stair call passed PX R7a/R7b on a4145355c5; nothing more is owed there.

New finding (worth a proof check, cheap): the case PX hit is the no-team case. `hall_team_present` is cleared on hall entry by HaX (`:1954`) and set true by any raid copy revealed in the hall (`raid_copy` lambda, `:3078-3086`). Quintero's hall copy (`:4053`, arms `[nil]`) shows whenever `breach_open && !quintero_ko && officer_out !== 'quintero'` (`raid_guard`, `:3072-3073`). PX R7c seeded `--start-room power_room` with no `breach_open`, so no team copy showed and the menu had no "(Wave the team up behind you.)". On a played route the wave option is offered in the first chat unless Quintero is knocked out or wrongly accused. The fix below still matters for that case (and for any player who ignores the wave), but its reach is narrower than R7 suggests. **[proof: confirm]** a played route reaches the hall with the wave option.

### Call: option (b), with the "Last warning" folded into the second catch

Taken (m04 onward rule). Why (b) over (a):
- (a) makes the console a safe zone: the guard ignores a stranger working the release console in his sight, then catches only a player who lingers. That reads false in a spy thriller, needs a new "console session open" global keyed on a chat that the console opens, and the lingering catch still has no cue.
- (b) makes the guard's words match what the engine does: his trigger is sight (the cone is drawn on screen), and the consoles are what he guards. The player learns a rule they can play against: wave the team, slip past while his cone is turned, take a warning, or fight.
- PX asked for a "Last warning." bark before the second catch. A bark plus a catch tells the same thing twice (story repetition rule). Instead, the second catch itself is the last warning and carries the non-fight way out, and the third catch is the fight. Each line names the next consequence truthfully, so there is a visible ladder and no hidden clock.

### Changes (ink only for guard A; one ink line pair and one mapping value for guard B)

**R7.1 Guard A back-off line** (`m10_guards.ink:233`, found by "Get out of my hall.")
- Before: `Guard: Get out of my hall. Come back in and it's the floor.`
- After, by warning count after the increment at `:227` (`{hall_a_warnings >= 2: ... | ...}` in `hall_a_warn`):
  - first back-off (warnings 1): `Guard: Keep out of my sight. See you in here again, you'll regret it.`
  - second back-off (warnings 2): `Guard: Last warning. See you in here again and you're on the floor.`
- Update the comments at `:230-232` to say what the engine enforces: sight after the latch clears, a console touch clears it at once, no door or row boundary. The word "door" is dropped from every guard line (the hall has two doors, west and east, so it named neither reliably).

**R7.2 Guard A second catch gets a non-fight way out** (`hall_a_final`, `:249-266`). Restructure so the first reopen after one Back off (`hall_a_warnings == 1`) is a warning, and only a reopen at `hall_a_warnings >= 2` is the hostile line. The hands-up reply is the same pair of lines as the back-off (first one at warnings 1 to 2 uses the "Last warning" line, since the increment makes it 2):
```
=== hall_a_final ===
{hall_guards_stood_down:
    -> passed
}
{hall_a_warnings < 2 or hall_team_present:
    Guard: I said keep out of my sight.
- else:
    ~ hall_a_engaged = true
    Guard: I told you. Floor, now. #hostile:hall_guard_a
}
+ {hall_team_present} [(Wave the team up behind you.)]
    -> hall_stand_down
+ {hall_a_warnings < 2 and not hall_team_present} [(Hands up. Back off.)]
    ~ hall_a_warnings = hall_a_warnings + 1
    ~ hall_a_quiet = true
    ~ hall_a_backed_off = true
    Guard: Last warning. See you in here again and you're on the floor.
    #exit_conversation
    -> hall_a
+ [(Stand your ground.) (Fight him.)]
    ~ hall_a_engaged = true
    #hostile:hall_guard_a
    ~ grd_quiet = true
    #exit_conversation
    -> fight
```
Builder notes: the hands-up label must not contain "fight" and its body must contain neither `#hostile:` nor `-> fight` (`m10-hostile-choice-cues.test.mjs:42-47`, `startsFight`). Keep the team-present text "I told you. Floor, now." if npc-dialog-review prefers it there (team present means the wave is offered and nothing turns). Setting `hall_a_backed_off` re-arms the latch, so the 15 s grace and console-touch clear apply again (no mapping change). The Respawn mapping (`scenario.json.erb:1845`, `engaged` false, `warnings` 2) already sets `hall_a_warnings: 2`, so a reset guard goes straight to the hostile line, as now. The click path (`hall_a` opener at warnings 1, "Last time. Turn around.", `:206-207`, then `hall_a_warn`'s Back off while `< 2`) is unchanged and also ends at 2, so both paths give at most two non-fight exits.

**R7.3 Guard B, same shape.** Back-off line `:297` (Back off is offered only at `hall_b_warnings == 0`, `:293`): before `Guard: Stay off the row. Come back and I won't ask.`, after `Guard: Out of my hall. I see you again, I'll deal with you.` (MI1 decision: B must not echo A, so B has its own lines.) `hall_b_final` (`:308-325`) gets the same warning branch at `hall_b_warnings < 2`: opener "I told you. Keep out of my sight.", label "(Hands up. Back off.)", reply "That's twice. Next time you don't get up." (B's own last-warning line, not A's). The third catch stays "That was your chance. Down, now."

Her Respawn mapping (`scenario.json.erb:1846`, `engaged` false, `warnings` 1) changes to `2` (value change in place, index unchanged). One-line reason (n2): B's Back off is offered only at warnings 0, `_final` warns at 1 and goes hostile at 2 and above, so a respawned B at 1 would get a second free warning she never had; at 2 she goes straight to the hostile catch, as A does.

No new globals in row 7, no new mappings, no timing change (15 s latch, 30 s sight cooldown untouched).

Friction cost: one extra short chat for a player caught twice without the team; in return the second catch is no longer a forced fight.

Voiced lines (row 7, MI1 applied): new texts 4, 4 clips (A second-catch opener "I said keep out of my sight."; A second back-off and hands-up reply "Last warning. See you in here again and you're on the floor." (one text, used at both A sites); B second-catch opener "I told you. Keep out of my sight."; B last-warning "That's twice. Next time you don't get up."), changed 2 (A first back-off "Keep out of my sight. See you in here again, you'll regret it."; B first back-off "Out of my hall. I see you again, I'll deal with you."), retired 2 (old back-off clips). Option labels are not voiced.

Ink routes (grep of `scripts/ink_runtime_check/m10_routes/`): `r341_guard_backoff_names_sight.json` pins the old A back-off line in `said` (`:4`; it picks "Move." then "Back off" and expects warnings 1 and the latch): update `said` to the new first back-off line. `r342_guard_backoff_latch_clears.json` drives `hall_a`/`hall_b` Back off and the latch values only (no text): unchanged. `r290_guard_hall_stand_down_break_line.json` pins the stand-down line: unchanged by row 7. New routes: `r344_hall_a_second_catch_warns` (back off; open `hall_a_final` at warnings 1, no team: says "I said keep out of my sight.", no `#hostile`, hands-up offered and taken, says the "Last warning" line, warnings 2, latch true); `r345_hall_a_third_catch_fights` (open `hall_a_final` at warnings 2: hostile line, `hall_a_engaged` true); `r346_hall_b_second_catch_warns` (B's twin at warnings 1). Prefix note (n1): `r342` already has two files (`r342_arakawa_exit_varies.json`, `r342_guard_backoff_latch_clears.json`), a pre-existing clash; no new route id reuses a taken prefix (nothing exists at r344 or above, builder re-checks the folder before writing).

Test grep (done, `--exclude-dir=log`, `test/`): no test pins "Get out of my hall", "won't ask" or "Floor, now". Touching row 7:
- `test/js/m10-hall-guard-backoff.test.mjs`: tests at `:84-94` read the `_final` sight condition (unchanged, passes). `:107-109` read the first-sight row (row 11 adds a term to it, see below; the assertions still hold).
- `test/js/m10-hall-guard-backoff.test.mjs`: also `:74-82` (back off sets `warnings` 1 and the latch, unchanged), `:101-110` (first-sight row at `warnings === 0`), `:123-148` (latch clears, 15 s grace: unchanged, option 1 keeps the engine), `:127` (names the four console-row ids).
- `test/js/m10-hostile-choice-cues.test.mjs:42-47`: every fight choice in `hall_a_final`/`hall_b_final` must end "(Fight him.)"/"(Fight her.)" and no calm choice may contain "fight". The R7.2 labels comply; "(Hands up. Back off.)" must not gain the word, and its body has neither `#hostile:` nor `-> fight`.
- No `m10-r5-r1-rows` pin was found by this grep; part 1's guess at it was wrong.

## Row 11: ENTROPY acts when the second share dies (ROUGH route)

### Engine check (done)

- No runtime ops-log row exists. `grep -rn appendLogRow` over `public/break_escape/js`, `app`, `lib` finds nothing. A24 is write-side only, recording the player's own actions (`docs/ACCESS_AND_NETWORKS.md:60, :957-961`), and "Only `scenarios/test_ops_*` and `scenarios/demo_ops_*` may declare `logSources` for now" (`:965`, `:990`). The enforcement point was not found in `scripts/validate_log_rows.rb` or `app/models/break_escape/ops_log.rb` by a grep for those prefixes **[part 2: find it, e.g. `scripts/validate_scenario.rb`, for the record only]**.
- So the ops-log half of PX's proposal waits on MS2's appendLogRow item. This plan uses the brief's fallback: object text variants keyed on a global for the screen, in-room barks, and a guard routine change.

### What the anchors show (part 2)

- The console kills once. `console_menu` (`ink/m10_phone_agent0x99.ink:721-736`) sets `head_start_killed` to `zero_day`, `ghost` or `trace`, each only while it is `""`. So the console never kills both shares.
- The other share dies elsewhere: resale by Ghost's call (`ghost_sale` "stopped", `scenario.json.erb:1875-1876`, or never live: `share_resale` stays "none"); Zero Day's by Victoria (`:1992-1994`) or Vos (`:1995`, `:2108`), both in the gallery, after the hall. Console kills: `:1937` (Zero Day), `:1945` (resale).
- So on ROUGH the usual order is: resale dead at the Ghost call, then the console kills Zero Day's. The reverse (console kills the resale, Victoria or Vos stops Zero Day's) ends the second share in the gallery, where a hall-console counter-trace would be false.
- **Change from part 1, then from part 2 (M3):** the counter-trace now fires on Zero Day's console kill alone (`head_start_killed` becomes `zero_day`). "Kill Zero Day's." is offered only while `share_zero_day == "live"` (`m10_phone_agent0x99.ink:722`) and `console_menu` is the only ink writer of `head_start_killed` (`:723`, `:728`, `:733`; mappings `:1937`, `:1938`, `:1945` react to it), so the console really did stop a live ENTROPY share and a counter-trace is true on every route that sets it. The resale kill (`"ghost"`) and the trace pick (`"trace"`) give none. No resale-state gate: part 2's `share_resale !== 'live'` term is dropped, because a live resale left to run is still a console kill of Zero Day's. A second share stopped in the gallery gets no counter-trace (Tesseract's "Nothing went out at four." stands there as now).
- KO records (M1): Mercer has `"globalVarOnKO": "mercer_ko"` (`scenario.json.erb:3998`; engine `npc-hostile.js:766-783`), declared in `globalVariables` (about `:5083`) and `m10_carryover_vars.ink:330`. The hall guards have none yet, which is why a recall bark could not tell a KO'd guard from a live one.
- Room order (`dungeon_graph.md:637-643`): power room, server hall, gallery (stair door east), core. The hall connects west to the power room and east to the gallery (`scenario.json.erb:3963`). Guard B patrols the east end (13.6 to 17, row 8, `:4010`), between the console row and the gallery door, so a re-armed B stands on the player's way out.
- Patrol resume (engine, read): `patrolOverride` is a `goToAndStay` (`npc-manager.js:2785-2802`). An eventMapping can run `"actions": [{ "type": "resume_patrol", "npc": "<id>" }]` (`npc-manager.js:2907-2909`, `apply-actions.js:779-799`), which calls `resumePatrol` (`npc-behavior.js:475-487`): it restarts the authored patrol after an override and is a no-op on a guard still patrolling. Not saved: after a reload the guard is back on his authored patrol, and the hall's room-entry row (`:4037`) only stops him again while `hall_guards_stood_down` is true. Sight re-arms because `challengeOnSight.skipIfGlobal` is `hall_guards_stood_down` (`:4028`). So the recall can clear the stand-down for real.
- Engine catch found: after a stand-down by wave in the first chat, `hall_a_warnings` is 0 and the first-sight row (`:4032`) is `onceOnly` and spent; the `_final` row (`:4034`) needs warnings above 0. Clearing the stand-down alone would give guards who patrol and never challenge. The recall therefore needs its own sight row and knot (below).
- `hall_guards_stood_down` is read only in `ink/m10_guards.ink` (`:198`, `:250`, `:269`, `:309`, set `:373`) and the guard rows; no other ink or debrief reads it (scenario_grep over the other m10 ink).
- Console screen (M2): a click on `release_console_controls` always opens HaX's `console` chat (row `:1936`), and `interactions.js:2468` (`if (callStartedByClick && !isInventoryItem) return;`, flag computed `:1003-1008`) returns before any observation shows, so an observation on that object is never seen on click. `hall_console` is a `vm-launcher` that opens the launcher minigame (`interactions.js:1540-1547`): also no. `schedule_terminal` starts no call (the only object-click call rows are `:1936` and `:1917`) and is readable: `readInPlace` (`interactions.js:2217-2222`) shows `gameDisplayParts` (`:865-873`): title, the observation in `<em>`, then the text, with `observationVariants` resolved first-match by `examineTextFor` (`:841-857`). The Release Console Screen (`clock_server_hall`, `:4069-4082`) carries header-derived countdown variants I cannot read, so a first-match entry there could hide the countdown: not used.
- Debrief: `six:numbers_core` (`ink/m10_six_oclock.ink:407-429`) has no trace or "face" line. Netherton's `else` line is "The cells got nothing at four." (`:419`).

### Changes

**R11.1 Setter** (one mapping on `agent_0x99`, appended last; `&&`-only):
```
{ "eventPattern": "global_variable_changed:head_start_killed", "condition": "value === 'zero_day'", "onceOnly": true, "setGlobal": { "zd_counter_trace": true } },
```
Keyed on `value === 'zero_day'` only (M3). It is true on every route that sets it, including `head_start_out` "ghost" (Zero Day's killed at the console, Ghost's buyers still got the other share). New globals (scenario `globalVariables`, next to the hall globals at `:4982-4987`, and `m10_carryover_vars.ink`, next to `:195-200`; default false, not exported): `zd_counter_trace`, `zd_guards_recalled`, plus the two KO globals `hall_a_ko` and `hall_b_ko` (declared beside `mercer_ko`, never cleared). `zd_hall_rearmed` from part 2 is dropped: `zd_guards_recalled` does its job, which gives one state row (below).

**R11.2 Banner on the schedule terminal** (unvoiced; M2, m1): `schedule_terminal` (`:4140` area) gets a new first `observationVariants` entry, before the existing flag2 variant:
`{ "condition": "globalVars.zd_counter_trace === true", "value": "A red banner runs across the staging copy: SHARE REVOKED. COUNTER-TRACE ON THE HALL CONSOLE SESSION. SOURCE LOGGED." }`
Neutral on purpose (m1): it does not say "both shares dead", which is false when the resale was never made or is still live. Engine cites are in the Console screen anchor above. The schedule text stays below it (`textVariants` untouched), and touching the terminal also clears the guard latch (`:4045`), so reading it costs nothing new. It is an optional re-read, so the player may never see it: the bark and Tesseract's line carry the beat, and HaX does not read it out (that would be a re-tell). `release_console_controls` and `hall_console` are not used (reasons above). Proof item: click `schedule_terminal` after the kill and read the `<em>` banner.

**R11.3 Recall** (guard loop, appended after the console-touch rows and the 15 s grace row; the ERB emits the state row and twin only for `hall_guard_a`, so they fire once). Every new row ends with `&& !globalVars.closing_done`, the after-end term the stand-down row at `:4037` already uses; the `after_end_json` check at `:4030` is a builder check (its definition is in the header I did not read).
- **State row, no bark** (M1): `conversation_closed:agent_0x99`, condition `globalVars.zd_counter_trace === true && !globalVars.zd_guards_recalled && !globalVars.closing_done`, onceOnly: `setGlobal { hall_guards_stood_down: false, zd_guards_recalled: true }`, `actions` resume_patrol for both guards. Setting `hall_guards_stood_down` false when it was already false is harmless, and `resume_patrol` is a no-op on a guard already on patrol (`npc-behavior.js:475-487`), so one row covers stood down and not stood down. The close event is `conversation_closed:agent_0x99` from `phone-chat-minigame.js:3671-3682` (skipped for `_closingForCall` or a suspended chat; `:2158` uses the same pattern).
- **Twin** on `room_entered:server_hall`, same condition and effects, appended last (after the `:4037` stop row; either order ends with the guards patrolling), for a reload between the kill and the chat close.
- **Three bark rows, mutually exclusive** (M1, m3): each keys on `global_variable_changed:zd_guards_recalled` with `value === true`, `"barkDelay": 2500`, plus `&& !globalVars.closing_done`, and the speaker's own KO global and engaged state. `setGlobal` emits that event (`npc-manager.js:3270-3272`). `barkDelay` (`:1942`, `_delayBark` `:2103-2140`): the state effects run at once and only the bark waits; it lapses if the NPC is KO'd (`isNPCKO`, `:2120`), the condition no longer holds, or the NPC left the room. An immediate bark (`_speakMappingBark`, `:3557-3600`) has no KO check, hence the delay and the KO globals.
  - A speaks, on guard A: `!globalVars.hall_a_ko && !globalVars.hall_a_engaged`.
  - B speaks when A is KO'd: `globalVars.hall_a_ko === true && !globalVars.hall_b_ko && !globalVars.hall_b_engaged`.
  - B speaks when A is engaged and not KO'd: `!globalVars.hall_a_ko && globalVars.hall_a_engaged === true && !globalVars.hall_b_ko && !globalVars.hall_b_engaged`.
  - Both down: silence (no row matches). Bark text: "Desk says someone's been at the console. Eyes open." (R2 MINOR 3; was "Back to posts.", which assumed a stand-down.)
  - The bark follows the stair toast (row `:2164`, an immediate `hint` "Stair's open." on `head_start_killed` when `gallery_open`) by 2.5 s, so the two do not land together (m3). Live proof checks both are readable.
- Builder checks: `globalVarOnKO` set on both guards in the loop (`"globalVarOnKO": "<%= wv %>_ko"`, after the `voice` line); the three bark rows evaluate as specified under `safeEvaluateCondition`; `tools/check_mapping_index_drift.rb main` after the appends.

**R11.4 Recall sight row** (guard loop, appended last, both guards; B keeps `"delayMs": 4000`): `player_spotted:<%= gid %>`, condition `globalVars.zd_guards_recalled === true && !globalVars.hall_guards_stood_down && globalVars.<%= wv %>_warnings === 0 && !globalVars.<%= wv %>_engaged && !globalVars.<%= wv %>_backed_off && !globalVars.closing_done`, `targetKnot` `<wv>_recalled`, cooldown 30000, `onceOnly: true` (R2 MINOR 1, so closing the chat with X cannot reopen it every 30 s). Add `&& !globalVars.zd_guards_recalled` to the first-sight row (`:4032`), condition edit in place, so a click-only earlier wave (row unspent) cannot open two chats. Warnings above 0 already reach `_final`, which with the R7 ladder is the right knot.

**R11.5 Recall knots** (`ink/m10_guards.ink`, new, after `hall_b_final`):
```
=== hall_a_recalled ===
{hall_guards_stood_down:
    -> passed
}
Guard: Desk says you were on that console.
+ {hall_team_present} [(Wave the team up behind you.)]
    -> hall_stand_down
+ [(Hands up. Back off.)]
    ~ hall_a_warnings = hall_a_warnings + 1
    ~ hall_a_quiet = true
    ~ hall_a_backed_off = true
    Guard: Keep out of my sight. See you in here again, you'll regret it.
    #exit_conversation
    -> hall_a
+ [(Stand your ground.) (Fight him.)]
    ~ hall_a_engaged = true
    #hostile:hall_guard_a
    ~ grd_quiet = true
    #exit_conversation
    -> fight
```
The recalled openers must not say "Break's over": the recall also reaches guards who never stood down. `hall_b_recalled` is the same with "Desk wants you out of here.", "(Hands up. Back off.)", the R7.3 first back-off line, and "(Fight her.)". The back-off replies reuse the R7.1/R7.3 first back-off clips. Add `hall_b_recalled` to the "her" list and `hall_a_recalled` to the "him" list in `test/js/m10-hostile-choice-cues.test.mjs:42-47`; the fight choice alone carries `#hostile` / `-> fight`, the hands-up body neither.
- `hall_stand_down` (`m10_guards.ink:372-378`) gets one variant for a second wave, keyed `{zd_guards_recalled: Guard: Fine. Desk can come down and do it themselves.| Guard: That's more of you than they pay me for. I'm on my break.}` (the plain line stays for the first wave; `r290` keeps passing).

**R11.6 Named once** (`ink/m10_tesseract.ink`, `arrival`, after the head-start block at `:114-128`, before the Narrator line at `:129`):
`{zd_counter_trace: Dr Adrian Tesseract: Zero Day traced you at that console. They know your face now.}`
- Placement (`ink/m10_tesseract.ink:113-128`): `arrival` is an if-chain on `head_start_out` / `head_start_killed == "zero_day"` / `victoria_gallery` / else; the new line goes after the chain, outside it, so it plays on every route that set the flag, including `head_start_out` "ghost".
- **Change from part 1:** PX's "You cost them two buyers" is false when the resale never went on sale (`share_resale` "none"); the new line is true on the one setter route (M3).
- **Change from part 1:** no debrief line. `numbers_core` has no re-tell today, but a Netherton line after Tesseract's would be a cross-NPC re-tell (story repetition rule). Tesseract, the antagonist, names the act; HaX does not.

### Lock graph check (done)

The gallery stair door is in the hall's east wall and every route to the core crosses the hall after the console. With the hall re-armed, every case keeps a non-fight way through: team present (wave again, one chat), no team (R7 ladder: hands-up twice, then the fight; guards' cones can be slipped), and the fight itself is a playable route as now. Flags 2 and 3, the cut, the stair lock (Ghost or HaX), Fonoti's code card and Gary's clone are untouched; no lock gains a condition. No required route passes only through a re-armed guard.

Voiced lines (row 11): new texts 7 (the radio bark; the A recalled opener; the B recalled opener; the two desk-aware `_final` openers, R2 MINOR 3, "Console's been touched, and here you are again." and "Desk flagged the console. And you're back."; the second-wave stand-down line; Tesseract's line), 9 clips (the bark is spoken by A, or by B in the two fallback rows, so 2 clips; the second-wave line has 2 voices). Unvoiced: the schedule-terminal banner and option labels. Reused: the first back-off clips from R7.

Ink routes, new: `r347_counter_trace_console_kill` (kill Zero Day's at `console` with `share_zero_day` "live": `head_start_killed` "zero_day"; the setter is a mapping, so the route seeds `zd_counter_trace` true and the mapping test covers the rule); `r348_no_counter_trace_trace_pick` (the trace pick: `zd_counter_trace` stays false, and a variant with the resale kill: stays false); `r349_tess_arrival_counter_trace` (`head_start_out` "none", `head_start_killed` "zero_day", `zd_counter_trace` true: says "Nothing went out at four. You were thorough." then the new line; plus a variant with `head_start_out` "ghost" that still says it); `r350_hall_a_recalled_wave_again` (`zd_guards_recalled` true, team present: wave, says the second-wave line). Existing `r96_arrival_trimmed_cold_nothing.json` pins "Nothing went out at four." with no trace: add `notSaid` for the new line. Row 11 is mapping-side for R11.1-R11.4, so the routes cover only the ink; the mappings need a test (below) and the live leg.

Test pins for row 11:
- `test/js/m10-hall-guard-backoff.test.mjs:161-166` asserts the last console-touch row is the last row in the guard list (`lines[at + 1]` is `],`). Appending R11.3/R11.4 breaks it by design: change it to "after the grace row and before the row-11 recall rows".
- `test/js/m10-share-console-mapping.test.mjs:34-35` finds one `release_console_controls` object (unchanged).
- New mapping test: the setter fires on `zero_day` only (not `ghost` or `trace`); the state row and twin; the three bark rows evaluate as specified under `safeEvaluateCondition` (the backoff test's harness at `:47-66` does this already), one case each: A KO'd so B speaks, both KO'd so silent, A engaged so B speaks; and each new row carries `!globalVars.closing_done`.
- `test/js/m10-hostile-choice-cues.test.mjs:42-47`: add the two recalled knots, as above.

Friction cost: low. No timer or difficulty change. The re-armed hall costs a stood-down player one more chat (wave again) or the hands-up warning.

## PX drag item: the Ghost call's one-option "Understood."

R7a: the call ends on a lone "Understood." pick. Anchors: `ghost_close_und` (`ink/m10_ghost_phone.ink:221-224`) and its twin `ghost_close_got` ("Got it.", `:216-219`). The comment at `:212-214` says the phone closes about 3 ms after the last line, which is why the picks exist. That is stale: since EH1 (20 Dec) a voiced call that ends on `#exit_conversation` after an NPC line lets the clip finish and holds a read floor of 50 ms a character, 1.5 s to 6 s, and a tap closes it (`phone-chat-minigame.js:55-65`, `_holdVoicedCallExit` `:2950-2962`; ringer calls the same, `_exitRingerCall` `:2934-2944`).

Trim (both closers, one rule): replace each `-> ghost_close_und` (`:97`, `:139`, `:151`, `:203`) and `-> ghost_close_got` (`:75`, `:88`, `:196`) with
```
    #exit_conversation
    -> ghost_after
```
then retire both knots and rewrite the `:212-214` comment. Every flag (`ghost_call_done`, `ghost_second_done`, `ghost_sale`, `ghost_gift`, `lock_guard_known`) is set before the last line, so nothing moves; `conversation_closed:ghost_phone` rows (Ghost-out text, door-log twin) fire on the close as before. HaX's line in `selling` (`:120`) is untouched.

Pins to update (m6): `test/js/phone-resume-finished-call.test.mjs:43-46` calls `ChoosePathString` on `ghost_close_got` and `ghost_close_und`, which this trim deletes, so it is rewritten, not repointed. Lines `:39-41` already cover `ghost_after`, so repointing would duplicate them. Replace `:43-46` with saves taken at the end of trimmed paths: `savedAt('hook_lands')`, and `ghost_hold` then the pick "Open it. I'll take your help." (extend `savedAt` with an optional pick). Assert `savedCallPositionFinished` (`phone-call-voice.js:153-193`; it needs every choice container of the resting knot to hold `^exit_conversation`) is true and exactly one choice, `ghost_after`'s hang-up, remains. Routes ending on the pick (drop the last pick): "Understood": `r29`, `r30`, `r106`, `r113` (`:14`), `r117`, `r118`, `r120`; "Got it.": `r105`, `r113` (`:45`), `r119`, `r136` (`:34`, `:65`), `r144`. Run each after the edit.

Built differently (slice 1): the two menu knots, `refused` and `ghost_hold_menu`, divert to new one-tag knots `refused_end` and `ghost_hold_end` (`#exit_conversation`, `-> ghost_after`) instead of carrying the tag in each choice body. With the tag in every choice body, `savedCallPositionFinished` judged both menus finished, so a hang-up at the menu would not resume (the existing "second call menu is an unanswered question" test caught it). The single-line endings (`kept_code`, `selling_menu` bait, `hook_lands`) carry the tag inline as planned.

Voiced: none (the picks were the player's, unvoiced). Proof: leg (d) below, with a real tap during the read floor.

## New features considered

- **Office life.** m10 already has forward-post staff (Darren, Sofia) with kettle and radio exchanges, and patrolling guards with sight cones. Used here: the hall guards' routine is the cost carrier for row 11 (radio call, back to posts). Not used: needs-driven staff in the hall or a coffee-run window, because the hall's fiction is a sealed release floor at 03:30 UTC and Asante's crew has gone home (`asa:warned`).
- **Physical security devices.** Already used: door log (whodunit clue 1), Gary's cloned card, the keypad face plate. Considered: the ops log (A24) for the counter-trace row (waits on MS2, see above); revoking Gary's clone via `revoked_card_ids` at runtime (unchecked whether an eventMapping can add to it, and it risks closing the outer-lock route: second choice, not built). Not considered useful: disguises, drop boxes, MFA; nothing in the bunker story needs them and they would add friction without learning.
- **Threat that acts.** Row 11's change is this family: ENTROPY's counter-trace is seen on the console, and its effect is seen in the room.

## Size and risk

| Item | Size | Risk | Guard |
|---|---|---|---|
| R7.1-R7.3 guard ladder | S | Low. Ink only plus one mapping value. A wrong condition could make the third catch non-hostile. | New route; live proof in the no-team case. |
| Row 11 setter and banner (R11.1-R11.2) | S | Low. The banner is an optional re-read on `schedule_terminal`. | Mapping test; leg (c). |
| Row 11 recall (R11.3-R11.5) | M | Medium. Six new rows in the guard loop (state row, twin, three bark rows, sight row), one condition edit, two `globalVarOnKO` keys, two knots. A wrong term gives guards who patrol but never challenge, two chats at once, or a bark from a KO'd guard. The patrol resume and KO key are existing engine features. | Mapping test under `safeEvaluateCondition` (three bark cases); backoff test update; leg (c) with and without the team; reload proof. |
| Tesseract's line (R11.6) | S | Low. | Route r349; npc-dialog-review. |
| Ghost closer trim | S | Low. Twelve route edits, one test repoint. | Routes; leg (d) with a real tap. |

## Slice order

1. Slice A, row 7 (R7.1-R7.3) plus routes r341 update and r344-r346: ink, compile, routes, validator, tests. Sonnet from this spec.
2. Slice B, Ghost closer trim: ink, twelve routes, the phone-resume test. Sonnet.
3. Slice C, row 11 (R11.1-R11.6): mappings appended last (run `tools/check_mapping_index_drift.rb main`), globals, ink, routes r347-r350, the backoff test change and the new mapping test. Opus pass on the mapping conditions before the PR (they are player-state inputs).
4. npc-dialog-review on all new lines, then TTS; build review; live proof.

Live-proof legs: (a) the no-team hall (Quintero out): back off, reach the console, caught at warnings 1 with the hands-up option, caught again at 2 and turned; (b) a played route reaches the hall and sees the wave option; (c) ROUGH route, team present: Ghost talked out, wave the guards down, kill Zero Day's at the console, close the chat, hear the bark (2.5 s after the stair toast, both readable), see the guards walk their patrols, B challenges on the way to the gallery door with the recall opener, wave again; same leg with no team (bark, ladder as now); three bark cases (A KO'd so B speaks; both KO'd so silent; A engaged so B speaks); click `schedule_terminal` and read the banner; Tesseract says the line once; (c2) reload order (m5): seed the kill recorded (`zd_counter_trace` true), `hall_guards_stood_down` true and the recall not run, reload, enter the hall, and assert both guards patrol (positions change over about 5 s). The `room_entered` twin is appended after the `:4037` stop row, and either order ends with them patrolling; (d) the Ghost call closes on Ghost's last line with no lone pick, "Take the call" and the Ghost-out text still fire.

Voiced-line total for the plan (texts / clips): new 8 texts, 11 clips (row 7: 3 texts, 4 clips; row 11: 5 texts, 7 clips), changed 2 (the A and B first back-off lines), retired 2 (the old back-off clips). Unvoiced: option labels and the banner. New route ids: r344-r350 (n1: r342 already has two files; none of the new ids reuses a taken prefix).

## Left open

- Whether PX's R7c seed lacked `breach_open` (it would explain the missing wave option). One played route in the proof settles it.
- The ops-log version of the counter-trace waits on MS2's appendLogRow. Where the `test_ops_*`/`demo_ops_*` prefix rule is enforced was not found (`scripts/validate_scenario.rb` not checked); for the record only.
- Card revocation as a cost: not built.
- Resolved (M2): the console's observation never shows on a click that opens a call (`interactions.js:2468`); the banner sits on `schedule_terminal`, which reads in place.
- `after_end_json` and `closing_done` are defined in the ERB header, which was not read. The plan copies the visible `!globalVars.closing_done` term from `:4037`; the builder confirms it matches what `:4030` and `:4003` use.

## Part 3 handover

Round 1 applied (this revision): M1 recall split with `globalVarOnKO`; M2 banner on `schedule_terminal`; M3 single `zero_day` setter; M4 guard lines match the latch; m1 neutral banner; m2 "door" dropped; m3 `barkDelay` 2500; m4 `closing_done` on new rows; m5 reload proof leg (c2); m6 phone-resume test rewrite; n1 r342 clash noted; n2 B ladder reason. Slice A also updates `m10-hall-guard-backoff.test.mjs:161-166` and `r341`.

Done in part 2: items 1 to 6 of the part-2 list (anchors, patrol resume, lock graph, Ghost anchor, routes and test grep, voiced count and route ids).

Left: read the skills' sections on rows 7 and 11 (mission-story-review SKILL.md and references/line-patterns.md, mission-puzzle-chains, scenario-design-review) and check the new lines and R11.4's challenge ladder against them; adjust wording only if a pattern is broken. Then the plan goes to review round 1.

## After live proof 1: X counts as the warning

The proof found that closing `hall_*_final` with X left the count alone, so the last warning came back for ever. Closing the ordinary first opener with X was worse: the first-sight row is `onceOnly` and `_final` needs a count above 0, so that guard never challenged again. Both knots now count before the line is shown, as `hall_*_recalled` already did (`hall_*_counted` stops Back off counting twice). Nothing counts while the raid team is in the hall. No spoken line changed. This replaces the choice gates and increments quoted in R7.1 to R7.3.
