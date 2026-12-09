# CA R5 C1b (Brightwell ca01 F4 bark) — handover (agent 5)

Branch `fix/ca-r5-ca01-bark`, worktree `.claude/worktrees/b-ca-r5-c1b`, port 3457.
HEAD unchanged: **1b29c93ee2**. NO code/data changes made this session (a design fork
surfaced that should be decided before editing — see below). Investigation only.

## The task
F4 (:144): "No NPC beyond emails registered for a skimmer." Add one kit NPC who brings the
genuine inbox item up in person (short bark), so the player has a real-world cue that message
is expected. Must not give away the phish answers. Spoken line via kit bark field, regen via
`apply_training_room.py --kit`, ca07/ca13 byte-identical.

## BLOCKER FOUND — which ca01 episode?
ca01 is two shells:
- `ca01_invoice_fraud` (FULL: brief/osint/write/flip/defend/debrief, attack-led), setPiece
  `ca01_recall_fallback`. Row: tier O, ambient [agnieszka_duda, gwen_pritchard], stepAway false.
- `ca01_invoice_fraud_defend` (TWIN, pure inbox skim — this is what F4 "skimmer" describes),
  setPiece `ca01_defend_react`, tier S, stepAway false.

**The TWIN is explicitly forbidden from carrying any bark.** Test
`test/js/social-awareness-office-kit.test.mjs` "ca01 twin" (lines 487-515):
- line 499: a twin's kit staff may carry ONLY a mapping with
  `eventPattern === 'global_variable_changed:kit_defend_done'`.
- line 510: `allMaps.every(m => ... && !m.bark)` — no bark anywhere in the twin.
This encodes design decision D280 (twin stays minimal). So the cue CANNOT go in the twin
without relaxing this guard (lines 499 and 510), which is a design change needing a rationale
(and probably BE0/owner sign-off), not a "small follow-up".

Pedagogically the TWIN is the episode that most needs F4 (it is the pure skim with zero NPC
tie to the inbox). The FULL episode already has Adaeze (host), the recall notice set piece,
and a conceptPanel pointer "have a word with Adaeze" (test line 448), so it has NPC presence.

## Two options for the next agent / BE0 to choose

### Option A (lower risk, unblocked): add the cue to the FULL shell only
Edit setPiece `ca01_recall_fallback` in
`planning_notes/.../office_kits/brightwell_foods.json`: add an `agnieszka_duda` staff block
with one eventMapping (she has none there now). Full ca01 is NOT a chain shell (stepAway
false), so `barkGateOk` (chain-only) does not apply. Constraints that DO apply and are met:
- line 324 (all shells): a bark's condition must not read a global its own mapping SETS ->
  so DO NOT use setGlobal on this bark; gate on `kit_defend_done` (which it does not set).
- line 468 (non-chain shells): no `patrolOverride`/`needs` on the mapping. OK.
- fields used are all engine-known (game_loaded/condition/onceOnly/delayMs/whenPerceivable/bark).
Mapping to add (give it a fresh `_kitKey`, e.g. `game_loaded_agnieszka_ca01_cue`):
```json
{
  "_kitKey": "game_loaded_agnieszka_ca01_cue",
  "eventPattern": "game_loaded",
  "condition": "globalVars.kit_defend_done === false && globalVars.kit_quiet === false",
  "onceOnly": true,
  "delayMs": 2500,
  "whenPerceivable": true,
  "bark": "Oh, I've just forwarded Harlow's invoice for the September cartons to the payments inbox. Goods-in matched the delivery, so you'll be expecting that one."
}
```
Caveat: in the FULL episode the whole runner (brief..debrief) opens inside the kiosk, so a
game_loaded bark lands as the player sits down, BEFORE the defend stage. Acceptable as
scene-setting but not perfectly timed to the triage skim. No "defend-stage-start" event was
confirmed; if one is wanted, check the episode runner for a stage-change global/event.

### Option B (fixes F4 where it bites, but changes a guard): add to the TWIN
Add the same Agnieszka mapping to setPiece `ca01_defend_react`, AND relax test 487:
- line 499: also allow `m.eventPattern === 'game_loaded'` for a single kit-staff cue bark.
- line 510: allow `m.bark` for that one game_loaded cue.
Add a rationale comment (like the existing exemptions). Confirm this is wanted — it edits the
D280 "twin minimal" guard. The twin fires game_loaded immediately before triage, so the cue is
well timed here. Still obeys line 324 (no setGlobal read-back) — do NOT setGlobal on the bark.

## The spoken line (verbatim), either option
Speaker: Agnieszka Duda (kit NPC, Brightwell payroll officer; voice Callirrhoe, lightly
Polish-accented en-GB). Line:
"Oh, I've just forwarded Harlow's invoice for the September cartons to the payments inbox.
Goods-in matched the delivery, so you'll be expecting that one."
- Names only the GENUINE item (e1_harlow_invoice, INV-2217 / September cartons). Says nothing
  about bank-detail changes or any fake, so it does not give the phish answers away.
- One new voiced line -> npc-dialog-review, then list for voicing (do NOT run TTS).

## Exact build/verify steps once the option is chosen
1. Edit brightwell_foods.json setPiece (add Agnieszka block + mapping + a `_note` sentence).
2. `cd planning_notes/phishing_and_social_engineering/awareness`
   `python3 apply_training_room.py --kit /tmp/claude-1000/s/510681293983/scratchpad/ca1b-out`
   Then diff out vs scenarios for ca01 full/twin, ca07 (full+defend), ca13 (full+defend):
   only the intended ca01 shell(s) may differ; ca07/ca13 MUST be byte-identical.
3. Copy back only the changed ca01 shell(s) + their kit_ledger.json (to office_kits/ledger/).
   The --kit run also writes a new ledger when it changes.
4. Checks: `bin/test-js` (whole suite); `python3 .../awareness/test_proof5.py`;
   the office-kit test; `ruby scripts/validate_scenario.rb scenarios/ca01_invoice_fraud...
   --skip-ink` on touched shells; `ruby tools/check_mapping_index_drift.rb main`
   (new eventMappings go LAST — the game_loaded cue is appended after Agnieszka's existing
   mappings; in the full shell Agnieszka has none in ca01_recall_fallback today).
5. Commit only the changed ca01 shell(s), their dungeon_graph, and the kit json + ledger, with
   explicit paths. `bin/rubocop` not needed (no Ruby). Ink untouched (bark is JSON data).
6. Live proof on :3457: `tools/playtest/start-keyless-server.sh 3457`; `new-game.rb` a fresh
   ca01 game; headless one session; BE_SPRITE=female_office_worker_v2 (restore owner's after);
   `window.__test.throttleFps(20)`; show Agnieszka's bark fires and (Option A) the Harlow
   invoice is in the inbox. Screenshots -> tmp/handover/be0/ca01-f4/. Kill server + browser by PID.

## Context / references
- Predecessor handover: tmp/handover/be0/wt-evidence/b-ca-r5-c1/be0/ca-r5-c1.md (A2 proof,
  ca01 defend game 16625; it left F4 as Step 3, untouched).
- Genuine inbox items in e1_payments_inbox: e1_harlow_invoice, e1_po_pennine, e1_bank_confirmed.
  Phish: e1_lookalike_bank (keyMessage), e1_pennine_bank_calm, e1_ceo_wire, e1_harlow_bank_change.
- Kit NPCs present in BOTH ca01 rows: agnieszka_duda, gwen_pritchard (Graham is NOT in ca01).
  Agnieszka (payroll) is the natural speaker for an invoice cue; Gwen is IT.
- bark display cap: bark-lifetime.js floors 5s, caps 20s; ~24-word line is fine.

## My recommendation
Ask BE0/owner which episode F4's persona (Marcus) actually ran. If unknown, do Option A (full
shell) now — unblocked, no design-guard change — and raise Option B (twin) as a follow-up that
needs sign-off, since the twin is the purer "skimmer" case the finding describes.
