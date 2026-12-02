# Engine questions raised by fixture and mission reviews (for the engine milestone review)

| # | Question | Source | Evidence |
|---|---|---|---|
| EQ1 | Should the server still run a cell's `onEarn` effects (and should the client fire its event mappings) after the case has closed? Today it records the cell with no closed check, so post-close clue pickups can drive outcome-changing ink (fixture A: the camera reopens HaX's key choice). Fixtures guard with `deduction_closed`; an engine guard (onEarn skipped after close, or a DL lint for onEarn/mappings without a closed guard) would stop every author having to remember it. | KA_R1 R2-1 | `deduction_case.rb:65-80`; `test_social_deduction_a/scenario.json.erb:938`, `:344-350` |
| EQ2 | Wrong-call counting: `wrongCount` counts only innocents named (`deduction_case.rb:349`); vouching for a cultist reaches the end game only through `onMissedGuilty`. A stakes key to put missed guilty on the escalation ladder (lodge plan G10/D19, recommended not for v1). | EH lodge rev 1 | `deduction_case.rb:349` |
