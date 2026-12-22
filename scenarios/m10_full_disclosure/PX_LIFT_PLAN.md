# m10 Full Disclosure: PX lift plan (part 1, planner draft)

Status: part 1 of the plan, stopped at the context limit. Row 7 is fully specified. Row 11 has its engine check done and its shape chosen; anchors for the share kill, Tesseract's arrival, the debrief and the Ghost trim are listed in "Part 2 handover" at the end. Line numbers are `scenario.json.erb` and `ink/m10_guards.ink` on `design/m10-lift` at e96671e083. No codes, passwords or flag values appear here. All new player-facing lines are drafts for npc-dialog-review at build time, then TTS.

Kind of game: SAFETYNET campaign mission. TV spy thriller, HaX the handler, ENTROPY the enemy, VM flags 2 to 4 required and diegetic. m04 onward rule: recommended calls taken here, nothing goes to the owner.

Target rows (PX R6 scores, LIFT_LIST.md:220-227): 7 Progressing (3) and 11 Antagonist acts (3). Also PX's drag item: the Ghost call ends on a one-option "Understood." click.

## Row 7: the hall guard re-catch

### What holds on main now (checked)

- The hall guards are built in one ERB loop (`scenario.json.erb:4008-4050`). Each has a sight cone (`los`, 160 px, 110 degrees, `visualize: true`) and `challengeOnSight` with a 30 s cooldown (`:4028`).
- First sighting opens `hall_a` / `hall_b` once (`:4032`). After a Back off, every later sighting reopens `<id>_final` while `!_engaged && !_backed_off` (`:4034`, cooldown 30000).
- The #427 latch (`hall_a_backed_off`, set in ink `m10_guards.ink:229`) is cleared by leaving the hall (`:4039`), by itself 15 s later (`:4041`, MI1), and at once by touching any of the four consoles on the row (`:4043-4046`). So using the release console in plain view is meant to be a fresh sighting, and PX's catch at about 37 s (R7c) is the design working as written, not a bug.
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
- After: `Guard: Back by the door and stay there. Go near those consoles and I'll come for you.`
- Update the comments at `:230-232` to say: the boundary named is the console row, which is what the engine enforces (sight after the latch clears, console touch clears it at once).

**R7.2 Guard A second catch gets a non-fight way out** (`hall_a_final`, `:249-266`). Restructure so the first reopen after one Back off (`hall_a_warnings == 1`) is a warning, and only a reopen at `hall_a_warnings >= 2` is the hostile line:
```
=== hall_a_final ===
{hall_guards_stood_down:
    -> passed
}
{hall_a_warnings < 2 or hall_team_present:
    Guard: I said stay by the door.
- else:
    ~ hall_a_engaged = true
    Guard: I told you. Floor, now. #hostile:hall_guard_a
}
+ {hall_team_present} [(Wave the team up behind you.)]
    -> hall_stand_down
+ {hall_a_warnings < 2 and not hall_team_present} [(Hands up. Back to the door.)]
    ~ hall_a_warnings = hall_a_warnings + 1
    ~ hall_a_quiet = true
    ~ hall_a_backed_off = true
    Guard: Last warning. Next time it's the floor.
    #exit_conversation
    -> hall_a
+ [(Stand your ground.) (Fight him.)]
    ~ hall_a_engaged = true
    #hostile:hall_guard_a
    ~ grd_quiet = true
    #exit_conversation
    -> fight
```
Builder notes: keep the team-present text "I told you. Floor, now." if npc-dialog-review prefers it there (team present means the wave is offered and nothing turns). Setting `hall_a_backed_off` re-arms the latch, so the 15 s grace and console-touch clear apply again (no mapping change). The Respawn mapping (`scenario.json.erb:1845`) already sets `hall_a_warnings: 2`, so a reset guard goes straight to the hostile line, as now. The click path (`hall_a` opener at warnings 1, "Last time. Turn around.", `:206-207`, then `hall_a_warn`'s Back off while `< 2`) is unchanged and also ends at 2, so both paths give at most two non-fight exits.

**R7.3 Guard B, same shape.** Back-off line `:297`: before `Guard: Stay off the row. Come back and I won't ask.`, after `Guard: Off the row and stay off it. Come back and I'll come for you.` `hall_b_final` (`:308-325`) gets the same warning branch at `hall_b_warnings < 2` with "(Hands up. Back off the row.)" and the reply "Last warning. Next time you're on the floor." Her Respawn mapping (`scenario.json.erb:1846`) sets `hall_b_warnings: 1`; change it to `2` so a reset guard does not get a second free warning (value change in place, index unchanged).

No new globals, no new mappings, no timing change (15 s latch, 30 s sight cooldown untouched).

Friction cost: one extra short chat for a player caught twice without the team; in return the second catch is no longer a forced fight.

Voiced lines: new 4 (A "I said stay by the door.", A "Last warning. Next time it's the floor.", B "Last warning. Next time you're on the floor.", B second-catch opener if it differs), changed 2 (both back-off lines), retired 2 (old back-off clips). Option labels are not voiced.

Ink routes: `scripts/ink_runtime_check/m10_routes/` **[part 2: list the routes that drive `hall_a_warn`, `hall_a_final`, `hall_b_*`]**; add one route: back off, sight reopen at warnings 1 shows "I said stay by the door." and no `#hostile`; hands-up; reopen at warnings 2 shows the hostile line and `hostileCount hall_guard_a 1`.

Test grep owed (part 2): `grep -rn --exclude-dir=log` in `test/` and `test/js` for "Get out of my hall", "Come back and I won't ask", "Floor, now", `hall_a_final`, `hall_b_final`, `hall_a_warnings`, `hall_b_warnings`, `hall_a_backed_off`. Known pin to expect: `test/js/m10-r5-r1-rows.test.mjs` (row order, from STORY_FACTS R5 group B) and any #427 latch test.

## Row 11: ENTROPY acts when the second share dies (ROUGH route)

### Engine check (done)

- No runtime ops-log row exists. `grep -rn appendLogRow` over `public/break_escape/js`, `app`, `lib` finds nothing. A24 is write-side only, recording the player's own actions (`docs/ACCESS_AND_NETWORKS.md:60, :957-961`), and "Only `scenarios/test_ops_*` and `scenarios/demo_ops_*` may declare `logSources` for now" (`:965`, `:990`). The enforcement point was not found in `scripts/validate_log_rows.rb` or `app/models/break_escape/ops_log.rb` by a grep for those prefixes **[part 2: find it, e.g. `scripts/validate_scenario.rb`, for the record only]**.
- So the ops-log half of PX's proposal waits on MS2's appendLogRow item. This plan uses the brief's fallback: object text variants keyed on a global for the screen, in-room barks, and a guard routine change.

### Shape chosen (the threat-act recipe, LIFT_LIST row 11)

At the step where the player kills the second share (both `share_zero_day` and `share_resale` end `stopped` before the outer lock):
1. Screen: the Release Console: Share Controls (`release_console_controls`) gains a text variant on a new global `zd_counter_trace`: "COUNTER-TRACE: hall console session. Source logged." (unvoiced). The hall console (`hall_console`) may carry a matching one-line variant **[part 2: choose one screen, not both, to avoid a double tell]**.
2. Room: the hall guards get a radio call. One presence bark from `hall_guard_a`, last in his list: "Desk says someone's been at the console. Back to posts." If they had stood down (`hall_guards_stood_down`), they walk back to their patrol start. Cost the player sees: the hall, free after the stand-down, is watched again on the walk back (the wave, the back-off ladder above, or the stair still work). **[part 2: confirm the engine can resume a patrol after `patrolOverride` stopped it; if not, the guards walk to their post tile and stand watch, and `hall_guards_stood_down` is not reset.]**
3. One option closes, one stays open: the hall's free passage closes; the team wave (if present) and the stair stay open. Lock graph check owed: the gallery stair door, flags 2 and 3, the cut, and Fonoti's code card stay as they are; no required route may pass only through a re-armed guard.
4. Named once: Tesseract's arrival on `head_start_out == "none"` adds "You cost them two buyers. They know your face now." after "Nothing went out at four." HaX does not repeat it. The debrief (six o'clock) may name it once if no other line there already does **[part 2: check `six:numbers_core` for a re-tell]**.

New global: `zd_counter_trace` (default false, not exported). Setter: a new mapping on `agent_0x99`, appended last, on whichever event marks the second share stopping **[part 2: find the kill rows for `head_start_killed` / `share_*` near `scenario.json.erb:1941-1946` and the ghost_sale row; conditions are `&&`-only, so one mapping per order (Zero Day second, resale second)]**.

Voiced lines (estimate): new 2 (guard radio bark, Tesseract's line); unvoiced: the console variant.

Friction cost: low. No timer or difficulty change. The re-armed hall costs at most one more chat or a detour by the stair.

## PX drag item: the Ghost call's one-option "Understood."

R7a: the call ends on a lone "Understood." pick. Trim: make Ghost's last line end the call (`#exit_conversation` after it) or turn the pick into a real choice. **[part 2: anchor in `ink/m10_ghost_phone.ink`; check the R4 m16 line in `selling` and `ghost_call_done` / "Take the call" completion still fire on close.]** Voiced: retire 0 (the pick is the player's, unvoiced).

## New features considered

- **Office life.** m10 already has forward-post staff (Darren, Sofia) with kettle and radio exchanges, and patrolling guards with sight cones. Used here: the hall guards' routine is the cost carrier for row 11 (radio call, back to posts). Not used: needs-driven staff in the hall or a coffee-run window, because the hall's fiction is a sealed release floor at 03:30 UTC and Asante's crew has gone home (`asa:warned`).
- **Physical security devices.** Already used: door log (whodunit clue 1), Gary's cloned card, the keypad face plate. Considered: the ops log (A24) for the counter-trace row (waits on MS2, see above); revoking Gary's clone via `revoked_card_ids` at runtime (unchecked whether an eventMapping can add to it, and it risks closing the outer-lock route: second choice, not built). Not considered useful: disguises, drop boxes, MFA; nothing in the bunker story needs them and they would add friction without learning.
- **Threat that acts.** Row 11's change is this family: ENTROPY's counter-trace is seen on the console, and its effect is seen in the room.

## Size and risk

| Item | Size | Risk | Guard |
|---|---|---|---|
| R7.1-R7.3 guard ladder | S | Low. Ink only plus one mapping value. A wrong condition could make the third catch non-hostile. | New route; live proof in the no-team case. |
| Row 11 counter-trace screen | S | Low. | Route `look` on the variant. |
| Row 11 guard recall | M | Medium. Patrol resume is unproven; re-arming the hall could strand a no-team player who needs the hall later. | Probe first; lock graph check. |
| Tesseract's line | S | Low. Re-tell risk. | npc-dialog-review. |
| Ghost "Understood." trim | S | Low. Call-close events. | Route; R7a-style leg. |

## Slice order

1. Slice A, row 7 (R7.1-R7.3): ink, compile, routes, validator, test grep. Sonnet from this spec.
2. Probe: patrol resume after `patrolOverride`; the second-share event.
3. Slice B, row 11 and the Ghost trim, after part 2 fills the anchors.
4. npc-dialog-review on all new lines, then TTS; build review; live proof.

Live-proof legs: (a) the no-team hall (Quintero out): back off, reach the console, caught at warnings 1 with the hands-up option, caught again at 2 and turned; (b) a played route reaches the hall and sees the wave option; (c) ROUGH route: kill the second share at the console, see the counter-trace text and the guards go back to posts, hear Tesseract's line once; (d) the Ghost call closes without the lone "Understood." pick.

## Left open

- Whether PX's R7c seed lacked `breach_open` (it would explain the missing wave option). One played route in the proof settles it.
- The ops-log version of the counter-trace waits on MS2's appendLogRow.
- Card revocation as a cost: not built.

## Part 2 handover

Done: brief, LTH brief, LIFT_LIST m10 and recurring rows, INPUTS, R7 RESULT, STORY_FACTS, guard ink, hall guard NPC block and mappings (`:4008-4050`), team-present setters, ops-log engine check, row 7 spec.

Left:
1. Row 11 anchors: the release console kill rows and ghost_sale row (around `scenario.json.erb:1941-1946`), `release_console_controls` object and its current text variants, `tess:arrival` none branch in `ink/m10_tesseract.ink`, `six:numbers_core` in `ink/m10_six_oclock.ink` for re-tells.
2. Patrol resume after `patrolOverride` (engine, `npc-manager.js` patrolOverride handling).
3. Lock graph check for the re-armed hall (dungeon_graph.md, own scenario).
4. Ghost "Understood." anchor in `ink/m10_ghost_phone.ink`.
5. m10 routes touching the guards, and the test grep for every id and text above (`--exclude-dir=log`).
6. Final voiced-line count and the new route ids.
7. Skills not yet read in full: mission-story-review line-patterns, mission-puzzle-chains, scenario-design-review (sections on rows 7 and 11).
