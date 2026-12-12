# ca03 build handover (stopped at the 150k context guard, 27 Nov)

Plan: planning_notes/phishing_and_social_engineering/awareness/caepfix/ca03_PLAN.md (+ PRACTITIONER_READ). Brief: caepfix_build_brief.md. Worktree b-ca-trailers-next, branch video/ca-trailers-15-01.

## Done and committed
- d2aca984c  Part A engine: authenticator `choice.results` (timing id -> count id -> approve|approve_reported|deny|deny_report|none), `choice.outcomes` per kind, `choice.hintAfterAttempts` (shown from the 2nd no-tap burst), result card buttons (Send again / "Try a different day" + "Carry on" for deny_report), close lock lifts once an outcome shows, closeResult gains `result` and `finished` only when a results table exists. Test: test/js/ca03-authenticator-results.test.mjs (8 pass); older authenticator/runner tests 74 pass.
- 6ccb948c9  Runner hunk (episode-runner-minigame.js, mfa onComplete): `result?.finished !== false`. Only my 3-line hunk.
- (this commit)  Part B start: inbox-triage/triage-callback.js (pure: normaliseCallback, rungIds, offeredOptions, firstRung, ringSummary) and role-swap.js `callToMessage` copies `call.callback` onto the message (2-line hunk).

## Part B still to do (next agent)
1. inbox-triage-minigame.js: import triage-callback.js (STATIC import => add 'minigames/inbox-triage/triage-callback.js' to every test harness copy list that lists triage-kinds.js; 50 test files mention it, 31 copy inbox-triage-minigame.js). In `_card(rec)` (before the score line) add `_callbackBlock(rec, ans)` for kind call with rec.callback, any verdict (non-verify gets a "what the check would have found" lead). Buttons show number (large) + source (small). Click -> `ans.rang=[...]`, call `params.onProgress`, show "Ringing..." with tone (dynamic import of ../phone-chat/phone-dial.js startRingback), after cb.ringMs stop tone, show ringOut then answer, speak answer via dynamic-imported PhoneCallVoice(new TTSManager()).speak(speaker,text); amber note + class for a not-onFile number and then offer the on-file number (offeredOptions does this). `firstGlobal` -> dynamic import writeGlobal(name,true,{openChat:false}) when first ring. Stop tone/voice/timer in cleanup() (line ~372). Make `_restoreProgress` (line ~327) copy `a.rang` (array of strings) and `_buildResult` answers (line ~1558) carry `rang`. Inject deps via params.callbackDeps {schedule,tone,voice} for tests. CSS in public/break_escape/css/inbox-triage-minigame.css (.tri-callback, amber).
2. Quayholt IT text message on the push card: add optional `push.smsFrom`/`push.sms` rendering in triage-kinds.js push surface (text only).
3. Hidden voice records x4 per scenario (Gordon, caller, supplier switchboard, Marcus): npcType person, behavior.initiallyHidden, koImmune, voice hash, no storyPath (m09 pattern lines 1129-1146 of scenarios/m09_digital_archaeology/scenario.json.erb); lines as `speaker: text` in Darren's ink; validator rule that each callback answer line appears in the ink; Ruby test over tts_line_extractor/resolver; `each_chatter_line` skip for initiallyHidden (with Ruby test); run bin/rubocop.
4. callback blocks on all 3 defend calls (+ twin via gen_e3_e5_shells.py / e3/defend.json), impostor last transcript line, caller-ID review line, new boolean global (declare in scenario globals + Darren ink), headshots: ca03-9 needs borrowed existing headshot (not picked yet; pick a rarely seen character; do NOT generate).
5. Schema (scripts/scenario-schema.json) for callback, choice.results/outcomes/hintAfterAttempts, attack.callMode.

## Not started
- Scenario edits (plan section 7 scenario list): stages (brief, write, mfa, flip, defend, debrief), mfa.choice new timings/results table from plan section 3 (morning/evening/night x few/dozen/flood), mfa intro with the Approve-or-Deny sentences, defender note two extra lines, strings de-framed (no "authorised exercise"/"red team"/"vishing" player-visible, S:5,6,25-40,193,418,863-867,1211,1215, Darren ink:47, mission.json:3 both), research decoys, Leila patience retune (thresholds -20/-40/-60, miss -30 etc.), model test against pretext-judge, leila ink rewrite, Darren lines, twin.
- Part C (open-book call): not started, including the one-day proof. Steps 4-6 (runner write-stage panel, watcher reports counter, flipCall repeated line) are independent of the proof and node-testable.

## Spoken lines
None written yet (plan section 8 lists the 20 + 6 clips; no TTS generated).

## Gotchas
- Shared tree: stage explicit paths; the episode-runner dir is also edited by the `play` stage agent. My runner hunk is already committed.
- Do not commit scripts/__pycache__ or dungeon_graph.* (they show as modified).
