# m05 debrief trim: dialogue review (new lines only)

Scope: lines in `DEBRIEF_TRIM_LINES.md`, plus the joins the cuts left. Reviewed at 98d50fbac5 (branch fix/m05-debrief-trim). Routes r77-r83 read in full.

Mannerism per speaker: Agent HaX is dry, brisk, formal; allowed to be wry, not to pad. Narrator: one scene-setting line.

Loopcheck (2c-bis) on `start` (default and lethal+deal), `extract_call`, `extract_choices`, `hax_torres_why`, `torres_why`, `phone_torres_why`: all pass, no starved knot.

## Findings

| # | Sev | Where | Finding |
|---|---|---|---|
| 1 | major | ink/m05_closing_debrief.ink:441-443 vs :470, :479 | Exposure route contradicts itself. "We rang the forty-seven on that list before the story broke. Most of them had never heard of ENTROPY." is followed in the reckoning by "We've reached three of the forty-seven already. That's three she doesn't get." (r83). Fix: the exposure line stays only when the reckoning will not say it (`not recruiter_deal_offered`). |
| 2 | major | ink/m05_phone_agent_0x99.ink:94-95, ink/m05_phone_patricia.ink:36-37 | The new `VAR why_retry` lines took over the trailing comments of the VAR above them. `torres_reason_guessed` (HaX) lost its "Synced scenario global" marker, which `validate_scenario.rb` reads on the VAR's line, and `topic_taken` (phone Patricia) lost its local note; `why_retry` now carries both. Fix: restore the comments. |
| 3 | minor | ink/m05_closing_debrief.ink:417 vs :470, :479 | Arrest-silent and called-in routes (r79, r80): "We have forty-seven names, and no idea which of them she's already turned." then three lines later "We've reached three of the forty-seven already." Same figure twice, and "blind" sits against "reached three". Fix: drop the names clause from the first. |
| 4 | minor | ink/m05_closing_debrief.ink:240 | "One per cent from the whole lot." is unclear spoken (P14). Fix: "One per cent was all they were missing." |
| 5 | minor | ink/m05_closing_debrief.ink:530 | "That's the first time we've had them in the same sentence." is a quip standing in for "first link" (P14). Fix: "That's the first link we've had between them." |
| 6 | minor | ink/m05_closing_debrief.ink:339 vs :470 | Turned route with the envelope unposted and deal offered: "We're getting to them before the Recruiter does" then "We've reached three of the forty-seven already." Consistent, but the list is told twice. Not fixed (needs a design call on which telling to keep). |
| 7 | minor | ink/m05_closing_debrief.ink:209-537 | P5: 14 to 17 HaX lines in a row on every route, one choice screen only when the deal was accepted. Each line carries a fact, and an added choice would add a screen, so left. |
| 8 | minor | scenario.json.erb:618-620 | Comment above `call_in_after_sweep` says `extract_go` completes it; it now completes in `extract_call`. Comment only. |

## Checked and fine

- Joins: killed route (dead, cause, pathologist, family) reads in order, forty minutes and twenty minutes agree with extract_choices "He hasn't got long". Called-in, subdued, arrest and turned fates each hand to the reckoning cleanly. The reckoning's "You left the envelope" follows no cut line.
- Debrief on every fate route (r77 to r83): no line refers to something cut; the "paperweight" line follows its percentage on all four bar variants.
- 2b: the three "That's all I have for now." choices are first person, carry no `You:` echo, and appear only after a partial answer (`why_retry`).
- 2j bring-in: `extract_choices` puts `#ending_check` in the brackets of "Bring me in."; `extract_go` is two lines then `#exit_conversation`, `-> DONE`; `call_in_after_sweep` is optional, so the ending check lists nothing open. One warning, not two. "Thursday, nine o'clock" matches the narrator's opening line.
- 2i: no choice quotes a line not said on its route; the status answers were not touched.
- 2l: P9 considered for the lethal family line ("Elena ... widow ... no treatment ... Sofia is eleven. Miguel is eight."); each fragment is a different point, kept.

## Fixes applied

(appended below)
Findings 1 to 5 fixed. Findings 6 to 8 left (design call, a cost of a screen, a comment).

- #1 closing:441: guard now `found_pipeline_list and not recruiter_deal_accepted and not recruiter_deal_offered`. Route r83 now expects the reckoning's "three of the forty-seven" and not the ring line; new route r85_debrief_exposure_no_offer pins the ring line when no offer was made.
- #2 phone_agent_0x99.ink:94-95 and phone_patricia.ink:36-37: comments put back on `torres_reason_guessed` and `topic_taken`; `why_retry` keeps only its own note.
- #3 closing:417: "The placements carry on. We have forty-seven names, and no idea which of them she's already turned." became "The placements carry on, and we can't tell which names she's already turned." Pinned in r79, r80.
- #4 closing:240: "One per cent from the whole lot." became "One per cent was all they were missing." Pinned in r80.
- #5 closing:530: "in the same sentence" became "the first link we've had between them". Pinned in r77, r78.
- #9 (found by dialoguelint, minor) ink/m05_npc_patricia_morgan.ink:547: the in-person "That's all I have for now." closed the chat with no reply (exit-no-reply). Added "Patricia Morgan: Then keep looking. Come back when you have the rest." Optional path only; the phone and HaX versions go back to a hub.

## Round 2 (delta)

Scope: 98d50fbac5..d51b630198. Result: 0 blocker, 0 major, 3 minor (2 noted, 1 fixed), all round 1 fixes confirmed.

| # | Sev | Where | Item |
|---|---|---|---|
| R1 | ok | ink/m05_closing_debrief.ink:441 | New guard checked on every route into `public_exposure_path`: list found, offer made (any decision) goes to the reckoning at :464-480, which says "three of the forty-seven" once; no offer skips the reckoning and the ring line stands alone; accepted deal excluded from both. Pinned by r83 and r85. |
| R2 | ok | ink/m05_phone_agent_0x99.ink:94-95, ink/m05_phone_patricia.ink:36-37 | VAR comments restored; "Synced scenario global" is back on `torres_reason_guessed`, `topic_taken` has its note, `why_retry` carries only its own. |
| R3 | ok | ink/m05_closing_debrief.ink:240, :417, :530 | Rewordings read cleanly spoken; "were missing" does not repeat "never went" from the line before. r77, r78, r79, r80 pin the new text and ban the old. |
| R4 | ok | ink/m05_npc_patricia_morgan.ink:548 | Reply precedes `~ hub_quiet` and `#exit_conversation`, so it is spoken before the chat closes; no orphan, no fact said. |
| R5 | minor, left | ink/m05_closing_debrief.ink:339, :416 vs :470, :479 | With the list found, offer made and no deal, "the forty-seven" now first appears in the reckoning with no earlier count (arrest-silent, called-in, exposure with offer). The player has met the list in play, so it reads; not changed. |
| R6 | minor, left | ink/m05_closing_debrief.ink:416 vs :470 | "can't tell which names she's already turned" then "reached three of the forty-seven": compatible (three known, the rest unknown), not contradictory. |
| R7 | minor, fixed | scenario.json.erb:618-619 | Round 1 finding 8: comment now says extract_call completes `call_in_after_sweep` and extract_go sets `mission_complete`. Comment only. |

Gates after the edit: compile-ink 0 failed; validator 0 errors; ink routes 1202, 0 failed; mapping drift 0.
