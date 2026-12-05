# BC3 polish, delta review round 1 (commit ca53a42ab)

Reviewer: static read, greps, JS and validator runs. No live games, no code edits. Node 22.

## Verdict

**Pass with one bridge fix needed.** No engine or content defect found. Two SC3 bridge steps pin the OLD choice order and will fail on the re-run (`bridge-sc3-favours.jsonl` lines 86 and 93). Everything else is clean or a minor note.

## Findings

### F1 (must fix, bridge only): reordered SC3 topics break two index checks
`bridge-sc3-favours.jsonl` lines 86 (Wren) and 93 (Pike) assert `c.length === 4 && c[2] === 'What was it you needed?'`. In the state they test (asked, no card) the old order was shelf, own, "What was it you needed?", leave, so index 2. After the reorder it is "What was it you needed?", shelf, own, leave, so index 0. The commit message says the bridges still match because the choice texts are unchanged; the texts are, the positions are not. Fix: `c[0]` in both lines. The other `c[0]`/`c[2]`/`c[3]` pins in the SC3 bridges (lines 22 to 73, 'Seen anything odd' first) are in the pre-door-try state, where the favour topics are hidden, so the order is unchanged there; `c[0]==='Not yet.'` pins are the hand-over confirm, untouched. Length checks are unchanged (order only).

### F2 notClause: correct, a no-op without it (OK)
- `deduction-model.js` `renderLeaf`: only the `not has` branch with `truthy` uses it, `(ctx.clues[c] && ctx.clues[c].notClause) || fillString(S.whyNoClue...)`. Absent field falls to the old string. The falsy branch (`clueClause`) is untouched. The new guard is stricter than the old unguarded `.label` read, so no new throw.
- Schema: one optional string in the clue block (`additionalProperties: false` means it was required to add it); validator text lint adds it to the per-clue text list (same lint as `clause`).
- Server: nothing in `app/` or `lib/` reads or slices clue keys by name (`clause` is not referenced either), so the field reaches the client whole. No Rails change needed.
- Fixture: `deduction-cases.json` diff is exactly one added key, `showcase_deduction_board.deduction.clues.seen_elsewhere.notClause`. The new test covers both with and without the field. Only SC1 sets it.

### F3 earlyRight (OK)
"would have." became "would have settled it." Only `deduction-strings.js` defines it and `deduction-model.js:570` uses it; the one pinning test was updated. No scenario overrides `earlyRight`. Bridges `sc3-favours` and `-declined` match `/Right call/` only (count 1), not the tail. Other cases: only the text changes.

### F4 Concern form `.cf-finish` and `closeAskReady` (OK, one note)
- Scope: `.cf-finish` appears only in `concern-form-minigame.css` and the concern form JS. The users are ca16_insider_risk, ca16_insider_risk_defend, ca13_ai_assistant_defend, test_exercise_station, test_receptacle_drop and SC6; none uses `.cf-finish` in its own CSS. Tests and bridges that touch it (`social-concern-form`, `exercise-station`, ca16 proofs, `10b/bridge-e3-concern`, `se/bridge-e16-full`) use it as a selector or `clickText("Done")`, which a restyle does not change. Done is still the same `button.cf-finish.cf-button.minigame-button`.
- Colours: the default skin uses `--cf-accent` `#ffcc44` with `#10152a` text, the awareness skin (`aw-skin`, used by the ca13 and ca16 style cases) `#2f6f5e` with `#fff`; both read fine. Hover uses a brightness filter, so there is no colour change that clashes.
- Close prompt: `closeAskReady` shows only when `.cf-finish` is in the stage, so a thin or unchecked report keeps the old `closeAsk`. No test, bridge or scenario pins "Close now and your report so far won't be kept" except the concern-form test (updated, and it asserts both texts). `test_exercise_station`/ca16 etc. override nothing here (no `closeAsk` in any scenario). The closing check is not an exercise-station completion path, so Done-only completion is preserved.
- Note (minor): a scenario that sets its own `text.closeAsk` would still get the default `closeAskReady` once Done is on screen. None does today. If one ever does, `closeAskReady` needs an override or a fallback to the scenario's text.
- sis03: no relation (forensic data platform tabs); its tests do not load the concern form.

### F5 SC6 `delayMs` 800 to 5500 (OK, no bridge wait breaks)
All six SC6 bridges wait for HaX's reply with `S.phone(90000)` after the Done click, a 90 s ceiling, so a 5.5 s delay is well inside it. `bridge-sc6-reload` never clicks Done. Nothing else in a bridge depends on the 800 ms. Feel: a player who closes the form sees the success toasts for their 5 s, then the phone opens. That is the intended fix, and a five second quiet gap after a deliberate "send" is not laggy; the phone call is a reply, not a reflex. Risk: the player may have walked into another interaction or a panel in those 5.5 s and the call opens over it; the same was possible at 800 ms and the phone-chat path queues behind panels. The duplicate-toast cause is explained from the log and is unproven live (the notes say so); the bridge re-run is the proof.

### F6 SC3 "ask me about it" lines and favour-first topics: no new nudge (OK)
- The cue lines are gated on `sc3_manager_asked` / `sc3_developer_asked`, and the scenario trigger sets those only when `sc3_<role>_offer` is true (the player read the floor plan) at the door try, the same state in which the door bark already says the whole offer ("Locked out? My spare keycard's in lost property. Locker room, code 4417...", plus HaX's bark). A player who has not read the floor plan gets no asked flag, so no cue, matching the round 3 plan ("no bark and no ask at the door"). The cue adds only the pointer to a choice that already exists.
- It does not make the favour a safer or better choice, and the backfire/`checked` copy is unchanged. The plan's open worry is whether a player who checked still weighs Pike's offer; the cue repeats on every visit, including after a check and after "Not yet." That is a mild nag, not a re-introduced hint. Watch for it in the next blind read; the lever is to gate the hub cue on `not se_intel_sc3_<role>_parcel` or on first visit only.
- Minor: the cue also shows when the player already holds the item (the hand-over choice is then in the list). The text "Ask me about it" is then slightly off; harmless.
- Ink compiled JSON for both files contains the new text. `adm_end` is data only and names no suspect.

### F7 SC1 Dace advice (note)
Bridge J1.7 regexes were updated to the new text. The new advice no longer mentions counting. Count deduction (Thorne's `in_corridor`) now relies on the `countsView` grid in the case file; the earlier plan (BLIND_FIXES M4) wanted one line from Dace pointing at it. This was a deliberate choice after blind check 3 and the notes say so; flag only if the next SC1 blind read shows a player who never counts.

## Runs

- `bin/test-js` (Node 22): social-deduction-board-model, social-deduction-board, social-deduction-eval, social-deduction-runtime, deduction-fixtures-schema, deduction-fixture-backlog-r1, validator-social-deduction, validator-social-deduction-eval, social-concern-form, exercise-station, validator-exercise-station, minigame-html-sweep-c, sc3-osei-week-ink, sc6-referral-list-ink: all pass.
- `minigame-consoles-fit.test.mjs`: 33 pass, 1 fail ("final pass: phones show the console name...", assertion about the command board clock). It exercises the command board console; ca53a42ab touches none of those files, so it is unrelated to this commit. Not bisected.
- Validator `--strict-social --no-graph --skip-ink`: showcase_deduction_board 0 errors (2 warnings), showcase_deduction_favours 0 errors (5 warnings in this mode; the notes say 6 with ink), showcase_deduction_channels 0 errors (2), ca16_insider_risk 0 errors (16 existing), test_exercise_station 0 errors (0). Warnings were not compared with a baseline.
- Bridge parse: every `bridge-sc1*`, `bridge-sc3*`, `bridge-sc6*` jsonl line parses as JSON.
- Not run: live bridges (no live games in this pass).

## Actions for the orchestrator
1. Change `c[2]` to `c[0]` on lines 86 and 93 of `tools/playtest/showcase/bridge-sc3-favours.jsonl`, then re-run the SC3, SC1 (J1.7) and SC6 bridges listed in BLIND_CHECK_3.md.
2. Optional: gate the repeating hub cue as in F6 if the next blind read shows nagging.
