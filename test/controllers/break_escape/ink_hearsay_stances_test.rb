require 'test_helper'

module BreakEscape
  # Hearsay deal R1 (MAJOR fix, HEARSAY_DEAL.md Session 4): a dealt hearsay card's stance is an ink VAR of its source
  # NPC's story, sent with GET /ink only once that NPC is met (`hearsayStances`, VAR name => true for a mark stance), and
  # `hearsayPending` before then. Only cards whose #grant_fact tag is in that NPC's own story; never a truth, a debrief
  # line or another NPC's stance. Stances come from the stored deal.
  class InkHearsayStancesTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    SCENARIO_PATH = File.expand_path('../../../scenarios/eh_lodge/scenario.json.erb', __dir__)
    START = 'lodge_foyer'.freeze

    def build_game(state = {}, fixture: 'A', seed: 1, strip_says_global: false)
      data = JSON.parse(ScenarioBinding.render(File.read(SCENARIO_PATH)))
      game = Game.new(
        mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user), scenario_data: data,
        player_state: { 'currentRoom' => START, 'unlockedRooms' => [START], 'inventory' => [] }.merge(state)
      )
      game.deal_deduction_case!(seed: seed, fixture: fixture)
      # A game dealt before cards carried saysGlobal (no old-game support: it simply gets no stances)
      game.scenario_data.dig('social', 'deduction', 'roleSets', 'hearsay').each { |c| c.delete('saysGlobal') } if strip_says_global
      game.prepare_scenario_data!
      game.save!
      game
    end

    def records(game)
      NpcRecords.scenario_npc_records(game.scenario_data).select { |n| n['storyPath'].present? }
    end

    # { npc id => [card ids whose grant tag is in that NPC's own story] }, NPCs with at least one card
    def sources(game)
      cards = game.scenario_data.dig('social', 'deduction', 'roleSets', 'hearsay').map { |c| c['id'] }
      records(game).each_with_object({}) do |npc, out|
        own = cards.select { |id| game.send(:npc_says_fact?, npc, id) }
        out[npc['id']] = own if own.any?
      end
    end

    def dealt_cards(game)
      DeductionDealer.render_hearsay(game.scenario_data, game.scenario_data.dig('social', 'deduction', 'roleSets', 'dealt'))
    end

    def in_start_room?(game, npc_id)
      game.send(:npc_scenario_room_ids, npc_id).include?(START)
    end

    def ink(game, npc_id)
      get ink_game_url(game), params: { npc: npc_id }
      assert_response :success
      JSON.parse(response.body)
    end

    test 'every dealt card has exactly one source NPC whose story holds its grant tag' do
      game = build_game
      by_card = sources(game).flat_map { |npc, ids| ids.map { |id| [id, npc] } }.group_by(&:first)
      assert_equal 10, by_card.size
      by_card.each { |id, pairs| assert_equal 1, pairs.size, "#{id} is told by #{pairs.map(&:last).inspect}" }
    end

    test 'an unmet NPC in an unopened room gets hearsayPending and no stance' do
      game = build_game
      npc_id = sources(game).keys.find { |id| !in_start_room?(game, id) }
      assert npc_id, 'a source NPC outside the start room'
      body = ink(game, npc_id)
      assert_equal true, body['hearsayPending']
      refute body.key?('hearsayStances')
      refute_includes Game.find(game.id).player_state['encounteredNPCs'].to_a, npc_id, 'the preview fetch meets nobody'
    end

    test 'a met NPC gets its own stances only, as the stored deal says them, and nothing else about the cards' do
      game = build_game
      src = sources(game)
      cards = dealt_cards(game)
      game.player_state['encounteredNPCs'] = records(game).map { |n| n['id'] }
      game.save!
      src.each do |npc_id, own|
        body = ink(game, npc_id)
        refute body.key?('hearsayPending'), npc_id
        want = own.to_h { |id| [cards[id]['saysGlobal'], cards[id]['says'] == 'mark'] }
        assert_equal want, body['hearsayStances'], "#{npc_id}: only its own cards' stances"
        body['hearsayStances'].each_value { |v| assert_includes [true, false], v }
        others = cards.except(*own).values.map { |c| c['saysGlobal'] }
        assert_empty body['hearsayStances'].keys & others, "#{npc_id}: no other NPC's stance"
      end
    end

    test 'the talk GET that meets a start-room NPC answers with that NPC stances (Gwen and the foyer)' do
      game = build_game
      npc_id = sources(game).keys.find { |id| in_start_room?(game, id) }
      assert npc_id, 'a source NPC in the start room'
      body = ink(game, npc_id)
      assert_includes Game.find(game.id).player_state['encounteredNPCs'].to_a, npc_id
      assert body['hearsayStances'].is_a?(Hash) && body['hearsayStances'].any?
      refute body.key?('hearsayPending')
    end

    test 'the second deal of the same card can say the other side (stances are the deal, not the ink)' do
      seen = Hash.new { |h, k| h[k] = Set.new }
      (1..6).each do |sd|
        game = build_game(fixture: nil, seed: sd)
        dealt_cards(game).each_value { |c| seen[c['saysGlobal']] << c['says'] }
      end
      assert(seen.values.any? { |s| s.size == 2 }, 'some card is dealt mark in one deal and clean in another')
    end

    test 'an NPC with no dealt card, and a game whose cards carry no saysGlobal, get neither field' do
      game = build_game
      src = sources(game)
      game.player_state['encounteredNPCs'] = records(game).map { |n| n['id'] }
      game.save!
      plain = records(game).map { |n| n['id'] }.find { |id| !src.key?(id) }
      if plain
        body = ink(game, plain)
        refute body.key?('hearsayStances')
        refute body.key?('hearsayPending')
      end
      old = build_game({ 'encounteredNPCs' => records(game).map { |n| n['id'] } }, strip_says_global: true)
      src.each_key do |npc_id|
        body = ink(old, npc_id)
        refute body.key?('hearsayStances'), "#{npc_id}: an old game gets no stances"
        refute body.key?('hearsayPending'), "#{npc_id}: and is not pending"
      end
    end

    test 'another scenario with hearsay but no saysGlobal is unchanged' do
      data = JSON.parse(File.read(Engine.root.join('scenarios/test_pq_deal/scenario.json.erb')))
      game = Game.new(mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user), scenario_data: data)
      game.deal_deduction_case!(seed: 1)
      NpcRecords.scenario_npc_records(game.scenario_data).each { |n| assert_nil game.hearsay_stances_for(n), n['id'] }
      assert_empty game.hearsay_stance_var_names
    end
  end
end
