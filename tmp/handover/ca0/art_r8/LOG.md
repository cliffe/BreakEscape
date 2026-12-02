# CA0 art round 8 log (2 Dec). Balance at start 34.75. Floor to keep: 4 (CA0 update).
- ca20_a1 counter: create_map_object 112x48 high top-down, 4 generations (c1 84x39 narrow; c2 side view, rejected; c3 thin; c4 chosen, 105x34 trimmed, till + grinder + cake case). Installed as cafe_counter1 (105x34, not 110x44: trimmed to the art). Balance after: 30.75.
- ca20_a2 table: create_map_object 48x48, 2 generations (c1 34x31 chosen as cafe_table_round1; c2 flat disc 36x36 kept as spare). Balance after: 28.75 (to confirm).
- Wiring: cafe_counter1 replaces reception_counter1 in cafe_counter; cafe_cake removed (cake case is painted into the counter). The tables are baked in the room shell (two 51x39 tables, eight chairs): glass_coffee_table1 is not used in the cafe, so cafe_table_round1 is registered but not placed (replacing the baked tables would move the chairs and NPC seats).
- Concepts (agy, free, no PixelLab): tmp/handover/ca0/art_r8/concepts/{kofi_mensah,ross_garside,craig_pickering,samira_nawaz,samira_nawaz_scarf}_nonpixelart.png (+ _prompt.txt; raw unflipped in raw/). Reframed with --flip per skill step 1b. Samira: no-headscarf and headscarf variants for the owner's pick. Not copied into assets/characters (no sprite work yet).
- ca20_a4 cafe background: Gemini concept via agy (1 call), PixelLab pixelate 1 generation (seed 42, strength 500). Files: assets/backgrounds/rooms/ca20_cafe{,_nonpixelart,_blended}.png; chatBackground wired on room cafe. Balance after: 27.75. Not yet looked at in the chat frame (tools/playtest/chat-background-shot.sh ca20_remote_and_mobile_working <out> cafe cafe_barista).
- ca16_a4 NOT started. Floor is 4: 27.75 left, so it fits (cap 6). Needs ca16 room dressed first; ca16 worktree is b-ca16-r2.
- Pre-hash checks (merge main, bin/test-js, full rails tests, mapping drift, rubocop) NOT run; no hash is reportable yet.
- Table: cafe_table_round1 (34x31) registered, not placed (shell bakes two tables).

## Session 2 (2 Dec, CA0 decisions)
- Decisions: round table stays registered, unplaced (café shell bakes its tables and seats). Samira concept = samira_nawaz_nonpixelart.png (no headscarf): she is the colleague the office wrongly suspects, and making the one visibly Muslim character the false lead risks a stereotyped reading. Scarf variant moved to tmp/delete/ca_art_r8_samira_scarf/. All four concepts accepted (Kofi older with grey beard: age variety).
- Merged main at start (a49e48aae + main).
- ca16_a4 open-plan background: pov_prep with --span 0 320 (Ross at 12% across, the main open-plan speaker; Sofia in the same left half; span suggested by the tool). 1 Gemini call (agy, concept1 accepted first time), 1 PixelLab generation (pixelate_background, strength 500, seed 42). Files: public/break_escape/assets/backgrounds/rooms/aw_quayholt_open_plan{,_nonpixelart,_blended}.png; wired as open_plan.chatBackground (one line in ca16_insider_risk scenario). Work files in tmp/handover/ca0/art_r8/ca16_bg/. The lighting tour could not get a browser slot; mood taken from the room's lighting config (lights on, cool white). Balance after: 26.75.
- Chat-frame shots (tools/playtest/chat-background-shot.sh): tmp/handover/ca0/art_r8/shots/{cafe,cafe2,open_plan}/*-chat.png. Open plan reads well (bookcase, cabinet, desk, service door; portrait is a placeholder sprite in the shot). First café shot showed a painted man behind the counter beside Kofi's portrait (two baristas). Fix: agy edit removed him (cafe_bg/cafe_v2.png), 1 PixelLab regeneration (seed 42, strength 500), ca20_cafe{,_nonpixelart,_blended}.png replaced; cafe2 shot confirms. Balance 9.75.
- Busts (stage 1 only, 4 variants each, 4 generations each, 16 total; nothing imported or wired; pick pending): tmp/handover/ca0/art_r8/busts/{kofi_mensah,ross_garside,craig_pickering,samira_nawaz}/ (b01-b04 + contact.png). Work state in tmp/pixellab/<key>/ (git-ignored). Balance after busts 10.75, after café reconvert 9.75.
- bin/test-js: ops-unchanged-validator failed for ca20 only (intentional counter/cake edit changed its validator lines); re-recorded ca20 only with OPS_UNCHANGED_RECORD=1 OPS_UNCHANGED_ONLY=ca20_remote_and_mobile_working; test now passes.
- Pre-hash: validator ca20 + ca16 0 errors, git clean; mapping drift 0 failures; bin/test-js all pass after ca20 fixture re-record; full Rails 6695 runs 0 failures (before the fixture-only commit); no Ruby touched, rubocop n/a.

## CA0 review (2 Dec)
- Looked at: café counter live crop, café bg in chat frame (cafe2, single Kofi), open-plan bg in chat frame: all good.
- Bust picks (CA0, owner steer): kofi_mensah b04, ross_garside b01, craig_pickering b04, samira_nawaz b04. Use the pipeline's `pick` on these after the quota reset; then the four talk-init alternatives go to the owner (via BE0) before visemes; then walk atlas + stock six + seated.
- Rule slips noted: server ran on :3001 (avoid list) and one `git reset -q` to unstage; nothing lost.

## Session 3 (2 Dec, talk-init options with the remaining balance)
- Reading: "talk init" = the stage 1 bust (pixflux, 1 generation per option, 128px, strength 250, seeds random); no talk sheet or visemes. Cost per option 1.0 (measured). A set of 4 = 4.0.
- Balance before: 5.75. ross_garside: `bust --variants 4` (new ids b05-b08, kept in tmp/pixellab/ross_garside/bust/, copied as t01-t04). Balance after: 1.75. Picks in state.json untouched (b01 not yet installed).
- samira_nawaz, craig_pickering, kofi_mensah: NOT started, a set of 4 does not fit in 1.75 (floor 0.25). Do after the 3 Dec reset.
- Output: tmp/handover/ca0/art_r8/talk_inits/ross_garside/{t01-t04,contact}.png (contact = bust b01 then t01-t04, 2x nearest-neighbour, review only).
- Contact sheet check (Ross): facing matches the bust on all four, none cropped. t03 and t04 grew a moustache (the bust has none) and t03 has a yellow fringe down the right edge; t04 also reads older/off-model. t01 and t02 are on-model. Nothing chosen.
