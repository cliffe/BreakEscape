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
