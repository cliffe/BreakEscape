# Server trust S9 handover (branch be0/trust-s9)

Spec: planning_notes/security/SERVER_TRUST_FIX_PLAN.md "### S9". Builds on TRUST_S8_HANDOVER.md.

## Done (committed, UNTESTED: only ink compile and validate_scenario run, 0 errors on all four)
- giveRequires added on the holder's itemsHeld entry: m03 agent_0x99 relayed_executive_keycard npcKo victoria_sterling;
  m04 agent_0x99 relayed_workshop_keycard npcKo operative_relay; m05 agent_0x99_handler: server_badge, password_note,
  door_log, torres_office_card npcKo owen_gallagher, contractor_pass npcKo patricia_morgan; m06 agent_0x99_handler:
  cto_badge, executive_badge, password_dictionary npcMet irina_volkova.
- m05 give paths audited: on_owen_ko_relay (npc_ko mapping), hax_partial_naming (owen_ko global, set only by
  globalVarOnKO), on_owen_ko_office_card (owen_ko mapping), and the new resend knot all follow Owen's KO. No stop needed.
- Re-offer approach: ink `has_<type>` vars (engine syncItemsToInk sets true while HaX still holds an item of that type).
  m03 hub choice + knot resend_ko_card (victoria_ko, not victoria_card_cloned, has_keycard); m04 hub choice + knot
  resend_relay_card (operative_relay_defeated, has_keycard); m05 hub choices + knots resend_patricia_pass (has_id_badge)
  and resend_owen_relay (function owen_relay_missing, uses pickup-set globals server_badge_obtained,
  server_password_obtained, office_card_obtained, door_log_held); m06: the relay_*_sent latches (set before the give)
  removed, hub choices now gated on has_keycard / has_text_file plus the existing pickup-set globals.
- Compiled JSON regenerated for the four phone ink files only.

## New spoken lines (HaX, may need TTS later; not generated)
m03/m04: "Sending the copy again. Check your kit."
m05: "Sending the contractor pass again. Check your kit."; "Sending what's missing. Check your kit."; "Owen's badge copy.";
"The server-room password."; "The spare for Torres' office."; "The night badge log."
m06: none. Changed hub choice text (player lines, not voiced): m03/m04/m05 re-ask choices.

## Open
1. Dungeon graphs: run scripts/generate_dungeon_graph.rb for the four missions, commit only those that change.
2. Route tests: scripts/ink_runtime_check/m03..m06_routes via tools/run-ink-routes.sh (maxRun 9); m05/m06 route files may
   reference the removed relay_*_sent vars (grep scripts/ink_runtime_check/m06_routes first).
3. Tests: per item a request test (hostile add before KO refused, after KO claim added), modelled on
   test/controllers/break_escape/npc_give_requires_test.rb, loading the real scenarios; plus a JS/validator check that the
   resend knots exist. Check validator output for giveRequires warnings (last run was killed by a restart, grep not seen).
4. bin/rubocop on touched Ruby; full `flock tmp/tests.lock bin/rails test` and `bin/test-js` on the final commit.
5. Caveat to verify live: has_keycard in m05/m06 is true while either keycard is still held, so a re-ask choice may show
   for a moment after the other card lands (gives only warn "doesn't have").
