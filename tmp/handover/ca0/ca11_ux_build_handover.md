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

## Pass 2 (live proof builder, stopped at context guard)
Commits: 293b30bd1 (CSS fit at 1080p, .smk-top row wrapper in JS (email beside stacked steps), sheetLabel h3 now sr-only, calls-left text under the buttons with Give up beside Ring, landedLine trimmed in defaults and ca11 erb to "Bank details changed. Three columns out of eleven. ..."). Uncommitted at stop: sheet-marker-minigame.js scrollLatestCall now scrolls .smk-end (block end), else last .smk-hint, else latest call; padReason hidden when over (that padReason change is in 293b30bd1).
Live results (shots in /tmp/claude-1000/-home-cliffe-Files-Projects-Code-BreakEscape-BreakEscape/ad8eaaeb-1d0e-460b-9802-75c392a3c39c/scratchpad/ca11_ux/after/{1080,768}/, script /tmp/claude-1000/-home-cliffe-Files-Projects-Code-BreakEscape-BreakEscape/ad8eaaeb-1d0e-460b-9802-75c392a3c39c/scratchpad/ca11_ux_scripts/shots2.mjs, MODE=happy|fail, args url outdir w h; fresh game per run via tools/playtest/new-game.sh ca11_misdirected_data, :3456 serves new JS fine):
- 1080p: first open, row picked, pad full + fifth click, call 1 all fit without scrolling (body scrollHeight <= clientHeight). Call 2 scrolls but latest call is in view. Landed fits.
- 768p: body scrolls (620px); call 1 result in view; landed end panel was cut off before the scrollLatestCall change (needs re-shot to confirm the end button shows); fail path hints: after the scroll change geo f2 at 768 still showed latest [312,596] in view, hint2 not yet confirmed visible (re-shot 21_fail_call2_hint1 at 768 and 1080 and look).
Still to do: re-shot 768 happy+fail after the JS change and view them; defend (sender) before/after (route old files from git show c40ca0ce2^ for css and sheet-marker js, game from new-game.sh ca11_misdirected_data_defend, flow unexplored); update tools/playtest/ca0_proofs/sheet-marker-proof.mjs and ca11-sheet-layout-proof.mjs (selectors data-key row-N/cell-X/ring/finish still valid; check .smk-pad-item, "Jotted", .smk-log) and run both; commit the JS change; bin/test-js 2>&1 | tail -5 (need Files: N passed / 0 failed); ca11 validator warning explanation; run social-sheet-marker-view test (test asserts .smk-stop/.smk-calls-left, should still pass; verify). My shots script ringWait waits on .smk-ring enabled only.
