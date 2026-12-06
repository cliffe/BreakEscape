# ca11/ca16 round-4 minors: handover (28 Nov)

Worktree b-ca-trailers-next, branch video/ca-trailers-15-01. Do not touch ca03, gen_e3_e5_shells.py, triage-callback.js.

## Done and committed
- 02547d82e: ink + generator + tests.
  - ca16 full welcome now "Tell me what gets offered to you, and if something gives you pause, bring me the facts rather than a theory." (before: "Keep your login yours, tell me what ...").
  - ca16 twin re-talk after host_said: "That's us done. Any time something gives you pause, bring it to me." (generator gen_e8_e17_shells.py; test/js/ca16-twin-anjali-signoff-ink.test.mjs updated).
  - ca11 twin: 'He's deleted it' -> "He's deleted it" (2 lines).
  - ca11 full: REAL gap (ink gated only on kit_defend_done; kit_quiet stays true until debrief, scenario.json.erb ~:580-621; Look up sets kit_ca11_out :629). Now gated like ca16 (kit_quiet, kit_ca11_out/done). Waiting line (before host_said): "Your place at the kiosk is saved. Go back when you're ready, and we'll talk after."
  - ca11 twin: same gap (close kiosk before debrief); gated on kit_defend_done && not kit_quiet via generator 'quiet_wait'. Line: "There's a little left at the kiosk. Finish that first, then come and find me."
  - New test test/js/ca11-tomasz-signoff-ink.test.mjs (7 pass).
- 8eaa68925: tts_cache four new clips (ffprobe 4.3-6.6 s, gemini-3.8-flash transcripts match), one orphan (ca16 old welcome a7f72898...) moved to tmp/delete/tts_cache/ca16_insider_risk/. wasted = 0 on all four.
- a531ab1e7: proofs: tools/playtest/ca0_proofs/ca11-signoff-gate-proof.mjs (parts F full, T twin; uses page.reload) and a step 6 re-talk in ca16-twin-lever-proof.mjs.
- Tests: inklecate, dialoguelint, validate_scenario (0 errors x4); ca16 signoff x2 (4+5), ca11 ink 7, social-twin-reactions 72, parity 20, social-ca11-scoring 8, ca16-engine-knobs 5, ca-regate 13, office-kit 90; python kit tests 192 OK; mapping drift 0 failures.
- Generator regeneration also differs for ca12/ca15 twins (not mine, not copied).

## Not done: live proofs
Another agent's ca03-full-openbook-proof was running (pid 2873798) so no browser run was started. Four fresh games were made with new-game.sh (ids not captured; make new ones or find via the script output).
1. node tools/playtest/ca0_proofs/ca16-full-x-proof.mjs <fullGid> 3456 <out>  (nohup, wait on PID; one browser at a time; load < 24)
2. ROUTE=desk node tools/playtest/ca0_proofs/ca16-twin-lever-proof.mjs <twinGid> 3456 <out> (step 6 = re-talk line)
3. node tools/playtest/ca0_proofs/ca11-signoff-gate-proof.mjs F <ca11 gid> 3456 <out>; then T <ca11 twin gid> (untested script: selectors copied from ca11-wiring-proof/twin-proof; fix as needed; the debrief click-through and the state-key regex for debriefSeen are guesses)
Commit any proof fixes before running.
