# Lodge tests part 2: handover (stopped near 150k)
## Done
- bcbf6fafc8: routes. 14 updated, 4 retired (rapport_quayle_{friendly,push,straight}, hand_in_early; copies in tmp/delete).
- next commit: eh-lodge-choice-kinds floor 150 -> 135 (145 choices).
- Route run before edits: 341 run, 21 failed (tmp/routes_t2.log). The 15 edited survivors were then run one by one: pass.
## Real fault (not fixed)
Every member's choices now sit in <name>_hub_t. After a chat closed by its leave choice, person-chat re-enters the knot
that owns the first choice (person-chat-minigame.js ~936-944; refreshReopenedChoices does parts[0] the same way), so
`hub` is skipped on revisits: no greeting, burned/cold/thaw lines, done/beaten/wronged lines, after-the-tide line,
and wrona_push_charge-style push charging waits. Seen in route driver (same rule), not in a browser.
accuse_beaten and accuse_wronged are left failing for this.
## Left
- JS failures (first names): music-places 1,4; tide-lights 8; mci-f1 (11); mci-f3 (11); payoff-fills 1;
  second-clues 4,5; early-deep-b 12,16; s8c 4; closed-text-routes 1,4,5,6,...; mci-g-ink 1 (check whether 1 is the hub fault).
- bell-rings-once test (brief item 3): not written.
- Gwen/Kwame errands have no refused == "kept" line (earlier report).
