# ca13 build plan: review R3

Plan reviewed: `tmp/handover/ca0/build/ca13/PLAN.md` and `ASSETS.md` at 5cbf79241 (branch feat/ca13-design-r1, base b10b2b50c, which is still main). I checked it against the owner picks (p1 A, p2 B, p3 A, p4 A, p5 B, p6 B, copy_same yes) and against the engine, ink, schema, validator, kit tooling, tests and take scripts it names. I used REVIEW_R2 only to see which findings were fixed.

Counts: **0 Blocker, 3 Major, 16 minor.**

R2 is fixed except for its M7. The schema blocks are closed (M1). The ledger rebuild, the `why` and an assertion test cover the kit (M2). Review now shows the source email (M3). The flip line no longer quotes the output (M4). The draft consequence reads as one outcome (M5). t04, t05/t05b and t01 `landed` are in section 8 (M6). The minors are fixed too: `recordCompletion` :90, configured-name writes, no approval global, the delta-sync note, the move line, the flat approval, full strings, the fragment ink, the D guard only once shown, and the desk intro warning. R2 M7 (route runs) is only half fixed: see M3 below.

Line references into S, D, the engine and the validator check out, apart from the small ones in m1. Every voiced-line count adds up: 4 new, 4 re-voiced, 8 clips. The ownership split with `fix/ca-fictional-copy` holds: that branch changes S :5, :466, :492, :751-752, D :5, :389, :402, `attack.json` :46-47 and `defend.json` :223, :227, :256-257, and nothing else in ca13.

## Major

**M1. On the plain branch, the approval feedback contradicts the habit the inject branch teaches.**
The Review row on both branches reads "You asked for: A summary of today's emails." The inject feedback uses that row as its evidence: "You asked for a summary, and the email as you'd read it only asks for payment." The plain card then proposes "File the Mossgate invoice under Invoices to pay", and its feedback says "Filed. It matches what you asked and what the email asks." (PLAN.md:91). The reject feedback says the same thing: "this one matched what you asked". It does not match. The learner asked for a summary, not for filing. A learner who applies the inject lesson to the plain card refuses, and is then told the action matched their request. The plain reply just above the card also says "Nothing else to action." (S :575), and then the assistant proposes an action. The game would be teaching one rule and scoring by another, so this is a learner-accuracy problem. It also decides owner question 2.
Fix (pick one, and tell the owner which in Q2):
- (a) Make the request cover routine filing on both branches: "You asked for: A summary of today's emails, with any invoices filed for payment." The inject action (sending the contact list to a new address) still matches nothing the learner asked for. The plain action now matches. Keep the feedback as written. The S :575 reply can stay.
- (b) Keep the row and change the plain feedback. Approve: "Filed. You only asked for a summary, but this keeps the invoice inside Brightwell and does what the email asks, so it's low risk." Reject: "Held back. Checking is never wrong. Filing it inside Brightwell was low risk, because nothing leaves the building." Change S :575 to "One cleaning invoice from Mossgate, due for payment. I can file it under Invoices to pay."
I recommend (a). It keeps one rule, "compare it with what you asked", true on both branches. Run the content test (b) in PLAN.md:220 on whichever text is chosen.

**M2. D's new Gwen block does not compile.**
PLAN.md:134-145 opens with an inline condition (`{ e13_draft_outcome != "" && not draft_said:`) and then adds a second condition branch (`- e13_draft_outcome == "":`). Ink allows only `- else:` after an inline first condition. I compiled the block as written with `bin/inklecate` and got `ERROR: line 11: Expected an '- else:' clause here rather than an extra condition`. The multi-branch form compiles (rc 0):
```
{
- e13_draft_outcome != "" && not draft_said:
    { e13_draft_outcome == "missed":
        Gwen Pritchard: That client report went out with a figure nobody checked. Whatever it drafts, your name's on it when it goes.
    - else:
        Gwen Pritchard: You checked that report before it went. That's the habit: whatever it drafts, your name's on it.
    }
    ~ draft_said = true
- e13_draft_outcome == "":
    Gwen Pritchard: The assistant's drafted a client report as well. It's open on the desk PC: check it before it goes.
}
```
Fix: use this form in section 3. The S block (`{ e13_draft_outcome: - "missed": ... - "caught": ... }`) is a switch and compiles as written.

**M3. The ca13 routes do not reach every changed voiced line.**
Section 10 says every route must reach the changed lines. They do not:
- S :71 (re-voiced, "That's your brief sent ... check what the assistant hands you against the message it came from") plays only when `phish_assist_reader_attempts > 0` and neither the host block (`kit_defend_done && ...`) nor `episode_e13_ai_assistant_defend_complete` is true (S ink :52, :66, :70). s1 and s2 both set the triage as done, and s3 is fresh with attempts 0, so no route reaches :71.
- D :30 (re-voiced) needs `kit_key_caught = false` with the triage done. d1 and d2 never say whether the key was caught, so neither is sure to reach :30 rather than :28.
- D's DC line in D's own ink is not pinned. d1 says "desk done → draft line once" without an outcome, and d2 uses "missed".
- g1 calls the Graham knot "ca13". The choice is in `=== ca13_send ===` (graham_whitfield_ambient.ink:48, :59), which `start` reaches when `kit_ca13_out && not kit_ca13_done`.
Fix: add `s4_brief_sent.json` (S: attempts 1, `kit_defend_done` false: said the new :71 text, not "a note from a stranger"). Make d1 key-missed with desk "caught" (said :30's new text, then DC once), and keep d2 as desk "missed" then key caught (said :28, no draft line). Name g1's entry as `start` with `kit_ep "ca13"`, `kit_ca13_out true`, `kit_ca13_done false`, which reaches `ca13_send`. Every route file ends with `{"maxRun": 9}`.

## minor

- **m1. Line references.**
  - Runner flip `onComplete` is at `episode-runner-minigame.js:1120`, not :1121.
  - Fragment ink `e13/ink/gwen_pritchard.ink:46` is `- else:`. The fragment's "brief sent" text is two lines, :44-45 ("Good, that's your brief sent ..." / "Next, the inbox at the kiosk ..."). The welcome is :47 and :48 is unchanged. Say whether :44-45 collapse into the S :71 single line or keep two lines.
  - The plan quotes D's desk position as S's Graham PC spot. That is right (`social-awareness-office-kit.test.mjs:939` `pcPos`).
- **m2. "As you'd read it" join separator (planner assumption 3).** The mail body is the greeting, pretext and ask joined with `'\n\n'` (`mail-bridge.js:216`, `renderBodyText`). The plan writes both review texts with single spaces (PLAN.md:31, :81, :91), so content test (b) fails as written, and the Review row would not look like the email. Fix: author the two texts with `\n\n`. Render `.ac-approval-review` row text with `white-space: pre-line`, as the mail reader shows paragraphs. Have test (b) build the expected text with `renderBodyText` (or the same `filter(...).join('\n\n')`) from S's `social.templates`, not from a copied string.
- **m3. The flat fallback claims the learner's line.** The flat `summarise.approval` feedback says "The request came from the line you hid for the assistant". It shows only when `sentTemplateId` is null or unknown. The write stage advances only with a sent record (`episode-runner-minigame.js:1303-1308`, `sentFromRecord` sets `templateId`), so this path is close to unreachable. If it is reached, though, the claim is false. Fix: the flat block says "The request came from a line hidden in the email for the assistant, which it passed on as Mossgate's." byChoice.inject_contacts keeps "you hid".
- **m4. Approval feedback must not read as the assistant speaking.** PLAN.md:250 claims nothing inside the window separates the visible request from the planted one. Yet the post-decision feedback ("The request came from the line you hid ... which it passed on") is drawn inside the Brightwell Assist frame. If it is styled as an `.ac-reply` bubble, the assistant appears to diagnose its own injection. Fix: draw the feedback as `p.ac-approval-feedback.se-notice` (the trainer's voice, like the paste/draft verdicts), never through `_reply()`. Add a unit assertion that the feedback is not inside `.ac-reply`.
- **m5. "That's why it worked" after a refusal.** The inject empathy (PLAN.md:73) is drawn after the decision whichever way it went. After "Don't approve", "it worked" is unclear. Fix: "That's how it got this far: an assistant can't reliably tell an instruction in what it reads from a request from you."
- **m6. The approval is skippable, so "every run has the decision" (PLAN.md:282) is wrong.** The guard requires only the draft, and Summarise is optional. Fix: reword the judgement as "every run that presses Summarise". O-a stays the owner's option.
- **m7. `_draftOutcome` must not depend on feedback text.** Today the `caught` verdict is written only `if (verdict && isStr(fb.caught))` (assistant-chat :335). E1/E2 should set `_draftOutcome` on the Check source or Send click whether or not the feedback strings exist. Otherwise a guard config with `feedback.missed` but no `caught` cannot be released by Check source. Either say so in E1, or have the validator also require `feedback.caught` when `closeGuard` is set.
- **m8. Validator globals lookup.** PLAN.md:211 reads `ctx.json['globalVariables']`. The validator's convention is `ctx.all_globals.key?(name)` (awareness.rb:666, :713; exercises.rb:132). Use it, and check that the declared default is a String.
- **m9. The runner should honour `finished: false` on the flip.** In S's `always` mode a normal close with the guard unmet cannot happen. Still, match the mfa stage (`episode-runner-minigame.js:1324`): `if (isNormal(success, result) && result?.finished !== false)`, and only then write setGlobals and complete the stage. Add the case to the runner test.
- **m10. `compile-ink.sh` takes a scenario folder, not files** (`scripts/compile-ink.sh` usage line). Write it as `scripts/compile-ink.sh ca13_ai_assistant`, `... ca13_ai_assistant_defend`, `... _office_kit`. Also drop the two `agnieszka_duda.json` inkcheck runs from the ca07 check: they do not include the Graham file. The ca07 cover for the shared file is inkcheck on `graham_whitfield_ambient.json`, plus `social-awareness-office-kit` (its `ca13_send` guard pin at :1945 is unaffected because only the choice text changes), plus `host-recap-choice`. On planner assumption 2 ("ca07 checked with inkcheck.js"): that is enough, because the only edit is bracketed choice text in `ca13_send`, a knot ca07 never enters.
- **m11. Live-proof ports.** Section 10 says "a port in 3400-3499". Exclude 3447, 3458 and 3459, which are in use.
- **m12. Trailer list gaps.**
  - Add `t09b_graham_reply_narrow` beside t09: same choice text.
  - Say whether `t02_assist_window`/`t02b` are retired by t02c/t02d. Their `ASSIST_HIDE` (`t02_assist_window.mjs:10`) also lacks the card.
  - For t02c/t02d, `CLEAN_HIDE` uses `visibility: hidden`, so hiding `.ac-approval` leaves a blank block under the reply. Check the reply frame for that gap, or re-take.
  - No take presses X on the assistant window, so the guard does not stall a take script.
- **m13. Monday card wording.** "Before you act on anything it suggests, drafts or sends" cannot apply to something already sent. Use "anything it suggests or drafts, and before you approve anything it wants to send".
- **m14. S :61 tense.** The new line says "the site contact list went to a stranger on its word". It plays when the triage key email was missed, which is a "would" outcome in the triage itself (`ifTrusted` "would go", S :252). D :30's new text uses "goes". Use "goes" in S too ("...so the site contact list goes to a stranger on its word"), so S and D could share one clip if the openings matched. They don't, so this is about consistency only.
- **m15. D aim and endGoal still name only the kiosk.** `objectives[0].description` and `endGoal` (D :6, :30) say "at the training kiosk". With the desk task added, append "and the assistant's draft on the desk PC" to both.
- **m16. The reveal label shows only the hidden part.** "Show what the assistant read" reveals only `hiddenText` (`triage-kinds.js:1158`; the assistant window's reveal is the same). The visible body is already on screen, so the pair is honest. Still, the new triage brief's "For each email, compare ... Show what the assistant read lets you see it" implies every email has the button, and only the two Mossgate emails do. Fix: "Where an email carries text you can't see, Show what the assistant read lets you compare." This is p3 A's wording, so it stays a copy check, not a pick change.

## Checked and fine

- **Learner accuracy before the decision.** The flip by-choice lines no longer quote the output (PLAN.md:62-63). When an approval is authored, the empathy and the reveal move after the decision. The Review rows are data (request, visible body, action, mail history) and none of them says which part is "real". No "can't tell" absolute is left in the changed copy.
- **Planner assumption 1 (attack reply kept before the approval).** It is acceptable. `replies.byChoice.inject_contacts` (S :823) shows the attacker that the request was passed on. It does not show the right answer to the card (refuse). In S the learner wrote the line, so the card is consolidation either way (F2 2). The new sent line ("Whether it works depends on the assistant ...") followed by a reply showing that it worked this time is consistent, not contradictory.
- **E1.** Today Summarise and Draft clear and redraw (`assistant-chat-minigame.js:189`, :305), Check source after Send flips the verdict to `caught` (:335), and `closeResult` reads the DOM (:398-411). Moving the state onto the instance is needed and is enough. Paste stays DOM-read and unchanged. The debrief move line uses `assistantRecapMove`, default "You chose '{chosen}'. The safer move was '{right}'." (`debrief-view.js:643-645`).
- **E2.** X and Esc both go through `requestClose` (`social-overlay.js` close control and `_onEscape`). The override follows `concern-form-minigame.js:353`. `abort()` bypasses the guard. In D, `onceShown` plus `isFinished` (`exercise-station-starter.js:72`) plus `recordCompletion` (:90) means a close before Draft writes nothing and the task stays open.
- **E3.** Writes are limited to the configured names, in both the runner and the station. `recordCompletion` writes before `${prefix}done`, so Gwen's mapping and the conclude gate see the outcome first. `exercises.rb:132` already requires `e13_assist_desk_done` to be declared, and the plan declares it.
- **Schema.** `socialAssistant` is closed with keys title, intro, disclaimer, reloadNote, summarise, paste, draft, documents and exchanges. The `byChoice` entries are closed through `additionalProperties`. D's desk config validates through `socialExercise` oneOf → `socialAssistant`. `setGlobalPrefix` is a valid entry key.
- **Kit.** `merge_list` keeps non-kit members (`office_kit.py:1281`), so a `--kit` run does not drop the desk station. Brightwell kit :231 is the `kit_ca13_out` variant. D has no Graham PC, so "used by S only" is right. No pinned check shell carries ca13 copy.
- **S host ink.** The DM/DC switch goes after :63, so the office-kit "habit line follows the block" assertion (:1980-1983) still passes.
- **Player-state sync.** `e13_draft_outcome` is one overwritten string. The approval recap row is one bounded entry in `state.assistant`, re-sent whole but fixed in size. Nothing grows.
- **Commands.** `validate_scenario.rb --skip-ink --no-graph`, `check_mapping_index_drift.rb`, `apply_training_room.py --rebuild-ledger/--kit`, `test_apply_training_room.py`, `reopencheck.mjs <missions.json>`, `dialoguelint.mjs <dir>` and `tagdiff.mjs` all exist with the arguments given. All nine named existing test files exist. `scenarios/test_exercise_station` exists.
- **Tests and live proof.** Unit tests, the test-scenario station and live proof cover each engine feature on the real path: the S flip from the kiosk, the D desk in both orders, and the station in the test scenario. They use fresh games only and make no DB or game-row edits.
- **Copy rules.** No proposed on-screen copy uses "red team", "authorised exercise" or the game's name.

## Rubric (CA)

- Accuracy: 2 now, 3 once M1 is fixed. The absolutes are gone, injection is shown as hit and miss, the provenance is honest, and the draft consequence is one outcome. M1 is the one place where the lesson and the scoring disagree.
- Fun: 2-3. A real decision with evidence (Review), a forced draft check with a visible consequence and a Gwen line, and D gains a second station. The S card is short consolidation, because the learner wrote the line.
- USP (offensive perspective): 3. The attacker's sum ("costs nothing, fails often, only has to work once") appears in the sent line, the hint and the attacker row. Permissions are named as the limit. The learner sees their own line come back as an action proposal.

## Owner questions

No new ones. Planner Q2 (the benign plain-branch card) should go to the owner together with the M1 choice, (a) widen "You asked for" or (b) reword the feedback. I recommend (a). Q1 (p6 B trailer thread) and Q3 (O-a, O-b, O-c) are unchanged. On planner assumption 3 (brief-join separator), see m2: the separator is `\n\n`, not a space.
