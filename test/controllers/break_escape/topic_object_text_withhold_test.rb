require 'test_helper'
require_relative '../../lib/break_escape/topic_clues_test'

# Joined server review, major 1: an objectTexts object's dealt words reach the page only once its cell is earned, or
# when the entry is inSight, the object is open and its room reached (never through a preview). Otherwise every answer
# carries the author's own words, and the claim that earns the cell sends the dealt ones. Through the real routes; no
# dealt value is printed or put in a failure message.
module BreakEscape
  class TopicObjectTextWithholdTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    LOCATIONS = %w[key_place loc_a loc_b loc_c loc_d loc_e].freeze
    COAT_CELL = 'tc_s1_location_0' # inSight, open, in the start room
    BAG_CELL = 'tc_s2_location_0'  # out of sight, locked
    RAIL_CELL = 'tc_s3_location_0' # inSight, open, in a room not reached
    TIN_CELL = 'tc_s4_location_0'  # out of sight, inside a locked box
    WORDS = { 'coat' => 'A coat tag', 'bag' => 'A ticket stub', 'rail' => 'A rail card', 'tin' => 'A tin label' }.freeze
    AUTHORED = { 'coat' => 'Coats hang here.', 'bag' => 'A bag.', 'rail' => 'A rail.', 'tin' => 'A tin.' }.freeze

    setup do
      @player = break_escape_demo_users(:test_user)
      PlayerPreference.find_or_create_by!(player: @player) do |pref|
        pref.selected_sprite = 'female_hacker_hood_v2'
        pref.in_game_name    = 'TestAgent'
      end
    end

    def texts(prefix)
      LOCATIONS.to_h { |c| [c, "#{prefix}: #{c.tr('_', ' ')}."] }
    end

    def scenario
      s = TopicCluesTest.config.deep_dup
      facts = s['social']['intelFacts']
      [COAT_CELL, BAG_CELL, RAIL_CELL, TIN_CELL].each { |c| facts[c]['deduction']['routes'] = [] }
      s['social']['deduction']['topicClues']['objectTexts'] = {
        'coat' => { 'cell' => COAT_CELL, 'field' => 'observations', 'place' => 'The coat rail', 'inSight' => true,
                    'texts' => texts(WORDS['coat']) },
        'bag' => { 'cell' => BAG_CELL, 'place' => 'The bag', 'texts' => texts(WORDS['bag']) },
        'rail' => { 'cell' => RAIL_CELL, 'place' => 'The rail', 'inSight' => true, 'texts' => texts(WORDS['rail']) },
        'tin' => { 'cell' => TIN_CELL, 'place' => 'The tin', 'texts' => texts(WORDS['tin']) }
      }
      s['social']['deduction']['verdicts'] = { 'allowed' => %w[final] }
      s['logSources']['door_log']['title'] = 'Door log'
      s['startRoom'] = 'lobby'
      s['roomPreload'] = true
      s['rooms'] = {
        'lobby' => { 'type' => 'room_office', 'connections' => { 'north' => 'hall' },
                     'objects' => [{ 'id' => 'door_reader', 'type' => 'ops_log_terminal', 'name' => 'Door log',
                                     'minigameData' => { 'logSource' => 'door_log' } },
                                   { 'id' => 'coat', 'type' => 'notes', 'name' => 'Coat', 'text' => 'A coat.',
                                     'observations' => AUTHORED['coat'] },
                                   { 'id' => 'bag', 'type' => 'notes', 'name' => 'Bag', 'text' => AUTHORED['bag'],
                                     'readable' => true, 'locked' => true, 'lockType' => 'pin', 'requires' => '1234' },
                                   { 'id' => 'box', 'type' => 'safe', 'name' => 'Box', 'locked' => true, 'lockType' => 'pin',
                                     'requires' => '4321',
                                     'contents' => [{ 'id' => 'tin', 'type' => 'notes', 'name' => 'Tin', 'takeable' => true,
                                                      'readable' => true, 'text' => AUTHORED['tin'] }] }],
                     'npcs' => %w[s1 s2].map { |n| { 'id' => n, 'displayName' => n.upcase, 'npcType' => 'person' } } },
        'hall' => { 'type' => 'room_office', 'connections' => { 'south' => 'lobby' },
                    'objects' => [{ 'id' => 'rail', 'type' => 'notes', 'name' => 'Rail', 'readable' => true,
                                    'text' => AUTHORED['rail'] }] }
      }
      s
    end

    def make_game
      ps = { 'currentRoom' => 'lobby', 'unlockedRooms' => ['lobby'], 'unlockedObjects' => [], 'inventory' => [],
             'encounteredNPCs' => %w[s1 s2], 'globalVariables' => {}, 'notes' => [], 'health' => 100,
             'objectivesState' => { 'tasks' => {}, 'aims' => {} } }
      game = Game.create!(mission: break_escape_missions(:ceo_exfil), player: @player, scenario_data: scenario,
                          player_state: ps)
      game.deal_topic_clues!(seed: 7)
      game.player_state['deduction'] = { 'v' => 1, 'earned' => [] }
      game.save!
      assert TopicClues.dealt(game.scenario_data), 'dealt'
      game
    end

    def claim(game, body)
      post deduction_fact_game_url(game), params: body, as: :json
      assert_response :success
      response.parsed_body
    end

    def room_objects(game, room_id, **params)
      get room_game_url(game, room_id: room_id, **params)
      assert_response :success
      Array(response.parsed_body.dig('room', 'objects')).index_by { |o| o['id'] }
    end

    def dealt_words?(id, text)
      text.is_a?(String) && text.start_with?(WORDS[id])
    end

    # Nothing in the body says which dealt clue any withheld object holds
    def refute_leaks(body, ids, where)
      ids.each { |id| refute body.include?(WORDS[id]), "#{where}: #{id}'s dealt words must not ship" }
    end

    test 'room payload: a locked out-of-sight object keeps the author words until its claim, which sends the dealt ones' do
      game = make_game
      objs = room_objects(game, 'lobby')
      refute_leaks(response.body, %w[bag tin rail], 'room')
      assert objs['bag']['text'] == AUTHORED['bag'], 'the shut bag reads as authored'
      assert dealt_words?('coat', objs['coat']['observations']), 'an inSight open object in a reached room shows its clue'
      assert_equal 'A coat.', objs['coat']['text'], 'the other field is untouched'
      assert objs.values.none? { |o| o.key?('clueEarned') }, 'nothing earned yet, nothing marked: hidden or not'

      post unlock_game_url(game), params: { targetType: 'object', targetId: 'bag', attempt: '1234', method: 'pin' }, as: :json
      assert_response :success
      refute_leaks(response.body, %w[bag tin rail], 'unlock answer')
      objs = room_objects(game, 'lobby')
      assert objs['bag']['text'] == AUTHORED['bag'], 'open but out of sight: still the author words before the claim'

      answer = claim(game, { via: 'object', id: 'bag', n: 0 })
      assert_equal true, answer['granted']
      assert_equal %w[field id text], answer['objectText'].keys.sort
      assert_equal 'bag', answer['objectText']['id']
      assert_equal 'text', answer['objectText']['field']
      assert dealt_words?('bag', answer['objectText']['text']), 'the claim sends the dealt words'
      stored = DeductionRoutes.find_object(game.reload.scenario_data, 'bag')['text']
      assert answer['objectText']['text'] == stored, 'the very words dealt'

      objs = room_objects(game, 'lobby')
      assert objs['bag']['text'] == stored, 'once earned, the room shows them'
      assert_equal true, objs['bag']['clueEarned'], 'and says so, for a reader with no wait'
      refute objs['rail']&.key?('clueEarned')
      refute_leaks(response.body, %w[tin rail], 'room after the bag')
    end

    test 'a shut objectTexts object gives no text to a crafted claim, and the answer shape is the same for every object' do
      game = make_game
      shut = claim(game, { via: 'object', id: 'bag', n: 0 })
      assert_equal false, shut['granted']
      refute shut.key?('objectText'), 'a refused claim sends nothing'

      coat = claim(game, { via: 'object', id: 'coat', n: 0 })
      assert_equal true, coat['granted']
      assert_equal %w[field id text], coat['objectText'].keys.sort, 'an inSight object answers in the same shape'
      assert_equal 'observations', coat['objectText']['field']
      again = claim(game, { via: 'object', id: 'coat', n: 0 })
      assert_equal coat['objectText'], again['objectText'], 'a replay sends the same words'
    end

    test 'a room not reached: neither its preview nor the bootstrap carries an inSight object clue' do
      game = make_game
      objs = room_objects(game, 'hall', preview: '1')
      assert_equal true, response.parsed_body['preview'], 'served as a preview'
      refute_leaks(response.body, %w[rail bag tin], 'preview')
      assert objs['rail']['text'] == AUTHORED['rail'], 'the rail reads as authored'

      get scenario_game_url(game)
      assert_response :success
      refute_leaks(response.body, %w[rail bag tin], 'bootstrap')

      game.reload.player_state['unlockedRooms'] = %w[lobby hall]
      game.save!
      objs = room_objects(game, 'hall')
      assert dealt_words?('rail', objs['rail']['text']), 'reached, the inSight rail shows its clue'
    end

    test 'container contents and a carried copy keep the author words until the cell is earned' do
      game = make_game
      post unlock_game_url(game), params: { targetType: 'object', targetId: 'box', attempt: '4321', method: 'pin' }, as: :json
      assert_response :success
      refute_leaks(response.body, %w[tin bag rail], 'box unlock answer')
      get "/break_escape/games/#{game.id}/container/box", as: :json
      assert_response :success
      refute_leaks(response.body, %w[tin bag rail], 'container answer')

      # A copy stored with the dealt words (as a game from before the fix may hold) is filtered on the way out
      game.reload
      tin = DeductionRoutes.find_object(game.scenario_data, 'tin').deep_dup
      game.player_state['inventory'] = [tin]
      game.save!
      get scenario_game_url(game)
      assert_response :success
      refute_leaks(response.body, %w[tin bag rail], 'bootstrap inventory')
      carried = Array(response.parsed_body['playerInventory']).find { |i| i['id'] == 'tin' }
      assert carried && carried['text'] == AUTHORED['tin'], 'the carried tin reads as authored'

      answer = claim(game, { via: 'object', id: 'tin', n: 0 })
      assert_equal true, answer['granted']
      assert dealt_words?('tin', answer['objectText']['text']), 'its claim sends the words'
      get scenario_game_url(game)
      carried = Array(response.parsed_body['playerInventory']).find { |i| i['id'] == 'tin' }
      assert dealt_words?('tin', carried['text']), 'earned, the carried copy shows them'
    end
  end
end
