# m07 office delta: new and changed spoken lines

Not voiced. Dialogue review and voicing come next (BE0). File lines are on branch `feat/m07-office-delta` after the build commit.

| # | Speaker | Where | Text | Voice action |
|---|---|---|---|---|
| 1 | Adaeze Okafor (cooler pool, NPC chatter) | `scenario.json.erb:2208` (line 2 of 4) | I'm not touching anything on this floor. | New text, new cache key: voice. Replaces "The load is holding. Don't jinx it." (prune old clip) |
| 2 | Adaeze Okafor (cooler pool) | `scenario.json.erb:2208` (line 4 of 4) | I'm only saving my work now. | New text, new cache key: voice. Replaces "Almost there. Almost." (prune old clip) |
| 3 | Adaeze Okafor (ink hub, first meeting) | `ink/m07_npc_adaeze_okafor.ink:46` | Adaeze Okafor: Hello. I'm the grid scheduler, if you were looking for one. | Changed from "Evening."; re-voice, prune old |
| 4 | Adaeze Okafor (ink hub, sheet answer) | `ink/m07_npc_adaeze_okafor.ink:54` | Adaeze Okafor: The supervisor wrote her handover on paper when the screens went flaky. It's still on a desk out here. | Changed "his" to "her"; re-voice, prune old |
| 5 | Adaeze Okafor (ink hub, repeat opener) | `ink/m07_npc_adaeze_okafor.ink:44` | Adaeze Okafor: Still here? I'm leaving, I promise. | Changed from "I'm nearly done, I promise." (R2 m3: red floor); re-voice, prune old |
| 5b | Adaeze Okafor (ink hub, first meeting, second line) | `ink/m07_npc_adaeze_okafor.ink:47` | Adaeze Okafor: Saving my work, then I'm out of here like everybody else. | Changed by dialogue review from "Last of the load figures, then I'm out of here like everybody else." (load figures sat oddly on a red floor; now matches row 2); re-voice, prune old |
| 6 | HaX phone text (after a hit on Elena, once) | `scenario.json.erb:1680`, HaX mapping `global_variable_changed:elena_struck` | Elena wasn't going to fight you. Whatever she knows, she isn't telling you now. | New, written text. Not voiced unless BE0 says so |
| 7 | HaX phone text (after a hit on an operator, once) | `scenario.json.erb:1687`, HaX mapping `global_variable_changed:ops_staff_upset` | Leave the operators alone. They're only trying to get out of the building. | New, written text. Not voiced unless BE0 says so |
| 8 | Credits line | `scenario.json.erb:265` | ELENA RODRIGUEZ: Struck at the rack | New credits line (credits lines are read, not voiced) |

Unchanged but re-checked against a red floor (no action): Adaeze's "Cold water again. Great." and "Somebody fix that coffee machine."; Gwen's four pool lines; both exchanges. Dialogue review judged the :47 hub line wrong on a red floor and changed it (row 5b). The observation change on the operator position ("a paper cup of water still full") is examine text, not voiced.

Clips to re-voice: 6 (rows 1 to 5 and 5b). Clips to prune: the 6 superseded ones.
