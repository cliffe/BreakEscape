# Deduction plan resync 2026-11-26: FIXTURES

Scope: plan lines 2304–2698 (§7.1–§7.10), 3028–3235 (§9 intro, §9.1), 4145–4231 (§9.5), 5027–5059 (§11.6); grep-only checks of 3235–4145 (fixtures A, C, D). Reviewer model: Opus 5.5. Base for drift: 074362dee..HEAD (6d67f6c51).

## Findings

### FIX-1 [minor] Handler "calls" are text threads under today's call rules; the wording disagrees
- Plan: §9.1 line 3073-3075, 3155, 3162 ("Nair ... opening call", "Calling Nair reaches the report hub"); §7.8 line 2584-2605 (handler call = `eventMappings` `conversationMode: "phone-chat"` with no `voiced`; first call = `timedConversation` with no `voiced`/`ring`).
- Code now: the phone-calls track landed after 074362dee. `README_ink_best_practices.md:1101-1111` ("Remote conversations: write for the mode"): a phone-chat contact with no `voiced` is a **text thread**; a voiced call needs `voiced: true` on the mapping/`timedConversation`, a `ring`, or a `call` entry, and "only the call's own knots are voiced, never the contact's home knot or hub". `README_scenario_design.md:2258-2270` lists every form. `scripts/ink_runtime_check/dialoguelint.mjs:237` `call-in-text-thread` warns on call wording ("call me", "you picked up", "rings") in a text knot unless the knot is marked `// lint: call-knot`.
- Effect: Nair's, HaX's (A, §7.8) and every handler's ink is specified as calls; the lint's patterns (`dialoguelint.mjs:152-163`) skip "call me", so only call idioms such as "hang up" or "on the line" would trip `call-in-text-thread` (a warn), but the player gets a silent thread that the fiction calls a phone call. If a builder makes them voiced instead, the report hub (§7.5) is the contact's home hub, which the call rules say is never voiced; and a `phone-chat` mapping with `voiced: true` still closes the open minigame at once (README:2260), so §7.8's `delayMs: 600` rule still applies.
- Fix for the plan: add to §7 intro and §7.8: "Every handler contact is a **text thread** (phone-chat, no `voiced`, no `ring`). Write its ink as texts: short messages, no 'call', 'ring', 'picked up' or 'on the line'. Say 'message Nair' / 'text HaX', not 'call'. The opening contact is a `timedConversation` that opens the thread (no `ring`). A fixture that wants a ringing call uses `ring` on the `timedConversation` (README_scenario_design.md 'The ringer'), with the call knot separate from the hub and marked `// lint: call-knot`." Then reword §9.1 lines 3073-3075, 3155, 3162-3168 ("opening call" → "opening message", "Calling Nair" → "Opening Nair's thread"), and the same wording in §9.2–§9.4 (grep "call" in the fixture tables).

### FIX-2 [major] Unprefixed action lines in person-chat samples are voiced as the NPC
- Plan: §7.3 line 2427 `You hand the phone over. #deduction_favour`; §7.4 line 2452 `You tell Okafor what you know about the key. #verdict:accuse` (both in a person-chat story).
- Code now: `README_ink_best_practices.md:24-28`: a line with no prefix and no `#speaker` tag attributes to the main NPC (so it is shown and voiced as Marsh / Okafor). `:58`, `:87`: an action is a `Narrator:` line.
- Effect: the player's action is spoken by the suspect in her own voice, and TTS voices it. The npc-dialog-review would flag it; a builder copying the sample ships it.
- Fix for the plan: change both sample lines to `Narrator: You hand the phone over. #deduction_favour` and `Narrator: You tell Okafor what you know about the key. #verdict:accuse`, and add to §7 intro: "In person chat an unprefixed line is the NPC speaking; actions are `Narrator:` lines, and a tag on a `Narrator:` line still runs."

### FIX-3 [minor] `#ending_check` on a phone close line is now forbidden, not just lossy
- Plan: §7.5 line 2519-2531: an author may put `#ending_check` first on the close line; in phone chat that drops the line's text and `#exit_conversation` (`_endingKeptGoing`); DL12 ⚠️ for any other order.
- Code now: `README_scenario_design.md:2362` ("Endings and calls"): "Put it in the brackets of the choice that starts the ending (`+ [On my way. #ending_check]`) ... Don't use the line form in a call." Person chat: `README_scenario_design.md:2644-2645` and `dialoguelint.mjs` `ending-check-after-bracket` for a debrief reached straight from the choice. New tag `#ending_confirmed` exists (`minigames/helpers/chat-helpers.js:534-542`).
- Effect: a builder who follows §7.5 in Nair's phone ink uses a form the README now bans, and DL12 as specified would bless it.
- Fix for the plan: replace the "If a close line carries `#ending_check` ..." paragraph with: "If an author wants the engine's question before the case closes, put `#ending_check` inside the brackets of the confirm choice (`+ [Yes, send it #ending_check] -> send`), in phone and person chat alike (README_scenario_design.md 'Endings and calls', 'The engine's ending warning'). Never the line form. DL12 ⚠️ on `#ending_check` on a line that also carries `#verdict_close`." Drop the `_endingKeptGoing` sentences.

### FIX-4 [minor] `barkDelay` is honoured now
- Plan: §7.8 line 2587-2588: "A mapping meant as a short message uses `bark`, with `delayMs` for a delay (`barkDelay` is ignored)."
- Code now: `systems/npc-manager.js:1509`, `:1645-1660` (`_delayBark`, commit 94ccf7184): `barkDelay` delays only the bark, after the mapping's actions and `onceOnly` have run at the event; the bark is dropped if its condition lapses.
- Effect: the parenthesis is false; harmless unless a builder relies on it being ignored.
- Fix for the plan: replace "(`barkDelay` is ignored)" with "(`barkDelay` delays only the bark, after the mapping's actions have run; use `delayMs` when the whole mapping must wait for an open minigame to close)".

### FIX-5 [major] `remove_item` already exists with another shape; fixtures A and C would use the wrong key
- Plan: §5.4 line 1389 (P10-E builds `remove_item` with `itemId`, `text`, `now`); §9.5 line 4175 (A's favour item, C use `remove_item`); §7.3 line 2437 (the runtime takes `favours.<s>.item`).
- Code now: `systems/apply-actions.js` `case 'remove_item'` (commit 1dd843566, after 074362dee) takes `item` (a string or array matched against the held item's `type`, `id` or `name`, `heldMatches` at `:113-119`), with gated removal through `pcPolicy.gatedRemove` and `sendGatedRemove`; schema `#/definitions/action` already lists `remove_item` in its `type` enum (`scripts/scenario-schema.json`, the shared action definition from c48a7b107).
- Effect: a P10-E packet adding a second `case 'remove_item'` breaks every existing user; a fixture writing `{ "type": "remove_item", "itemId": "a_marsh_phone" }` is a no-op today (no `item` key, `heldMatches([undefined])` finds nothing).
- Fix for the plan: drop `remove_item` from P10-E's new actions; §5.4's row becomes "existing action (`apply-actions.js`): `{ type: 'remove_item', item: '<id>' }`; the favour runtime calls it with the favour's item id". Fixture data in A and C use `item`, not `itemId`. Check whether the existing case removes without waiting for an open minigame (the plan's `now: true`) and, if it already does, drop `now`. The owner of §5.4 should confirm against `apply-actions.js` before rewriting.

### FIX-6 [major] Seeding a fixture: use the named-row tool and ask first, not a global `db:seed`
- Plan: §2 line 200 "A new fixture needs `bin/rails db:seed` first"; line 4362 (P10-K-B "`bin/rails db:seed`", and K-A, K-C, K-D the same); §10.1 line 4260-4266 (the spike seeded with `db:seed`, then its row destroyed with a runner one-liner).
- Code now: `tools/playtest/ensure-mission-rows.rb` (new since 074362dee) creates or updates exactly the named Mission rows from `mission.json`, dry-run by default, `--apply` to write, never deletes, and rolls back if any other row changes. `AGENTS.md:238`: `db:seed` "republishes every mission, so it's not needed just to try a test scenario". Standing rule (user memory "Ask before DB rows"): ask the integrator (AC0) before creating mission rows or running seeds. Before a row exists, `tools/playtest/swap-scenario-game.rb <host> <scenario_dir>` makes a game with no row (`docs/agents/OPS_CORE_BUILD_BRIEF.md:59-64`). `tools/playtest/new-game.rb:133-140` aborts with no row, so `run-suite.sh` cannot run a fixture without one.
- Effect: every K packet republishes every mission on the shared database to get one row; the spike's row is made and destroyed without the integrator's say.
- Fix for the plan: replace "needs `bin/rails db:seed` first" (line 200, line 4362 and K-A/K-C/K-D rows, §10.1 spike) with: "Before landing, live proofs make games with `tools/playtest/swap-scenario-game.rb` (no Mission row). The fixture's row is created once, after the integrator agrees, with `BREAK_ESCAPE_STANDALONE=true bin/rails runner tools/playtest/ensure-mission-rows.rb --apply test_social_deduction_<x>` (dry run first); `run-suite.sh` jobs for the fixture are added only after that." For the spike: "No row: games through `swap-scenario-game.rb` only, so nothing needs destroying."

### FIX-7 [minor] §11.6 does not name the headless physics throttle
- Plan: §11.6 lines 5029-5050: bridges and regression playtests run headless on :3001; fixtures A, C and D have combat and KO.
- Code now: `.claude/skills/playtest-scenario/scripts/playtest-session.js:15,278` (`--throttle-fps` calls `window.__test.throttleFps`); `docs/test-bridge.md:478-480` (`throttleFps(fps = 20)`, refuses when fixed steps are off). Standing rule: headless runs use `window.__test.throttleFps(20)`, fixed steps on, never `fixedStep=false`. `run-suite.sh` passes no throttle (`tools/playtest/se/run-suite.sh:59-61`).
- Effect: combat and KO steps in A, C and D can run unthrottled headless and flake.
- Fix for the plan: add to §11.6: "Every A, C and D bridge script starts with `window.__test.throttleFps(20)` (or the harness's `--throttle-fps 20`); never turn physics fixed steps off."

### FIX-8 [minor] Stale line pointers
- §9 line 3039: `scenarios/m02_ransomed_trust` `backup_recovery` object at `:2349` → now `scenario.json.erb:2563`.
- §7.10 line 2674: training episodes end on the success screen "(`:1540-1546`)" → `README_scenario_design.md:2613-2628` ("The ending convention", training-episode list).
- §9 line 3045: "45 jobs on 2026-11-03" → the `JOBS` array in `tools/playtest/se/run-suite.sh:26-47` now holds 36 entries (plus the chained `3b`); the `name:scenario[:vw]` format and the hard-coded `1b`/`3b` chain (`:70-75`) are unchanged.
- §7.10 line 2688: "or uses the `cyber` theme": README now says "Pick `"creditsTheme": "cyber"` for anything outside the SAFETYNET campaign" (`README_scenario_design.md:2626`); state for each fixture whether Eldritch Hacker counts as inside the campaign (fixture A) and set `creditsTheme` accordingly.

## Confirmed (still true)
- Hacktivity's tests load only `test_objectives` and `test_simple_success` by name (`Hacktivity/test/fixtures/break_escape_missions.yml:5,25`, `test/lib/awareness_event_seed_test.rb:488`); new `test_social_deduction_*` scenarios need nothing there.
- `mission.json` shape for a test fixture (`display_name`, `description` "... Not a mission.", `difficulty_level`, `secgen_scenario: null`, `collection: "testing"`) — `scenarios/test_social_board_indicators/mission.json`; the plan omits `difficulty_level`, which every test mission.json carries (add `"difficulty_level": 1`).
- `scoring: "completion"` is a valid mode — `app/models/break_escape/mission.rb:86-96`.
- Engine names the fixtures rely on all still exist: `#remove_npc`, `#clone_keycard`, `card_emulated`, `koImmune`, `debugKO`, `behavior.initiallyHidden`, `backup_restore_initiated`, `shredded-document`, `osint-workstation`, `command_board`, `.bv-ticker-inner`, `fingerprintDifficulty`, `extendBuiltIn` (grep over `public/break_escape/js`).
- Tooling: `tools/playtest/new-game.rb`, `verify-run.rb`, `start-keyless-server.sh`, `train-check.sh`, `docs/test-bridge.md`, `tools/playtest/se/bridge-board-indicators.jsonl`, `check-bridge.mjs` exist; `run-suite.sh` still one game per job on :3001 with a 600 s timeout (`:58-61`).
- Model scenarios named in §9 line 3037-3041 all exist (`test_social_board_indicators`, `test_ko_countdown`, `sis02_energy`, `test-shredded-document`, `m02_ransomed_trust`, `biometric_breach`, `m05_insider_trading`, `lab_social_engineering`); `scenarios/test_social_slice/ink/` tracks `.ink` and `.json`.
- Core kinds (room, object/item, NPC, objective, task) are still open in the schema (`additionalProperties` unset; required keys room `type`,`connections`; NPC `id`,`displayName`,`npcType`; item `type`,`name`; objective `aimId`,`title`,`status`,`order`; task `taskId`,`title`,`type`,`status`) — `scripts/scenario-schema.json` definitions. The hardening plan left closing them for later (`docs/achitechture/SCENARIO_FORMAT_HARDENING_PLAN.md` §1 "Out of scope").
- `social` is closed (`additionalProperties: false`), so `social.deduction` must be added by the schema packet before any fixture validates — the plan's P10-C1 does this (line 4310).
- `hint` with `title` and `message` exists — `systems/apply-actions.js` `case 'hint'`; `confirm_action` takes `confirmLabel`/`cancelLabel` (`apply-actions.js` `case 'confirm_action'`).
- Templates must not carry `formatVersion` (the validator errors; server stamps it) — schema `formatVersion` description. The plan never sets it.
- §7 line 2312-2316: person prefix must equal `displayName`; phone ink has no self-prefix, `Narrator:` for narration — `README_ink_best_practices.md:30-36`, `:1180` (`phone-self-prefix`).
- §7.5 line 2485, 2518: "The ending convention" rule 1 and the training-episode list still exist with that meaning — `README_scenario_design.md:2613-2628`; lab_social_engineering `debrief_confirm` still the reference (`scenarios/lab_social_engineering/ink/tomasz.ink:7`).
- §7.5 line 2531: `mission.json` `"endingCheck": false` turns the warning off — `README_scenario_design.md:2650`.
- §7.5 line 2527: `_endingKeptGoing` still exists — `minigames/phone-chat/phone-chat-minigame.js:1011` (see FIX-3 for the rule).
- `#ending_check` first-tag skip behaviour unchanged — `minigames/helpers/chat-helpers.js:513-532`.
- §7.8 line 2589-2592: `_handleEventMapping` and `_scheduleDelayedMapping` still in `systems/npc-manager.js` (`:1693`, `:947`); a phone-chat mapping still closes the open minigame (`README_scenario_design.md:2260`).
- Dialogue word caps 30 face to face, 25 phone, 15 per choice — `scripts/ink_runtime_check/dialoguelint.mjs:19`. §7 samples are under every cap.
- §7.4 line 2455: a speaker prefix inside an inline conditional resolves (`README_ink_best_practices.md:102`, `{flag: Gary: Yes.}`).

## Not reached
- Asset existence for each sprite, item image and room background named in A, C and D (the fixtures mostly leave sprite choice to the K packet; item types such as `ward_charm`, `sigil_ring`, `burner_sim`, `archive_pass`, `field_kit`, `brass_key` need a check against `assets/objects/` when the K packet picks them).
- Detailed drift of lockpicking, PIN, dusting, RFID, `itemsHeld`, hidden NPCs, `disableAttacks`, timers since 074362dee (names exist; behaviour diffs not read). `timers[]` actions now use the shared `#/definitions/action` (c48a7b107), so new action types must enter that one enum.
- Line-by-line read of fixtures A, C, D (grep only, per scope); §9.5 rows checked only against FIX-5.
- forensic_data_platform `reviewedVar`/`confirmedVar`/`_renderBlocks` and `#give_item` line ranges in `npc-game-bridge.js` (§9.1) not re-verified.
