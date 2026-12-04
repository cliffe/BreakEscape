# X1 handover (branch fix/ca-readiness-r1, worktree b-ca-fix-r1)
Built (commit f32d525280 + e20 source commit, then main merged -> 00ae95b6b4):
- systems/ending-check.js: CA block (isCaEpisode, caEpisodeHeld, confirmCaEpisodeEnd, restoreCaEpisodeHold, heldEndingLabel); openModal takes a copy
  object; held reason 'ca-episode' is never auto-ended by the objectives listener. Globals __ca_debrief_closed / __ca_episode_ended.
- systems/episode-starter.js: caEndHoldNow + installCaEndHold registered in successScreenHolds (CA_END_HOLD) only when stagesFor has a debrief
  (check and brief-only episodes are not held). stepAway hold untouched.
- episode-runner-minigame.js: cleanup asks (window.endingCheck.confirmCaEnd) when the debrief closed; CA in-world finished card text
  (CA_FINISHED_TEXT) unless facilitated or strings.finished is set. ca20 + ca20_defend strings.finished and e20/defend.json changed to agree.
- objectives-panel.js label via endingCheck.heldLabel(); main.js restores the CA hold on game_loaded.
- test/js/ca-episode-end.test.mjs (7 tests pass); ending-check, success-screen, social-episode-reread, persist, mapping tests pass.
- Validator --strict-social on both ca20 scenarios: exit 0, tree clean.
Live proof (ca04, game 15903, port 3466, slot e): tools/playtest/ca0_proofs/x1-ca-end-proof.mjs; screenshots in proof/ show
  warning (CA copy), Keep looking around -> panel "End the episode", Thandiwe chat opens with the success screen still held. NOT yet seen: the final
  "End the episode" -> success screen step (script timed out under load 20+ before it; output was piped to tail so the STEP lines were lost).
Open:
1. Re-run `keep` mode with output to a file (and a longer timeout) to see the final step; run `finish` mode on a fresh ca17_acceptable_use_defend game
   (concludeTask arg = its conclusion task id; check scenario) for the Finish-card text; ca01 "Return to episodes" shot (00-2); write PROOF.md.
2. Suites were started on 00ae95b6b4 (logs scratchpad/x1_js.log, x1_rails.log) but NOT read. Rerun on the final hash. Then
   `ruby tools/check_mapping_index_drift.rb main`, `python3 -I planning_notes/phishing_and_social_engineering/awareness/test_proof5.py`.
3. Server on 3466 stopped (my PID 794733). No browser sessions left open by me.
