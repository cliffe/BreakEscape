# ca16 build review R4 fixes

Commit f85e72e7a (scenario.json.erb, ca16-r2-variants.mjs).

## M1: re-entry ask [3] over Sofia's closing line
npc_chatted for `ca16_cooler_talk:5` is emitted when line 5 starts, not when it ends (line 5 runs about 4500 ms). A mapping with no delay would set the flag too early, so the new LAST mapping on Craig (index 9) is `npc_chatted:ca16_op_cooler`, `lineId === 'ca16_cooler_talk:5'`, `delayMs: 5500`, `setGlobal ca16_cooler_done`. Global `ca16_cooler_done` declared false. [3] now also needs `ca16_cooler_done === true`. 5500 is under the line-5 ask delay (6000), so a player who returns early still gets the line-5 ask, once. If [3] comes due before done is set it is dropped, and the line-5 or 45 s backstop ask covers it. Drift check: 0 failures.

## m1: reminder gap
Reminders [7] and [8] now use `delayMs: 45000` (was 15000). The timer runs from the first room_entered after the ask, so the reminder comes at least 45 s after the ask, the length of the ask cue window. Chosen over a timestamp global: no engine support for elapsed-time conditions, and the ask cue is 45 s anyway.

## m2: V3b warnings 40 and 41
Not an engine change: `_barkStillValid` ignoring a mapping's own writes is a convention the kit tests rely on (never read what you set), and `_heldMappingStillValid`'s put-back would misfire if another mapping wrote the same value while a bark is held. Data fix instead. The backstop and line-5 mappings no longer read `ca16_craig_asked`. Each sets its own flag (`ca16_craig_asked_bk`, `ca16_craig_asked_l5`) plus `ca16_craig_asked` (so reminder [7] and [4] still work), and reads the other's flag, `ca16_craig_asked_re`, and a new `ca16_craig_asked_pre`. `_pre` is set by [2] (first-visit unheard ask) alongside `ca16_craig_asked`, so those two stay blocked after [2] fires. No written flag is read by its own mapping, so a held bark cannot drop and leave a flag set without the line said. Validator: 0 errors, 16 warnings (was 18). The pre-existing [2] and [4] self-reads (warnings 38, 39) are untouched; [2] has the same theoretical window.

## m3: correction to the handover (BUILD_HANDOVER.md line 240 and commit 23b51b6f8)
The 7.7 s was not a whenPerceivable hold. `room_entered:open_plan` is re-emitted on a gap pass-through (rooms.js:3203-3250: `currentPlayerRoom` goes to '' in the gap and back to open_plan on re-detection), so one fired about 3 s after the walk-out began. The mapping's 15 s pending timer ran from that first event (`pending.has(eventKey)` ignores later ones), so the ask came at 405.0 s, 15 s later, not 15 s after the return at 412.3 s. Also, `variant_B.json` does exist (4684 bytes); the claim that none was written is wrong.

## m4: driver
tools/playtest/ca0_proofs/ca16-r2-variants.mjs, variant B step g now has: g-walk-away-no-double-ask (count 1), g-ask-after-exchange-no-overlap (ask time not inside any exchange speak window, and not before the last window's end), g-reminder-gap-after-ask (quick out and in after the ask; none in 35 s, exactly one by 80 s, at least 44 s after the ask), g-reload-after-ask-one-reminder-no-new-ask (flags unchanged across reload, nothing in 40 s, at most one reminder, 44 s or more after reload).

## Tests
ca16 node tests: anjali-signoff-ink 4, exchange-objectives 4, twin-anjali-signoff-ink 5, when-perceivable 4, social-ca16-engine-knobs 5, validator-social-triage-ca16-knobs 3, validator-exchange-line-length 5; global-sync-declared 20; event-mapping-order 5. Ink routes r1-r6 exit 0, no FAIL. Validator 0 errors, 16 warnings. Dungeon graph files regenerated and left unstaged.

## Live proof (keyless :3432 from this worktree, stopped; game 14932 via new-game.sh, BE_SPRITE=female_office_worker_v2; HEAD f85e72e7a)
Evidence: /tmp/claude-1000/-home-cliffe-Files-Projects-Code-BreakEscape-BreakEscape/ad8eaaeb-1d0e-460b-9802-75c392a3c39c/scratchpad/ca16j/B/run.out, variant_B.json, shots g1-g6.
- c-lookup, c-carry-on-10s, c-after-cap PASS as before.
- g-walk-away-no-double-ask PASS: one ask, at 438967 from the line-5 mapping (flags after: asked_l5 true, asked_re false). [3] stayed quiet while done was false.
- g-ask-after-exchange-no-overlap PASS: last exchange window ended 437443, ask at 438967 (1.5 s later), no overlap with any of the seven windows.
- g-reminder-gap-after-ask PASS: quick out-and-in at 463077; nothing within 35 s; one reminder at 507896, 68.9 s after the ask.
- g-reload-after-ask PASS for what it covers: all ca16_craig_* and cooler_done flags identical across the reload, no new ask, no bark in 80 s. LIMIT: the reminder after a reload was not exercised. The 110 s timer ca16_w2_t_craig (scenario.json.erb:~214) sets ca16_craig_choice to "gone" about 510 s into the run, before the reload finished booting, so the reminders' `choice === ''` gate was already shut. Covering it needs a reload within about 60 s of the ask (boot takes 60-100 s), not feasible with this driver; the reminder-after-reload behaviour is by static trace only (R4 Check 1).
