# Server trust S8 handover (branch be0/trust-s8)

Spec: planning_notes/security/SERVER_TRUST_FIX_PLAN.md "### S8". Extra constraint from the coordinator: match
Personal Quests E-GH (PQ plan copy: /tmp/claude-1000/-home-cliffe-Files-Projects-Code-BreakEscape-BreakEscape/4ecd98f2-4e95-460a-a7ea-2031ffddfff5/scratchpad/PQ_PLAN_ce3d66fdb1.md §5.3, line 569).

## Done (commit 5d75cfe371, untested apart from syntax checks and scenario_schema_test, which passed)
- `lib/break_escape/server_evidence.rb`: new kinds `unlocked` (a room id reads as roomUnlocked, else objectUnlocked) and
  `ops` (met when `player_state['opsUsed']` holds the finding id; validator ERROR unless it is a weakness with
  `grants`, ERROR for a decoy). `serverGlobal` now also takes a bare name string (E-GH form `{ "serverGlobal": "x" }`).
  New helpers `validate_object_leaf`, `validate_ops`.
- `game.rb`: `npc_give_requires_met?(held_item)`, `npc_held_item_ko_droppable?(held_item)` (both public);
  `npc_ko_drop_pending_ids` skips a gated entry unless met or `koDrop: true`; `npc_room_drop_allowed?` refuses a
  gated entry (KO path: unless koDrop/met; offer path: unless met).
- `games_controller.rb` `validate_item_collectible` npc branch: refuses an unmet gate with exactly
  `"Item not found in scenario: #{item_type}"` (the not-there answer). It allows a koDrop entry once `npc_defeated?`.
  This branch serves Priority 0.5 (named giver), Priority 3 (any NPC, which is also the pickpocket path:
  container-minigame npc mode posts no source_npc_id) and headless records.
- Validator `check_npc_give_requires` (+ `spec_leaf_values`), wired after check_task_complete_requires: spec errors,
  koDrop not boolean ERROR, koDrop without giveRequires WARNING, spec `holding` its own item ERROR, takeable world
  object or start-kit item with the same id ERROR.
- Schema: `giveRequires` (x-id-map false) and `koDrop` on definitions/item.
- Client: npc-hostile.js `pendingKoSyncs` map, `trackKoSync`, `pendingKoSyncPromises` (exported), and
  `window.npcHostileSystem.pendingKoSyncs()`. npc-game-bridge.js `giveItem`: first add sets
  `tempSprite._quietRefusal` (inventory.js then skips its alert), and on refusal `_retryGiveAfterKoSync` awaits the
  pending KOs and `stateSync.sync()`, then posts once more (that retry alerts as before). No new static import, so
  no harness copy-list change.
- No mission opted in (S9).

## Tests done (2026-12-04)
- test/models/break_escape/server_evidence_test.rb (unlocked, ops, bare serverGlobal; old "bare string is invalid" assertion updated)
- test/controllers/break_escape/npc_give_requires_test.rb (12 tests)
- test/js/validator-npc-give-requires.test.mjs, test/js/npc-give-retry-after-ko-sync.test.mjs
- Full runs on the final commit: Rails 7355 runs, 0 failures, 0 errors, 6 skips; bin/test-js 1317 passed, 0 failed.
- Note: a drop sent as npc_defeated records the KO itself (existing trust), so a koDrop entry drops on that alone.
- Next: S9 (opt missions in; fix the relay re-offer paths listed below first).

## Findings for the report
- Relay-knot reload audit (Sonnet, read-only): NO relay give in m03-m06 has a re-offer path after a reload; every
  `#give_item` is on the knot's first line (m03 on_victoria_ko_card, m04 on_relay_ko_card, m05 on_patricia_ko_relay,
  on_owen_ko_relay, on_owen_ko_office_card, hax_partial_naming; m06 relay_wordlist/relay_cto_badge/relay_exec_badge).
  m05 `owen_office_card_relayed` and m06 `relay_*_sent` are set BEFORE the give, which blocks a re-ask after a
  refusal. Fixes (hub re-offer choice gated on KO and item not held; set *_sent after the give or on item_picked_up)
  are left for S9, which must do them before opting in. Not edited here.
- E-GH differences: none in shape (`serverGlobal` string, `ops`, `unlocked` all accepted). Extra kinds remain
  available (npcKo, npcMet, etc.). Refusal line: NOT carried server-side or client-side. The honest refusal belongs in
  ink (PQ already gates the hub choice on the ink global, and spoken lines must be voiceable ink); the server refusal
  is met only by a tampered client or the KO race (which the retry covers), where the generic alert is right.
- koDrop also lets a KO'd NPC hand the item over through the npc branch (consistent with the drop); not in the plan text.

## Review R2 (commit 8684c3c85d)
- All R2 findings fixed except n3 (pickpocket listing wording) and the live KO-race browser proof; see
  tmp/handover/ac0/reviews/TRUST_S8_R2_RESPONSE.md in the main tree.
- Correction to the earlier line "its koDropPending drops it then": a met-gate entry drops in-session via the KO sync
  answer's `koReleased` (stored as koDropPending); otherwise after a reload.
- The client copy carries `giveRequires: true`, never the spec; the add answer's `released` carries the withheld text.
