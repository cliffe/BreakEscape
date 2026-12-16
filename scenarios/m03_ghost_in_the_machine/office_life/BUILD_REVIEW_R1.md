# m03 office-life delta: build review round 1

Reviewer: opus55, read-only, on 46104592cc..01e94c94a2. **Verdict: CLEAN** (B0 / M0 / m6). The minors go to a Sonnet fixer with no further review round.

The build matches the plan item by item. Indexes are good: HaX's new mappings are at 83 and 84, and Ffion's 0-6 are untouched (drift 0). The two npc_attacked:ffion_rees mappings firing together is intended and harmless: only one carries text, and the STRUCK credits line is excluded on a KO. The golden change is m03-only and correct. No engine JS changed.

| # | Finding | Decision |
|---|---|---|
| 1 | The hostile block makes Ffion an authored fighter (guard, poise, game-over Story offer), not "leash only" (scenario.json.erb:797, combat_stats_golden.json:1662-1687) | Keep it, matching Zainab and Yusuf. Record the side effect and the at-post needs exception (SKILL.md:246) in HANDOVER and plan 2.2 |
| 2 | Debrief "Not cleanly" (m03_closing_debrief.ink:587) ignores `receptionist_attacked`, so HaX texts "Hands off" and then says "Clean enough" | Fix: add `or receptionist_attacked` to the condition. No new line, no re-voice. Run the ink routes |
| 3 | PROOF_RECIPE: the night seed doesn't unlock server_room or conference_room_01 (:11, :83, :85) | Fix: add `--unlock` for both and name the room by id |
| 4 | PROOF_RECIPE:71: `window.phoneMessages` doesn't exist | Fix: name a real reader, or require the hax_text.png shot |
| 5 | PROOF_RECIPE:67, :73: no way out of Ffion's fight in the 3-minute quiet window | Fix: walk into main_hallway after the hit, then return |
| 6 | PROOF_RECIPE:46, :73: the clone route and credits seeding are too vague | Fix: name the exact bridge calls or a script to copy |

Doc point: plan 10.1's validator warning count should read 15.
