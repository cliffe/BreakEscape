# ca03 build handover 2 (Part B card UI done; stopped at the 150k guard, 27 Nov)

Plan: planning_notes/phishing_and_social_engineering/awareness/caepfix/ca03_PLAN.md. Brief: caepfix_build_brief.md. Earlier note: build_ca03_HANDOVER.md.

## Done and committed
- 95b1d347f: inbox-triage ring-back card (`_callbackBlock`, `_drawCallback`, `_ring`, deps injectable via params.callbackDeps {schedule,tone,voice,writeGlobal}; tone via phone-dial startRingback, voice via PhoneCallVoice+TTSManager, both dynamic imports; ans.rang saved through onProgress, restored in `_restoreProgress`, carried in `_buildResult` answers; cleanup stops tone/timer/voice). CSS `.tri-callback*`, `.tri-push-sms*`. Push card renders optional `push.sms` / `push.smsFrom` (text only). triage-callback.js added to 48 test harness copy lists. Schema: message `callback`, defend.calls[].callback (ref), push sms/smsFrom, mfa.choice results/outcomes/hintAfterAttempts (timing.outcome no longer required), attack.callMode. Validator awareness.rb: `results_table_checks` (every timing x count cell, kinds, an approve cell, outcomes text per kind used; timing.outcome not required when results is set). New test test/js/ca03-ring-back-card.test.mjs (6 pass). Also pass: social-triage-kinds, social-triage-ui, ca03-authenticator-results, social-role-swap.

## NOT done (next agent, in this order)
1. Ruby test for results_table_checks (test/ validator awareness tests; find with grep "decision_checks" test/) and run bin/rubocop on scripts/validate_social/awareness.rb.
2. Hidden voice records x4 per scenario (Gordon, caller, supplier switchboard, Marcus), m09 pattern (scenarios/m09_digital_archaeology/scenario.json.erb:1129-1146); lines as `speaker_id: text` in Darren's ink in BOTH scenarios; validator rule (read .ink source: every callback answer line with a speaker must appear as `<speaker>: <text>`) + Ruby test over tts_line_extractor/tts_line_resolver (batch lists each once; endpoint serves for its speaker, refuses others); rubocop.
3. `each_chatter_line` skip for behavior.initiallyHidden (app/services/break_escape/tts_line_extractor.rb ~131-140) + Ruby test.
4. ca03 scenario edits (plan section 7 list): stages brief,write,mfa,flip,defend,debrief and attack.callMode "openBook" (NOTE: Part C is not built, so callMode openBook has no runner support yet; ask CA0 whether to set it now or leave until C); mfa.choice new timings/counts + results table (plan section 3) + choice.outcomes + hintAfterAttempts + intro with the Approve-or-Deny sentences + defenderNote two extra lines; de-framing strings (S:5,6,25-40,193,418,863-867,1211,1215; darren ink:47; mission.json:3 both scenarios); three decoys in intelFacts/pages; Leila patience retune (thresholds -20/-40/-60, miss -30, no floor on ask, lines per plan) + model test against pretext-judge; leila ink rewrite; Darren lines (welcome, after-call, ring-first-caller-number); callback blocks on the 3 defend calls + impostor last transcript line + caller-ID review line + `push.sms`/`smsFrom` "Quayholt IT" on the overnight prompt card; new boolean global (declare + Darren ink); twin via gen_e3_e5_shells.py / awareness/e3/defend.json; mission.json duration; parity allow-list.
5. Chatter skip, validator on both ca03 scenarios, ink compile (bin/inklecate), dialoguelint, ink routes, `ruby tools/check_mapping_index_drift.rb main`, bin/test-js full run.
6. Live proof on :3456 (display :147): mfa deny then Send again; ring-back card incl. reload; screenshots.
7. Runner test for the `finished !== false` mfa hunk (commit 6ccb948c9).
8. ca03-9 headshot: pick a rarely seen character's existing headshot under public/break_escape/assets (not picked; do not generate).
Part C is not to be started.

## Gotchas
- A heredoc containing a Python script that wrote a test file tripped a safety check once; use the Write tool for big files.
- Shared tree: git status shows other agents' dungeon_graph.* and pycache; never stage them.
