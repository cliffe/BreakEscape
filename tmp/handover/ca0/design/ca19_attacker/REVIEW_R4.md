# ca19 PLAN_V4: review round 4 (delta)

Reviewer: Sonnet 5.5, read against the tree at 683da78c05 (branch `design/ca19-attacker`). Scope: REVIEW_R3 findings, the PLAN_V3 to PLAN_V4 diff, the V4 changelog. Decisions in DECISIONS.md and the owner calls were not reopened. No SecGen XML or exploit field guides opened. Plan and code untouched.

Counts: 0 B, 1 M, 8 m.

## R3 findings: status

| R3 | Status | Evidence |
|---|---|---|
| B1 `\|\|` variant | Fixed | Plan 4.1 lists five single-term or `&&` entries, `monday` and `silent` side by side with the same text. `conditional-text.js:72-76` splits on `&&` only; each variant is `parseLiteral`-safe (`=== 'now'`, `=== true`). The `\|\|` rule (`social-awareness-office-kit.test.mjs:416-419`) stays green. |
| M1 retired record shape | Fixed | `_comment` plus `data.retired_2026_12_04 === true && value === true && globalVars.kit_ca19_out === true`, `onceOnly`, no bark. Matches `merrin_sallow.json:361-366` and the allow-list at `:300-301`; the condition reads the out global, so the "every mapping needs out" rule holds. |
| M2 `:1045-1047` pin | Fixed | Named in 4.5. The numbers check: `_t_done` = `max(12000-20000, 20000)+45000` = 65000 on `kit_ca19_asked`; `_t_done_out` = 65000 + `BACKSTOP_MS` (60000, `office_kit.py:189`) = 125000 on `kit_ca19_out`, condition ending `&& globalVars.kit_ca19_asked !== true` (`office_kit.py:259-275`). The Python invariant `test_office_kit.py:1269-1279` needs `_t_done.delayMs >= tail + 20000`: 65000 >= 65000, passes. `test_every_step_away_shell_reaches_done_by_every_route` (`:1352`) still closes: no-ask via `_t_done_out`, asked via `_t_done`. |
| M3 step-away copy | Fixed | New copy has neither "look up" nor "carry on" (`social-shell-step-away-copy.test.mjs:21-31`). The test is now listed. See m6 for a small wording point. |
| M4 fragment parity | Fixed | 3.4 items 2, 4, 5 edit `defend.json` (`teamBadge` `:42`, `strings.brief` `:230`, `flipHeading` `:231`) as well as `FULL`; `defendIntro` is exempt (`parity.test.mjs` `STRINGS_VALUE_EXEMPT`). `FULL:5` `scenario_brief` is not compared. TWIN regenerated. |
| M5 reload during Niamh's walk | Fixed, with a timing caveat (m4) | `kit_ca19_t_there` (out, 12000, `!there`, sets `there`) mirrors `kit_ca05_t_there`. Dispatcher resumes started and fired timers (`scenario-timer-dispatcher.js:55-120`); if Niamh arrives first the timer's condition fails and it is marked done (`:255-268`), so no double-fire. Re-arm needs `there === true` (`office_kit.py:203`), which the timer now supplies. Both reload proofs added (4.5 items 4, 5). |
| M6 heading | Fixed | `flipHeading` "Where they led" (`flip-view.js:220` draws it), `defendIntro` "That's where the calls led." Only `docs/video/*` still quote the old text; 3.4 item 8 covers `takes_ca19.md`. |
| M7 montage contradiction | Partly | B5 `leave_on_desktop` and `usb_copy` are fixed. `move_to_drive` still says "came back on Monday", which contradicts a held laptop (M1 below). |
| M8 scan mechanism | Fixed | B4 `why` and montage now say repeated blocks mean something keeps starting the file, and a clean scan neither proves the block worked nor shows the source. Accurate. |
| M9 Train C `yours` | Fixed | `fake_update` has open, partly and shut lines; all five beats have a line for every mark that beat carries (B1 carries open and shut only). |
| m1 | Fixed | `restart_now` line reads cleanly. |
| m2 | Fixed | `postpone_again` cites no action the learner didn't take. |
| m3 | Fixed | Approved slots 2, 1, 3, 1, 3. |
| m4 | Fixed | The argued clause sits on two open, one approved and one partly label. |
| m5 | Fixed | "has downloaded, but doesn't finish installing until the laptop restarts". |
| m6 | Fixed | Timeline says "the affected laptops (Niamh's)". |
| m7 | Fixed | "restart pending since Monday"; with the forced restart at 19:00 after three days, still pending at 13:30 Thursday. |
| m8 | Fixed | Lines 5 and 6 cite neither Niamh nor the learner. |
| m9 | Fixed | Variant 1 (`now` and `done`) first. |
| m10 | Fixed | Tunnel knot between the verdict and the habit line; second-branch case for an earlier visitor. `hub_quiet` is consumed at the goodbye, so the restart line is not swallowed. |
| m11 | Fixed | Better line added (3.1). Renderer detail in m1 below. |
| m12 | Fixed | Routed to npc-dialog-review in 4.6 and section 6. |

## Major

**M1. `move_to_drive` montage line contradicts a held laptop.** 3.3 says "Yours was on the team drive, and came back on Monday as it was the night before." "Came back" asserts the sheet was lost and restored. A learner who picked `restart_now` or `restart_tonight` on beat 1 reads "Yours had restarted, so it held." in the same montage (`montageProps`, `episode-model.js:1052-1073`, picks each line from one option with no knowledge of the other beats). That is the mixed-run contradiction R3 M7 asked to remove, and rule 2.1 ("none says the learner's laptop was locked") is broken by implication. The worked runs in 2.1 test only `postpone_again` with `move_to_drive`, so they miss it. A1 is a gate, and this is the same kind of fault as R3 M7.
Fix: make the second sentence true in every branch: "Yours was on the team drive, which is copied every night, so whatever happened to a laptop, the sheet could be restored as it was the night before." Add `restart_now` + `move_to_drive` to 2.1 and to live proof 1 (3.6), and read both mixed montages whole. `usb_copy` and `leave_on_desktop` are safe with any beat 1 pick as written.

## Minor

m1. **`strings.sandbox.better` has no placeholder.** The renderer substitutes only named tokens by `.replace` (`consequence-sandbox.js:111` for `{n}`/`{total}`), and the plan never says `{approved label}` is a token: 3.1 writes "Better: {approved label}" while giving the default as "Better". Pick one and say it. Either `better` is a prefix and the code writes `` `${better}: ${label}` `` (separator in code, label via textContent), or the string is "Better: {label}" and the code replaces `{label}`. The second is closer to `tally` and `progress`. Either way the schema key is a plain `string` (the `strings.sandbox` object is closed, `scenario-schema.json:4257-4266`; the plan adds all six keys, good). Also note `strings.sandbox.tally` and `strings.sandboxTallyLine` carry the same sentence in two places with two renderers; keep one source (the debrief can read the sandbox string) or pin both in a test.

m2. **Anjali line 8 for `tonight` overclaims.** "That's one less laptop with the hole in it." Tonight's restart has not happened when she speaks, so the hole is still open. Fix: "You got Darren's restart sorted today. That's one more laptop that won't have the hole by tomorrow." (Line 8 still fits `now`.)

m3. **Anjali line 10 cites a weekend the learner may not have seen.** "...cost claims work and a weekend of rebuilds." An all-safe learner sees no rebuild in the montage (those lines are only on `leave_on_desktop` and `usb_copy`). It is about Leo's 14:05 item, so keep the cost but drop the weekend: "...and that delay is what cost claims work that afternoon." Same line is the replacement for `anjali_rao.ink:47`.

m4. **`kit_ca19_t_there` firing before Niamh arrives.** If the timer wins, Niamh's `chg_ca19_there` (`needs: resume`, 3000 ms) can take over mid-walk, and her arrival bark is gated on `data.owner !== 'needs'` (kit JSON, `npc_arrived_niamh_doherty_sets_ca19_there`), so her t07 line could be lost; Darren's ask can also land while she is still speaking. The plan says her bark "still plays" without a check. The 12000 ms mirrors today's `_t_done`, so the risk is not new, but add to live proof 4: time the walk first, and assert in the no-reload run that Niamh's bark fires before Darren's ask. On a reload during the walk her bark is lost regardless (the `patrolOverride` is once-only); say so in 4.1 so nobody files it.

m5. **Timeline and montage disagree on "Friday morning".** Section 2 reserves Friday morning for "montage restart lines only", but the `download_ask` line says "The service desk looked at the file on Friday morning". Fix: "The service desk looked at the file the next morning" or add the row to the timeline.

m6. **Step-away copy does not name the button.** The slice-2 rule the copy test guards is that the line names the button it sits above (`social-shell-step-away-copy.test.mjs:1-3`). The new copy passes the regex, but `stepAwayGo` is "Check the two workstations" and the text now opens "Step away from the kiosk for a minute". Add the verb: "...Darren may want a word. Press "Check the two workstations"; your place on the kiosk is saved." (Keep `stepAway` the first strings key, `:994`.)

m7. **Ink route config does not cover Darren.** 4.5 says "every Darren and Anjali route in both ca19 shells (route runner, max run 9)", but `scripts/ink_runtime_check/missions.json:2882-2905` lists only Anjali for ca19, and no ca19 Darren entry exists. Add the Darren stub (`_office_kit/ink/darren_price_ambient.json`) with `kit_ep: "ca19"` and the new globals, or the claimed routes are not run.

m8. **Ask records are in the opposite order to ca05.** 4.1 lists `chg_ca19_there_sets_ca19_asked` before the twin bark/knot record; ca05 has the bark first and `asked` second. `step_away_defaults` does not depend on order (it finds twins by event and delay, `office_kit.py:281-284`) and the bark gate does not read `asked`, so this is safe, but it makes the "copy of ca05" claim false and the rearm copy order differs (`twins + [ask]`). Either swap them or say the order is deliberate. Whichever you pick, run `tools/check_mapping_index_drift.rb main` after the final order is fixed.

## Checked and fine (V4 changes)

- **New `kit_ca19_t_there` with the done and out timers.** `t_there` (out, 12 s) sets `there`; `chg_ca19_there_sets_ca19_asked` and its twin fire 4.5 s later and wait until perceivable; `asked` starts `t_tail` (45 s) and `_t_done` (65 s); `_t_done_out` (125 s from out) is blocked by `asked !== true`. Each timer condition is evaluated once and a failed condition marks the timer done (`dispatcher :255-268`), so there is no repeat, and after a reload fired timers stay fired and started ones resume. `t_tail`'s `=== ''` condition fails once the ink writes `asked`, which is intended (conversation_closed and done resolve it, mappings 3 and 5).
- **Tests that would go red.** The five pins named in 4.5 are the right five (`:1045-1047`, `:1071-1074`, `:1140-1141`, `:1145-1152`, plus the step-away copy test). The bark cap holds: tier O is 2, +1 for the ask = 3, and the barks are Niamh's arrival, the ask twin and its rearm copy. The ask bark gate (`social-awareness-office-kit.test.mjs:~395`: no `kit_quiet`, `!done`, `choice === ''`) is met after `_ask_condition` strips the quiet term. `kit_ca19_t_tail` and the rearm cue satisfy the "kit_ globals only" and "out in every staff condition" rules. No other test pins ca19's `flipHeading`, `defendIntro`, `teamBadge` or the old Darren bark (the bark text survives only in docs and the cached audio).
- **Variants.** Entry shape is `{condition, value}` (`conditional-text.js:90-97`); plan 4.1 writes "text" in prose but the build must use `value`. Mention that to the builder.
- **Montage story.** Beat 1 is the only line that speaks of the learner's own laptop being locked, and only from the beat 1 pick; B2, B3, B4 lines cite the learner's own pick on its own beat. Darren's PC and lines depend on the Darren answer only, and no montage line mentions him. After M1 above the story holds in every pair of picks.
- **Accuracy.** Restart installs the update and stops running programs but not one set to restart with the laptop; the 15:30 notice, the three-day 19:00 rule, "restart pending since Monday" and Darren's "Monday, unless it does it itself first" agree. The scan, Allow and enable-content reasons are accurate. Crew `floor` at 13:45 locks two laptops before Leo's 14:05 item, which the timeline keeps separate.
- **Banned learner copy.** None of "Break Escape", "red team", "exercise", "authorised exercise" or "fictional firm" appears in the plan's learner copy (only in the rule itself). UK spelling holds.
- **Synced state.** Three scalar kit globals; `state.sandbox` is the existing recap list (entries keep their shape, at most five); marks and tally derive from it; `afternoonMarks` and `phase/mark/better` are launch params and test state, not saved.
- **Event mappings.** The retired record keeps index 2; the five new records follow `chg_ca19_done` (index 3); `step_away_defaults` appends the rearm records after them. m8 above is about their order among themselves.
- **Schema.** `strings.sandbox` (closed) gets `check`, `better`, `markShut`, `markPartly`, `markOpen`, `tally`; `sandboxTallyLine` is added beside `sandboxRecapHeading` (`schema :4203`) and to `STRINGS_ERB_ONLY_OK`. `mistake` options gain `mark` and `why` (closed block, listed).

## The 10 voiced lines

- Printed variables: none. Inline stage directions: none; `#delivery: relieved` on line 4 is a tag, as in ca05's ink. `[Say nothing]` must be written `\[Say nothing\]`.
- Line 1 (ask, also the twin bark, one clip): fits every branch it plays on. Dialect left to review as planned.
- Lines 2 to 4: each plays on one answer only. Fit.
- Lines 5, 6, 7: fit their branches; 7 plays on `monday` and `silent` and reports Darren's state only.
- Line 8: plays on `now` and `tonight`; fits `now`, overclaims on `tonight` (m2).
- Line 9: plays on `monday` and `silent`; fits both.
- Line 10: plays on every not-caught run; the weekend clause cites an unseen outcome for some runs (m3).

## Rubric (Graham persona, A+B)

Unchanged from the plan's section 8 apart from A1. With M1 fixed and nothing else, A1 holds at 3 for A and for A+B (reasons, montage and Darren all agree); with M1 open, A1 is 2 on any run that pairs a restart with the team drive, and the gate fails. Predicted totals stand: A 27, A+B 29.

## Verdict

Build train A and train B (A+B), once M1 is folded into the build brief. M1 is a one-sentence text edit to a montage line and a changed live-proof run, with no wiring or engine consequence, so no round 5 is needed for it; the Sonnet delta review of the build can check the line. m1 to m8 go into the build brief as listed. Train C was not re-reviewed beyond the `yours` and timeline points above; its remaining items (R3 M9, m7) are fixed, so it can be briefed after the owner's crew pick.
