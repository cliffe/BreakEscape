# m05 debrief trim: live proof 2

Branch `fix/m05-debrief-trim`, worktree `.claude/worktrees/m05-debrief`, HEAD at c560b7c66e. Keyless server on :3889 (PID 652886), stopped at hand-back. Nothing committed. Output: `tmp/handover/missions/m05_trim/proof2/`.

Budget ran out after about 84 tool calls. Run E reached credits but the recruiter prompt was not seen. Run D stopped after its first Patricia conversation. Run F did not start.

## Games created (ids from new-game.sh)

| Game | Run | Seed | Driven |
|---|---|---|---|
| 24699 | E | R7 seed + `--imports=recruiter_import.json` + `--set recruiter_deal_offered=true` | yes |
| 24700 | F1 | R7 seed + `found_manifest`, `found_upload_schedule`, `found_pipeline_list` = true | no |
| 24701 | F2 | R7 seed + `found_upload_schedule`, `found_pipeline_list` = true (no `found_manifest`) | no |
| 24702 | D | none (plain start) | yes, partial |

## Run D: suspect retry and back-out: NOT RUN (partial)

- Plain new game (24702). Briefing was auto-driven with `bootstrap autoBrief:true`, not the ten manual picks in r84. This is a deviation from the route.
- Patricia Morgan (`patricia_morgan`, the id; `patricia` is unknown) answered the first four r84 picks. Quotes: "Data leaving the building. Four point two terabytes over six weeks." and "Eight people with developed vetting in the cryptography division."
- Stopped there. The incident log, Owen's door-log talk, the server hallway, the suspect menu, the back-out and the reload were not run.

## Run E: recruiter import and ending: PARTIAL (recruiter prompt not confirmed)

- `IMPORTS=` line: it lists only the m04 import globals (`m04_crew_hurt=false`, etc.) and does not show `recruiter_deal_offered`. The key is not an import global for m05 (`scenario.json.erb` `importGlobals` lists only m04 variables), so the `--imports` file has no effect on it. The value was applied through `--set`, and the phone's `recentGlobals` lists `recruiter_deal_offered`.
- Phone hub (HaX thread) choices: "1. I'm done here. Call me." / "2. About that flag." / "3. Where do I stand?" / "4. Nothing right now." PASS on the reworded option.
- After "Call me", HaX's call offered "1. Bring me in." / "2. Not yet. I'm still looking." One "Bring me in" pick, one warning. PASS.
- Warning overlay (eval of `#ending-check-overlay`): "BEFORE THE MISSION ENDS. You have done what the mission needs. 7 optional objectives are still open: Interview Lisa Park (Marketing) / Interview Dr Halloran (Chief Scientist) / Find out whose badge was in the server hallway at night / Ask Patricia for the vetting files on the cryptography team / Work out who has been recruiting in the building / +2 more. End the mission now, or keep going?" Buttons: "Keep going", "End the mission now". PASS.
- "End the mission now" accepted, no second prompt.
- Debrief: first line was Agent HaX: "Every locked door in that building, you opened on someone else's trust. A colleague's badge, a colleague's password, his thumbprint."
- One `continue` after that line and the state was `missionEnd: credits`, credits showing. No Narrator debrief line and no Recruiter confess or deny choice was seen in the state checks. The drain log was too long to read the intermediate events, so this is an open question, not a verdict. FAIL until a rerun logs each line.
- Credits text opened with "SIGNAL ANALYSIS", then "COMMS INTEL" attack lines. The "RECRUITMENT PIPELINE" line was not seen in this run.
- Screen count from "Call me" to credits: not reliably measured. About 6 screens by my count (hub, call menu, warning, debrief line, credits), but the debrief lines I could not see make this unreliable.

## Run F: manifest nudge: NOT RUN

- Games 24700 and 24701 were created but not driven.

## Findings for the trim

- The recruiter confess or deny prompt did not appear in the one debrief path I could see. Needs a line-by-line rerun on 24699 or a fresh game.
- `recruiter_deal_offered` cannot be seeded through `--imports` (not an import key). Use `--set`, and tell the planner that the `IMPORTS=` line will not show it.
- Proof 1 noted "Bring me in" twice. This run has one pick, which matches the trim.
- Seeding gap: the `patricia` id is `patricia_morgan`. Routes that name `patricia` need the full id.

## Processes

- Server :3889, PID 652886: stopped.
- D driver PID 675436 and holder PID 675435: stopped (driver quit, holder killed).
- E driver PID 765020 and holder PID 765019: stopped.
- `ps` check for `playtest-session.js` and `sleep 86400`: no driver processes left. Port 3889 not listening.
