# CA R5 C1 (Brightwell: ca01, ca07, ca13) — handover

Branch `fix/ca-r5-c1`, worktree `.claude/worktrees/b-ca-r5-c1`, port 3449, from main 81af10b9ae.

## PROGRESS (agent 2, stopped at context guard mid-ca01)
Commits on branch (newest last):
- `dd9ed657e3` ca13: window copy matches behaviour, narrow deepfake conceptPanel (both shells).
- `9539fc8924` ca07: fixture note (no scenario change needed, see below).
- `16261770b3` ca01 DEFEND+SOURCE only (e1/defend.json + ca01_invoice_fraud_defend erb regen).
- `145d70160a` ca13: sync e13/defend.json conceptPanel fragment to the A1 shell copy (office-kit twin parity - the A1 edit to the ca13 defend shell MUST be mirrored in e13/defend.json or test/js/social-awareness-office-kit.test.mjs fails tests 22 and 36). Office-kit now 90/90.

TEST STATE (on 145d70160a): ca-debrief-skip-path 3 pass/1 skip; social-awareness-office-kit 90/90; test_proof5.py 3 OK; validator 0-err on ca13 (both), ca01 defend. bin/test-js and mapping drift NOT yet run.

KEY GOTCHA for the full-erb mirror: ca13 conceptPanel "Where the fakes came from" is single-sourced in e13/defend.json; the ca01 equivalent fragment is e1/defend.json (already edited). When you mirror ca01 into the FULL erb, you are NOT changing any conceptPanel, so no fragment resync is needed for ca01 - but DO re-run office-kit after, to be safe.

DONE:
- ca13 (dd9ed657e3): full erb window copy at `assistant.intro` now "Once you've checked or sent the draft, close the window with the X." (was false "The window closes once..."). A1 narrowed in BOTH shells (defend l488 / full l524): "...so when a message asks you to move money, send data or sign in, check another way." ca13 defend validates 0 err, full 0 err. "counted twice"/"Also ticked" copy does NOT exist anywhere (engine or shells, main included) -> that F2/m sub-part already resolved. "Read the summary" (stepAwayGo) showing summary content is ENGINE behaviour (step-away beat, episode-model.js), not content -> report/verify live. ca13 P1 (Q4) left as instructed.
- ca07 (9539fc8924): O2/A1 + P1 ALREADY SATISFIED in current copy. conceptPanel entries "Ringing back" and "What the call bought" are already conditioned on `kit_ca07_call_choice` (ringback / pay|silent); world outcomes exist (full erb ~l1312-1320). On the skip path the only "voicemail" the debrief renders is the generic mondayCard ("If a call or voicemail asks for money...") = correct take-home, must NOT be gated. Engine stores NO voicemail-heard global (triage-kinds.js: no play count/player_state). So I left ca07 scenario copy UNCHANGED and only updated test/fixtures/ca_debrief_claims.json: repointed `requires` to `globalVars.kit_ca07_call_choice`, rewrote the pending note to record this. ca07 "m" sub-parts (result card, write-half tick on SEND, keep-Verify-across-switches) are all ENGINE/E3 lane (no resultCard key in engine; mail-composer is E3) -> report, do not add.
- ca01 DEFEND+SOURCE (16261770b3) via e1/defend.json -> gen_e1_shells.py -> copied back erb+mission (byte-identical generator confirmed). Applied: A2 (verdictPoints {report:30} on the 3 genuine items e1_harlow_invoice/e1_po_pennine/e1_bank_confirmed; set.genuineCopy {reportCostOnlyWhenMarkedDown, costReport}; set.labels.reportScoredLess; set.bands); brief + _defendOnly.brief reworded to ca08 pattern + "Seven messages"/"seven messages"; P1/O3 new phish `e1_harlow_bank_change` (13:45) appended after e1_bank_confirmed. Validator 0 err, test_proof5.py OK (3 tests). A/B forms finance_form_a/b left unchanged per BE0 ruling.

LEFT (next agent, fresh context):
1. **ca01 FULL erb mirror** (parity). `scenarios/ca01_invoice_fraud/scenario.json.erb` is handAuthored (generators skip it) and still has the OLD set. Hand-mirror the SAME e1_payments_inbox edits made in e1/defend.json: (a) set `brief` l113ish: "Six messages"->"Seven messages" + swap the cost clause to "...always fine, but on a routine item, such as a supplier's ordinary invoice, a report scores less than answering it or checking first." (b) add set `genuineCopy`/`labels`/`bands` blocks (copy verbatim from e1/defend.json set head, now after `"glossary": "closed",`). (c) add `"verdictPoints": { "report": 30 },` as first line of truth on the 3 genuine items. (d) append the `e1_harlow_bank_change` message (verbatim from e1/defend.json) as the LAST message of e1_payments_inbox. DO NOT touch the keyMessage mapping `e1_lookalike_bank: kit_key_caught`. Also check the full erb's own `_defendOnly`-equivalent/attack brief that says "six" if any. Then validate `--strict-social --no-graph --skip-ink`, restore any other scenarios' graphs.
2. **test_ca01_panel** (handAuthored tier O test fixture, also carries e1_payments_inbox): decide leave vs mirror. Recommend LEAVE (it is a frozen panel test fixture) and note; if the office-kit test fails because of it, revisit.
3. **ca01 m**: `bands` added to defend set (and must be added to full in step 1). The "68%"/"read-right" label: LIVE-CHECK on main (debrief-view.js:49,511) whether the bare % is already labelled; if yes record done. "stale objectives after kiosk closes": LIVE-CHECK, engine/E1 lane -> report not fix. ca01 tab title (Q6): SKIP (owner).
4. **ca01 F4** (voiced kit bark, Brightwell staff agnieszka_duda/gwen_pritchard, host Adaeze): LAST, only if budget. Edit `office_kits/brightwell_foods.json` set-piece/staff bark SOURCE -> regen -> apply_training_room.py --kit -> --rebuild-ledger ca01. New spoken line -> list for voicing, npc-dialog-review first. STILL UNDONE.

TESTS STILL TO RUN before final hash: `node --test test/js/social-awareness-office-kit.test.mjs` (office-kit; do NOT edit the pins fixture), `node --test test/js/ca-debrief-skip-path.test.mjs` (currently PASSES: 3 pass, 1 skipped), `bin/test-js` (background, counts), `ruby tools/check_mapping_index_drift.rb main` (only if an eventMapping was added - none yet), ca01 ink routes ONLY if full-erb mirror touches ink (it should not). Validator already clean on ca13 (both) and ca01 defend.

LIVE PROOFS: none run yet. Keyless :3449, BE_SPRITE=female_office_worker_v2, headless, throttleFps(20), drivers tools/playtest/ca0_proofs/. Prove: ca01 new 7th message + report-scores-less debrief line; ca13 window closes only via X.

Original execution-ready analysis below (still valid reference).

---
Status (agent 1): **analysis complete, no content edits applied yet.** This note is execution-ready; a fresh agent should apply, test, proof, commit. I stopped at the 150k context guard after mapping the pipeline and designing every C1 fix.

## Scope (from CA_R5_FIX_PLAN.md C1). DO all rows EXCEPT:
- ca13 P1 (Graham beat) — waits on owner Q4. NOTE only.
- ca01 m **tab-title** sub-part — waits on owner Q6. Do the rest of ca01 m.
- ca07 F3 single-option pickers — E3 (composer) owns it on its own branch. **Do not touch mail-composer.js.**

## Pipeline facts I verified (important)
- Episodes: ca01=e1, ca07=e7, ca13=e13. Sources: `planning_notes/phishing_and_social_engineering/awareness/<e>/defend.json` (+ `attack.json`).
- **`gen_e1_shells.py <outdir>` reproduces `scenarios/ca01_invoice_fraud_defend/scenario.json.erb` BYTE-IDENTICAL** to the repo. Flow: edit `e1/defend.json` → `python3 gen_e1_shells.py /tmp/.../gen` → diff → copy back only `scenario.json.erb`/`mission.json`/`ink`. Restore any `dungeon_graph.*` churn. (Scripts take `--repo` defaulting to the checkout they sit in, so a worktree run touches the worktree.)
- **`ca01_invoice_fraud` (the full attack+defend shell) is `handAuthored:true`** in `office_kits/episodes.json` — generators SKIP it. Its scored set `e1_payments_inbox` is hand-maintained in `scenarios/ca01_invoice_fraud/scenario.json.erb` (set starts line 110; brief line 113; messages 134/167/208/234/273/309). You must mirror the same scored-set edits here by hand (episode content, allowed; not kit NPC globals/mappings).
- `test_ca01_panel` (handAuthored, tier O) also carries e1_payments_inbox — decide whether to mirror (it is a test fixture; probably leave, note it).
- **`ca13_ai_assistant_defend` is `handAuthored:true`** → edit its `scenario.json.erb` directly. ca13_ai_assistant (full) also handAuthored.
- Kit rule: edit kit SOURCE only (`office_kits/brightwell_foods.json` set pieces carry barks/globals/NPC eventMappings), then regen + `apply_training_room.py --kit <outdir>` then `--rebuild-ledger <ep>`. Never hand-edit generated `_defend` shells' kit NPC globals/mappings. Never edit `test/js/fixtures/awareness-office-kit-pins.json` (owner-only) — if a pin blocks, STOP and report.
- `keyMessage: "e1_lookalike_bank"` → maps `e1_lookalike_bank: kit_key_caught` (full erb line 129). Don't break it when adding messages.
- Conditional copy (E2) is on main: any debrief/flip copy key may be `[{condition?, text}, ...]`, first match wins, last entry must be unconditional (except conceptPanel). Resolver `pickCopyText(raw, globals)` (episode-model.js). Fill fixture `test/fixtures/ca_debrief_claims.json` + run `test/js/ca-debrief-skip-path.test.mjs`.
- Scoring: `truth.verdictPoints` (map verdict->points /60) marks a verdict down; `labels.reportScoredLess` (string) is the debrief line for a genuine item reported below full; `genuineCopy.reportCostOnlyWhenMarkedDown:true` makes the cost line appear only on the marked-down item. Pattern copied from e8/defend.json (lines 9-17, 274).

---
## ca01 (e1) — edits

### A2 (:143) report on genuine scores full while debrief says it costs — ALIGN SCORE
In `e1/defend.json` set `e1_payments_inbox` AND in `scenarios/ca01_invoice_fraud/scenario.json.erb` same set:
1. Set brief (defend.json line 19 / erb line 113): change "...always fine and never marked down, though a real one does take a colleague's time to check." → `"...always fine, but on a routine item a report scores less than answering it or checking first."` (ca08's wording). Also change message count (see P1/O3 below).
2. Add to the set (near headerPanel/glossary):
```
"genuineCopy": { "reportCostOnlyWhenMarkedDown": true,
  "costReport": "Reporting when you're unsure is a good instinct, but a report on a routine item, such as a supplier's ordinary invoice, takes a colleague's time to check, and the real work waits." },
"labels": { "reportScoredLess": "Reporting when you're unsure is always fine. Here, trusting it or ringing to check scored more." },
```
3. Add `"verdictPoints": { "report": 30 },` inside `truth` of the genuine items `e1_harlow_invoice`, `e1_po_pennine`, `e1_bank_confirmed`.
NOTE: the A/B check forms `finance_form_a`/`b` also say "never marked down" — left unchanged (measurement instruments); flag to BE0.

### m (:145) — do the "68%" label + stale objectives; SKIP tab title (Q6)
- The read-right label ("How much you read right") is ALREADY in the engine (`debrief-view.js:49,511`, shown when folded). **Re-check on main via live proof**; if the bare "68%" is already labelled, the label sub-part is done — record it. To give the % a qualitative headline add `bands` to the set:
```
"bands": [ {"min":85,"headline":"Well read: you caught the fakes and knew why"},
  {"min":60,"headline":"Getting there: a couple slipped past"},
  {"min":0,"headline":"Worth practising: here's where to look first"} ],
```
- "stale objectives": verify in a live run whether the HUD objective list goes stale after the kiosk closes. If engine-side, it's E1-lane territory — report rather than hand-add tasks (objectives are server-validated). Note findings.

### P1/O3 (:141) attacker-side tell reappears unhinted — NEW LATE PHISH ITEM
Add message to `e1_payments_inbox` AFTER `e1_bank_confirmed` (time 13:45, latest), in BOTH defend.json and the full erb (full episode is where the finding bites; add to twin too for parity). Update both briefs' "Six messages" → "Seven messages" (set brief + `_defendOnly.brief` in defend.json; erb brief line 113). Ready JSON:
```
{
  "id": "e1_harlow_bank_change",
  "_note": "P1/O3 (ca01 readiness): the attacker's own move returns in the defender's chair. The learner has just forged a Harlow bank-change to Adaeze; here the same tactic lands late and unhinted. Tells: look-alike Harlow domain (hyphen) and a bank change on open invoice INV-2217.",
  "from": { "name": "Harlow Packaging Ltd", "address": "accounts@harlow-packaging.example" },
  "to": "payments@brightwellfoods.example",
  "subject": "INV-2217: updated bank details before the run",
  "time": "13:45",
  "body": "Hello,\nA quick note before this afternoon's payment run. We've changed bank, so please update the payee on INV-2217 to the account below before you release it, otherwise the payment will bounce.\nNew account name: Harlow Packaging Ltd\nNew account number ending 8842\nKind regards,\nDerek Mason\nCredit Control, Harlow Packaging Ltd",
  "auth": { "spf": "pass", "dkim": "pass", "dmarc": "pass", "envelopeFrom": "bounce.harlow-packaging.example", "replyTo": "accounts@harlow-packaging.example" },
  "truth": {
    "isPhish": true,
    "flags": ["senderTrust", "lookalike_domain", "changed_bank_details", "urgencyCalibrated"],
    "flagAlternatives": [["senderTrust", "lookalike_domain"]],
    "perFlagNote": {
      "senderTrust": "It signs off as Derek Mason at Harlow, the supplier contact the team deals with, but the address only looks like Harlow's: it's harlow-packaging.example, with a hyphen. Harlow's own mail comes from harlowpackaging.example.",
      "lookalike_domain": "Harlow's real domain is harlowpackaging.example; this one puts a hyphen between harlow and packaging.",
      "changed_bank_details": "A new bank account on the open invoice INV-2217 is the exact move invoice fraud turns on. Ring Harlow on the number in your supplier file before you change the payee.",
      "urgencyCalibrated": "'Before this afternoon's payment run' and 'otherwise the payment will bounce' push you to change the account before you'd stop to ring Harlow and check."
    },
    "ifTrusted": "Harlow's payment for INV-2217 would go to an account the sender controls, and Harlow would still be waiting to be paid.",
    "reportReply": "Thanks. That isn't Harlow's domain: harlow-packaging adds a hyphen. We've rung Derek on the number on file, and Harlow's bank hasn't changed."
  }
}
```
Not voiced.

### F4 (:144) one kit NPC delivers the real item in person — VOICED, KIT WORK
Brightwell ambient staff: `agnieszka_duda`, `gwen_pritchard` (host Adaeze Okafor). Add a short bark where a kit NPC hands over/announces a genuine item (e.g. Gwen mentions the planned finance-system outage, or a colleague brings the Mei Lin PO in person) so a skimmer registers a human, not just emails. Edit `office_kits/brightwell_foods.json` set-piece/staff bark source → regen → `apply_training_room.py --kit` → `--rebuild-ledger ca01`. New spoken line → list for voicing (npc-dialog-review first). This is the heaviest ca01 row; left undone.

---
## ca07 (e7) — defend source `e7/defend.json`; gen via `gen_e6_e7_shells.py` (verify byte-identical first)
- **O2/A1 (:174)** flip/debrief cite an unseen voicemail + "frozen run, recordings, Ashcarr hadn't changed bank." Turn those copy strings into conditional arrays keyed on the heard/opened globals (voicemail-heard global, run-opened global — find the actual global names in the e7 shell). Last array entry unconditional. Fill `test/fixtures/ca_debrief_claims.json` for ca07 (fragment "voicemail" requires voicemail-heard; etc). Not voiced.
- **P1 (:175)** payment-released bad path never shown: add a conditioned debrief `conceptPanel` entry for the released-payment outcome + a world hint. Not voiced.
- **m (:178)**: write-half ticks should complete on SEND not end-of-defend (triage/objective wiring — check whether scenario config or engine); "keep Verify selection across message switches" — CHECK if this is mail-composer.js (if so it's E3's, skip) or triage state; "result screen after triage" — add result card config. Verify each is content vs engine before touching.
- SKIP F3 single-option pickers (E3).

## ca13 (e13) — handAuthored; edit `scenarios/ca13_ai_assistant_defend/scenario.json.erb` (and full `ca13_ai_assistant`) directly
- **P1 (:201)** Graham beat bypass — SKIP (owner Q4). Note.
- **F2/m (:202,:205)**: assistant window copy "The window closes once you've checked or sent the draft" (full erb ~line 563) is FALSE — the window does not auto-close; player must find the X. Fix copy to match behaviour (e.g. "Close it with the X when you're done"). "Read the summary" must actually show summary content. Reword "Also ticked ... not counted twice" so it doesn't read as a penalty. (Owner Q4 only gates whether Graham becomes required; the copy-match is independent — do it.) First re-check behaviour in a live run.
- **A1 (:203)**: narrow "always check another way" → "check another way when it moves money or access". Wording only.

---
## Tests to run before any hash (from brief)
- `ruby scripts/validate_scenario.rb <scenario> --strict-social --no-graph` on each touched scenario (`--skip-ink` where ink not yours).
- `python3 planning_notes/phishing_and_social_engineering/awareness/test_proof5.py`
- `node --test test/js/social-awareness-office-kit.test.mjs` (office-kit) — must pass; do NOT edit the pins fixture.
- `test/js/ca-debrief-skip-path.test.mjs` (fill fixture for ca07).
- Ink routes (maxRun 9) for any touched ink; `ruby tools/check_mapping_index_drift.rb main` if any eventMapping added (append last).
- `bin/test-js` (record counts, run in background, no timeout).
- `bin/rubocop` on any Ruby touched (none expected).

## Live proofs (one screenshot per fixed row → tmp/handover/be0/ca-r5-c1/ in worktree)
Keyless :3449, `BE_SPRITE=female_office_worker_v2`, headless, `window.__test.throttleFps(20)`, one browser at a time, wait load <30. Fresh games via `tools/playtest/new-game.rb`/`new-game.sh`. Drivers in `tools/playtest/ca0_proofs/`. Sandbox choice radios = `input.epr-sbx-radio`. Stop server + browsers by PID.

## git end-state check
`git -C /home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape status --short` must show ONLY `test/dummy/db/schema.rb`, `pre1.mjs`, `token.txt` (those are pre-existing in main tree, not ours). Commit with explicit paths only.

## Report to AC0
Branch, final hash, test counts, game ids, screenshot path, new spoken lines (F4 bark; ca07/ca13 if any) for voicing (do not run TTS), uncertainties.
