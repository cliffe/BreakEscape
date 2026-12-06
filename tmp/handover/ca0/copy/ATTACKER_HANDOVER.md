# CA attacker/training-exercise copy pass: handover

Branch fix/ca-attacker-copy (worktree b-ca-attacker). Done: all swaps, ink recompile, TTS for ca01, ca02, ca12, ca14_defend, ca15 (11 clips), orphans moved to tmp/delete/tts_ca_attacker, validators (0 errors), JS tests, pins/goldens re-recorded. Commits: 1820f626c, dec0fcb2e, 601b6d116, 23a22e5c3, 6e9c9a75e, c30c52cfc, 23ddf4f5e, 0973498eb.
Open: Ruby tests (mission_test, npc_carried_items_test, network_ops_unchanged_test, ops_unchanged_replay_test, se_landing_page_build_test) were still running under flock (bg task b740fbmvx) when the context limit hit. Re-run with BUNDLE_PATH=<main>/vendor/bundle, BE_TEST_WORKERS=8, under the lock. Run bin/rubocop only if Ruby changed (it did not, apart from one comment in npc_carried_items_test.rb).
Gotcha: bin/rails needs BUNDLE_PATH=/home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/vendor/bundle exported (worktree has no gems).
