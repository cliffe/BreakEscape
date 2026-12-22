# m02 PX lift: build notes

## Slice 2: debrief claim findings

The claims table is in STORY_FACTS.md (section 6, "Debrief claims"). New fixtures r100 to r110 all pass. The failing assertions below are left out of the suite; add each to the named fixture when the line is fixed. No debrief text was changed.

| # | Owner knot:line | Cell | What plays | What should play |
|---|---|---|---|---|
| 1 | `entropy_funding_discussion`:337 | free keys (`ghost_keys_used`), any exposure | "Ghost is still in that network..." (:252), then "Ghost is gone. Nothing we hold leads back to them..." | One claim: Ghost cannot be traced but still has access. No "Ghost is gone" on this route (r100, r110 `notSaid`) |
| 2 | `q_the_phone_call`:565 | Reeves confronted face to face (arrest, handover, public, or the press ambush), `cover_burned`, ENTROPY notes not found, player raises the phone call | "That was Reeves. One phone call, and the whole building turned on you." after Reeves said so himself | No retell; the knot's own comment says HaX skips it after the confrontation (r101, r106: add `cover_burned`, the pick "Someone took my name", `notSaid "That was Reeves"`) |
| 3 | `insider_unnoticed`:482, `insider_missed_wrong`:470 | `ghost_affiliate_heard` false | "Ghost said someone in that building..." / "Ghost wasn't bluffing..." | Claim Ghost said it only if the player heard it, as `insider_escaped` does. Low: both knots look unreachable |

Seen while mapping, not failed:
- `final_reflection`:966 (keys used, promise broken, "still not sure") says "Now Ghost is in that network with a grievance" after :252 already said Ghost is still in it.
- The plan's cell "expose after the named ambush with no confrontation" cannot happen: the ambush sets `insider_confronted`, and it only fires for an unidentified Reeves. r106 covers ambush plus exposed.

## Slice 2b: three VM-review wording fixes (text only)

The phone-ink HaX lines have no cached audio (`tts_cache/m02_ransomed_trust` holds no `agent_0x99` entries), so no clips are owed for V3 or V4. None were generated. The V5 task description is not spoken.

**V3**, `ink/m02_phone_agent0x99.ink`, `request_privesc_guide`
- Old: "Enumerate with sudo -l first, then take the smallest step that reaches the files you need. Read with sudo cat where you can."
- New: "Gary's login won't take you to root. Look for another weak service on that server, then read only the files you need."

**V3**, `scenario.json.erb`, HaX text on `submit_ssh_flag`
- Old: "SSH foothold confirmed. Not root yet. Three guides for the next stretch: vulnerability analysis, ProFTPD exploitation, and privilege escalation. Ask for whichever you need."
- New: "SSH foothold confirmed. Not root yet, and Gary's account won't get you there: look for another weak service on that server. Message me if you want a field guide." (R1 m3)

**V4**, `ink/m02_phone_agent0x99.ink`
- Old: "Ignore the casualty figures on Ghost's machine. ..."
- New: "Ignore the casualty figures in Ghost's paper manifesto. ...", played only when `lore_ghosts_manifesto_found` is set (R1 m2); the Hospital Recovery Console sentence always plays.

**V5**, `scenario.json.erb`, `trace_the_sale` description
- Old: "Somebody sold Ghost this hospital. Find the proof on Ghost's own server."
- New: "Somebody sold Ghost this hospital. Find the proof on the hospital's backup server."

Review R1 m4: the privilege escalation field guide stays on offer, but its description (`m02_privilege_escalation_field_guide`) no longer promises sudo rights: "A general guide to getting from a user account to root on Linux. Background reading: Gary's account has no sudo rights."

## Slice 3: outcomes for the findings

- **1 fixed.** The unpaid "Ghost is gone..." line is gated on `not ghost_keys_used` (a cut on that route, no reword, no new audio). r100 and r110 assert it. The paid branch can't follow the free-keys text, because the outcome knots test `paid_ransom` first.
- **2 withdrawn.** The line was added on purpose in 91cef15457: without it HaX says nothing when the player raises the phone call after confronting Reeves.
- **3 deferred.** Both knots look unreachable.
- The privilege escalation guide stays on offer as a general reference; HaX now says Gary's account does not lead to root.

## Build review R1 minors

- **m1 accepted.** A player who names Reeves between the decision and the 30 s nudge gets no boardroom text; the `decide_hospital_exposure` HUD task and HaX's reply give the next step. Live proofs 3 and 4 show the HUD task.
- m2 to m6, m8 fixed as noted above and in STORY_FACTS. m7 no change; live proof 2 carries the order.

## Live proof run 2: HaX no longer calls the relay the last job while the lockbox is shut

Seen live (game 29639): with flags 1 to 3 in and Ghost's lockbox shut, the console accepts the restore, and 71 s later HaX said the relay was the last thing to do. The relay refuses until flag 4 is in. The HUD was right, so the text changed; the puzzle order and the console did not. No badge number always means flag 4 is not in (one mapping sets both).

- **Pointer, no badge number.** Old: "Restore's running. The boardroom's comms relay is the last thing you do here, so see anyone you need first. What goes out is your call." New: "Restore's running. Next, Ghost's log: its code opens the lockbox in the rack. Then the boardroom's comms relay, the last thing you do here." Dropped if flag 4 lands first. The twin for a badge found and named keeps the old text.
- **Bed 4 texts.** The two that end on the relay now need flag 4 in. Two twins, appended last, give the lockbox first: "... That was you. Next, Ghost's log, for the lockbox code. Then the boardroom relay." and "... I'm sorry. When you can: Ghost's log, for the lockbox code, then the boardroom relay."
- **HaX's phone hub, "what next" after the decision.** New branch while the lockbox is shut: "Ghost's operational log. Its code opens the lockbox in the rack. Then the boardroom's comms relay, and that's the last step." "What's left?" had the same gap and gets the same line, plus one for an unfiled Deployment Log.
- Accepted: a player who opens the lockbox in the 70 s before the pointer gets the badge text and the HUD task, no relay text.
- All unvoiced. Tests: `m02-px-lift.test.mjs`; the position-counting tests move by two.
