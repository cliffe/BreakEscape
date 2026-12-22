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

HaX has a TTS voice, so the three HaX lines (V3 twice, V4) need new clips. None were generated. The V5 task description is not spoken.

**V3**, `ink/m02_phone_agent0x99.ink`, `request_privesc_guide`
- Old: "Enumerate with sudo -l first, then take the smallest step that reaches the files you need. Read with sudo cat where you can."
- New: "Gary's login won't take you to root. Look for another weak service on that server, then read only the files you need."

**V3**, `scenario.json.erb`, HaX text on `submit_ssh_flag`
- Old: "SSH foothold confirmed. Not root yet. Three guides for the next stretch: vulnerability analysis, ProFTPD exploitation, and privilege escalation. Ask for whichever you need."
- New: "SSH foothold confirmed. Not root yet, and Gary's account won't get you there: look for another weak service on that server. Field guides if you want them."

**V4**, `ink/m02_phone_agent0x99.ink`
- Old: "Ignore the casualty figures on Ghost's machine. ..."
- New: "Ignore the casualty figures in Ghost's paper manifesto. ..."

**V5**, `scenario.json.erb`, `trace_the_sale` description
- Old: "Somebody sold Ghost this hospital. Find the proof on Ghost's own server."
- New: "Somebody sold Ghost this hospital. Find the proof on the hospital's backup server."

Not changed: the privilege escalation field guide is still offered, and its description still reads "Enumerating sudo rights and moving into the user or root context that can reach restricted files", though Gary has no sudo.

## Slice 3: outcomes for the findings

- **1 fixed.** The unpaid "Ghost is gone..." line is gated on `not ghost_keys_used` (a cut on that route, no reword, no new audio). r100 and r110 assert it. The paid branch can't follow the free-keys text, because the outcome knots test `paid_ransom` first.
- **2 withdrawn.** The line was added on purpose in 91cef15457: without it HaX says nothing when the player raises the phone call after confronting Reeves.
- **3 deferred.** Both knots look unreachable.
- The privilege escalation guide stays on offer as a general reference; HaX now says Gary's account does not lead to root.
