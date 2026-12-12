require 'test_helper'
require_relative '../../support/deduction_case_scenario'
require_relative '../../support/pq_deal_scan'

# Personal quests slice 4 (plan 4.6 and 10 row 4): what a dealt test_pq_quests game may put in an answer to the
# browser, fresh and after a hand-in. Quests reach the browser only as PUBLIC_QUEST_KEYS; steps, reward, onReveal,
# countsToGate, handInCap, cultistPool, the tide table and the per-member doom sources never do, and no
# pq_<s>_revealed global reads true before that member's own reveal.
#
# Run it unfiltered. PAYLOAD_SCAN_ONLY filters the corpus scans only, so it neither helps nor hides this test.
module BreakEscape
  class PayloadScanPqQuestsTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    PATH = Engine.root.join('scenarios/test_pq_quests/scenario.json.erb')
    VALE = 'ded_pq_vale'.freeze
    ROSS = 'ded_pq_ross'.freeze
    NKEM = 'ded_pq_nkem'.freeze
    ITEM = ->(id) { { 'id' => id, 'type' => id, 'name' => id, 'scenarioData' => { 'id' => id, 'type' => id } } }
    # Keys that never ship in any answer (the quest's server half, the tide table, the deal).
    NEVER = %w[steps onReveal reward countsToGate handInCap cultistPool tide beatCultist wrongKo lostFight
               roleSets dealt solution guiltyCount herrings hearsay wording sources].freeze

    setup do
      @player = break_escape_demo_users(:test_user)
      PlayerPreference.find_or_create_by!(player: @player) do |pref|
        pref.selected_sprite = 'female_hacker_hood_v2'
        pref.in_game_name    = 'TestAgent'
      end
    end

    def dealt_game(fixture, state = {})
      data = JSON.parse(BreakEscape::ScenarioBinding.render(File.read(PATH)))
      g = Game.new(scenario_data: data)
      g.deal_deduction_case!(seed: nil, fixture: fixture)
      base = { 'encounteredNPCs' => [VALE, ROSS, NKEM, 'ded_pq_handler'], 'inventory' => [] }.merge(state)
      DeductionCaseScenario.create(break_escape_missions(:ceo_exfil), @player, state: base, scenario: g.scenario_data)
    end

    def assert_clean(body_text, label, revealed_ok: [])
      parsed = JSON.parse(body_text)
      keys = PqDealScan.keys_in(parsed)
      assert_equal [], keys & NEVER, "#{label}: a server-only key ships"
      # The doom source ids are server config. A hand-in answer carries its own effects (a doom_add names its source),
      # which is the answer to that hand-in and public by then, so only the other routes are checked for them.
      refute_match(/(?:revealed|helped)_ded_pq/, body_text, "#{label}: a doom source id ships") unless label.include?('answer')
      quests = parsed.dig('social', 'deduction', 'quests')
      if quests.is_a?(Hash)
        quests.each_value do |q|
          assert_equal [], q.keys - DeductionCase::PUBLIC_QUEST_KEYS, "#{label}: a quest ships more than the public keys"
        end
      end
      [VALE, ROSS, NKEM].each do |m|
        next if revealed_ok.include?(m)

        walk = lambda do |node|
          case node
          when Hash
            refute_equal true, node["pq_#{m}_revealed"], "#{label}: pq_#{m}_revealed ships true"
            node.each_value { |v| walk.call(v) }
          when Array then node.each { |v| walk.call(v) }
          end
        end
        walk.call(parsed)
      end
    end

    def scan_routes(game, label, **opts)
      get scenario_game_url(game), as: :json
      assert_equal 200, response.status
      assert_clean(response.body, "#{label} GET scenario", **opts)
      get room_game_url(game, room_id: 'pq_hall'), as: :json
      assert_equal 200, response.status
      assert_clean(response.body, "#{label} GET room", **opts)
      put sync_state_game_url(game), params: { clientTs: 1, globalVariables: { 'pq_probe' => true } }, as: :json
      assert_includes [200, 409], response.status
      assert_clean(response.body, "#{label} PUT sync_state", **opts)
    end

    %w[A B C].each do |fixture|
      test "test_pq_quests fixture #{fixture}: fresh state ships no quest or deal secret" do
        scan_routes(dealt_game(fixture), "fresh #{fixture}")
      end
    end

    test 'test_pq_quests: refusals and an innocent hand-in ship no secret, whichever fixture was dealt' do
      %w[A B C].each do |fixture|
        game = dealt_game(fixture)
        post deduction_quest_game_url(game), params: { suspect: VALE }, as: :json
        assert_equal 422, response.status
        assert_clean(response.body, "refusal #{fixture}")
        scan_routes(game, "after refusal #{fixture}")
      end
      # Ross is innocent under fixture A: his hand-in lands, and Vale's role still does not ship.
      ready = { 'globalVariables' => { 'pq_ross_talked' => true }, 'inventory' => [ITEM.call('pq_ross_key'), ITEM.call('pq_stick')] }
      game = dealt_game('A', ready)
      post deduction_quest_game_url(game), params: { suspect: ROSS }, as: :json
      assert_equal 200, response.status
      assert_clean(response.body, 'innocent hand-in answer')
      scan_routes(game, 'opened after an innocent hand-in')
    end

    test 'test_pq_quests: only the handed-in cultist reads revealed, and only after the hand-in' do
      ready = { 'signedInPcs' => ['pq_laptop'], 'unlockedObjects' => ['pq_case'], 'inventory' => [ITEM.call('pq_slides')] }
      game = dealt_game('A', ready)
      post deduction_quest_game_url(game), params: { suspect: VALE }, as: :json
      assert_equal 200, response.status
      assert_clean(response.body, 'cultist hand-in answer', revealed_ok: [VALE])
      scan_routes(game, 'opened after the cultist hand-in', revealed_ok: [VALE])
      globals = game.reload.player_state['globalVariables']
      assert_equal true, globals["pq_#{VALE}_revealed"]
      assert_nil globals["pq_#{ROSS}_revealed"]
    end

    # Slice 5 (plan 4.6): the accuse, settle and go-below answers before any outcome.
    test 'test_pq_quests: accuse, settle refusals and go below ship no role before the outcome, whichever fixture was dealt' do
      %w[A B C].each do |fixture|
        game = dealt_game(fixture)
        [VALE, ROSS, NKEM].each do |m|
          post deduction_settle_game_url(game), params: { suspect: m }, as: :json
          assert_equal 422, response.status
          assert_clean(response.body, "settle refusal #{fixture} #{m}")
          post deduction_accuse_game_url(game), params: { suspect: m }, as: :json
          assert_equal 200, response.status
          assert_equal({ 'ok' => true }, response.parsed_body, "accuse answer #{fixture} #{m}")
          assert_clean(response.body, "accuse answer #{fixture} #{m}")
          post deduction_settle_game_url(game), params: { suspect: m }, as: :json
          assert_equal 422, response.status
          assert_clean(response.body, "open settle refusal #{fixture} #{m}")
        end
        post deduction_go_below_game_url(game), params: {}, as: :json
        assert_equal 422, response.status
        assert_clean(response.body, "go below refusal #{fixture}")
        scan_routes(game, "after accusations #{fixture}")
      end
    end

    test 'test_pq_quests: a settled innocent ships no cultist role; the beaten cultist reads revealed only for himself' do
      game = dealt_game('A')
      [ROSS, VALE].each do |m|
        post deduction_accuse_game_url(game), params: { suspect: m }, as: :json
        st = game.reload.player_state
        st['npcHostility'] = (st['npcHostility'] || {}).merge(m => { 'ko' => true })
        st['deduction']['accusations'][m]['at'] -= 10_000
        game.save!
        post deduction_settle_game_url(game), params: { suspect: m }, as: :json
        assert_equal 200, response.status
        assert_clean(response.body, "settle answer #{m}", revealed_ok: m == VALE ? [VALE] : [])
      end
      scan_routes(game, 'after both settles', revealed_ok: [VALE])
    end
  end
end
