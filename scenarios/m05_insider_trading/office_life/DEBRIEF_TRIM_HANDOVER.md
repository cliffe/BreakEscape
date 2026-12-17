# m05 debrief trim: handover 1 (no edits made yet)

Branch fix/m05-debrief-trim, worktree .claude/worktrees/m05-debrief, base 004089ab55. The first agent read everything and planned; it stopped at the context limit before editing. Original brief from the orchestrator applies unchanged (gates, rules, DEBRIEF_TRIM_LINES.md record).

## Screen counter
`node scenarios/m05_insider_trading/office_life/debrief_screen_count.js $PWD` plays ink/m05_closing_debrief.json from `start`, always picking choice 0, and prints lines + choice screens per fate route for a typical state (W3-like) and a worst state (every sign, four KOs, deal taken). Recompile ink first. Before:

| route | typical | worst |
|---|---|---|
| turned | 45 | 58 |
| arrest_coop | 41 | 55 |
| arrest_silent | 41 | 55 |
| called_in | 41 | 55 |
| subdued | 41 | 55 |
| lethal | 45 | 57 |
| exposure | 47 | 60 |

Target: typical <= ~18, worst <= ~25.

## Plan (worked out, not built)
1. Debrief (ink/m05_closing_debrief.ink). Keep: Narrator opener (drop HaX "Let's go through it."); the fate (2-3 lines per route, keep the arrest/turn/lethal/exposure facts STORY_FACTS section 6 quotes: "You turned him.", "He talked to you before the police arrived.", "She has months, maybe.", "You backed off and I called it in.", "He woke up in hospital under police guard", "David Torres is dead.", "The Initiative is finished in this country, for now."); the upload % line (one line, keeps 91/97/99 and the East of England re-key on halloran_accused); staff-harmed lines (one each, keep); case-strength line (one); the lesson in two lines ("Every locked door ... someone else's trust" + "In the logs, that looks exactly like an insider"); the Recruiter reckoning (the confess/deny choice is the one real choice: sets recruiter_deal_confessed and handler_trust, exported; keep it, trim its lead-in); the m06 hook "Somebody pays the Architect, too. Next, we follow the money." (m06 sets it up); "That's everything." with #complete_task:hear_debrief and #exit_conversation. Cut: bar_reaction, both portal beats and the fix-whose-job beat, the training-file sign list (or keep one line), per-route flavour choices (turned 3 choices, lethal, subdued, called_in, arrest, exposure), entropy_revelation cells list and its choice, final_reflection choice, stance praise. Route maxRun asserts (<=9 run without a choice: r29/r30/r31) will need relaxing or a note: the trimmed debrief is mostly linear. Check exported globals still set (debrief_played, recruiter_deal_confessed, handler_trust).
2. Single ending warning (ink/m05_phone_agent_0x99.ink extract_call/extract_choices/extract_confirm/extract_go, around line 1089). Drop extract_confirm and the "Once you're out ... could walk" / "QDC's people are nearly at the vault" lines; keep the per-item nudges (envelope, schedule, manifest: these are not optional tasks so the overlay does not list them) plus a line for when all three are read. Move `#complete_task:call_in_after_sweep` into extract_call after the all-flags guard (it is optional; the overlay must not list it as open, see README_ink_best_practices.md "A bring-in hand-off"). Choices: `+ [Bring me in. #ending_check] -> extract_go` and the existing "Not yet. I'm still looking." exit. extract_go: set mission_complete, then "Front entrance. Walk like you work there." and "Thursday, nine o'clock. My office.", #exit_conversation. The mission_complete mapping on closing_debrief_trigger (scenario.json.erb ~line 1953, endingCheck:true) will not ask again (ending-check.js: an earlier "End the mission now" is remembered). Update README_ink_best_practices bring-in section only if the pattern differs (it documents the two-step confirm; m05 now differs, note why). No scenario.json.erb change needed.
3. Suspect-menu retry: in m05_npc_patricia_morgan.ink torres_why (line ~541), the three partial branches (Halloran's word, Money, staging) go to partial_naming -> hub. Send them to a new knot that does partial_naming's work then `-> torres_why`, and add `+ {why_retry} [That's all I have for now.]` (hub_quiet, #exit_conversation, -> hub, no new spoken line). Same in m05_phone_patricia.ink phone_torres_why (~315) and m05_phone_agent_0x99.ink hax_torres_why (~693). log_reason_right's partial path stays as is.
4. Torres approach: confrontation_scene already opens with two Narrator lines ("Footsteps in the server room..." / "You can hear him breathing..."). Any further line adds a critical-path screen, so leave and note. A delay on the data_center entry mapping would add no screen but was not investigated (mappings at scenario.json.erb ~2971-3173).

## Not started
Edits, DEBRIEF_TRIM_LINES.md, route updates (about 30 m05 routes say/notSay debrief and extract text: grep scripts/ink_runtime_check/m05_routes for "On my way", "Bring me in", debrief phrases), new per-ending routes, goldens grep, npc-dialog-review, gates, STORY_FACTS wording (section 2 item 10, section 6 "Stated in" column, section 4 HaX debrief).
