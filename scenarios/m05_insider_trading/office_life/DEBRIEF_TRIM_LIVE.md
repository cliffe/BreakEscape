# m05 debrief and ending trim: live proof

Branch `fix/m05-debrief-trim`, HEAD 98d50fbac5 at the start of the run. Keyless server on :3889 (PID 4050938, stopped at hand-back). Output folder: `tmp/handover/missions/m05_trim/proof1/` (main checkout; screenshots, converse transcripts, `games.txt`). Games: 24690 (A), 24691 (B), 24692 (C), 24695 (D). Seeds: R7 list from DELTA_PROOF_RECIPE, with `final_choice` set per check.

Game identity was checked by content (Director Netherton, Torres flags, m05 cast), because `document.title` reads "Break escape" on every game.

| Check | Status | Evidence and game ids |
|---|---|---|
| A. Turned route, one ending warning, then debrief and credits | PASS (flow). Screen count NOT measured | Game 24690, R7 seed, `final_choice=turn_double_agent`. `window.endingCheck.openOptional()` listed 7 open optional tasks before the step. HaX menu: "I'm done here. Bring me in." then a second menu "1. Bring me in." / "2. Not yet. I'm still looking.". The overlay appeared once, after the second pick, with "BEFORE THE MISSION ENDS" and "Keep going" / "End the mission now". No "On my way" confirm. `dismiss "End the mission now"` started the debrief with no second prompt. Screenshot `A_ending_overlay.png`. Credits label showed "RECRUITMENT PIPELINE: TalentStack link not documented". Count: the converse transcript caught 8 HaX lines only, and the first lines were consumed before logging, so the count is not valid. No Recruiter confess/deny prompt appeared. |
| B. Arrest route, opposite Recruiter pick | PASS (flow). Opposite pick NOT RUN | Game 24691, R7 seed with `final_choice=arrest`. Same overlay and warning, once, after the second pick. Debrief: 11 HaX lines and 1 Narrator opener, about 12 screens, no choice prompts. Credits shown. No Recruiter confess/deny prompt, so there was no opposite pick to make. Transcript in `B_converse_debrief.json`. |
| C. "Not yet. I'm still looking." closes the call, no overlay, hub works | PASS | Game 24692, turned seed. Picked "Not yet. I'm still looking." The phone returned to the hub, no overlay, `mission_complete` false, `debrief_played` false. The hub replied at 16:47 ("Then look. The vault's yours till someone notices."). Screenshot `C_after_not_yet.png`. |
| D. Suspect retry: weak reason returns to the menu, "That's all I have for now." exits, reload, no stuck menu | NOT RUN | Game 24695, seeded `--unlock patricia_office --set halloran_questioned=true --set briefing_played=true`. Patricia's opening menu has three long options, and "I think I know who it is" needs the earlier route steps (Owen, the door log, server hallway) that this seed does not set. Stopped there with the context limit. Needs the full r84 route from the briefing, or a seed with the door-log flags. |

Observations for the trim:

- Two "Bring me in" picks in a row. The first (hub, "I'm done here. Bring me in.") opens a second menu that repeats "Bring me in.". This reads as two steps, not the one choice the trim describes. Judge whether it should be one.
- HaX's second-menu line is "The package manifest's still there." on the R7 seed, which sets `found_manifest` true. It reads as a nag about an item the player may already have. Check the `extract_call` gate.
- On games B and C the first hub pick on a fresh phone did not register. A second pick worked. Likely harness timing after `clickText`, but not confirmed as a game issue.
- The arrest transcript (B) does not match r78's expected lines ("He talked to you before the police arrived"). The seed does not set the cooperation flag, and it leaves `elena_treatment_funded` unset, so the Elena line reads "unfunded". Seed gap, not diagnosed.
- No Recruiter confess/deny prompt appeared on the turned or arrest seeds. In the ink (`ink/m05_closing_debrief.ink`), the two choices sit near lines 502 and 513. The decline branch at line 476 fires instead. The gate was not fully traced, so this is observed behaviour, not a confirmed rule.

Not done: the debrief screen count for A and B from the Narrator and choice prompts, and check D. Each run used a single converse call, which only records Agent HaX lines.
