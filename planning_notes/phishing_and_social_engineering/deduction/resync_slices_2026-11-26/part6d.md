## 12. Risks and spikes

The code answers most of the questions round 1 raised about the end of a case (ordering, server gates,
the end card), so §5.5 states the design and P10-F3 confirms it. One answer was wrong until round R5: an
unmet conclusion gate leaves the task `completed` with a warning rather than `active`, so §5.5 step 3 now
checks the gate itself; F3 confirms that behaviour too. Round R6 found the other half (R6E-2): a
success-screen ending never asks the server again after the last task, so a gate global set after it
leaves the mission unconcluded for good. For that ending, Finish now runs `onClose`'s gate-named
`set_global`s and syncs immediately before the conclusion aim's tasks (after every other task), re-checks
the gate on every Finish run once those tasks are settled (skips included), and DL22 makes an indirectly
set gate global an error under a success-screen ending. A credits ending has neither check (R8E-1): its
own `/conclude` call checks the gate, and step 4 is where `onClose` may set a gate global.

| # | Risk | Prove first (spike) | Fallback |
|---|---|---|---|
| 1 | A hidden NPC with `startHostile`, revealed before its room loads, does not turn hostile, gets default combat numbers or no health bar, or comes back neutral or hidden after a reload | P10-F1, a live browser proof on a bootstrap-shaped scenario: reveal with the room loaded; reveal with the room not loaded, then walk in; reload before and after the room loads (`setNPCVisible` alone, §5.7) | None planned, because the engine does this already (`systems/npc-behavior.js`, `_startHostileOnReveal`; `systems/npc-manager.js`, `_npcVisibility`). If a path fails, the plan changes first: the fix is a small engine packet with its own test, ahead of P10-E |
| 2 | `npc_ko` fires before the drops land or again on reload; a gift's `item_picked_up` lacks `itemId` | P10-F2, which also checks that a reload's `redropPending` drop emits `item_picked_up` only and no `npc_ko` | The first-verdict rule already stops a double count; if the order is wrong, the runtime defers its KO handling one tick; if a gift lacks `itemId`, key the trigger on `npc_items_changed` plus the held item's absence. Accepted: an NPC `#give_item` flushed at unload whose add POST landed but whose emit never ran comes back on the next load as a restore and fires nothing (§5.2). Also accepted: a restore whose add POST fails never emits, so its entry stays in the one-shot ignore map and swallows one later real pickup with the same `<type>|<id>` key (§5.2) |
| 3 | The debrief, the success screen and the credits fight for the screen; a server gate sees a task before its globals; the credits' conclude races the tasks | P10-F3 confirms §5.5, after a fresh read of `systems/ending-check.js` (its framed dialog may make "Keep going" the X, not a button), and runs an offline conclude (abort `/conclude`) on the loss credits | §5.5 runs every task after the debrief and `syncConfirmed`, awaited one at a time, and the ending global last; if the credits still open over the debrief, `onClose`'s ending global is set one tick after the overlay closes |
| 4 | A phone NPC's `unlockDoor` mapping does not reach a room that is not loaded, so fixture D's train stalls | P10-F4 (the spike scenario), both paths: the mapping, and an ink `#unlock_door` from an NPC with `unlockable` | Give the next carriage's key with `give_item` in the stop trigger's actions, or unlock through `NPCGameBridge.unlockDoor` from the trigger (which the server also checks against that NPC's `unlockable` and the met-NPC list, `validate_npc_unlock`, so the NPC must list the room) |
| 5 | Count elimination and the pigeonhole step are not understood ("why is Morgan cleared when I never saw her file?") | P10-BL | The count line shows "found"; the debrief's count line explains it; the nudge stays on by default |
| 6 | The sound-but-incomplete evaluator leaves a suspect undetermined that a careful player can decide by chaining inferences | P10-A's conformance cases on the four fixtures, and §11.1's two whole-fixture checks (no reachable state where the evaluator says U and full enumeration decides; every terminal state decides every suspect in normal mode); P10-BL | Authors add a clue or a route; chaining inferences is a later change |
| 7 | Tampering frustrates ("I was about to get that") against "fun, not hard" | P10-T-D and P10-BL | Two minutes or more, a "slowing" warning before each stop, every fade recoverable (DL7), a tamper never removes a held clue |
| 8 | Other agents edit `apply-actions.js`, `chat-helpers.js`, `core/game.js`, `validate_scenario.rb`, `README_scenario_design.md` or the schemas while Phase 10 runs, or the schema rejects a fixture's own data (its `triggerOnInteract` actions, §5.10) | — | Own branch and worktree (§2), main merged in after each landing, conflicts settled with the owning session; §10.3 owners within Phase 10; P10-C1 owns every schema change a fixture needs, and a K packet reports any other to it |
| 9 | Strict mode is too harsh for a training game, or a loss reads as a win | — | Strict is per mission, disclosed, `when: "final"` only, and ends in honest credits (DL9); retry is opt-in (user, 2026-10-22); only fixture D uses strict |
| 10 | Removing an inventory item the player is using | P10-F2 extends to it | `remove_item` stays as it is and removes at once; a favour's removal waits in the deduction runtime until the open minigame closes, then runs the unchanged action (§5.4) |
| 11 | The lazy `import()` in the board or the tag processor fails in production builds (path, cache) | P10-W's load check and the T0 bridges | Fall back to a static import and give the owning packet the copy-list updates of §5's loading rule, plus the copy-list step of §10.2 |
| 12 | A KO under `when: "final"` surprises a player who meant only to defend themselves | P10-BL, P10-T-D | The first-punch warning, with the strict line in a strict case (§5.5); the debrief names the KO as how the verdict was given |
| 13 | Fixture D's bridges cannot finish inside `run-suite.sh`'s 600 s per job | P10-T0-D | Stops are brought forward through the door objects (§9.4), as a player would; only stop 1 is waited out in real time |
| 14 | A room-by-room hand check is wrong once the fixture is built (the evaluator disagrees) | P10-A's conformance cases for every room set of §9 | The K packet moves the clue that causes it and updates its conformance cases (§10.1 wave 4) |
| 15 | A lost case shows "MISSION COMPLETE" (the conclusion screen, a credits entry with no `headerText`, or the default ticker), or the loss credits are missing on reload | P10-F3 (both themes, reload) | DL9(h) requires a neutral conclusion header, a neutral `headerText` on every credits entry, and a neutral `creditsOverlay.ticker` (or `cyber`); replaying the loss credits on reload is AP-2 in `deduction/APPROVAL_LOG.md` |
| 16 | A mission with `completion` or `partial_then_complete` scoring claims a score cost it does not have | DL9(g) | `scoreLine` only under `tasks`; such missions need a cost felt in play to be `costly` (§3.9) |
| 17 | The `trust` kind has no browser proof in Phase 10 | — | Unit and validator cases (§11.2, §11.3, §11.5); the first mission that uses it adds a bridge step (a trust verdict, its `at: "verdict"` stake, a reload) |
| 18 | The nudge's how line gives the direction away | the §11.1 direction table; P10-BL | Only two hows, `card` and `count` (a separate found line is always guilty, §13.1 Q7); if a fixture's `card` or `count` runs one way, the K packet notes it; B's one-way `count` is accepted |
| 19 | A fixture names a sprite, object image, item type or room type that does not exist, or lockpicking, PIN, dusting, RFID or timers do not behave as the fixtures assume | A first-wave check, before any fixture is built: every name the four fixtures use (item types such as `ward_charm`, `sigil_ring`, `burner_sim`, `archive_pass`, `field_kit`, `brass_key`) is looked up under `assets/` and in the room types; each of those mechanics is run once in a small scenario | Replace the name with an existing one, or list the missing art for the user; a mechanic that behaves differently changes the fixture's route in the K packet before it is built |
| 20 | The dialoguelint `SPEAKER` fix (an engine-wide change) turns the train red on content that did not opt in | A corpus run of the fix before its hash is sent: the dialogue-lint `ERROR` lines over every scenario, with and without the fix | The hash waits, and the list of new `ERROR` lines goes to the integrator so the Cyber Aware session fixes those lines first |
| 21 | The server withholds a cell fact because an author awarded it by a withheld route (`revealsFacts`, a `flagRewards` `grant_fact`, a feed post), so the client's cell table is short and the evaluator calls a guilty suspect clear | DL30 (§8); P10-U1's case that boots a fixture's bootstrap-shaped scenario through the real filter and asserts every cell fact is present | Award the fact with `#grant_fact`, a `grant_fact` action or a trigger (for a pickup, a trigger on `item_picked_up`) |
| 22 | Saved deduction state grows and is re-sent whole on every sync | The delta-sync size check of the exit gate (§10.1); the size case in the unit tests | One small global per thing, each synced as a delta, bounded by the number of suspects and cell facts |
| 23 | A Phase 10 change leaks into a scenario that did not opt in | The opt-in contract (§4.10); tests T0 to T9, with the corpus runs of §11.5 and §11.8 | A switch absent means the installer returns `null` before any listener, `window` write, DOM node, global write or `import()`; a leak found in a corpus run blocks the hash |
| 24 | After a reload, a favour's item is not removed: restored pickups emit `item_picked_up` before `game_loaded`, so the runtime's listener may not be armed when they arrive | P10-F2 extends to it: take a favour item, reload, and check the removal with the listener armed at install and again armed at `game_loaded` | The runtime reconciles on install: for each suspect whose `ded_fav:<s>` is unset, it checks the inventory for `favours[s].item` and runs the removal then, so no event is needed after a reload |

Spike findings are in the build log (written by the orchestrator from the spikes' reports, with file:line evidence) before wave 1 starts; F3's correction, if any, before P10-U1. Any spike that fails
changes this plan (the planner is resumed) before the packet that depends on it.

## 13. Decisions

### 13.1 Decided by the user (2026-10-22 and 2026-11-03, `deduction/DECISIONS_PENDING.md`, rounds 1 to 3)

Q1 to Q4 are the first round's answers; Q5 to Q9 the second round's; Q10 to Q13 the third round's
(2026-11-03, from `minigames/CATALOGUE.md` §6).

| Decision | What it means here |
|---|---|
| Q1: retry is off by default; a mission opts in | `stakes.retry` defaults to 0; with 1, the panel before the debrief offers one retry, only under `when: "final"` (§5.5); fixture D uses 0 |
| Q2: a KO is final | A knocked-out suspect is not brought round; the verdict stands and the stakes run |
| Q3: no score change beyond the skipped solved task | A wrong or missed call skips `solvedTask`; nothing else reaches the server. Under the default `tasks` scoring D's lost run scores 65 %; under `completion` or `partial_then_complete` a lost case scores 100 and the loss shows only in the debrief, credits and story (§3.9) |
| Q4: a lost mission ends through the debrief and then the normal credits, with failure lines, and still concludes | `fail_mission` writes `mission_failed`; the credits' title, music and closing card are conditioned on it, every credits entry and the conclusion screen carry a neutral header, and the ticker is neutral, so "MISSION COMPLETE" appears nowhere on a loss, on the conclusion screen, the credits or a reload (DL9(h)); a strict case cannot end on the success screen |
| Q5: an active clear verdict in Phase 10 | Kind `trust`, value always `clear`: `#verdict:trust[:<s>]` and the `verdict` action's `value: "clear"`; `anytime` only; a trusted guilty suspect is `missed_guilty`. Reverses R1D-23 for the clear form; `deduction_reveal` stays cut. No fixture opts in; unit and validator cases cover it (§5.3–§5.5, DL12, DL14) |
| Q6: "Let them go" in fixture C | HaX offers a warned, one-way release for a contact waiting in the comms room before the lock. The contact stays removed, gets no verdict, closes as "Not named" and is lost as a resource; the debrief notes it through `debrief.notes` (keyed on `c_released_<id>`), and the credits name each released innocent. Partly reopens R4D-11: sending someone to wait still cannot be undone, but it no longer forces a verdict (§9.3) |
| Q7: the nudge says how, never which way | A second line under the nudge: "Check the counts." when a count step decided it, else "Check what's on their card." (`decidedBy` from the evaluator). The user's example "Check what they don't have." is folded into the card line, because on its own it marks clears in A and B, and a separate "found" line is always guilty (prototype, `integration/VERIFIED_SIM_DECISIONS.md` Q7.1). The card line's wording is decided. Declined: DESIGN_FUN_FEEDBACK §B.3's reason check and §E.2's consistency hint (§3.7, §5.1, §6.3) |
| Q8: "Refer to HR" / "No further action" for real Incident Simulations missions | An authoring rule (§3.11, §7.9), not a lint (no mission marker exists); fixture B keeps "Insider" / "Not an insider" as test nouns; the truth line and mark confirmations are worded so an action noun reads as the call (§6.3) |
| Q9: `deduction.voice` | `"plain"` (default) or `"pulp"`, selecting the engine's own strings in `systems/deduction-strings.js` for thirteen rows (§6.3); fixture A uses pulp |
| Q10: no sector minigames in Eldritch Hacker | Hospital, SCADA, insurance and similar sector minigames stay in Incident Simulations and sector missions. Fixtures A, C and D (Eldritch Hacker skin) use none; B (Incident Simulations) may. Stage M2 applies it to the catalogue's patterns and fixture changes |
| Q11: no relabelled VPN log as a shipped Eldritch Hacker door log | Configurable log-filter columns (catalogue E8, Phase 10b) come first. Test fixtures may use the relabelled log meanwhile, so §9's fixtures are unchanged by it |
| Q12: devices as verdicts | A device (a seal lever, a network isolation map) may record an `act` verdict with no conversation, after a warned confirm: a `confirm_action` whose `onConfirm` holds the `verdict`, or a minigame's completion actions (or a trigger on its completion) when the minigame warns before it commits. Needs `when: "anytime"` and `act` allowed; it does not close the case (§3.8, §7.4, DL12) |
| Q13: no deduction-debrief comment on concern forms | The concern form's own feedback is the only place the "jumped to a conclusion" lesson lands; the deduction debrief does not repeat it, so §6.7 gains no concern-form line (catalogue E3's verdict hook, Phase 10b, records the verdict only) |

### 13.2 Settled in this plan (the user can overrule any)

The user's own decisions (retry, KO, score, how a loss ends) are in §13.1 and are not repeated here.

| Decision | Reason |
|---|---|
| A scenario-level `triggers` block, not per-minigame hooks | Every source minigame already emits an event; one listener, no edits to eight shared minigames (§5.2) |
| Trigger conditions use the strict `evaluateActionCondition`; payload checks in `where` | One condition reader, shared with the debrief's note conditions; `npc-manager.js` stays untouched (R1E-15) |
| `#grant_fact` ink tag added | Witness talk is the main clue route; a tag avoids a global plus a trigger per clue |
| Verdict tag named `verdict` (`#verdict:report:<s>`) | `#report` is already the forced influence report |
| New code loaded with `import()` where the caller can wait | Existing tests copy fixed file lists; a static import would break them (R1E-1, R1E-2) |
| No runtime re-lock; lost routes are authored gates | Lock state lives in four client places and the server, with nothing that reverses it |
| No runtime spawn; `reveal_hostiles` on pre-placed hidden NPCs that have `initiallyHidden` and `hostile.startHostile`, revealed with `setNPCVisible` | The engine already turns such an NPC hostile on its first reveal, loaded room or not, and keeps that over a reload (§5.7) |
| Every close-time action and every task runs from the debrief's Finish, after `syncConfirmed` | Debrief first, always; server gates see the globals before the task (R1E-3, R1E-4, R1E-5) |
| The case closes only through a warned route; no auto-close | House rule: warn before the point of no return, with "Not yet" (R1D-11) |
| A KO always counts, including under `when: "final"`, judged at the final call | The user's rule that a KO acts like an accusation (R1D-14) |
| Ruby port of the evaluator, not a node shell-out | The validator is pure Ruby and nothing in it calls node; shared conformance JSON keeps them equal |
| Three-valued evaluator with the pigeonhole step; sound, not complete | It covers the inferences the board shows; validator and nudge use the same yardstick (R1D-3) |
| Briefs must not state how many are guilty, instead of modelling a guilty count | Simpler; no fixture needs it; DL10 warns |
| Cells per slot are public, derived from the facts, and must not line up with guilt | Absence can only be shown when the player knows how many cells a suspect has; DL21 stops the layout giving the answer (R1D-21) |
| Wrong calls under `anytime` must cost something that changes play, and escalate | Otherwise accusing everyone beats deducing (R1D-5); DL9 warns |
| `costly` only rests on a global that a gate reads | Credits-only effects are story, so the stakes line would mislead (R1D-6) |
| Favours are real errands, placed in the errand's room for DL8 | A no-errand favour convicted a suspect from the opening room (R1D-2) |
| Witnesses, not confessions: a suspect's own word clears nobody | Design 12 "What is worth taking" item 5 (R1D-15) |
| Marks live in `ded_mark:<suspect>` globals and are shown back in the debrief | Ink never reads them; the debrief checks "clear everyone" (R1D-8) |
| The debrief says "You already held what settled it" when the clues decided the suspect at the verdict | It is the commonest real mistake (R1D-7) |
| `deduction_reveal` cut | No use case needs it (R1D-23); the clear form returned as `trust` (§13.1 Q5) |
| Nudge on by default; fixture C covers the off switch | Fun, not hard; D stays strict but fair (orchestrator decision 5) |
| Suspects 1–6, fixtures use 3–5 | Design 12 Q1; art, voice and diversity cost per character |
| Early collapse = no guilty and at least half open in the opening rooms | "No suspect decided" is too strict for a single all-of profile |
| Lint ids DL1–DL30 | SE `N` ids are design work items (R1I-12; DL23 added in R6; DL24 and DL25 in stage M1; DL26 to DL29 in stage M2; DL30 in P10-C2a) |
| Phase 10 runs on its own branch in a hand-made worktree, with an early regression and a first engine milestone check (the train check GREEN on the branch head) before any fixture | The tree is shared and other agents' playtests run on it; each landing is a hash for the integrator's train (§2) |
| Two opposition groups in one case deferred | No use case needs it; `profiles[].group` is reserved (R1D-22) |

### 13.3 Round 2 settlements (the user can overrule any)

| Decision | Reason |
|---|---|
| A strict case must be `when: "final"` | A losing verdict can then never close the case by itself, so every strict loss goes through a warned call (R2D-9) |
| Retry is a panel before the debrief, naming nothing, and not offered when a loss rests on a KO or a report | A retry after the answers are shown is no test (R2D-3) |
| The debrief explains every card, right calls included | Negative evidence and the threshold are taught to players who got them right too (R2D-6) |
| Reports may name any number of suspects; no "the <noun>" anywhere | The interface must not imply a count the evaluator cannot follow (R2D-5) |
| DL8 counts a door the start inventory opens, and warns when one room decides everything | The fixtures collapsed one room past the opening rooms (R2D-1, R2D-7) |
| Fixture D lets the player bring a stop forward | Removes idle waits and keeps the bridges inside 600 s, without timer surgery (R2D-8, R2I-1) |
| `reveal_hostiles` takes only a list of NPC ids, with no `room` | The engine turns a hidden `startHostile` NPC hostile on its reveal whether or not its room has loaded |
| Triggers arm on `game_loaded` and drop the first pickup of each start item (the ignore map is built only from `startItemsInInventory`) | A saved-inventory restore emits its pickups before `game_loaded`; only start items emit after it because that restore is not awaited (R5-1) |
| Finish runs `onClose`'s ending global last, and tasks one at a time | The credits' conclude must not race the tasks (R2E-3, R2E-5) |
| `solution` stays in the client payload until the user approves AP-1; packet P10-S then strips it | The runtime never reads it; stripping it is a server change, filed as AP-1 in `deduction/APPROVAL_LOG.md`, and is required before any real mission sets a scored `solvedTask` |

### 13.4 Round 3 settlements (the user can overrule any)

| Decision | Reason |
|---|---|
| Q3 stands: no scoring change. A skipped `solvedTask` costs score only under the default `tasks` mode; under `completion` and `partial_then_complete` a lost case scores 100 and the loss shows through the debrief, credits and story only | Commit 76cb7432's scoring modes; every awareness mission is `completion` (R3E-1, R3D-2) |
| The stakes line and `briefText` claim a score cost only with `stakes.scoreLine: true` under `tasks`; a `costly` case in the other modes needs a cost felt in play | The client does not read `mission.json`, so the author states it and DL9 checks it |
| Fixture B uses `completion` scoring and `light` stakes, and says nothing about score | The assumed Incident Simulations mode |
| A strict or costly case with a `bond_visualiser` conclusion screen needs a neutral header (or a non-`safetynet` theme) | That screen opens before the loss credits and again on reload (R3E-2) |
| Replaying the loss credits on reload is not built; filed as AP-2 | It needs `objectives-manager.js` or music changes outside Phase 10's owners |
| (Superseded in round 4: R4D-1, see §13.5; B's server code now comes only from Lindqvist after Tomás's alarm topic.) B's server door is a PIN pad whose code is in the HR summary; DL8's single-room warning needs two closed rooms; a key in a locked container does not lie in the room; a code given freely opens its door | The clean fixture must pass with no warnings (R3D-1, R3I-1, R3D-7) |
| A's archive code is gated on Venn's coat; "seize" is an `act` verdict | Hall plus archive decided too much; an option HaX agrees to must not grade as a miss (R3D-3, R3D-4) |
| C: any number of contacts can be sent to wait, the exit phone locks them in and sits in the lounge, the office code has a second source after a wrong call | No count leak, no lost suspect, no softlock (R3D-5, R3D-6) |
| One untracked spike scenario for wave 0 | The named scenarios could not set up the spikes (R3I-2) |
| Lint C2 split into C2a (Sonnet) and C2b (Opus) | Packet size (R3I-12) |
| Flushed reply tags (person chat, commit 4af6a328) run the deduction tags; `deduction_favour` is not a slow tag | The player chose the line; the favour's work is order-safe (R3E-6) |

### 13.5 Round 4 settlements (the user can overrule any)

| Decision | Reason |
|---|---|
| Strict and costly cases set a neutral header on every credits entry and a neutral `creditsOverlay.ticker` (or use `cyber`); `cyber`'s fixed "COMPLETE" status row is accepted | The default ticker and an entry without `headerText` both say "MISSION COMPLETE" (R4E-1, R4D-5) |
| "See the debrief" on the retry panel declines the retry, synced before the debrief renders | No retry after any answer has been shown (R4E-2) |
| The social validator gets `scenario_dir:` from `validate_scenario.rb` (P10-C1's third edit there) | DL9(g) and DL10 need the scenario folder (R4E-3, R4I-1) |
| One rule for locked containers: their contents are outside the opening rooms until the container is open from the start or opened | Keys, cards, codes and facts were treated differently (R4D-1, R4I-6) |
| B: the cabinet code is given freely by Nair; the server code only by Lindqvist after Tomás's alarm topic | The server room needs the witness chain; the HR file and Tomás are real alternatives for the grievances |
| A's forced close reaches the ending through a trigger on `a_case_closed`; DL12 warns when a close route cannot reach the ending | The "Get out" close had no ending (R4D-2) |
| C: the pull-out runs `at: "verdict"` and is silenced while leaving; the badge is read at the garage's own reader; the comms lock is a HaX choice offered only when someone waits | R4D-3, R4D-4, R4D-11 (partly reopened by §13.1 Q6: a waiting contact can be released) |
| No new tag case awaits | The pending-reply flush runs a reply's fast tags in one synchronous call (R4E-6) |
| A bad case includes its message and lists every lint it legitimately co-fires; DL17 and DL21 have small fixtures of their own | B cannot express them as one change (R4I-5) |

The round 2 answers (Q5 to Q9) are in §13.1; what is still open is in §13.8. Two approvals are deferred in `deduction/APPROVAL_LOG.md`: AP-1
(strip `solution` from the client payload, packet P10-S) and AP-2 (replay the loss credits on reload).

### 13.6 Round R6 settlements (the user can overrule any)

| Decision | Reason |
|---|---|
| A favour may unlock on any held clue about its suspect (`unlockFact`); A's unlocks on the sigil ring, so dusting the glass matters | Design 12's first "want" clue left the glass with no use; with the ring as the gate it is needed in 102 of 243 verdict combinations (R6F-1, §3.4, §7.3) |
| C's paid gossip grants Baptiste's clearing trip clue; the ids are renamed off "arkham" | The gossip changed no status, so the witness cost was untested in C; "arkham" is a DL15 warning word (R6F-2, §9.3) |
| A favour stays on offer after a verdict on its suspect other than a KO; a KO ends it | A suspect still standing can still be talked to; the grade is unharmed (R6F-3, §3.4, §5.5, §7.3) |
| Success-screen endings: `onClose`'s gate globals are set before the conclusion aim's tasks, and DL22 makes the other order an error | A success-screen ending never asks the server again, so a gate set afterwards leaves the aim unconcluded (R6E-2, §5.5 "Endings") |
| A fixture's door log comes from the `ops-log` minigame's door log; configurable log-filter columns (E8) are built only for a visitor or ledger log, otherwise they stay backlog | `ops-log` supplies a real door log now, so a fixture needs no relabelled VPN log and no new engine item (§10.4) |
| A handler's first call is a `timedConversation` | It rings once and never on a reload, so B's cabinet code and A's favour rule always reach the player (GAPSAB-13, §7.8) |
| D's fades: no single unrecovered fade strands the player, and that is accepted; declined: every stop always costs something | Option (a) of SIDECAR-32; the two-fact lists of GAPSCD-22's alternative would add a route per stop for no gain the hand check needs (§9.4) |
| A suspect holds at most one cell of any one clue | The plan was silent; DL3 checks it, and the evaluator stays sound without it (SIM-11, §4.1, §4.3) |
| DL9(h) reads the declared `stakes.rigidity` | A mismatch with the derived rigidity is DL9(a)'s error, so the two lints never disagree on co-fires (R6I-5, §8) |
| A: a lost lift on the glass opens a fallback ring topic with the bar staff (`t_a_glass_smudged`, `a_glass_smudged`) | Without it a lost lift plus a wrong call stranded Marsh and Ishikawa in 126 of 243 verdict combinations, a hidden trap; the glass still opens both routes (orchestrator, S4; §9.2) |
| D: a lost lift on the glass opens a fallback ring topic with the steward (`t_d_glass_smudged`, `d_glass_smudged`); the carriage doors stay open behind the player, so car 1 is always reachable | Without it a lost lift plus a KO of Volkov stranded de Vries in a strict case: 14 of 32 KO sets, 2 still winnable, so a dusting misclick forced a guess. The steward, not the conductor, because the conductor's budget is full; the steward's kind word covers the fourth topic (R7F-1, §9.4) |
| A's and D's smudge triggers fire on any unidentified lift, including a weaker one that can be dusted again, and their hint says only "That print didn't give a name." | It only adds a route, and the softer hint is true in every case; the payload carries `quality`, but a `where` on it would add a rule for no gain (R7E-9, §9.2, §9.4) |

### 13.7 Settled in the 2026-11-26 resync with main (the user can overrule any)

| Decision | Reason |
|---|---|
| Phase 10 adds no `remove_item` case and changes nothing in the existing one; every use is `{ "type": "remove_item", "item": "<type\|id\|name>" }`, which removes at once. A favour whose removal must wait for a minigame is handled by the deduction runtime, which waits and then runs the unchanged action | The engine has the action already (`systems/apply-actions.js`, `scripts/action_key_table.json`) and seven shipped scenarios use it; a new key or a wait would change them |
| Every new action type (`verdict`, `verdict_close`, `grant_facts`, `deduction_tamper`, `fail_mission`, `reveal_hostiles`, `lose_ally`) gets a row in `scripts/action_key_table.json` in the same commit as its `case`. `at` and `cost` keep their names, are legal only inside `social.deduction` action lists, and are key-checked by the deduction lints | `test/js/action-key-table.test.mjs` enforces the row; the runtime reads `at`, and the server strips underscore-prefixed keys as author notes, so `_at` would never arrive. The engine-wide `check_action_keys` is left alone |
| There is no `deduction_state` object. Each thing is one small global: scalars in `deduction_case`, then `ded_v:`, `ded_mark:`, `ded_fav:`, `ded_nudged:` and `ded_kow:` per suspect, `ded_seen:`, `ded_faded:` and `ded_saved:` per fact, `ded_ran:<token>`, and `trig_fired:<triggerId>` for each fired trigger. A held nudge is `ded_nudged:<suspect>` set to `"pending"` while its toast waits and `true` once shown | Every write goes through `writeGlobal` and syncs as a per-key delta, so a sync sends tens of bytes and the size is bounded by authoring (`docs/achitechture/SYNC_DELTAS_PLAN.md` §11). The client owns this state and the server decides nothing from it |
| The server holds back any `social.intelFacts` entry named by `revealsFacts`, a `flagRewards` `grant_fact` or a feed post until the player earns it, so a fact with a `deduction` field must not be awarded by those routes; lint DL30 (error, P10-C2a) enforces it. Such a fact is granted by `#grant_fact`, a `grant_fact` action or a trigger. Grading stays in the browser | A withheld cell fact would make the client's cell table short and the evaluator unsound (`app/models/break_escape/earned_facts.rb`). There is no server verdict route |
| The runtime never reads `social.deduction.solution`; it computes the truth from the evaluator with every cell fact held, and the validator uses `solution` as a cross-check. Packet P10-S strips `solution` in `filtered_scenario_for_bootstrap` (nil-safe, with a Rails test that a scenario without `social.deduction` gets a byte-identical bootstrap) and is built only once the user approves AP-1 | Stripping costs nothing, because nothing reads the key. It is required before any real mission sets a scored `solvedTask`; the fixtures do not depend on it |
| `triggers` stays beside event mappings. Authors use a mapping's `actions` for beats tied to an NPC and `triggers` for scenario-wide clue routes. Trigger conditions and debrief note conditions use the strict `evaluateActionCondition`, and the restore-pickup ignore map is built only from `startItemsInInventory` | A mapping exists only while its host NPC is registered, may fire again around a reload (which a verdict or tamper must not), and has no ignore list for pickups restored on load |
| The opt-in contract is §4.10, with invariants 1 to 9 and tests T0 to T9. Two switches only: `social.deduction` (an object) installs the runtime, and a non-empty top-level `triggers` array installs the triggers module. With a switch absent the installer returns `null` before any listener, `window` write, DOM node, global write or `import()` | One stated gate, so other sections point at §4.10 and no scenario that does not opt in changes |
| Phase 10 runs on its own branch in a hand-made worktree, never in the shared tree, and never commits on main. Each landing is a hash for the integrator (AC0) to put on a train, `tools/playtest/train-check.sh` GREEN is the gate, main is merged into the branch after every landing, and `bin/rubocop` runs on touched Ruby before a hash is sent. The brief is `docs/agents/DEDUCTION_BUILD_BRIEF.md`. Fixture mission rows come from `tools/playtest/ensure-mission-rows.rb --apply <name>` once the integrator agrees; before that, `tools/playtest/swap-scenario-game.rb`; no global `db:seed`; deleting means moving to `tmp/delete/` | The tree is shared, other sessions land on main, and the worktrees share the dev database |
| The dialoguelint `SPEAKER` fix is an engine-wide change and lands as its own hash, after a corpus run with the fix shows no new dialogue-lint `ERROR` line; if one appears, the hash waits and the list goes to the integrator for the Cyber Aware session to fix first | The train check counts every dialogue-lint `ERROR` against green, and the fix newly reads lines in scenarios that did not opt in |
| The board uses pixel fonts only (GNF, no Source Sans), its pixel icons for marks (no ✦ or ✗ glyphs), the shared pixel × from `buildCloseControl()` with no text Close or Cancel button, confirms through `pushLayer` and the shared confirm look, and NPC headshots on suspect cards through `utils/npc-headshot.js`. The `ops-log` minigame supplies a real door log, so Phase 10b's E8 packet shrinks; the Q11 answer is not changed (§13.8) | The UI rules of the project (pixel-art UI, one look per concept); the engine now has the log |
| Each wave's exit gate is: unit tests; the focused test scenario (the fixtures); a live browser proof on Haiku; the delta-sync size check; the opt-in tests T0 to T9 that the wave owns; train check GREEN. It is stated once, at the top of §10.1 | One gate, so no packet leaves it to be inferred |
| `reveal_hostiles` is `setNPCVisible(id, true)` for each id plus its event; `deferHostile`, `pendingHostiles`, the `room` key and DL14's runtime restriction for it are removed, and there is no `ded_ph:<npc>` global. The first build wave proves reveal-then-reload live | The engine already turns an `initiallyHidden` NPC with `hostile.startHostile` hostile on its first reveal, loaded room or not, and keeps that over a reload (`systems/npc-behavior.js`, `_startHostileOnReveal`; `systems/npc-manager.js`, `_npcVisibility`) |
| No new static import of `apply-actions.js`; callers use `window.applyActions`. The module loading rule covers both ways node tests load engine modules: copying files into a temp folder with a copy list, and rewriting static imports to `data:` stubs | `window.applyActions` already exists, and a new static import would break the tests that copy fixed file lists |
| `stakes.solvedTask` is completed only by the deduction runtime; DL14 makes it an error for any ink `#complete_task`, mapping `completeTask`, `taskOnKO` or `complete_task` action to name it | A skipped task can still be completed later, and that would undo a lost case's cost |
| No `give_item` in deduction or trigger action lists (DL14, error); items are given from ink or a `triggerOnInteract` | The server strips a `give_item`'s item from the bootstrap and accepts the grant only on its listed paths, and these lists are not on them |
| The schema additions and their hardening marks belong to P10-C1 (P10-S is the server packet only), DL30 to P10-C2a, and build-time review findings go in `deduction/reviews/<wave>_R<n>.md` | One owner for each change, so packets do not collide |
| Deduction lints print `❌ ERROR: SOCIAL: deduction: DL<n>: …` (warnings `⚠️`, same form); triggers lints print `❌ ERROR: TRIGGERS: …` | The train check and the corpus comparison read the validator's output by label |

### 13.8 Open with the user

- AP-1: strip the answer key (`social.deduction.solution`) from what the server serves. It costs nothing, because the runtime never reads it, and it is recommended before any real mission has a scored `solvedTask`. Packet P10-S waits on the answer.
- Whether the `ops-log` door log changes the Q11 answer (no relabelled VPN log as a shipped Eldritch Hacker door log).
- Suspect headshots on the board: adopted from the UI rules (`utils/npc-headshot.js`), easy to drop if the user does not want them.
- "Go back" as a second button on the final-call confirm: kept, although the "X closes, no Cancel" UI rule may rule it out.
- Whether Eldritch Hacker counts as inside the campaign for the `creditsTheme` rule.
- The sign-off page answers still to be folded in (`deduction/RESUME.md`).

