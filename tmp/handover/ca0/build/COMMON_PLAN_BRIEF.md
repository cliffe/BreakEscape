# Common brief: CA design r1 build plans (CA0, 1 Dec 2026)

You are planning one Cyber Aware (CA) awareness-course change in Break Escape from the owner's design picks. Produce a PLAN only; nothing is built until the plan passes review.

## Read first
- AGENTS.md (repo root of your worktree): mission loop, standing user rules, verification. CLAUDE.md.
- The owner's picks: /home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/.claude/worktrees/b-ca-trailers-next/tmp/handover/ca0/design/DESIGN_R1_PICKS.md
- The design review your picks come from (same folder): <ep>_DESIGN_R1.md. The picks name its options.
- The CA fun/USP rubric: /home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/tmp/handover/ac0/CA_FUN_USP_RUBRIC.md. The plan must say which rubric items it lifts and how.
- docs/agents/AWARENESS_COURSE_BRIEF.md, scenarios/README_scenario_design.md, scenarios/README_ink_best_practices.md where relevant.
- The episode's scenario.json.erb, mission.json, ink, and its defend twin; the office kit in planning_notes/phishing_and_social_engineering/awareness/office_kits/ if it has one.

## Rules the plan must respect (the owner's standing rules)
- Fun and the offensive perspective are the course's selling point: the attacker side in attacker terms, then the defence played in the world. Make it as fun as possible; minigames welcome.
- Spoken lines live in scenario files (NPC JSON bark fields or ink), never engine text, and must be TTS-voiceable (no {var} in voiced lines, no stage directions; `#delivery:` tags for performance notes). Count every new or changed voiced line. Voicing is approved; dialogue review (npc-dialog-review) runs on new lines before voicing.
- New eventMappings go LAST in their array (server keys by index); tools/check_mapping_index_drift.rb.
- Player state syncs as deltas; never let synced state grow and be re-sent.
- Server hard-enforces secrets/keys/forged items; ink-gated steps stay best-effort with an NPC sanity check.
- Every new engine feature: unit tests + a focused test/demo scenario + live browser proof (real path, not only helpers). New static imports in engine JS modules go into each JS test-harness copy list.
- Pixel-art UI rule: 2px borders or ui-themes.css 9-slice skin, pixel fonts only, no radius; X closes; NPC headshots; diegetic device frames.
- Props are orthogonal top-down; walking behind a back wall is intended (block cross-room interaction instead).
- Consumables are always used from inventory with a sound. Mission ending: warn before the debrief, credits at the end.
- Cast diversity (ethnicity/age); ambient staff/extras come from the awareness course cast where possible; recurring characters keep their own sprite key.
- PixelLab: nothing is generated without the owner's explicit yes. List every NEW art asset exactly (what, tool e.g. create_character / create_map_object / room-pov-background, size e.g. 128x128 or 400x400, why no existing asset fits). Search existing art first (public/break_escape/assets/, tools/pixellab catalogue) and prefer reuse.
- Never write "Break Escape", "red team" or "authorised exercise" in player-facing copy; drop ", a fictional <firm>" (a separate branch removes the existing ones; don't add new ones). Never name real cases.
- UK English; "Cyber Security" as two words.
- Do not read SecGen XML or exploit field guides.

## The plan document
Write it standalone (no references to review rounds; it must read as the whole truth each time it is rewritten). Sections:
1. Goal and the owner's picks it implements (quote each).
2. Player experience, beat by beat (attacker part, flip, defend part), with where each beat happens (room, object, NPC) and what the player does with their hands.
3. Changes by file (scenario JSON, ink knots, office kit, engine modules), each with what and why; eventMappings appended last; globals named.
4. Engine work (if any): API, where it lives, tests (unit + focused test scenario + live proof steps), harness copy-list entries.
5. New voiced lines: count and list (speaker, text draft or intent), and lines that change (old → new, re-voice).
6. Art: exact NEW asset list (or "none"), plus reused assets by key.
7. Scoring and rubric: what is scored, how mistakes show, which rubric items rise.
8. Trailer impact: which existing trailer shots go stale; new shots the build makes possible.
9. Risks, open questions for the owner (only genuine ones), and the build order (slices that each leave the game working).
10. Verification: validator, ink compile, ink routes (scripts/ink_runtime_check: run the episode's routes), the JS and Rails suites touched, live proof steps with what must be seen.

## Process
- Write the plan to tmp/handover/ca0/build/<ep>/PLAN.md in YOUR worktree, and the art list ALSO as tmp/handover/ca0/build/<ep>/ASSETS.md (exact, one asset per line). Write ASSETS.md as early as you can.
- Commit both: `git add -f -- <paths>`; `git diff --cached --stat`; `git commit -m "..." -- <paths>`. Never -A, globs, stash, reset, checkout/restore, amend; never commit node_modules (it is a symlink in your worktree), __pycache__, dungeon_graph.*. Never push. No attribution lines.
- Run the validator only with --skip-ink --no-graph if you run it at all. No servers, no captures, no DB commands (never db:create/schema:load/migrate/reset/drop/setup).
- At ~150k tokens or 80 tool calls: write tmp/handover/ca0/build/<ep>/HANDOVER.md, commit it, stop.
- Final report: the plan path and commit, a 10-line summary, the ASSETS list verbatim, voiced-line counts, open owner questions.
