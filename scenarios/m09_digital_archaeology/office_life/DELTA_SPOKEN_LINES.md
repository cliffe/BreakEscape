# m09 office delta: new and changed spoken lines

Branch `feat/m09-office-delta`. Lines are in `scenarios/m09_digital_archaeology/scenario.json.erb` (ERB header and credits block). Nothing here is voiced yet; the orchestrator runs the dialogue review and voicing. No ink changed. No barks, exchange lines, chatter or habits were added (m09 has none).

| # | Speaker / surface | File:line | Text | Existing clip to re-voice? |
|---|---|---|---|---|
| 1 | HaX (`agent_0x99`) phone text, sent on `global_variable_changed:noor_struck` (first hit on Noor, if Old Coyote not yet struck) | `scenario.json.erb:555` (ERB header `hax_maps`) | Leave the staff alone, 0x00. They only work here. | No. New written phone text (m05 precedent); no clip exists. |
| 2 | HaX phone text, sent on `global_variable_changed:old_coyote_struck` (first hit on Old Coyote, if Noor not yet struck) | `scenario.json.erb:557` (ERB header `hax_maps`) | Leave the staff alone, 0x00. They only work here. (same string as 1) | No. Same string as 1: if a clip is made it serves both rows. |
| 3 | Credits, person row NOOR HADDAD, new clause (after KO, told and warned in October; before the default) | `scenario.json.erb:747` | Hit at her own desk. Went home anyway. (shown as "NOOR HADDAD: Hit at her own desk. Went home anyway.") | No. New clause; the other Noor clauses are unchanged. |
| 4 | Credits, person row CODY OLD COYOTE, new clause (after KO and told; before the default) | `scenario.json.erb:753` | Hit on his shift. Finished it anyway. (shown as "CODY OLD COYOTE: Hit on his shift. Finished it anyway.") | No. New clause; the other Coyote clauses are unchanged. |

Notes for the review:
- Rows 1 and 2 are one string on two onceOnly rows. After a Restart the second person's row can send the same line again (accepted in `DELTA_PLAN.md` 4.1).
- Credits clauses are read on screen; whether the credits roll is voiced is not changed by this pass. If the credits are voiced elsewhere, only rows 3 and 4 are new.
- Existing KO texts ("She files deeds, 0x00.", "I asked you not to.") are unchanged. The new text lands before them on a fight that ends in a knock-out.

Count: 4 new surface lines, 3 distinct strings, 0 re-voices.
