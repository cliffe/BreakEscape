# frozen_string_literal: true

require 'test_helper'

# Live fault 5 (LIVEFIX1_BRIEF.md): the door log in test_topic_clues opened with "NO ROWS" while reading it earned
# its five location cells. The dealer appended one row per suspect to seedRows, but the reader's row template had no
# "result", and Game#ops_log_seed_rows drops a seed row without a result its event allows. The unit tests built
# readers from the README example (which has the result), so none ran the scenario's own template through GET
# /log_rows. This test renders the real scenario, deals it, and reads both logs through the real route.
module BreakEscape
  class TopicReaderRowsTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    PATH = Engine.root.join('scenarios/test_topic_clues/scenario.json.erb')
    SUSPECTS = %w[ash bram cole dara eve].freeze

    setup do
      @player = break_escape_demo_users(:test_user)
      PlayerPreference.find_or_create_by!(player: @player) do |pref|
        pref.selected_sprite = 'female_hacker_hood_v2'
        pref.in_game_name    = 'TestAgent'
      end
    end

    def make_game(seed)
      data = JSON.parse(ScenarioBinding.render(File.read(PATH)))
      game = Game.new(mission: break_escape_missions(:ceo_exfil), player: @player, scenario_data: data,
                      player_state: { 'currentRoom' => 'tc_office', 'unlockedRooms' => %w[tc_office tc_lounge],
                                      'unlockedObjects' => [], 'inventory' => [], 'globalVariables' => {} })
      assert game.deal_topic_clues!(seed: seed), 'the case deals'
      game.prepare_scenario_data!
      game.save!
      game
    end

    def rows(game, object_id)
      get "/break_escape/games/#{game.id}/log_rows", params: { object_id: object_id }, as: :json
      assert_response :success, response.body
      response.parsed_body['rows']
    end

    def reader_config(game, id)
      game.scenario_data.dig('social', 'deduction', 'topicClues', 'readers', id)
    end

    def pick(game, suspect)
      post deduction_log_pick_game_url(game), params: { reader: 'tc_door_terminal', suspect: suspect }, as: :json
      assert_response :success, response.body
      response.parsed_body
    end

    # Nothing of any door log row but `open`'s (nil: none) is in the raw body: no time, door words, place words, clue id
    # or cell id. Two people can share a place, so the picked person's own strings are allowed.
    def assert_door_sealed(game, raw, open: nil, where: '')
      tc = game.scenario_data.dig('social', 'deduction', 'topicClues')
      reader = reader_config(game, 'door_log')
      secrets = SUSPECTS.to_h do |s|
        clue = tc.dig('dealt', 'tiles', s, 'location', reader['index'])
        entry = tc.dig('clues', clue)
        [s, ["Mon #{reader.dig('rowVars', s, 'time')}", reader['words'][clue] || reader['notSeen'], entry['x'], entry['text'],
             clue, TopicClues.cell_id(s, 'location', reader['index'])].compact]
      end
      shown = open ? secrets[open] : []
      (SUSPECTS - [open]).each do |s|
        (secrets[s] - shown).each { |w| refute_includes raw, w, "#{where}: #{s}'s row leaked (#{w})" }
      end
      every_word = reader['words'].values.compact + [reader['notSeen']]
      (every_word - shown).each { |w| refute_includes raw, w, "#{where}: door words leaked (#{w})" }
    end

    def assert_stills_show_all(game, seed)
      stills_obj = AccessIdentities.room_objects(game.scenario_data).map { |e| e[:object] }
                                   .find { |o| o['type'] == 'ops_log_terminal' && o.dig('minigameData', 'logSource') == 'camera_stills' }
      return unless stills_obj && game.room_unlocked?(AccessIdentities.room_objects(game.scenario_data).find { |e| e[:object].equal?(stills_obj) }[:room_id])

      reader = reader_config(game, 'camera_stills')
      stills = rows(game, stills_obj['id'])
      assert_equal 5, stills.size, "seed #{seed}: camera stills #{stills.inspect}"
      shown = reader['words'].values.compact + [reader['notSeen']]
      stills.each { |r| assert_includes shown, r['note'], "seed #{seed}: every still carries its words" }
    end

    test 'the door log shows nobody until a pick, then that person only; the camera stills show one row per suspect' do
      [3, 11, 42].each_with_index do |seed, n|
        game = make_game(seed)
        door = rows(game, 'tc_door_terminal')
        assert_equal 5, door.size, "seed #{seed}: door log rows #{door.inspect}"
        assert door.all? { |r| r['sealed'] == true && r.keys.sort == %w[id name sealed suspect] }, "seed #{seed}: #{door.inspect}"
        assert_door_sealed(game, response.body, where: "seed #{seed} before the pick")
        # every suspect's row is there, so the log's length gives nothing away; the rows name the people
        assert_equal SUSPECTS, door.map { |r| r['suspect'] }
        refute door.any? { |r| r['name'].blank? || r['name'] == '-' }, door.inspect
        assert_stills_show_all(game, seed)

        who = SUSPECTS[n]
        reply = pick(game, who)
        assert reply['found'], reply.inspect
        assert_door_sealed(game, response.body, open: who, where: "seed #{seed} log_pick")

        door = rows(game, 'tc_door_terminal')
        assert_door_sealed(game, response.body, open: who, where: "seed #{seed} after the pick")
        reader = reader_config(game, 'door_log')
        opened, sealed = door.partition { |r| r['opened'] }
        assert_equal [who], opened.map { |r| r['suspect'] }
        assert_includes reader['words'].values.compact + [reader['notSeen']], opened.first['note'], "seed #{seed}: the row carries its words"
        assert_match(/\AMon \d\d:\d\d\z/, opened.first['at'])
        assert_equal "Mon #{reader.dig('rowVars', who, 'time')}", opened.first['at']
        assert opened.first['found'].present?, "seed #{seed}: the place in words"
        assert_equal SUSPECTS - [who], sealed.map { |r| r['suspect'] }
        assert sealed.all? { |r| r['sealed'] == true && (r.keys - ['known']).sort == %w[id name sealed suspect] }, sealed.inspect
        assert_stills_show_all(game, seed)
      end
    end

    test 'the door log earns only the picked cell; the camera stills earn only cells whose rows show words' do
      game = make_game(5)
      door = rows(game, 'tc_door_terminal')
      assert door.none? { |r| r.key?('note') }, door.inspect
      assert_empty TopicClues.reader_earns(game.scenario_data, 'door_log')

      pick(game, 'cole')
      picked = game.reload.player_state.dig('deduction', 'logPicks', 'door_log')
      assert_equal 'cole', picked
      cell = TopicClues.cell_id('cole', 'location', reader_config(game, 'door_log')['index'])
      assert_equal [cell], TopicClues.reader_earns(game.scenario_data, 'door_log', picked: picked)
      assert_equal ['cole'], rows(game, 'tc_door_terminal').select { |r| r.key?('note') }.map { |r| r['suspect'] }

      stills = reader_config(game, 'camera_stills')
      shown = SUSPECTS.count do |s|
        clue = game.scenario_data.dig('social', 'deduction', 'topicClues', 'dealt', 'tiles', s, stills['topic'], stills['index'])
        stills['words'][clue].is_a?(String)
      end
      assert_equal shown, TopicClues.reader_earns(game.scenario_data, 'camera_stills').size
    end
  end
end
