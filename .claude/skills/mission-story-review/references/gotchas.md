# Gotchas

Each entry: the trap, then what it did in m02 (paths relative to `tmp/handover/m02_dialogue/` unless they start at the repo root). Check the code before relying on any of these; line numbers move.

## eventMappings and globals

- **Append-only.** The engine keys once-only records by `${npcId}:${eventPattern}:${handlerIndex}` (`tools/check_mapping_index_drift.rb` header), and the server keys mappings by index. A mapping inserted mid-list shifts every later index and saved games re-fire texts. m02 appended every new mapping last and retired none by deletion. Before main is merged into the branch, check drift against the merge base, because main moving makes other scenarios fail (S5 report).
- **A false condition stops the whole mapping, `setGlobal` included** (`_mappingWouldFire` returns before `setGlobal`). So a setter cannot sit behind a guard such as `!ward_nurse_ko`. m02 put unguarded setters on Ghost's or HaX's lists, which register at start and are never knocked out, and added "twins" where an in-place condition edit would have stopped an existing `setGlobal` (`PLAN_R5.md` section 9; `reviews/IMPL_REVIEW_R1.md`).
- **A self-guard can make a bark stale.** Raval's lights bark was lost when the ward had not loaded; the fix was a `room_entered` twin, with the done-setter on another NPC's list (RESUME 10:50).
- **`onceOnly` is not used up while its condition is false**, so a once-only mapping can fire much later than intended.
- **NPC conditions cannot use `||` or parentheses.** The validator rejects them. Use one mapping per case. (The credits evaluator does accept both.)
- **`global-condition.js` returns false for an unrecognised term**, such as a bare global without `globalVars.`. In a `confirmBlockedWhen` that silently leaves confirm open (`reviews/E1A_REVIEW_R1.md`).
- **Declare every global** in `globalVariables` and as a VAR in each ink that reads it, but only once: m02's S5 found two already declared, and a second declaration duplicates the key.
- **Tests that pin list-tail indices break on every append.** m02 changed them to content-based lookups and added a fingerprint of the append order with a mutation check (IMPL R2 to R4).

## Timers, barks and delays

- **Timers run on the wall clock** and keep running through conversations and minigames, and they resume from saved run time on reload.
- **A timer whose condition is false when it fires is used up for good.**
- **A timer whose `setGlobal` keys already hold at load counts as fired** (dispatcher shortcut; `DESIGN_STAKES_R5_REVIEW.md`). Make sure each timer also sets a key that is not already true.
- **A delayed bark is dropped if its condition no longer holds when the delay ends** (`_delayBark`, `npc-manager.js`). A bark keyed on a state that the player can change within its delay may never show.
- **`waitUntilIdle` holds a due timer only while the VM, a person-chat, a phone-chat or the notes are open** (`engine/E1CD_REPORT.md`). Other minigames, the recovery console included, do not hold it.
- **`triggerOnInteract` is not gated by `requiresGlobal`.** Use a per-action condition (`DESIGN_STAKES_R2_REVIEW.md`).
- **Timed texts with no staleness guard pile up** in a device's history and arrive at once when the player opens it, including "Pick up" lines that are stale by then (`OPEN_CHECKS.md`; owner decision "ghostearly").
- **Text clusters under 4 s** overlap as toasts. The validator warns; space them out.

## Story and design traps seen in m02

- **Routing that arrives after the fact on the other visit order.** Fixing S3 for one order left it broken for the other: Kim still said "So my route is Gary" to a player who already had Gary's card (`coherence_notes_r2.md` M2). Gate routing lines on the state that makes them true.
- **An antagonist channel bound to an optional pickup.** Ghost's texts went to a device the player might never take. Toasts still showed, but texts gated on first contact never existed, and a post-decision scene had no mapping that reached it (`slices/M1_GHOST_CHANNEL_PROOF.md`). Point the player at the device and remove gates that depend on it.
- **A route that beats another on every axis** makes the choice empty (`coherence_notes_r2.md` M3). The fix is an owner call: give each route a different visible cost.
- **The mission can end mid-crisis** if an ending terminal only checks earlier gates. m02's press terminal had to hold while the ward was busy (`reviews/IMPL_REVIEW_R1.md` major 1).
- **A choice before the crisis that the crisis then makes stale.** m02's "early deciders" chose the restore before the strike; the strike had to run but not kill without a warned choice (owner decision "early").
- **A scene that ends early can mark itself done.** `ghost_offer_made` was set before the price was spoken, so closing the call early lost the offer. Set the flag after the key line, and replay until heard (RESUME 22:20).
- **Two sources, two first steps** (S2). The briefing sent the player to Kim, Bernie sent them to Gary. Pick one, and make the other optional and say so.

## Harness artefacts (not bugs)

- **Empty `toasts()` while a minigame is open.** Toasts are held and released afterwards as a burst (blind runs 2 and 3; RESUME 20:15).
- **"Duplicate toast"** from a MutationObserver that caught the container and the toast together. Count distinct `.npc-bark` elements (RESUME 06:00).
- **Credits roll one banner at a time**, about 3.45 s each and about 55 s in all, starting when the debrief closes. A watcher who starts late sees only the end screen with the score (`slices/CREDITS_PROBE.md`). "INTEL: <track> · VICTORY" is the music HUD, not credits text.
- **Skip-driven reads hide lines**, so "no reaction" after a choice may be a skipped line (run 4).
- **`converse explore:true` makes choices for you**, including decisions that matter (blind run 2).
- **`--complete-task` sets tasks, not the globals ink reads**, so HaX's "Remind me" gave first-half advice in a second-half game until `--set` was added (blind run 2).
- **Emitting a flag event without submitting the flag** leaves its rewards locked (blind run 1).
- **The Mission Brief reappearing and the start-room spawn after a reload** are intended.

## Process

- **Planners run out of context near 150k.** Give them digests, have them copy and edit the previous plan, and expect a merge to take two agents.
- **A merged plan needs its own consistency check.** m02's PLAN_R5 check found 3 blockers and 16 majors where sections met.
- **Voicing counts grow.** Count the briefing, debrief and video-call lines, not only new barks (estimate 47, voiced 294 clips).
- **Disk.** /home filled during m02 with many worktrees. Keep worktrees few and remove each once its branch lands.
- **Report file names can be refused.** Claude Code blocks some subagent Writes by file name (`REPORT.md` was refused; names with report, summary, findings or analysis may be, per `playtest-scenario`). m02's `S<n>_REPORT.md` and review files were accepted, but if a write is refused, the agent returns the text as its final message and the orchestrator saves it.
- **Live scripts must check the mission before writing.** A live script wrote m02 globals into another session's game (17268). Every write is preceded by the read-only mission check.
