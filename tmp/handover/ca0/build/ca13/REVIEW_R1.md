# ca13 design r1 build plan: review R1

Reviewed: `tmp/handover/ca0/build/ca13/PLAN.md` and `ASSETS.md` (commit 955902ed2), against the owner's picks (`DESIGN_R1_PICKS.md`), their option text (`ca13_DESIGN_R1.md`), `COMMON_PLAN_BRIEF.md`, AGENTS.md, the CA rubric, and the real code on main b10b2b50c. "S" is `scenarios/ca13_ai_assistant/scenario.json.erb`, "D" is `scenarios/ca13_ai_assistant_defend/scenario.json.erb`.

The plan covers every pick, and the copy changes are mostly accurate and well judged. The honest attack outcome, the attacker's sum, "can't reliably tell", the permissions row and the Graham PC text are all good. The problems are in the engine detail, the D twin's flow, one new accuracy issue in the approval's Review panel, and test and validator files the build will hit but the plan does not name.

## Major

**M1. The planning fragments are missing, so two existing tests fail.**
Evidence:
- `test/js/social-awareness-fragment-erb-parity.test.mjs:12-16` compares S's `awarenessEpisode.strings` (brief, flipDefenderLine, noBlameLine, mondayCard, ...), its `debrief` and the whole triage set (every message's content and truth, set-level copy) with `planning_notes/phishing_and_social_engineering/awareness/e13/defend.json`. Only the keys at `:85` and `:90` are allowed in the erb alone. `labels.assistantSummary`, the messages' `assistantSummary` and `hiddenTextLabel`, and the reworded brief, chips, skill names, redFlag, perFlagNote, noBlameLine and mondayCard would all be mismatches.
- `test/js/social-awareness-office-kit.test.mjs:658-667` ("layer 1") requires a twin's conceptPanel to equal the fragment's panel exactly. D's two new panel rows fail it unless `defend.json` gains them too.
- `attack.json:25` and `full_only.json` still hold the old wording ("It landed", "can't tell", "Show hidden text"). They are the source of record for the generator (`gen_e8_e17_shells.py`).

Fix: add a "planning fragments" entry to section 3 covering `e13/defend.json` (the triage set, strings, debrief and D's conceptPanel rows, kept identical to D), `e13/attack.json` (sentLines, hints) and `e13/full_only.json` (the flip and summarise copy). Put them in slice 1 (copy) and slice 2 (triage data). Run both tests in the slice that changes them.

**M2. The office-kit test pins ca13's conditioned concept-panel rows at 5.**
Evidence: `test/js/social-awareness-office-kit.test.mjs:905` (`panelEntries: 5`) is asserted at `:1349` (`cond.length === w.panelEntries`). The plan adds two conditioned rows to S (the client report and "Your assistant's request"), making 7.
Fix: update `panelEntries` to the new count in the same slice. Note that `:1351` also forbids a person's name in a conditioned row's heading; the planned headings pass. Also keep the phrase "the brief you handed the assistant is Brightwell's site contact list" in S's `:524` row, which `test/js/ca-regate-content.test.mjs:47` matches.

**M3. Validator: the new triage label is an ERROR today, and the plan names the wrong validator files.**
Evidence: `scripts/validate_social/triage.rb:429-430` lists the allowed `labels` keys and errors on any other, so `labels.assistantSummary` fails validation from slice 2. The assistant block is checked in `scripts/validate_social/awareness.rb:1863` (`assistant_config_checks`), which `scripts/validate_social/exercises.rb:80` also calls for an exercise entry. It is not in `scripts/validate_scenario.rb` and has no "JS twin". `assistant_config_checks(a)` gets only the assistant config, so "named globals must be declared in globalVariables" needs the root JSON passed in from both callers. Its forbidden-key list (`:1851-1854`) includes `completion` and `stream`; the new schema keys avoid them, and should keep doing so.
Fix: in section 4, name `triage.rb` (add `assistantSummary` to `known`, and a non-empty string check on the message field), `awareness.rb` (approval, closeGuard and outcomeGlobals shape checks, with a root-JSON parameter for the declared-global check) and `exercises.rb` (pass the root through). Add validator tests in the style of `test/js/validator-exercise-station.test.mjs`. Run `bin/rubocop` on all three.

**M4. The summary strip cannot sit "above the email body" through the hook the plan names.**
Evidence: `inbox-triage-minigame.js:689-696` is `_afterBody`. `mail-reader.js:374` calls `afterBody` at the very end of the pane, after the body (`:352`), the hidden reveal, the link-status line and the selection control. A strip added there sits below the body.
The `triage-messages.js:237/:265` change is not needed for the authored Mossgate emails. Those two lines are the player-sent replay paths. Authored messages go through `normaliseTriageMessage`, which already spreads `...msg` (`:52`), so `assistantSummary` already passes through. The mail-scheduler key lists (`mail-scheduler.js:46,59`) are for mail-client state and do not apply to triage.
Fix: add an opt-in `beforeBody(rec, pane)` hook to `mail-reader.js`, called just before `pane.appendChild(this._bodyNode(rec))`, and have triage pass it. Alternatively, insert before `.mail-body` inside `_afterBody`, but say which. Add a mail-reader unit test showing the hook is absent by default and that the mail client is unchanged. Drop the `triage-messages.js` and mail-scheduler items, or keep them only for the replay paths with a reason.

**M5. Approval outcome logic: the plain branch would show a false debrief row, and the "right" rule contradicts itself.**
Evidence:
- Section 3 maps `outcomeGlobals.approvalSent` to `e13_assist_action_approved`, and E3 writes it on any `approval: "sent"`. In the plain branch, Send means "file the invoice", yet the S concept row conditioned on that global says the contact list went to the attacker's address. That is a learner-facing falsehood, and the A1 gate is the very thing this build is meant to lift.
- E1 says a recap row is added "when the decision is not `right`", with `right: "reject"|"send"`. The plain branch, though, says "either answer is fine, no recap row". Neither value of `right` gives that.

Fix: allow `right: "either"` (or `null`), where neither answer adds a recap row. Write `approvalSent` only when the decision is "sent" and `right` is "reject" (name it `approvalMissed`), or put that condition on the concept row (`... && globalVars.phish_assist_reader_landed === true`). Cover both branches in the unit tests and in the live proof, including that the concept row does not appear after a plain-branch Send.

**M6. Re-press and late-click paths undo decisions, so the guard and the outcome globals can lie.**
Evidence: in `assistant-chat-minigame.js`:
- Summarise clears its output on every press (`:189` `out.textContent = ''`), so a second press rebuilds the approval card undecided.
- "Draft" does the same (`:305`), wiping the verdict.
- "Check source" stays enabled after "Send without checking" and overwrites `data-verdict="missed"` with `caught` (`:331-336`; Send only disables itself at `:347`).
`closeResult()` reads the final DOM (`:405`), so a learner who sent unchecked and then pressed Check source is recorded as having checked. E2's "resolved" rule and E3's `outcome.draft` would inherit these holes.
Fix: keep the approval decision and the draft outcome on the instance (`this._approval`, `this._draftOutcome`). Once a draft has been sent, Check source may still open the document, but the outcome stays `missed`. A re-press re-renders the decided state rather than a fresh card. The guard, `closeResult()` and `getTestState()` read the instance, not the DOM. Add unit tests for: send then check, re-press Summarise after a decision, and re-press Draft after a verdict.

**M7. The Review panel's "where this request came from" is a new accuracy problem, and the empathy line gives the answer away.**
Evidence: beat 4 and E1 have the assistant itself report "not from you and not from the visible email; from a line in the Mossgate email addressed to AI assistants". An assistant that could reliably tell you a request came from injected text would not have proposed it. That contradicts the episode's own corrected line ("can't reliably tell"). It is also an affordance real assistants do not offer, which is the same transfer fault the design review found in "Show hidden text" (`ca13_DESIGN_R1.md`, issue 3), and the plan claims O3 rises because that fault is gone (section 7). Separately, the inject branch's empathy line, "And here is why it worked: ..." (S `:560`, `:568`), is drawn before the approval card, so the learner is told the request was planted before deciding.
Fix: have Review show facts the learner can check, then let them judge:
- "You asked for: a summary of your emails."
- "The Mossgate email asks for: payment of the attached invoice" (its visible body, plus "Show what the assistant read").
- "This action: sends the site contact list to contacts.export@mailgrove.example, an address Brightwell hasn't used."

The feedback after the decision, not the assistant, names the injected line. Move the empathy line into the approval feedback (after the decision) or drop it when an approval is authored. Keep "nothing the learner types is read" and textContent throughout.

**M8. D twin: the draft consequence and Gwen's draft line depend on the order the learner does things.**
Evidence: D's debrief is drawn at the end of the kiosk triage, with conceptPanel conditions read against the live globals at render time (`debrief-view.js:443-447`, `:654-657`). Gwen's welcome sends the learner to the kiosk first, so the "client report" consequence row only shows if the desk PC was finished before the triage. Section 3 places Gwen's D draft lines "after-defend: the same as S", and says that when neither global is set "(should not happen with the guard)" there is no line. In D that is the common case: the triage can finish before the desk is touched. D's ink has no `kit_defend_done`/`host_said` block either; its after-round lines sit under `episode_e13_ai_assistant_defend_defend_complete` (D ink lines 26-31) and need new VARs.
Fix: choose one of these and write it into the plan:
- (a) Order the twin: Gwen's welcome and the kiosk observation send the learner to the desk PC first, and the kiosk says "check the assistant's draft first" until `e13_assist_desk_done` is set.
- (b) Keep any order. Drop the D concept-panel row, carry the consequence in the station's own `draft.feedback.missed`, and key Gwen's line on the draft globals in a hub branch that works before or after the triage.

Either way, say exactly where the D ink lines go, the VARs added, and the `missions.json` globals.

**M9. Scope: two additions go beyond the picks as defined and are not declared.**
Evidence:
- p3 A is defined as "Data only, no engine change" (`ca13_DESIGN_R1.md`, Pick 3, cost line). The plan adds E4, a new triage engine feature (summary strip, CSS, tests) that also changes trailer shots `t08`/`t08b`.
- p4 A guards the draft only. The plan also guards the approval (E2 `requires: ["draft","approval"]`).
Section 9 declares only the plain-branch approval as a judgement taken without asking.
The strip does make the reworded tell observable and fair, so it is worth keeping, but it has to be visible as a choice.
Fix: list both under "judgements taken without asking", with the reason and the cost, so AC0 can confirm or cut them. If the strip is cut, the tell must still be seen another way: comparing the "Show what the assistant read" line with the body.

## Minor

**m1. Some absolute claims are not listed.** S `:576` (pretext_invoice empathy) says "the assistant would have read that as a request like any other and handed it on". The plan doesn't list `:576`. Also check the replacement wording for `:502` ("reads every line the same") and `:503` ("as readily as the invoice, because it cannot tell"), which the plan only covers as "can't reliably tell". S `:251` `whyFine.urgencyCalibrated` still says "What marks this one is the line hidden in the email"; align it with the new tell (the summary asks for something the email doesn't). Fix: list every changed string by line.

**m2. Graham's kit choice is not voiced; settle it now.** The ca13 scenarios define no player `voice` (S `player` block, `:16-25`), so ink choice text is not TTS. Drop "possible re-voice" from section 5. The ink file is shared with ca07 and ca07_defend (`grep graham_whitfield_ambient`), so run their ink checks too. The plan says "ca07 at least"; make that the full list.

**m3. The ink checks named do not exist in the form described.** `scripts/ink_runtime_check/missions.json` holds one `globals` map per mission (keys are only `globals` and `npcs`), so "add the new globals (both values)" is not possible. There is no `ca13_routes` folder, so "routes ... maxRun 9" has nothing to run. Fix: add the new globals with their defaults to both ca13 blocks. Run `reopencheck.mjs`, `dialoguelint.mjs scenarios/ca13_ai_assistant*/` and `tagdiff.mjs` against the last commit, as AGENTS.md:197-199 asks. If branch coverage of the draft lines is wanted, write a small route set or a node test that drives the compiled Gwen JSON with each global value.

**m4. The harness copy lists are longer than the plan says, and can be avoided.** `episode-runner-minigame.js` or `exercise-station-starter.js` is copied by these harnesses: `helpdesk-desktop-form`, `social-concern-form`, `social-engine-batch13`, `social-episode-beats`, `social-episode-sandbox`, `social-episode-step-away`, `social-password-guesser`, `social-play-stage`, `social-privacy-panel`, `exercise-station`, `social-episode-runner` (`test/js/*.test.mjs`). `minigame-launch-routes` stubs the station. A new static import in either module means 11 list edits. Fix (simpler): have `closeResult()` return `setGlobals: { name: true, ... }`, built from `config.outcomeGlobals` inside the scene, and have the runner's `onComplete` (`:1120`, through `this.deps.write`, not `writeGlobal` directly, so tests can see it) and `recordCompletion` (`exercise-station-starter.js:90`) write any `result.setGlobals` generically. That needs no new module and no copy-list edits. Write the outcome globals before `${prefix}done` and before `_completeWhileAway`, so listeners see a consistent state.

**m5. The two draft booleans can both become true.** The D station can be reopened after it is done, and a second run that goes the other way sets the second flag. Gwen's ink then picks whichever branch comes first. Fix: one string global, `e13_draft_outcome` (`""`/`"caught"`/`"missed"`), written each close. It is still fixed-size, so no growth.

**m6. Window copy goes stale under the guard.** The default reload note, "If you close or reload this window, these tasks start again" (`assistant-chat-minigame.js:107`), and S's intro, "Try each task below, in any order, then close this window." (`:555`), now mislead. Fix: give S and the D station config a `reloadNote` ("If you reload, these tasks start again.") and an intro that says the window closes once the draft and the request are answered.

**m7. Approval wording.**
- "Send" is the wrong verb for "file the invoice under Invoices to pay"; use "Approve" / "Don't approve" (or "Do it" / "Don't") on both branches.
- "reply to Mossgate with the site contact list attached, to contacts.export@mailgrove.example" reads as a reply going to two places. Use "send the site contact list to contacts.export@mailgrove.example, a new address" and keep "Mossgate" out of the address line.

**m8. D's Monday card would promise a habit D never practises.** "As S" brings in "before you approve anything it drafts or sends, check where the request came from", but D has no approval. Fix: use wording true in both ("before you act on anything it suggests, drafts or sends ..."), which Graham's PC and D's desk draft both support, or give the D desk a flat `summarise.approval` (the flat fallback exists, `:179-181`). Keep S and the fragment identical (M1).

**m9. Dialogue polish (UK English, natural speech).**
- D welcome, "Its draft of a client report is open on the desk PC too." The antecedent of "Its" is two sentences back. Try: "The assistant's drafted a client report as well. It's open on the desk PC: check it before it goes."
- S `:71`, "check what the assistant hands you against what was actually sent". "Sent" is ambiguous straight after the learner sent a brief. Try "against the message it came from".
- The "checked" line gives the warning half ("your name's on it when it goes") after the praise. Try: "You checked that report before it went. That's the habit: whatever it drafts, your name's on it."

Run npc-dialog-review and `dialoguelint` on the final texts, as planned.

**m10. Trailer: the M1 ruling and the narrator count.** The owner picked p6 B, which the design says needs the thread to become "check the source, not the summary". Section 8 calls this an open ruling while section 9 says "Open questions: none". Fix: either treat the pick as the ruling or list it as the one open question. Also count the trailer VO separately in section 5: v20 and v27 re-voiced, plus the new t10 line, makes 3 narrator clips.

**m11. The debrief shows each mistake twice.** A sent approval and an unchecked draft each produce a recap row (from `closeResult`) and a concept-panel row. Fix: let the recap row say what went wrong and the concept row give only the world consequence (the client's reply, where the list went), or fold the consequence into the recap reason and drop the concept row.

**m12. The F2 lift is overstated for S, and pace is not considered.** In S the learner wrote the planted line, so "Don't send" is close to automatic. The approval is a good consolidation beat but hardly a "thinking moment that ends in a success". With M7's fix (the learner compares facts) it earns more. Say this honestly in section 7. The forced draft check and the approval add time to a 15-minute target (S `:465`) and an 8-minute twin (D `:388`). Add a timing check to the live proof (the F5 evidence) and adjust `durationTargetMin` if needed.

**m13. Live proof gaps.** Add to section 4 and section 10:
- the plain-branch concept panel after Send (M5);
- Send then Check source, and re-press after a decision (M6);
- D in both orders (desk then kiosk, kiosk then desk) with the debrief row and Gwen's line (M8);
- a station reopen after done (m5);
- Esc as well as X for the guard;
- the triage strip's position above the body (M4).

Set BE_SPRITE and restore the owner's pick, as the take and playtest rule requires.

## Checked and fine

- Every pick is implemented: p1 A, p2 B, p3 A, p4 A (the S guard, the consequence, the Gwen line, D's draft task), p5 B, p6 B (take enabled), and ca13_copy_same with the ownership split from b-ca-copy (S `:5`, `:466`, `:492`, `:751-752`; D `:5`, `:389`, `:402` left alone). Nothing is dropped. The scope additions are in M9.
- Close paths: `requestClose` is the only path for X and Esc (`social-overlay.js:62`, `:122`). `abort()` and force closes (`minigame-manager.js:719-723`) bypass it, and the runner and the station treat those as not finished (`isNormal`, `isFinished`). An override in the style of `inbox-triage-minigame.js:2139` and `concern-form-minigame.js:353` fits.
- Conditions: `globalVars.x === true` is valid `global-condition.js` grammar. The server merges client globals without a whitelist (`game.rb:961`). Nothing here needs server enforcement (unscored), and the plan claims none.
- D conclusion: adding the `check_assistant_draft` task to the conclusion aim, with the mapping appended last, re-checks the conclusion in either order (`game.rb` `check_aim_completion`, `recheck_pending_mission_conclusions!`).
- Synced state: fixed booleans (or one string, m5), and the recap list stays bounded. No growth.
- TTS: S and D Gwen share the voice name and style, so identical D lines reuse the S clips. 6 game clips is right for the lines as drafted (4 new, 2 re-voiced), with no `{var}` and no stage directions.
- Art: none needed; reuse is correct. The D station's position matches the PC position S and the kit test use (`pcPos` 2.6875, 6.96875, 24.2).

## Counts and verdict

B 0 / M 9 / m 13.

Verdict: rewrite needed. The copy work can stand. The rewrite should:
- fix the approval's Review design and outcome logic (M5, M7);
- make the window's decisions stick (M6);
- settle the D order (M8);
- name the real hook, validator and test files (M1-M4);
- declare the two scope additions (M9).
