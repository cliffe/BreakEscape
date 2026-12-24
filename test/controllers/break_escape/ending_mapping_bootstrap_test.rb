require 'test_helper'

module BreakEscape
  # The debrief freeze (systems/ending-check.js) needs one answer about the whole scenario: does any event mapping,
  # room NPCs' included, carry endingCheck: true? The bootstrap drops room NPCs, so the game page sends it as
  # window.breakEscapeConfig.hasEndingMapping (true, false or null for unknown) and nothing else about the
  # mappings. The scenario bootstrap stays as it was: no hasEndingMapping key, even when a scenario authors one.
  # test/fixtures/files/debrief_freeze_bootstrap.json holds the parts of these responses the JS freeze tests read
  # (test/js/timer-debrief-freeze.test.mjs); this test checks it against the real requests, so the two cannot drift.
  class EndingMappingBootstrapTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    FIXTURE = File.expand_path('../../fixtures/files/debrief_freeze_bootstrap.json', __dir__)

    CONCLUDING_AIM = [{ 'aimId' => 'wrap_up', 'title' => 'Wrap up', 'missionConclusion' => true, 'status' => 'active',
                        'tasks' => [{ 'taskId' => 'report_in', 'title' => 'Report in', 'type' => 'npc_conversation',
                                      'targetNPC' => 'lead', 'status' => 'active' }] }].freeze

    def lead(mappings)
      { 'id' => 'lead', 'displayName' => 'Lead', 'npcType' => 'person', 'storyPath' => 'x.json',
        'eventMappings' => mappings }
    end

    def scenario(mappings, objectives: CONCLUDING_AIM)
      { 'startRoom' => 'office', 'scenario_brief' => 'Made up.', 'objectives' => objectives.map(&:deep_dup),
        'rooms' => { 'office' => { 'type' => 'room_office', 'connections' => {}, 'objects' => [],
                                   'npcs' => [lead(mappings)] } } }
    end

    MARKED = [{ 'eventPattern' => 'global_variable_changed:secret_flag_name', 'conversationMode' => 'person-chat',
                'knot' => 'secret_knot_name', 'endingCheck' => true, 'disableClose' => true }].freeze
    FORCED = [{ 'eventPattern' => 'global_variable_changed:secret_flag_name', 'conversationMode' => 'person-chat',
                'knot' => 'secret_knot_name', 'disableClose' => true }].freeze
    SECRETS = %w[secret_flag_name secret_knot_name].freeze

    setup do
      @player = break_escape_demo_users(:test_user)
      PlayerPreference.find_or_create_by!(player: @player) do |pref|
        pref.selected_sprite = 'female_hacker_hood_v2'
        pref.in_game_name = 'TestAgent'
      end
    end

    def make_game(data)
      Game.create!(mission: break_escape_missions(:ceo_exfil), player: @player, scenario_data: data,
                   player_state: { 'currentRoom' => 'office', 'unlockedRooms' => ['office'], 'inventory' => [],
                                   'encounteredNPCs' => [], 'globalVariables' => {} })
    end

    # The value in the real game page's config: 'true', 'false' or 'null'
    def page_answer(game)
      get game_url(game)
      assert_response :success
      values = response.body.scan(/hasEndingMapping: (true|false|null),/).flatten
      assert_equal 1, values.size, 'one hasEndingMapping in the page config'
      values.first
    end

    def bootstrap(game)
      get scenario_game_url(game)
      assert_response :success
      response.parsed_body
    end

    # What the JS tests read of the bootstrap: the stripped rooms
    def shape(body)
      { 'rooms' => body['rooms'].transform_values { |r| r.slice('type', 'npcs') } }
    end

    def fixture
      JSON.parse(File.read(FIXTURE))
    end

    def assert_answer(key, game)
      expected = fixture['config'].fetch(key)
      assert_equal expected.nil? ? 'null' : expected.to_s, page_answer(game)
      SECRETS.each { |s| assert_not_includes response.body, s, 'nothing of the mapping is on the page' }
      body = bootstrap(game)
      assert_not body.key?('hasEndingMapping'), 'the scenario bootstrap carries no answer'
      assert_not body['rooms']['office'].key?('npcs'), 'room NPCs stay out of the bootstrap'
      assert_equal fixture['bootstrap'], shape(body)
      text = JSON.generate(body)
      (SECRETS + %w[endingCheck disableClose eventMappings]).each { |s| assert_not_includes text, s }
    end

    test 'a marked mapping on a room NPC gives true in the page config, and nothing of the mapping comes with it' do
      assert_answer('marked', make_game(scenario(MARKED.map(&:deep_dup))))
    end

    test 'an unmarked scenario with a concluding aim and a forced chat gives false' do
      assert_answer('unmarked', make_game(scenario(FORCED.map(&:deep_dup))))
    end

    test 'a concluding aim alone gives false; a forced chat alone gives false' do
      assert_equal 'false', page_answer(make_game(scenario([])))
      assert_equal 'false', page_answer(make_game(scenario(FORCED.map(&:deep_dup), objectives: [])))
    end

    test 'no concluding aim and no forced chat give null (unknown, the safe state)' do
      assert_answer('unknown', make_game(scenario([], objectives: [])))
    end

    test 'an authored hasEndingMapping never reaches the browser, in the bootstrap or the config' do
      game = make_game(scenario([], objectives: []).merge('hasEndingMapping' => false))
      assert_equal 'null', page_answer(game)
      assert_not bootstrap(game).key?('hasEndingMapping')
      game = make_game(scenario(FORCED.map(&:deep_dup)).merge('hasEndingMapping' => true))
      assert_equal 'false', page_answer(game)
      assert_not bootstrap(game).key?('hasEndingMapping')
    end

    # A scenario whose lead NPC carries `mappings` under `key` instead of an eventMappings array
    def scenario_with(key, mappings, objectives: CONCLUDING_AIM)
      data = scenario([], objectives: objectives)
      npc = data['rooms']['office']['npcs'].first
      npc.delete('eventMappings')
      npc[key] = mappings
      data
    end

    def object_form(list)
      list.to_h { |m| [m['eventPattern'], m.except('eventPattern')] }
    end

    test 'the singular eventMapping counts, as npc-manager.js reads it' do
      assert_equal 'true', page_answer(make_game(scenario_with('eventMapping', MARKED.map(&:deep_dup))))
      assert_equal 'false', page_answer(make_game(scenario_with('eventMapping', FORCED.map(&:deep_dup), objectives: [])))
      assert_equal 'true', page_answer(make_game(scenario_with('eventMapping', object_form(MARKED))))
    end

    test 'the object form of eventMappings counts; a bare knot string carries no flags' do
      assert_equal 'true', page_answer(make_game(scenario_with('eventMappings', object_form(MARKED))))
      assert_equal 'false', page_answer(make_game(scenario_with('eventMappings', object_form(FORCED), objectives: [])))
      plain = { 'global_variable_changed:secret_flag_name' => 'secret_knot_name' }
      assert_equal 'null', page_answer(make_game(scenario_with('eventMappings', plain, objectives: [])))
    end

    test 'an empty-string or zero eventMappings falls back to the singular one, as in npc-manager.js' do
      ['', 0].each do |blank|
        data = scenario_with('eventMapping', MARKED.map(&:deep_dup))
        data['rooms']['office']['npcs'].first['eventMappings'] = blank
        assert_equal 'true', page_answer(make_game(data)), blank.inspect
      end
    end

    test 'a marked mapping counts wherever its NPC lives: top level, a phone object, a second room' do
      marked = lead(MARKED.map(&:deep_dup)).merge('id' => 'caller', 'npcType' => 'phone')
      top = scenario([]).merge('npcs' => [marked])
      phone = scenario([])
      phone['rooms']['office']['objects'] = [{ 'type' => 'phone', 'name' => 'Phone', 'npcs' => [marked.deep_dup] }]
      second = scenario([])
      second['rooms']['store'] = { 'type' => 'room_office', 'connections' => {}, 'objects' => [],
                                   'npcs' => [lead(MARKED.map(&:deep_dup)).merge('id' => 'other')] }
      { top: top, phone: phone, second: second }.each do |where, data|
        assert_equal 'true', page_answer(make_game(data)), where.to_s
      end
    end

    test 'endingCheck as the string "true" is unmarked, as in the browser' do
      stringy = MARKED.map { |m| m.merge('endingCheck' => 'true') }
      assert_equal 'false', page_answer(make_game(scenario(stringy)))
    end

    test 'a singular eventMapping beside eventMappings is ignored, as the client ignores it' do
      data = scenario([], objectives: [])
      data['rooms']['office']['npcs'].first['eventMapping'] = MARKED.map(&:deep_dup)
      assert_equal 'null', page_answer(make_game(data))
    end

    test 'a game already in progress gets the answer on its next load' do
      game = make_game(scenario(MARKED.map(&:deep_dup)))
      game.update!(player_state: game.player_state.merge('globalVariables' => { 'met_lead' => true },
                                                         'unlockedRooms' => ['office']))
      assert_equal 'true', page_answer(game)
      assert_equal 'true', page_answer(game.reload)
    end
  end
end
