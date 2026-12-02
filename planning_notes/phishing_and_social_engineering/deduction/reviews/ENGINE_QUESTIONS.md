# Engine questions raised by fixture and mission reviews (for the engine milestone review)

| # | Question | Source | Evidence |
|---|---|---|---|
| EQ1 | Should the server still run a cell's `onEarn` effects (and should the client fire its event mappings) after the case has closed? Today it records the cell with no closed check, so post-close clue pickups can drive outcome-changing ink (fixture A: the camera reopens HaX's key choice). Fixtures guard with `deduction_closed`; an engine guard (onEarn skipped after close, or a DL lint for onEarn/mappings without a closed guard) would stop every author having to remember it. | KA_R1 R2-1 | `deduction_case.rb:65-80`; `test_social_deduction_a/scenario.json.erb:938`, `:344-350` |
| EQ2 | Wrong-call counting: `wrongCount` counts only innocents named (`deduction_case.rb:349`); vouching for a cultist reaches the end game only through `onMissedGuilty`. A stakes key to put missed guilty on the escalation ladder (lodge plan G10/D19, recommended not for v1). | EH lodge rev 1 | `deduction_case.rb:349` |
| EQ3 | **Bug (being fixed):** `deduction_skeleton` read `slot` from the fact (always null) -> board had no cells. Why did wave 2 tests and live proof miss it? | T0-A run | `deduction_case.rb:192` |
| EQ4 | Forum signature click sets the fact and `held` but shows no "Noted:" feedback (fixture or engine?) | T0-A run | — |
| EQ5 | `run-suite.sh` default NODE (`~/.cache/ms-playwright-go/1.57.0/node`) missing on this VM; agents pass `NODE=` | T0-A run | `tools/playtest/se/run-suite.sh` |

EQ4 fixed in e8abf5f60
| EQ6 | Answered: a pending cell grant shows no toast at once (`apply-actions.js:296`, `:721` toast only on `granted`), but the runtime replays the cell on the server answer as `grant_fact` with the entry (`deduction-runtime.js` `grantEntries`, ~:413), which toasts. Feedback arrives on the server answer; the OSINT browser also says "Noted:" at once (e8abf5f60). Live check in T0 runs: one toast per earned cell, none doubled confusingly. | EQ4 fixer | `deduction-runtime.js:413-433` |
| EQ7 | Deduction Rails assertions fell 4870 -> 4842 (same 210 runs) after the skeleton-minors commit 1631fe1b9. Confirm the 28 lost assertions were the removed per-fact slot checks, not lost coverage. | skeleton minors | `git show 1631fe1b9 -- test/` |
| EQ8 | The server never checks the case is closed before honouring an NPC unlock of an end-game room (`game.rb:5719-5785`); top-level `npcs` handlers are not found for unlocks; a top-level `phoneNPCs` handler is a validator error (`validate_scenario.rb:4685`). Lodge plan moves end-game unlocks to `stakes.onClose` (`deduction_case.rb:535`). | EH lodge R3 | as cited |

EQ1 fixed in 382038381 (engine guard: no onEarn after disclosure; held while a retry is due, run on reopen; plan §5.14 sentence). R1 F4 (`when` default) and F8 (close `ko` checked) in the same commit. The DL warning for an unguarded onEarn reader is still open.
EQ7 closed: 14 files (list in milestone1_R1.md "Outcomes") give 256 runs / 5857 assertions at 382038381.
| EQ9 | Ink variables are not re-synced mid-conversation: Tomás's "Anything odd" stays offered after `b_heard_alarm` is set during the talk, so a repeat pick re-charges influence (fixture B). Engine-wide behaviour of writeGlobal vs a running story, or fixture gate? | T0-B | `ded_b_tomas.ink` |
| EQ10 | Closing a board opened from a phone chat (`launchMinigameFromChat`, `ink-minigame-launch.js:173-214`) returns to the phone's contact list, not the thread, when the phone was opened from inventory | T0-B | as cited |
| EQ11 | Duplicate "Noted" toasts for the same cell in some runs (one cell noted twice); toasts lag state by seconds under load | T0-B | — |
| EQ12 | After a reload the player is back at the start room/position (likely engine-wide existing behaviour; check main) | T0-B | — |
| EQ13 | `flagRewards` with `grant_facts`: the server flag-reward code has no `grant_facts` branch (`games_controller.rb` ~:4556 returns `unknown`, awards nothing; `earned_facts.rb:102-110` counts only `grant_fact`), yet the Rails deduction test scenario uses it (allow-listed in the F5 schema test). Decide: add a server branch (a flag reward granting case cells through the claim path) or drop it from the test scenario. Plan §5.14/§7 check for a flag-reward clue route (VM flags as clue sources). | lint batch X15 | as cited |
