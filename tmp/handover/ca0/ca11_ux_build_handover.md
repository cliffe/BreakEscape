# ca11 notepad UX build: handover (context guard stop)

Branch video/ca-trailers-15-01, worktree b-ca-trailers-next. Plan: tmp/handover/ca0/ca11_notepad_ux_plan.md.

## Done (commit c40ca0ce2, all code and tests)
Changes 1-16 implemented (17 is a check only, pending live shots):
- sheet-marker-defaults.js: new strings (steps, email labels, plan, speakers, opener, securityLine, doneLine, ringing, call summaries, hint1/hint2, callsLeftOne, padNameBlank), title "Sam W's overtime sheet", stopButton "Give up on this one", padFull/padHeading/padReason/callsLeft/pickFirst/sheetLabel copy per plan.
- sheet-marker-model.js: callerOf, hintsFor (hint1 after a stopped call; hint2 after a 2nd stop when the latest pad held none of the columns asked so far), numberWord; call entries now carry who, padColumns, step.value.
- sheet-marker-minigame.js: email card, 3-step strip, fixed 4-line ruled pad (lines are buttons that cross off), visible pad-full / changeRow message, any-cell row pick, Ring reason, "On the phone" panel (latest call full, older in details), speaker tags + headshots via utils/npc-headshot.js applyHeadshotBox, 350 ms line reveal (instant under reduced motion, no matchMedia, params.instantCalls), scrollIntoView on latest call, timer cleared in cleanup().
- sheet-marker-minigame.css: layout (.smk-work two columns, stack under 900px), steps, email, pad paper, solid jotted cells, hints.
- scenario.json.erb (ca11): taker.email, taker.speakers (you: female_office_worker_v2, payroll: agnieszka_duda, Payroll officer from the awareness cast, not in ca11, has headshot), strings ringing/opener/securityLine/doneLine; removed the "Covering email:" pickRow/briefing overrides. Stage name and endGoal unchanged.
- Tests: social-sheet-marker (18 pass), social-sheet-marker-view (22 pass, harness copy list now includes utils/npc-headshot.js), social-ca11-scoring (9 pass), ca-regate-content (13 pass). Validator on ca11: 0 errors, 1 warning (pre-existing). Do not commit the regenerated scenarios/ca11_misdirected_data/dungeon_graph.*.

## Not done
- Live proof. Need: a fresh ca11 game on :3456 (tools/playtest/new-game.sh ca11_misdirected_data; see how games 14448/14449 were made), then run a copy of scratchpad ca11_ux_scripts/shots.mjs (selectors changed: pad lines are data-key pad-<col>, steps .smk-step, phone panel .smk-phone; call lines now reveal over ~2-3 s so sleep longer after ring or check .smk-ring not disabled) at 1920x1080 and 1366x768, DISPLAY unset, into scratchpad/ca11_ux/after/ (empty, mid-jot, full + fifth click, after call 1 with the result visible without scrolling, landed). Plus a fail path hitting hint1 and hint2 (jot only hours, ring twice). Plus a defend (sender) screenshot to confirm it looks unchanged.
- Check change 17: fixed-height layout fits the bezel at 1080p; and at 768p that the phone panel is visible after Ring (tune CSS if not: compact email/steps, or move the phone panel beside the sheet).
- Full `bin/test-js` run was started but its output was not conclusive (printed only "# pass 9 # fail 0 test-js"); re-run it with explicit touched tests or the full suite and confirm.
- Tell CA0: the t03n_notepad_run take (docs/video/takes_ca11.md:108-120) uses .smk-* boxes and scroll values and needs a re-take.
- tools/playtest/ca0_proofs/sheet-marker-proof.mjs and ca11-sheet-layout-proof.mjs use old selectors (.smk-pad-item counts, "Jotted"); check them.

## Gotchas
- Duplicated copy: "Done. It'll take effect for Friday." (Payroll line) is followed by the end panel's landedLine "Bank details changed. It'll take effect for Friday." Consider trimming landedLine.
- Contrast of white on --smk-accent (#2f6f5e fallback) not measured against the real --aw-accent.
