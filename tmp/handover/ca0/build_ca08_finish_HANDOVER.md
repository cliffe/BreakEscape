# ca08 finish handover (27 Nov, ~150k)

## Done (commits)
- 5c79d8699 debrief: labels.reportScoredLess (debrief-view.js, schema, triage.rb non-blank check, tests social-debrief-report-scored-less 3/3 + validator-social-triage-page-states). rubocop clean. Staged only own hunks.
- ae593516e ca08: kit set piece (quayholt_insurance.json ca08_machine_out) declares kit_ca08_hour_landed/response/reported; strings.stepAway back to "Look up from the kiosk to see how..." (wave-3 kit test required it). Kit tests 90/90, fragment parity 20/20, drift 0, validator 0 errors.
- Tests (social-*, *triage*, takeover-clock-*, 195 files): 3047 tests, 3044 pass; the 2 ca08 failures fixed by ae593516e (kit globals, stepAway wording); social-shared-desk.test.mjs failed in the batch but passes alone 19/19 (another agent's uncommitted shared-desk work, not mine).

## Live proof so far (ports 3456, :147), tmp/handover/ca0/ca08_wiring_proof/ (+ g2/, g3/)
- Game 13909: Hana headshot in scene (play_02), action labels fit (viewed, no clipping), quiet hour (read,rule,copy,reply,reset,phone) lands, after Continue kit_ca08_hour_landed true + kit_ca08_response "tell", flip state saved, reload holds (state same, kiosk shows "Say it out loud / Look up / Carry on"). Anjali in-world: rehearsal chat runs end to end, outcome line "Signing you out everywhere now...", kit_ca08_reported true, objectives "Say it to Anjali Rao" and "See the first hour" complete.
- Game 13915: Look up opens the person-chat on the rehearsal knot (PersonChatMinigame, Anjali).
## Not done
1. Look up -> chat finishes -> kiosk returns (resumeOnDone): after the chat ended mg was null at +700ms (screenshot 03_end shows world, toasts). The watcher may reopen after a delay; game 13915's run did not wait. Game 3 (id in scratchpad g3; background task bmps4n18j; logs tmp/handover/ca0/ca08_wiring_proof/g3.rest.log) has a 9 s wait step "after-chat-wait": read it.
2. Defend stage and over-report debrief sentence live (part "defend" added to tools/playtest/ca0_proofs/ca08-wiring-proof.mjs, only opens kiosk and presses buttons; a triage driver is still needed: report a genuine item in the inbox, then see "Reporting when you're unsure is always fine. Here, answering it or checking first scored more." in the debrief; needs a ca08 genuine item whose truth.verdictPoints.report < 60, check e8_used_account in the scenario).
3. Reload on the defend stage.

## Coordinator notes (27 Nov)
1. Flip text names no response: plan (ca08_PLAN.md line 184) says the flip shows only flipPlay.landed/missed; naming the response needs a flip-view engine change (C1b area). Not done; say so.
2. "let" lands in a quiet hour: matches plan (line 128: Let it go is exactly the player's hour; landing is a property of the hour, the response is recorded separately).
3. "Sub ject" header: not in takeover-clock JS/CSS or the ca08 params (grep "Subject" empty); not reproduced in ca08 screenshots. Not fixed.

## Files
tools/playtest/ca0_proofs/ca08-wiring-proof.mjs (untracked, parts play|rest|defend; WHO=kiosk|anjali env), screenshots above.
