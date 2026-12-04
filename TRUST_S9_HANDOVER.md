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

## Done in the second pass (commit b18e760392)
- Dungeon graphs regenerated for m03-m06: no change, nothing to commit.
- Routes: all 640 pass (tools/run-ink-routes.sh). m06 r2 and r4 needed {"set": has_keycard/has_text_file}; new routes
  m03 r34, m04 r30, m05 r47/r48 (each resend knot), m06 r31 (re-ask choices retire/return).
- test/controllers/break_escape/relay_give_requires_test.rb: 11 tests, all 12 relayed items on the real scenarios: 422
  before evidence (same shape as unknown item), 200 after, repeat add idempotent. rubocop clean.

## Live check (coordinator)
m05 and m06 has_keycard window: has_keycard is true while HaX still holds ANY keycard. m05: KO Owen, watch the hub: the
"Owen's copies never reached my kit" choice must vanish once badge/card/password/log all land (owen_relay_missing uses the
pickup globals, which can lag the give by a moment; a re-ask then only re-sends what is still missing). m06: after Irina
is KO'd/taken, the "I need her office badge" and "executive badge" choices both key off has_keycard: after the first badge
lands, the other choice stays on offer until its own pickup global is set; check a click there gives only that badge and
that the first choice does not reappear once its global is set. Same for the wordlist (has_text_file).

## Sonnet recheck pass (handover at ~150k tokens)

### Root cause of the m05 "password note and door log missing" (diagnosed, no code bug)
Game 16317 server log (tmp/keyless-3025.log, 10:38:36): four POST /inventory, all 200 (badge, relayed_server_password_note,
relayed_torres_office_card, relayed_door_log), inventory size 9, tasks find_server_password / obtain_torres_keycard /
find_door_log completed. Notes-type gifts go to the NOTEPAD, not the tray (npc-game-bridge.js `_receiveNote`, ~:350), so
Haiku read the tray and thought two were missing. The pickup globals were true because the pickup really happened
(item_picked_up fires only after the server confirms, inventory.js ~:981-1104). debugKO behaves like a real KO here.
Live recheck m05 game 16321: KO Owen then immediate reload: badge, password note, door log landed (verify-run.rb: 8 items);
office card deferred until torres_suspected (by design); no resend offered (correct). With torres_suspected set, the
resend choice showed, gave the office card (200); the open chat kept the choice (stale), and after reload it STILL showed
(saved ink choice list) and clicking it did nothing useful: so a stale re-offer is real. Fix = guards below.
"It's in your kit" with a refused give: engine shows its own "Could not take X" alert on refusal; not fixable in ink.

### Committed in this pass (WIP, routes not yet updated)
- Resend/relay knots guarded: "I've nothing left to send. It's all in your kit." (NEW SPOKEN LINE, one text, used in m03,
  m04, m05 x2, m06 x3) when nothing is left to send.
- Review M1: every relay/resend knot now ends in a text-free exit knot (`+ [Thanks.] #exit_conversation`): m03 relay_card_done,
  m04 relay_card_done, m05 resend_done (resend knots only; on_*_relay already had one), m06 relay_done.
- Review m1: pickup-set globals relay_card_received (m03, m04) and relay_pass_received (m05), ink VAR + scenario global +
  eventMapping appended LAST in the array holding the npc_ko mappings (m03 ~:1391, m04 ~:1549, m05 ~:1616). Hub choices
  gated `not relay_*_received`. Review n1: m03 hub choice also needs mission_phase != "act2_infiltration" (VAR added).
- Ink recompiled for the four phone files.

### TO DO (next agent)
1. Fix 5 failing routes (tools/run-ink-routes.sh, 641 routes): m03 r34 (needs mission_phase set to act1_meeting or the
   choice hides at night; add a step asserting it hides at night), m04 r34_blind_a_fixes (the KO knot now ends on a lone
   "Thanks." choice, pick it before the hub), m06 r2, r4, r31 (relay knots end on "Thanks." now). Add routes asserting the
   re-ask is NOT offered in the same call after a relay (review M1/m2).
2. `ruby tools/check_mapping_index_drift.rb main`, validate_scenario on m03-m06 (new global must be declared: done),
   rubocop on touched Ruby (none yet), relay_give_requires_test.rb (add review m2: meet(npc) then POST before KO -> 422, and
   post the full hash incl. giveRequires, n3), then `flock tmp/tests.lock bin/rails test` and `bin/test-js`.
3. Live re-run on :3025 (keyless; BE_SPRITE pinned; throttleFps(20)): m05 Patricia pass (KO Patricia in reception_lobby,
   debugKO id patricia_morgan only works in that room), m03 (KO Victoria; resend only while HaX holds card, retires after
   pickup), m04 (KO Relay; check the lone "Thanks." exit does not hide the hub, the Blind run A concern), m06 exec badge
   (seed found_architects_fund). Helper scripts were in the scratchpad (c.sh / d.sh wrappers over tools/playtest/cmd.sh).
4. Write tmp/handover/ac0/reviews/TRUST_S9_R1_RESPONSE.md (one line per finding) and append "Sonnet recheck" to S9_LIVE.md.
Server on :3025 stopped (free), session 16321 stopped; games 16320, 16321 left in the dev DB (not edited).
