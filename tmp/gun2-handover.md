# Gun slice 2 handover (server shot route), context limit

Brief: M/tmp/handover/eh1/laptopkey/briefs/GUN2-SERVER-BUILD.md (M = main BreakEscape tree). Extra from orchestrator:
a reload refilled browser rounds 5 -> 6, so test that the page's bootstrap (GET scenario, savedGlobalVariables)
carries the spent count. Another builder owns tools/gun_anchors.py and its output: stage by explicit path only.

## Done (committed, rubocop clean on 8 files; NO tests written or run yet)
- config/routes.rb: post 'deduction/shot'. games_controller.rb: deduction_shot (set_game + with_game_lock lists);
  404 head when the model answers :not_found.
- deduction_accusation.rb: open_deduction_accusation! extracted from do_deduction_accuse! (same behaviour, shared by
  the shot); do_deduction_shot!, deduction_shot_config, seed_shot_rounds!, refusal/target/revolver helpers.
  Order: shotId format (bad_target) -> repeat (stored answer) -> busy (case record closed) -> revolver held
  (bad_target) -> rounds 0 (empty) -> target (defeated/unknown bad_target; finale member not in finale.standing
  finale_calm; non-member must be authored_fighter?) -> spend -> accusations (before finale; members & suspects,
  plus a member target) -> noise apply_doom_source!(server: true) before finale -> shots [[id, left]] last 8 -> save.
  Answer { ok: true, rounds: n } with NO server writes added; refusals 422 { ok: false, reason }.
- game.rb initialize_player_state: seed_shot_rounds! (both Start overs go through clear_run_state!).
- deduction_case.rb: rounds global in deduction_global_names_in; 'shot' in PUBLIC_KEYS (client reads bossFraction).
- doom.rb: noiseSource joins doom_server_only_sources_in. Validator mirrors: validate_social/deduction.rb
  server_owned_names, validate_social/doom.rb adds(f) (ded: true).
- scripts/scenario-schema.json: socialDeduction.shot. test_body_search: shot config (bs_rounds), doom source shot
  (+4, repeat 6), globalVariables bs_rounds 6.

## Open
1. Write test/controllers/break_escape/deduction_shot_test.rb (pattern: deduction_body_search_lock_test.rb, fixture
   A = ded_pq_vale cultist, B = ded_pq_ross cultist; use test_body_search, it starts with the revolver). Cover all of
   brief "Tests" + bootstrap carries spent count. Byte-compare: shoot ded_pq_vale in fixture A vs B under travel_to
   (accusation 'at' is Time.now). Threads test: self.use_transactional_tests = false, delete games in teardown.
2. Run: tools/heavy-slot.sh --mem-need 3 bin/rails test <new file> test/models/break_escape/deduction_case_test.rb
   test/controllers/break_escape/deduction_body_search_*_test.rb test/unit/server_evidence_drift_test.rb plus the
   Start over / new case tests (grep test/ for reset_with_new_case by file name list, no recursive grep).
3. Check deduction_case_test's schema-key guard passes with 'shot' in PUBLIC_KEYS.
4. Open question for slice 3: answer carries no doom view, so the doom bar may not show the +4 until a later
   tick/reload. Either add server writes (role-blind) or have the client refresh.
