# Delta review R1: fixes for LODGE_PERSONA_CAREFUL_1

Scope: 9c0b33950, 5c91c7009, baea40b46, 85d2650c7, 5a0db8635, 62d78c6e6 on build/deduction.
Checked: each diff and the code around it; Node 22 `bin/test-js` on the touched tests plus the board, lodge and bridge suites
(all pass on the working tree); `validate_scenario.rb eh_lodge` (0 errors, 72 warnings, none new); `validate_log_rows.rb` (clean);
handler ink recompiled to a temp file and compared with the committed `ded_l_handler.json` (identical).
Not run: Rails tests, a live browser run.

## Verdicts

| Commit | Verdict | Note |
|---|---|---|
| 9c0b33950 debrief "matched X, not Y" | FIX (process) | The fix itself is right; the commit also carries an unrelated hunk that leaves HEAD red (D1) |
| 5c91c7009 vestry reader log location | OK | Live swipes now reach this log too (note V1); a test was added |
| baea40b46 areaAttack hitMessage and red flash | FIX (done) | Repeated toast in a multi-NPC wave (A1, fixed 2ba67c32c) |
| 85d2650c7 handler favour line | OK | VARs match the globals; wording note H1 |
| 5a0db8635 title auto-continue after KO respawn | OK | Two low notes (R1, R2); test is source-regex only |
| 62d78c6e6 `__test.pickLock` | OK | Gated twice; low notes (P1, P2) |

## Findings

### D1 (high, process, open): 9c0b33950 swept in another agent's FUN_AUDIT 1(c) hunk, and HEAD's JS tests fail
`deduction-model.js` in 9c0b33950 also flips the defaults: an absent `nudge` becomes the summary form, and an absent `countsView`
becomes `grid`. That is not part of the debrief fix. The matching test edits, `test/js/fixtures/social/deduction-board.json`,
`scripts/scenario-schema.json` and the four `test_social_deduction_*` scenarios are still uncommitted in the working tree.
A clean export of HEAD (git archive to scratch) fails 3 of 35 in `social-deduction-board.test.mjs` and 2 in
`social-deduction-board-model.test.mjs` (profile card, mark buttons, T6, countsView grid, remainingBySlot). On the working tree they pass.
Effect on other missions: only a mission that sets neither field changes behaviour. The eh_lodge and showcase scenarios all set them; the test_social_deduction_a-d
scenarios need the explicit values the other agent has uncommitted. Not fixed here, because those files carry another agent's edits and
the schema is off limits. Action: that agent commits the test, fixture, schema and scenario halves together with the default flip. Until then HEAD is red.

### Q1 (low, open): 9c0b33950 names only the first matching profile
When a suspect fits two profiles and the player marked a third that fits neither, the line reads "matched Sworn, not X" and leaves out Tidemarked.
Not wrong, just thin. `truthGuiltyMany` already joins the full list. Also, `otherProfile` tests the full truth (`t.profiles`) while the truth line uses
the player's own held profiles (P10). A player who marks Tidemarked from tattoo evidence they did not hold gets no "not Y" line.
That is the safe direction. The existing neither-fits case is covered by `otherProfile: a right guilty call marked as another profile` (devotee vs keyholder); the new test covers the both-fit case.

### V1 (low, informational): 5c91c7009 changes which live swipes reach the vestry log
The source filter was `objects: [lodge_vestry_reader]`. A live swipe is a `door` place with id `lodge_vestry`, so it never matched. It is now `rooms: [lodge_vestry]`,
so a player's own swipe at the vestry door also lands in the vestry reader log (the door controller already admitted that room). The anomaly row `s2` is unchanged and rows are keyed by id.
That reads as correct behaviour (the player's own entry shows up). Worth one live check on the next playthrough that the player's swipe row does not become a second candidate for the "does not fit" flag.
Added `test/js/lodge-delta-r1.test.mjs` (cbe8018f3): seed rows are at the door, the source admits the room, the anomaly row exists.

### A1 (medium, fixed 2ba67c32c): hitMessage toasted once per NPC
`toasted` lived in the per-NPC state. In the finale (Dreamer, backfire pair, circle figures) all share "Get out of the ring, or hit back!", so a player hit by several NPCs got the same toast up to four times.
It is now remembered per distinct message on the system; a different message still shows. Test added for three NPCs sharing one text.

### A2 (low, open): hitMessage and the flash
- The text is plain UI instruction, not in the lodge's voice. For an in-world feel something like "The dark presses in. Step out of the ring, or strike back." would match the Dreamer's own toast. "Get out of the ring, or hit back!" is clear, and clear is right for a first-time player. Left to the owner.
- Single-wave `maxWaves: 1` backfire rings: the first hit toast is the only one, good.
- Reduced motion: the red flash is 250 ms with the hit sound and the toast, so the hit is not colour-only.
- `impact` now runs after `hitPlayer`. If that hit is the KO, the flash is drawn on a scene about to restart. Harmless.
- The schema text does not mention the 120-character cut the engine applies (`scripts/scenario-schema.json` untouched, as instructed). Add `maxLength: 120` when that file is free.
- Only eh_lodge uses `areaAttack`, so no other mission or SC1-SC7 showcase sees the red flash or the toast.

### H1 (low, open): handler favour line wording
"I see someone has put you to work. Favours get noticed down there, the circle's most of all. Choose whom you oblige."
- The ink is correct: five `deduction_favour_*` VARs plus `favour_warned`, all declared `false` in the scenario globals; `.json` current. The line fires once, at the first hub visit after any favour, including after "Nothing for now".
- Tone: dry, in the handler's voice. The cost is vague ("noticed down there"); it does not say that favours send extra robed figures against the player. The persona asked for the trade to be stated. This is a foreshadow, not a statement. One concrete clause would do it: "Favours get noticed. Down there, the circle's most of all: some of them will come for you." Suggest, for the owner.
- It fires once even if the player does a second favour later. Fine.
- Not tested in play (ink path only); the new test checks the VAR declarations and the condition's five names.

### R1 (low, open): 5a0db8635 skips the click that unlocks audio
The title screen's own comment says the Continue click "also satisfies the browser's autoplay policy". After a respawn reload there is no click. Phaser's sound manager unlocks on the first gesture, so the cost is probably silence until the first key or click in strict browsers (Firefox, Safari). Needs a check by ear on a respawn reload there.

### R2 (low, open): 5a0db8635 behaviour
- A normal reload is safe: `initPlayerHealth().restore()` always runs on world build and uses up the mark (the comment in game.js says so), so one reload skips the click and the next shows the title again. A reload during world build keeps the mark, so the second load still skips the click.
- If `eventDispatcher` is not ready, `complete(true)` closes the card at once, before the world exists (title-screen-minigame.js, the fallback branch). Rare, and the previous code treated that case as "loaded" too.
- The card may flash very briefly when the world builds fast. Cosmetic.
- The test (`respawn-title-skip.test.mjs`) checks `peekRespawnMark` for real, but only source-matches main.js and the minigame. A behavioural test of `TitleScreenMinigame` with `autoContinue` would need a DOM stub; not added.

### P1 (low, open): pickLock gating
Gated: the module is imported only when `breakEscapeConfig.testBridge` is true (main.js dynamic import, never in production), and `completeLockpick` re-checks `testBridge === true` and the lockpick-kit possession. `pickLock` adds no direct unlock path; every unlock runs through `complete(true)`, and the event is waited for, not assumed. The clickSwitch step presses the minigame's own button, only when the kit is held.

### P2 (low, open): pickLock edges
- A lock that opens with a held key (interact opens the door without the minigame) reports `lockpicking-never-opened`, which is accurate but not obviously "already open". Say so in the reason text.
- `door` vs `item` is read from `params.lockable.doorProperties`; an `item_unlocked`-less lock type (e.g. the esd-pushbutton) would time out as `unlock-event-timeout`. Reasonable.
- Tests are stubbed (8 cases cover each reason). No browser run in this review.

## Persona items checked
- Debrief contradiction on Quayle: gone when the marked profile also fits (test). The player-facing debrief still lists the profiles the player's own held set met, which reads consistently.
- Log "Location" showed the log object's name: now the vestry door name.
- Ring toast and red flash: present, with A1 fixed.
- KO respawn: title no longer waits (R1, R2 notes).
- Favour warning: present, vague (H1).

## Commits from this review
- 2ba67c32c Area attack: a hitMessage shared by several NPCs toasts once, not once per NPC; test
- cbe8018f3 Test: eh_lodge vestry reader log places and the handler favour-line VARs against the declared globals
- (this file) Review

## Left open
D1 (needs the other agent; HEAD red), Q1, A2, H1 (owner wording), R1 (audio check), R2, P2, V1 (one live look), schema `maxLength` on `hitMessage`.
