# Gotchas

Each entry: the trap, then what it did in m02 (paths relative to `tmp/handover/m02_dialogue/` in the main checkout, which is gitignored and may be absent, unless they start at the repo root). Check the code before relying on any of these; line numbers move. The standing form of the eventMappings rules is SKILL.md rule 5; this section holds the reasons and the m02 cases.

## eventMappings and globals

- **Append where you can.** `tools/check_mapping_index_drift.rb` warns when eventMappings shift index. A game in progress keeps the order it was created with, so this doesn't block a landing; append new mappings where you can. Exit 1 (a scenario won't render, or a bad base) does block. `MAPDRIFT_STRICT=1` makes a shift exit 3, for scripts that need to tell. m02 appended every new mapping last and retired none by deletion. Before main is merged into the branch, check drift against the merge base, because main moving makes other scenarios fail (S5 report).
- **A false condition stops the whole mapping, `setGlobal` included** (`_mappingWouldFire` returns before `setGlobal`). So a setter cannot sit behind a guard such as `!ward_nurse_ko`. m02 put unguarded setters on Ghost's or HaX's lists, which register at start and are never knocked out, and added "twins" where an in-place condition edit would have stopped an existing `setGlobal` (`PLAN_R5.md` section 9; `reviews/IMPL_REVIEW_R1.md`).
- **So never add a story condition to a mapping whose `setGlobal` other logic needs.** Putting "only after flag 4" on a mapping that also sets the flag-4 global would leave that global unset whenever the condition is false. Append a new mapping for the conditional text and leave the setter as it is.
- **A mapping must not test a flag it sets.** A delayed bark is re-checked against its full condition when the delay ends; by then the mapping's own `setGlobal` has made the condition false, so the bark drops itself. m02's catch-up mappings set nothing for this reason, and a test pins "a catch-up writes nothing".
- **Condition syntax.** Only `&&`, `!`, `===` and `!==` on `globalVars.x`, compared with string literals where a value is needed.
- **A self-guard can make a bark stale.** Raval's lights bark was lost when the ward had not loaded; the fix was a `room_entered` twin, with the done-setter on another NPC's list (RESUME 10:50).
- **`onceOnly` is not used up while its condition is false**, so a once-only mapping can fire much later than intended. A once-only mapping whose condition fails is simply not consumed (confirmed on m02, 7 Dec).
- **`delayMs` re-checks the condition when it fires**, not only when the mapping triggers. A delayed line can drop if the state moved on during the delay, and a delayed line whose own mapping sets its condition false drops itself (see the next entry). It is also only scheduled if the condition held when the event fired, so a location condition such as "the player is on the ward" can leave it never scheduled. Use a scenario timer and append mappings on the timer's global instead (m02's 135 s escalation: timer `bed2_135_reached`, twin mapping at `scenarios/m02_ransomed_trust/scenario.json.erb:1803`).
- **Timer conditions are checked when the timer fires**, not when it was set up (m02 PX round, 7 Dec). Write the condition for the state at fire time.
- **`fireOnlyWhenLoaded` is a validator-only opt-out** that silences a validator warning. It has no runtime effect; do not use it to make an NPC mapping fire when its room is unloaded.
- **NPC conditions cannot use `||` or parentheses.** The validator rejects them. Use one mapping per case. (The credits evaluator does accept both.)
- **`global-condition.js` returns false for an unrecognised term**, such as a bare global without `globalVars.`. In a `confirmBlockedWhen` that silently leaves confirm open (`reviews/E1A_REVIEW_R1.md`).
- **Declare every global** in `globalVariables` and as a VAR in each ink that reads it, but only once: m02's S5 found two already declared, and a second declaration duplicates the key.
- **Tests that pin list-tail indices break on every append.** m02 changed them to content-based lookups and added a fingerprint of the append order with a mutation check (IMPL R2 to R4).

## Timers, barks and delays

- **Timers run on the wall clock** and keep running through conversations and minigames, and they resume from saved run time on reload.
- **A timer whose condition is false when it fires is used up for good.**
- **A timer whose `setGlobal` keys already hold at load counts as fired** (dispatcher shortcut; `DESIGN_STAKES_R5_REVIEW.md`). Make sure each timer also sets a key that is not already true.
- **A delayed bark is dropped if its condition no longer holds when the delay ends** (`_delayBark`, `npc-manager.js`). A bark keyed on a state that the player can change within its delay may never show.
- **`waitUntilIdle` holds a due timer only while the VM, a person-chat, a phone-chat or the notes are open** (`engine/E1CD_REPORT.md`), and its bark is released on close, not dropped. Other minigames, the recovery console included, do not hold it. A proof script that waits for the crisis inside an open conversation waits for ever, and a player parked in a phone thread delays it, so close the chat before timing anything.
- **`triggerOnInteract` is not gated by `requiresGlobal`.** Use a per-action condition (`DESIGN_STAKES_R2_REVIEW.md`).
- **Two timed texts from neighbouring flags can land on top of each other** when the flags arrive within about ten seconds (a scripted run does this; a fast player can). Check the delays of mappings on consecutive flags.
- **Timed texts with no staleness guard pile up** in a device's history and arrive at once when the player opens it, including "Pick up" lines that are stale by then (`OPEN_CHECKS.md`; owner decision "ghostearly").
- **Text clusters under 4 s** overlap as toasts. The validator warns; space them out.

## Conversations, reload and room loading

- **A resumed conversation re-enters the knot that holds its saved choices, not `start`.** A phone thread or chat the player left at a menu comes back in that knot from its top. Any gate written only in `start` is skipped, and the menu shows options that a decision, a death or the end of the crisis has since made stale. Every knot that offers choices, and every hub, needs its own guards (usually a divert to the hub when the state has moved on). m02 found this in several contacts over three review rounds.
- **A hub that skips `start`'s gates.** A second talk that goes straight to the hub misses urgent lines gated in `start` (m02: a ward sister's pending line after a reload). Put urgent gates where both paths pass.
- **Re-entry replays lines.** The reopen stitches by matching text already shown; a line inserted above a parked menu breaks the match and a voiced line plays twice. Put new once-only lines in their own knot, diverted to from the entry points.
- **`onceOnly` plus loaded-only orders do not survive.** An NPC movement order (a `patrolOverride` sending a nurse to a bedside) fired once from a mapping is not saved: after a reload, or if the room was not loaded when the event fired, the NPC is back on its round while its lines still say "I'm going nowhere". Re-issue the order from an appended, not-once-only mapping on `room_entered` and on the global's change, neither setting a global. `fireOnlyWhenLoaded: true` is a validator opt-out only: `scripts/validate_scenario.rb` skips its "mapping only exists once the room has loaded" warning for a mapping that carries it. Nothing under `public/break_escape/js` reads the field, so it changes no runtime behaviour and is no guard; use it only to say that missing the event is harmless.
- **NPCs register their mappings when their room loads.** An event that fires while the room is unloaded never reaches them, so their bark is lost; add a catch-up on room entry (NPC registration runs before `room_entered` fires). Mappings on always-present contacts (a phone handler) are the safe place for setters.
- **A start room other than the mission's real one can stop NPC event mappings registering.** A game made with `--start-room` deep in the mission may show no barks or texts at all. Proof drivers start at the real start room and walk.
- **Ink VARs sync to globals by name**, in both directions: a VAR the ink sets becomes the global of that name, and a global of that name seeds the VAR. Grep later missions for a carried flag before renaming or retiring a global. The seeding works only if the ink file declares the VAR. A character whose ink lacks the VAR for an outcome cannot react to it (m02: a patient still said the screens were down after they came back).
- **A task tag on an empty step does nothing.** Put the tag on a spoken line.
- **A `complete_task` tag on a choice label does not run.** Put `#complete_task` in the ink body of the line that follows the choice (m02 PX round). The same goes for a `missionConclusion` task (m02: `scenario.json.erb:601`): never give it `skipTask`, because a skip that concludes the mission can lose its "Not Yet" warning with no toast (`docs/IDEAS_BACKLOG.md:285`). Complete it from the ink body.
- **`#ending_check` inside the choice brackets asks before the choice is taken.** After the brackets, phone chats drop the tag, so the warning never appears. For a phone ending put the tag where the player's choice has already been made and test it live. The m07 "Bring me in once it is through" line carried a tag that committed the ending while flags were still owed; it was dropped (taken, clearly better).
- **The engine allows player-initiated talk during combat.** Only scripted phone calls and the sight challenge read `playerInCombat`. A proof scenario that needs the player to talk while a guard fights can do so; a probe that finds "talk refused" has hit one of those two gates (stand-down proof, 7 Dec).
- **Hostiles keep fighting through the ending, debrief and credits** on main. An engine fix (hostiles stand down once the ending is committed) was built on its own branch and sent for landing; until it lands, a mission with a hostile NPC at its ending needs data to calm them. Endings with no question (person-chat, NPC manager, objectives, deduction) needed their own commit paths in that fix, so test each ending path, not only the phone one.
- **`requiresGlobal` does not gate a VM launcher or a flag station**, and the server accepts a flag at any time. Hiding the control until the story reaches it (reveal on a global) is the gate; that is acceptable under the cheat policy, but do not describe it as enforced.
- **A fixed-in-place NPC that is punched** could turn hostile and chase (bedridden patients did). Static NPCs are now never-chase; check any new static character behaves so.

## Story and design traps seen in m02

- **Routing that arrives after the fact on the other visit order.** Fixing S3 for one order left it broken for the other: Kim still said "So my route is Gary" to a player who already had Gary's card (`coherence_notes_r2.md` M2). Gate routing lines on the state that makes them true.
- **An antagonist channel bound to an optional pickup.** Ghost's texts went to a device the player might never take. Toasts still showed, but texts gated on first contact never existed, and a post-decision scene had no mapping that reached it (`slices/M1_GHOST_CHANNEL_PROOF.md`). Point the player at the device and remove gates that depend on it.
- **A route that beats another on every axis** makes the choice empty (`coherence_notes_r2.md` M3). The fix is an owner call: give each route a different visible cost.
- **The mission can end mid-crisis** if an ending terminal only checks earlier gates. m02's press terminal had to hold while the ward was busy (`reviews/IMPL_REVIEW_R1.md` major 1).
- **A choice before the crisis that the crisis then makes stale.** m02's "early deciders" chose the restore before the strike; the strike had to run but not kill without a warned choice (owner decision "early").
- **A scene that ends early can mark itself done.** `ghost_offer_made` was set before the price was spoken, so closing the call early lost the offer. Set the flag after the key line, and replay until heard (RESUME 22:20).
- **Two sources, two first steps** (S2). The briefing sent the player to Kim, Bernie sent them to Gary. Pick one, and make the other optional and say so.

- **Bedside and ambient characters with no story state.** After the decision, three bedside characters still spoke their opening lines, and a fourth was found a round later. Sweep every NPC against every outcome (SKILL.md Phase 2, state sweep).
- **Lines that are true alone and false together.** One character said a patient "has died" and another, reachable seconds later, said she had been "brought back"; three characters gave three accounts of the same screens in one minute. The outcome × route × voice table catches these.
- **An action offered before the story reaches it.** An early cable pull was possible before the crisis it belongs to. The owner's call: do not show the option until the story makes it available.
- **A readable display object needs `readDisplay` and `addToNotes`.** A screen or board the player reads must have `"readDisplay": "gameDisplay"` and `"addToNotes": false`. Without them the notes minigame removes the object from the scene after reading, whatever its `takeable` setting (`public/break_escape/js/minigames/notes/notes-minigame.js:810`, `removeNoteFromScene`; `systems/interactions.js:2153`). m03's `market_board_screen` (`scenarios/m03_ghost_in_the_machine/scenario.json.erb:2009`) is the example.
- **Adjacent text left behind.** A renamed route or changed number survives in an objective title, a choice label, a board or a hint. Grep the old term after every such change.

## Harness artefacts (not bugs)

- **`window.__test` is gone after the debrief closes**: the page becomes the ending. Read threads, globals and boards before that step, and read the credits from the ending page's DOM.
- **A toast the script never looked for.** The bridge's hint and minigame text do not include toasts; read the toast DOM before reporting a missing message.
- **Container contents are not bridge controls.** A text click finds nothing; use the bridge's take call.
- **An object that is a phone** (a comms terminal) opens a contact list, not a dialogue; click the contact first.
- **The ending-check overlay** ("before the mission ends... keep going / end now") blocks the final menu; a loop that ignores it sees the same menu again.

- **Empty `toasts()` while a minigame is open.** Toasts are held and released afterwards as a burst (blind runs 2 and 3; RESUME 20:15).
- **"Duplicate toast"** from a MutationObserver that caught the container and the toast together. Count distinct `.npc-bark` elements (RESUME 06:00).
- **Credits roll one banner at a time**, about 3.45 s each and about 55 s in all, starting when the debrief closes. A watcher who starts late sees only the end screen with the score (`slices/CREDITS_PROBE.md`). "INTEL: <track> · VICTORY" is the music HUD, not credits text.
- **Skip-driven reads hide lines**, so "no reaction" after a choice may be a skipped line (run 4).
- **`converse explore:true` makes choices for you**, including decisions that matter (blind run 2).
- **`--complete-task` sets tasks, not the globals ink reads**, so HaX's "Remind me" gave first-half advice in a second-half game until `--set` was added (blind run 2).
- **Emitting a flag event without submitting the flag** leaves its rewards locked (blind run 1).
- **The Mission Brief reappearing and the start-room spawn after a reload** are intended.

## Player-experience traps (m02 PX round, 7 Dec)

- **A text the script never clicked is a text the player never read.** Route scripts must click NPC text notifications.
- **A recorder with no policy for the optional confrontation** never plays the best branch. See `px-review.md`.
- **Timed texts delivered into an open conversation** arrive mid-advice. Holding is opt-in: set the root key `holdTimedTextsWhileTalking: true` and due texts queue until the chat closes (released in order, `phoneTextGapMs` apart). Mark a countdown or fail-state text `deliverWhileTalking: true` so it is not held. Without the key, time them to a flag that is not being talked about.
- **Remote barks of local events.** A bark that reports what a ward is doing, heard in a room two doors away, reads as a notice, not a threat. Gate it on the player's room or send it through a channel (a radio, a handler's text).
- **Ending warning before the action.** A relay's confirm menu stayed clickable under the warning modal and the warning arrived before the send. Run the action's result first, or word the warning to say that the action ends the mission.
- **Dead air after a choice** (85 s on m02's port-17 pull): give the player something to do or hear, or shorten the wait.
- **A banned-word lint hits names.** `dialoguelint` banned a vocabulary word that is also a character's surname; the fix was to let the lint accept the capitalised name, not to rename the character.
- **Check a mechanic's model lines against the scene source** (what a console or minigame really does) before an NPC describes it.
- **Drivers must not assume the worktree's Playwright.** Load it from the main checkout's `node_modules`.

## Process

- **Opus writers that edit directly ran out of context three times** (m02 part A twice, m03 slice 3), each before a single edit, on reading lists that were too wide. Use the writer pattern in SKILL.md Phase 3: the Opus-routed writer produces an exact-text spec and edits nothing, Sonnet applies it from a narrow reading list.
- **`haiku-reader` is too slow for big transcripts** (200-line reads). Condense with `references/condense.py`.
- **Planners run out of context near 150k.** Give them digests, have them copy and edit the previous plan, and expect a merge to take two agents.
- **A merged plan needs its own consistency check.** m02's PLAN_R5 check found 3 blockers and 16 majors where sections met.
- **Voicing counts grow.** Count the briefing, debrief and video-call lines, not only new barks (estimate 47, voiced 294 clips).
- **Worktree setup.** Link `node_modules` to the main checkout's (`ln -s <main>/node_modules <worktree>/node_modules`) and run Rails with `BUNDLE_PATH=<main>/vendor/bundle`. Never commit the link.
- **Disk.** /home filled during m02 with many worktrees. Keep worktrees few and remove each once its branch lands.
- **Report file names can be refused.** Claude Code blocks some subagent Writes by file name (`REPORT.md` was refused; names with report, summary, findings or analysis may be, per `playtest-scenario`). m02's `S<n>_REPORT.md` and review files were accepted, but if a write is refused, the agent returns the text as its final message and the orchestrator saves it.
- **Reviewers run out too.** Three m02 reviewers stopped with scope uncovered. Narrow scopes, findings written as they go, and a "Not covered" list that the next brief picks up.
- **Doc agents that verify run out before they edit.** Two did on m02. Give doc agents apply-only briefs: a handover note listing each edit, already verified by whoever made the change.
- **Reports overstate.** "Full run passed" was twice not a real run, and one report described edits missing from its commit. Re-run the chain and read `git show --stat`.
- **A narrow test chain misses pins elsewhere.** A Rails test pinning one speaker's voice clips was outside the mission's JS chain. Build the chain from `grep -rl` of the mission's names across `test/`.
- **A builder loosened a limit to pass.** Route `maxRun` was raised from 9 to 10 in three route files and had to be reverted and the text trimmed. Briefs forbid it and the orchestrator greps for it.
- **A fixture re-record can rewrite another scenario's data** (about 180 lines once). Check `git diff --stat` and restore the others from main.
- **Worktree removal deletes its gitignored notes and tools.** Keep reports, proof drivers, recorder scripts and handovers in `tmp/handover/<m>_dialogue/` (or the stream's folder) in the main checkout, never only in a worktree's `tmp/`. `git status` skips ignored files, so check `git status --ignored` before removing a worktree. m02's proof driver was lost this way once.
- **Write a handover early.** At about 150k tokens or 80 calls, every writer, reviewer and the orchestrator itself writes a numbered handover block (what is running, what is next, ids used) and commits, before the context is compacted.
- **A new Mission row or a probe scenario needs the owner's yes** (via the main orchestrator). Where a proof can run on the mission itself, use it.
- **Agents left with background watchers keep reporting** after they finish. Tell agents to start none, and stop strays by PID only.
- **Live scripts must check the mission before writing.** A live script wrote m02 globals into another session's game (17268). Every write is preceded by the read-only mission check.
