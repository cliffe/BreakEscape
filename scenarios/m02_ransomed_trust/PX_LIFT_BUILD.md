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
