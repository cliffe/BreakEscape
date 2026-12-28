require 'test_helper'
require_relative '../../lib/break_escape/topic_clues_test'

# Clue engine held list (ENGINE_HELD_CHANGES.md), through the real routes: a crafted request cannot claim a clue from a
# locked object until it is open (H2), or act on a case whose deal failed (H3). No dealt value is printed or put in a
# failure message.
module BreakEscape
  class TopicHeldChangesTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    LOCATIONS = %w[key_place loc_a loc_b loc_c loc_d loc_e].freeze
    BAG_CELL = 'tc_s2_location_0'
    SAFE_CELL = 'tc_s3_location_0'
    TIN_CELL = 'tc_s4_location_0'

    setup do
      @player = break_escape_demo_users(:test_user)
      PlayerPreference.find_or_create_by!(player: @player) do |pref|
        pref.selected_sprite = 'female_hacker_hood_v2'
        pref.in_game_name    = 'TestAgent'
      end
    end

    def scenario
      s = TopicCluesTest.config.deep_dup
      facts = s['social']['intelFacts']
      facts[BAG_CELL]['deduction']['routes'] = []
      facts[TIN_CELL]['deduction']['routes'] = []
      # a plain route object, locked, with no objectTexts entry: its answer is not changed by H2
      facts[SAFE_CELL]['deduction']['routes'] = [{ 'via' => 'object', 'id' => 'safe', 'place' => 'The safe' }]
      # H4: s2 can also say it, so it can be told first and found later
      facts[SAFE_CELL]['deduction']['routes'] << { 'via' => 'npc', 'id' => 's2' }
      s['social']['deduction']['topicClues']['objectTexts'] = {
        'bag' => { 'cell' => BAG_CELL, 'place' => 'The bag',
                   'texts' => LOCATIONS.to_h { |c| [c, "A ticket stub: #{c.tr('_', ' ')}."] } },
        'tin' => { 'cell' => TIN_CELL, 'place' => 'The tin',
                   'texts' => LOCATIONS.to_h { |c| [c, "A label: #{c.tr('_', ' ')}."] } }
      }
      s['social']['deduction']['verdicts'] = { 'allowed' => %w[final] }
      s['logSources']['door_log']['title'] = 'Door log'
      s['startRoom'] = 'lobby'
      s['rooms'] = {
        'lobby' => { 'type' => 'room_office', 'connections' => {},
                     'objects' => [{ 'id' => 'door_reader', 'type' => 'ops_log_terminal', 'name' => 'Door log',
                                     'minigameData' => { 'logSource' => 'door_log' } },
                                   { 'id' => 'bag', 'type' => 'notes', 'name' => 'Bag', 'text' => 'A bag.',
                                     'locked' => true, 'lockType' => 'pin', 'requires' => '1234' },
                                   { 'id' => 'tin', 'type' => 'notes', 'name' => 'Tin', 'text' => 'A tin.', 'locked' => true,
                                     'lockType' => 'pin', 'requires' => '5678',
                                     'secondStep' => { 'kind' => 'push', 'owner' => 's1' } },
                                   { 'id' => 'safe', 'type' => 'notes', 'name' => 'Safe', 'text' => 'A safe.',
                                     'locked' => true }],
                     'npcs' => %w[s1 s2].map { |n| { 'id' => n, 'displayName' => n.upcase, 'npcType' => 'person' } } }
      }
      s
    end

    def make_game(deal: true)
      ps = { 'currentRoom' => 'lobby', 'unlockedRooms' => ['lobby'], 'unlockedObjects' => [], 'inventory' => [],
             'encounteredNPCs' => %w[s1 s2], 'globalVariables' => {}, 'notes' => [], 'health' => 100,
             'objectivesState' => { 'tasks' => {}, 'aims' => {} } }
      game = Game.create!(mission: break_escape_missions(:ceo_exfil), player: @player, scenario_data: scenario,
                          player_state: ps)
      game.deal_topic_clues!(seed: 7) if deal
      game.player_state['deduction'] = { 'v' => 1, 'earned' => [] }
      game.save!
      game
    end

    def claim(game, body)
      post deduction_fact_game_url(game), params: body, as: :json
      assert_response :success
      response.parsed_body
    end

    def earned(game)
      Array(game.reload.player_state.dig('deduction', 'earned'))
    end

    # ------------------------------------------------------------------ H2

    test 'H2: a locked objectTexts bag gives nothing to a crafted claim until it is open' do
      game = make_game
      assert TopicClues.dealt(game.scenario_data), 'dealt'

      shut = claim(game, { via: 'object', id: 'bag', fact: BAG_CELL })
      assert_equal false, shut['granted'], 'the shut bag grants nothing'
      refute_includes earned(game), BAG_CELL
      by_n = claim(game, { via: 'object', id: 'bag', n: 0 })
      assert_equal false, by_n['granted'], 'nor by its route index'
      refute_includes earned(game), BAG_CELL

      post unlock_game_url(game), params: { targetType: 'object', targetId: 'bag', attempt: '1234', method: 'pin' }, as: :json
      assert_response :success
      open = claim(game, { via: 'object', id: 'bag', n: 0 })
      assert_equal true, open['granted'], 'opened, the bag gives its clue'
      assert_includes earned(game), BAG_CELL
      assert_equal({ 'how' => 'found', 'place' => 'The bag' }, game.deduction_origin(BAG_CELL))
    end

    test 'H2: a step-gated objectTexts object gives nothing until its second step has opened it' do
      game = make_game
      body = { via: 'object', id: 'tin', n: 0 }
      assert_equal false, claim(game, body)['granted'], 'the gated tin grants nothing'
      refute_includes earned(game), TIN_CELL

      game.reload.lock_steps_map['object:tin'] = { 'passed' => true }
      game.record_step_open!(game.resolve_unlock_target('tin')[:object])
      assert_equal true, claim(game, body)['granted'], 'opened, it gives its clue'
      assert_includes earned(game), TIN_CELL
    end

    test 'H2: a locked route object with no objectTexts entry keeps its answer' do
      game = make_game
      reply = claim(game, { via: 'object', id: 'safe', fact: SAFE_CELL })
      assert_equal true, reply['granted'], 'a plain route object is not gated by H2'
      assert_includes earned(game), SAFE_CELL
    end

    # ------------------------------------------------------------------ H3

    def undealt_game
      game = make_game(deal: false)
      assert TopicClues.on?(game.scenario_data), 'a topic case'
      assert_nil TopicClues.dealt(game.scenario_data), 'whose deal never happened'
      game
    end

    test 'H3: an undealt topic case takes no verdict, close or retry, and writes nothing' do
      game = undealt_game
      before = game.reload.player_state.deep_dup
      [[deduction_verdict_game_url(game), { suspect: 's1', value: 'guilty', kind: 'final' }],
       [deduction_close_game_url(game), {}],
       [deduction_retry_game_url(game), { choice: 'retry' }]].each do |url, body|
        post url, params: body, as: :json
        assert_response :conflict, url
        assert_equal 'not_dealt', response.parsed_body['error'], url
      end
      assert_equal before, game.reload.player_state, 'nothing written'
      # Finish stays open (it refuses for its own reasons), so a player can still leave a broken game
      post deduction_finish_game_url(game), as: :json
      refute_equal 'not_dealt', response.parsed_body['error'], 'finish is not shut by H3'
    end

    test 'H3: a dealt case still takes a verdict' do
      game = make_game
      post deduction_verdict_game_url(game), params: { suspect: 's1', value: 'guilty', kind: 'final' }, as: :json
      assert_response :success
      assert_equal true, response.parsed_body['recorded'], response.parsed_body['reason'].to_s
    end

    # ------------------------------------------------------------------ H4

    test 'H4: a clue told first, then claimed along its own object route, reads as found and is saved' do
      game = make_game
      assert_equal true, claim(game, { via: 'npc', id: 's2', fact: SAFE_CELL })['granted'], 'told by s2'
      assert_equal 'talk', game.reload.deduction_origin(SAFE_CELL)['how']
      assert_equal true, claim(game, { via: 'object', id: 'safe', fact: SAFE_CELL })['granted'], 'then found'
      assert_equal({ 'how' => 'found', 'place' => 'The safe' }, Game.find(game.id).deduction_origin(SAFE_CELL))
    end

    test 'H4: a crafted claim along an object that is not the clue\'s route leaves the told record alone' do
      game = make_game
      game.player_state['unlockedObjects'] << 'bag'
      game.save!
      claim(game, { via: 'npc', id: 's2', fact: SAFE_CELL })
      reply = claim(game, { via: 'object', id: 'bag', fact: SAFE_CELL })
      assert_equal true, reply['granted'], 'a held clue replays its entry'
      assert_equal 'talk', Game.find(game.id).deduction_origin(SAFE_CELL)['how'], 'the origin stays talk'
    end

    test 'H4: a told clue the door log shows reads as a hack once the log is read, and is saved' do
      game = make_game
      # a location log is a pick reader (RULES_V63_SPEC.md section 1) and earns nothing on a read: an all-five reader here
      reader = game.scenario_data['social']['deduction']['topicClues']['readers']['door_log']
      reader['topic'] = 'belongings'
      reader['words'] = game.scenario_data['social']['deduction']['clues'].select { |_, c| c['slot'] == 'belongings' }
                            .keys.to_h { |c| [c, 'Seen'] }
      game.save!
      cell = TopicClues.reader_earns(game.scenario_data, 'door_log').first
      assert cell, 'the door log shows a clue'
      game.earn_cells!([cell], fade_check: false, origin: { 'how' => 'talk', 'from' => 's1', 'channel' => 'person' })
      game.save!
      post log_read_game_url(game), params: { object_id: 'door_reader' }, as: :json
      assert_response :success
      assert_equal({ 'how' => 'hack', 'place' => 'The door log' }, Game.find(game.id).deduction_origin(cell))
    end

    test 'H4b: a told location stays a told one when the location log is read (only a pick earns there)' do
      game = make_game
      cell = 'tc_s1_location_0'
      game.earn_cells!([cell], fade_check: false, origin: { 'how' => 'talk', 'from' => 's2', 'channel' => 'person' })
      game.save!
      post log_read_game_url(game), params: { object_id: 'door_reader' }, as: :json
      assert_response :success
      assert_equal 'talk', Game.find(game.id).deduction_origin(cell)['how']
    end
  end
end
