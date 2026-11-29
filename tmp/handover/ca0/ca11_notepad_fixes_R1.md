# ca11 notepad: R1 build review fixes

Review: tmp/handover/ca0/ca11_notepad_review_R1.md (0B/2M/19m). Branch video/ca-trailers-15-01.
Fix commits: 82d5fefaf (everything except 17), 1c06a5c72 (17). Tests: test/js/social-sheet-marker{,-view}.test.mjs, social-ca11-scoring.test.mjs.

| # | Fix |
|---|-----|
| 1 M | `ring()` has a cooldown (`params.ringCooldownMs`, default 700 ms) whatever the motion setting, and ignores clicks while the reveal plays. View tests: a double-click makes one call, two clicks past the cooldown make two, and the cooldown holds with motion on. |
| 2 M | `announceCall()` runs when the reveal ends (at once on the instant path): the call summary including Payroll's question, then any not-yet-announced nudge (each once), or the landing line / out-of-calls line. During the reveal focus sits on the latest call's heading (`data-key="call-head"`, tabindex -1); when it ends focus goes to Ring or Finish. `stop()` announces the stopped line. Tests cover motion on and instant, the landing, and close-mid-reveal (nothing renders or is announced after). |
| 3 | Step 2 ticks only once the pad is full or a call was made; between one jot and that, steps 2 and 3 are both current. |
| 4 | `padNote` cleared by Ring and Stop. |
| 5 | All `font-weight` rules removed (test fails if one returns). Payroll's question: accent colour plus 2px underline (`.smk-ask .smk-said`); speaker tag coloured `--smk-dim`. |
| 6 | `.smk-said` 24px line height with 4px top padding; wrapped lines are single-spaced. |
| 7 | Nudge has its own look: 4px accent left rule, no paper fill, "Nudge:" label (scenario string `nudgeLabel`). |
| 8 | `openCalls` set plus a `toggle` listener keeps opened older calls open across re-renders. |
| 9 | After a pad cross-off focus goes to the next pad line, or the sheet cell once the pad is empty. |
| 10 | The model keeps a pad per row (`state.pads`); switching rows restores each row's pad, so a stray click loses nothing. The "Changing row clears the pad." string is gone. |
| 11 | Per-tick scrolling removed; scroll at ring() and once when the reveal ends. |
| 12 | `speakers.you` removed from the ca11 data; the param doc says the learner avatar is the face (data kept only as a fallback). |
| 13 | ca11 title, goal, plan, padReason, steps, step3Note, callsLeft(One), stopButton, nudgeLabel, hint1, hint2 are in scenario.json.erb. Engine defaults are generic ("Sheet marker", no plan, no nudges). Scoring test now pins the title in scenario data; the no-column check on hints runs against the resolved ca11 params. |
| 14 | ca11 stop button reads "Stop calling Payroll" (engine default "Stop calling"). |
| 15 | In taker mode every plain cell is a `.smk-cell-text` span with the same box as a cell button (2px transparent border, same padding), td padding 0: columns no longer shift on the first pick (checked in the 768 shots). |
| 16 | Cell min-height back to 32px; `@media (pointer: coarse)` gives cells and pad lines 44px. |
| 17 | 1c06a5c72: step 3 becomes a link-style button once Ring is relevant; it scrolls Ring into view and focuses it. The 768 first-open shot confirms Ring still sits below the fold on first open (the pad is half off screen too), so the link is the mitigation, not a re-layout. Judgement call: collapsing the email did not save enough height. |
| 18 | Shared spacing (`.smk-body`, `.smk-goal`, `.smk-h`) restored for the sender and scoped to `[data-mode="taker"]`. |
| 19 | Re-shot after the reveal ended: after_r1/1080/11_landed.png shows the end panel and "See what happened" fully in the frame (button sits on the bottom edge). |
| 20 | Tests added: (a) instant double Ring, (b) focus after cross-off and through the reveal, (c) reveal completion with hints/end panel/focus, (d) padNote, (e) details open state, (f) hints on ca11 resolved strings, (g) close mid-reveal then wait. |
| 21 | Skipped: pre-existing ("X then reopen starts fresh"); the landing is not scored. Noted for the owner. |

Shots (scratchpad = /tmp/claude-1000/-home-cliffe-Files-Projects-Code-BreakEscape-BreakEscape/ad8eaaeb-1d0e-460b-9802-75c392a3c39c/scratchpad): ca11_ux/after_r1/1080 (full happy run on game 14505), ca11_ux/after_r1/768 and 768b (first open, mid jot, landed; 768b has the step-3 link).
Note: the earlier 1080 fail-mode shots (21/22) were not redone.
