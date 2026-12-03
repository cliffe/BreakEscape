# Leftovers (ca03/ca11) handover

Branch fix/ca03-ca11-leftovers, worktree b-ca-leftovers. Code commit c47a650a5 (suites NOT yet run on it).

## Done
- A (ca11 twin Yusuf): reuse is correct, no change. The attack-side yusuf_demir.ink is a ca11-only copy; the twin story is the same (Sam at Hollinsbrook deleted the HR file) and the twin scenario declares the same globals (kit_ep "ca11", kit_defend_done, kit_key_caught, scenario.json.erb:60-66, 545) which the ink only reads. No attack events, no attack globals set. No spoken line changed.
- B (Ring again): the pretext session and log were already new on a fresh call; the stale transcript was the NPC chat history (memory only), which the open-book launch never cleared (startPretextCall in interactions.js does). Fix: episode-runner-minigame.js _startOpenBook clears npcManager chat history when not resuming. Unit test in test/js/social-episode-openbook.test.mjs. Live: proof/refuse (openbook-proof.mjs refuse, game 15335, port 3470): after Ring again the thread holds only the greeting (lines list; shot refuse_06_ring_again_fresh.png).
- C (score rows): the "+10 CALM / -30" rows are tell bubbles (ui/pretext-chrome.js appendTellBubbles), always appended at the thread end, so a redraw from history after a look-up or reload put them all at the bottom. Fix: each session log row keeps a small integer at (bubbles before it); redraw inserts the tell at that gap; rows without at append as before. person-chat-pretext.js persists once after stamping. Test: test/js/pretext-tells-order.test.mjs. Live: happy run (proof/happy, 24 steps, 0 fail, 0 page errors) shows log rows carrying at and no regression; tell ORDER after reload is not directly asserted (the script excludes score rows). 

## Open
1. Live-assert tell order after a reload (happy mode, compare lines() before and after, score rows included) with a small script step; screenshot to proof/.
2. D (sheet-marker 11-col table): not started. Measure .smk-sheet-wrap scrollWidth vs clientWidth at 1280x720 and 800x600 (ca11_misdirected_data fresh game; tools/playtest/ca0_proofs/ca11-sheet-layout-proof.mjs is the template). If it scrolls, shorten headers or set column widths in public/break_escape/css/sheet-marker-minigame.css (pixel rules).
3. Before hash: merge main; validator on ca03_helpdesk_reset, ca11_misdirected_data, ca11_misdirected_data_defend (commit own graphs, restore others via tmp/delete); bin/test-js; full rails tests under flock; ruby tools/check_mapping_index_drift.rb main; ink routes ca03 and ca11 (maxRun 9; no ink changed, still required by the brief); rubocop (no Ruby touched).
4. Server on :3470 stopped, sprites restored for games 15335 and the second game; no browsers left open.

## Gotchas
- _pl.mjs lives in tools/playtest/ca0_proofs; node is ~/.cache/ms-playwright-go/1.57.0/node; wrap in flock on scratchpad ca0_browser_a/b.lock.
- Voiced ca03 calls show captions not a transcript; the transcript view is the unvoiced test_open_book fixture.

## Session 2 (head after this note: see git log)
Commits on top of 098dfcfec: 9dd7c0f9a (save-path test), 91fa15eb6 + follow-ups (sheet CSS, proofs), 03bed6f0a (merge main), 48a448d0b (regenerated graphs ca03/ca11/ca11_defend), then "small-window sheet wraps at spaces only".

### Findings
1. Save path (C): persistSession writes ONE global key (pretext_<callId>_state) holding the session snapshot; state-sync sends changed keys only (key-level delta, single-flight sync). The log is capped at LOG_LIMIT 40 and `at` is a small integer per row, so the value is bounded. The extra save in person-chat-pretext.js onChange runs only when appendTellBubbles stamped a new row (`anchored === true`), i.e. once per new tell, never on a redraw. Not changed. Test added (pretext-tells-order.test.mjs, 4th test): one state key, cap 40, `at` round-trips, no second save when rows already stamped. Residual: a turn that stamps does two syncs (before and after the stamp); stamping before the first persist would need reordering the externals, judged not worth it.
2. Tell order after reload, live: openbook-proof.mjs happy, game test_open_book, 25 steps, 0 fail, 0 page errors, new step c-tell-bubbles-keep-order-after-reload PASS (tell positions [2,8] before and after, full transcript prefix identical). Shots: proof/happy3/happy_08a_call_tells_before_reload.png and happy_09a_call_tells_after_reload.png (tell sits between the player line and Orla's reply).
3. ca03 itself after Ring again: NOT run this session (ca03-full-openbook-proof.mjs refuse mode exists, needs a fresh ca03_helpdesk_reset game). Test_open_book refuse proof from session 1 stands.
4. D sheet table: measured with ca11-sheet-scroll-proof.mjs. Before: 1280x720 fits (1084/1084), 800x600 scrolls (table 987 vs 672). 1366 and 1920 fit. After: CSS in the max-width 900px block. Variant 1 (overflow-wrap anywhere) fit but broke names and dates mid-word (proof/sheet/sheet_x_800x600_table.png), rejected. Variant 2 (wrap at spaces only, padding 2px 1px) committed last; its measurement is in scratchpad sheet5.log (TAG=words shots in proof/sheet/sheet_words_*). If it still scrolls at 800x600 (estimated about 700 needed vs 672), that is the owner's call: whole words need roughly 20-40px more than the 800px frame gives; options are scroll (existing overflow-x:auto), a narrower table font, or fewer columns.
5. Sprite: pinned sprite is stamped on the game row now (avatar_swap.rb); restore-sprite.sh for games 15335, 15353, 15364 are quiet no-ops (no restore files). Demo preference never touched.

### Pre-hash status
Merged main (03bed6f0a). Validator: ca03 0 errors/6 warnings, ca11 0/1, ca11_defend 0/1; graphs committed (48a448d0b); no other graphs touched. Ink: no ca03/ca11 route folder exists in scripts/ink_runtime_check; inkcheck.js clean on all four ca03/ca11 ink json; no ink changed on this branch.
NOT RUN YET: bin/test-js, full rails tests, check_mapping_index_drift, final `git status` clean check. Server on :3471 still running (stop with tools/playtest/stop-keyless-server.sh 3471); sheet5 browser run may still be going in background.
