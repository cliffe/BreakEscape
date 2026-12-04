# CA R5 C1 (Brightwell: ca01, ca07, ca13) — handover (agent 3)

Branch `fix/ca-r5-c1`, worktree `.claude/worktrees/b-ca-r5-c1`, port 3449.
Main merged in at 462f03ff3b (clean, no conflicts).

## DONE (agent 3), newest commits last
- `4be5074395` ca01 FULL erb mirror (`scenarios/ca01_invoice_fraud/scenario.json.erb`): seven-message brief + cost clause, genuineCopy/labels/bands, `verdictPoints {report:30}` on the 3 genuine items, appended `e1_harlow_bank_change` late phish (verbatim from e1/defend.json). keyMessage `e1_lookalike_bank:kit_key_caught` untouched. `test_ca01_panel` got a `_note` recording it stays frozen.
- `14490ed166` ca01 stale-count fix: the generated DEFEND shell still said "Six"/"six" in scenario_brief, endGoal, kiosk observation and mission description (hardcoded in `gen_e1_shells.py`, not defend.json). Fixed the generator (six->seven, and the description's "never marked down" -> the new cost wording), regenerated, copied back `ca01_invoice_fraud_defend/scenario.json.erb` + `mission.json`. Diff was EXACTLY those 4 strings, nothing else.

Full erb now has 7 messages (3 genuine: harlow_invoice, po_pennine, bank_confirmed; 4 phish: lookalike_bank, pennine_bank_calm, ceo_wire, harlow_bank_change).

## TESTS (all on the merged tip)
- `bin/test-js`: 1342 pass, 0 fail.
- `test_proof5.py`: 3 OK.
- `social-awareness-office-kit`: 90/90.
- `ca-debrief-skip-path`: 3 pass, 1 skip.
- validator `--strict-social --no-graph --skip-ink`: 0 errors on ca01_invoice_fraud, ca01_invoice_fraud_defend, ca07_voice_ceo, ca13_ai_assistant, ca13_ai_assistant_defend.
- mapping drift (`check_mapping_index_drift.rb main`): 0 failures.

## LIVE PROOFS — status
Keyless :3449. Drivers (scratchpad, NOT committed): `/tmp/claude-1000/s/510681293983/scratchpad/ca-r5-c1/ca01-defend-proof.mjs` and `ca13-defend-proof.mjs`.

PROVEN LIVE (ca01 defend, real kiosk->runner->triage path, fresh games 16612/16613/16614):
- **Seven messages shown**: `MESSAGES SHOWN: 7` every clean run. Review list shows all 7 (harlow_invoice, bank-change updated, Mei Lin PO, Pennine no-rush, Ravinder pay-today, Adaeze Marsh End confirmed, Harlow 13:45 bank-change) with Reported/Trusted verdicts. Screenshot `ca01-01-inbox-list.png`; run4 dump has the full review list.

NOT YET CAPTURED (hand this to the next agent):
- **reportScoredLess debrief line, live**: BLOCKED. The driver cannot CONFIRM a `report` verdict on the GENUINE e1_harlow_invoice: a genuine item exposes no reason-chips, and the triage Confirm stays disabled without a reason, so the run sticks at "6 of 7 sorted" and never reaches the final `.aw-debrief`. Need to find how the real UI reports a genuine (a "nothing specific / not sure" path, or report-without-tell). The data IS correct and validator-clean (labels.reportScoredLess + verdictPoints{report:30} + genuineCopy on all 3 genuine), and the passing office-kit + ca-debrief-skip-path JS tests exercise the resolver. Only the live debrief screenshot is missing.
- **ca13 proof (defend 16607)**: NOT RUN. Driver ready: opens e13_assist_desk, reads intro, drafts, X before resolving (guard notice, stays open), Check source, then X closes. Both ca13 intros already read truthfully (full ca13:563 "...close the window with the X"; defend:98 "...the window stays open until you do"), confirmed statically.

Browser launch is FLAKY ("Target page closed") under memory pressure (orphan chromiums from earlier crashed runs). Run with nothing else heavy and clear orphans first (kill by PID; pkill is blocked).

Screenshots: `tmp/handover/be0/ca-r5-c1/*.png`.

## LEFT
- Confirm/redo the two live proofs if not green (see drivers above; run one browser at a time; launch is flaky under concurrent load — run with nothing else heavy).
- Step 5 ca01 F4 voiced kit bark (office_kits/brightwell_foods.json, regen, apply_training_room.py --kit, --rebuild-ledger ca01): NOT started. New spoken line -> npc-dialog-review then list for voicing, no TTS.
- Kill leftover headless browsers by PID (pkill is blocked). Stop the :3449 server by PID.

## GOTCHAS
- defend set lives at `/social/triageSets[0]` (not top-level triageSets).
- Brief advance = `.epr-start`; triage start = `.tri-start`; verdict = `.tri-verdict[data-verdict=...]`; chips = `input[data-chip=...]`; confirm = `.tri-confirm`; next = `.tri-next`; finish = `.tri-finish`.
