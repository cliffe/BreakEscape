require 'test_helper'

module BreakEscape
  # The debrief freeze (systems/ending-check.js) needs one answer about the whole scenario: does any event mapping,
  # room NPCs' included, carry endingCheck: true? The bootstrap drops room NPCs, so the server sends it as the
  # boolean hasEndingMapping, and nothing else about the mappings. Where no debrief route other than a marked ending
  # could apply (no concluding aim, no disableClose mapping) it is left out, so the bootstrap stays byte-identical.
  # test/fixtures/files/debrief_freeze_bootstrap.json holds the parts of these responses the JS freeze tests read
  # (test/js/timer-debrief-freeze.test.mjs); this test checks it against the real request, so the two cannot drift.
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

    setup do
      @player = break_escape_demo_users(:test_user)
      PlayerPreference.find_or_create_by!(player: @player) do |pref|
        pref.selected_sprite = 'female_hacker_hood_v2'
        pref.in_game_name = 'TestAgent'
      end
    end

    def bootstrap(data)
      game = Game.create!(mission: break_escape_missions(:ceo_exfil), player: @player, scenario_data: data,
                          player_state: { 'currentRoom' => 'office', 'unlockedRooms' => ['office'], 'inventory' => [],
                                          'encounteredNPCs' => [] })
      get scenario_game_url(game)
      assert_response :success
      response.parsed_body
    end

    # What the JS tests read: the answer (or its absence) and the stripped rooms
    def shape(body)
      { 'rooms' => body['rooms'].transform_values { |r| r.slice('type', 'npcs') } }
        .merge(body.key?('hasEndingMapping') ? { 'hasEndingMapping' => body['hasEndingMapping'] } : {})
    end

    def fixture
      JSON.parse(File.read(FIXTURE))
    end

    test 'a marked mapping on a room NPC gives true, and nothing of the mapping comes with it' do
      body = bootstrap(scenario(MARKED.map(&:deep_dup)))
      assert_equal true, body['hasEndingMapping']
      assert_not body['rooms']['office'].key?('npcs'), 'room NPCs stay out of the bootstrap'
      text = JSON.generate(body)
      %w[secret_flag_name secret_knot_name endingCheck disableClose eventMappings].each { |s| assert_not_includes text, s }
      assert_equal fixture['marked'], shape(body)
    end

    test 'a concluding aim and a forced chat with no marked mapping give an explicit false' do
      body = bootstrap(scenario(FORCED.map(&:deep_dup)))
      assert_equal false, body['hasEndingMapping']
      assert_not_includes JSON.generate(body), 'secret_flag_name'
      assert_equal fixture['unmarked'], shape(body)
    end

    test 'a concluding aim alone gives false; a forced chat alone gives false' do
      assert_equal false, bootstrap(scenario([]))['hasEndingMapping']
      assert_equal false, bootstrap(scenario(FORCED.map(&:deep_dup), objectives: []))['hasEndingMapping']
    end

    test 'no concluding aim and no forced chat leave the field out (unknown, the safe state)' do
      body = bootstrap(scenario([], objectives: []))
      assert_not body.key?('hasEndingMapping')
      assert_equal fixture['unknown'], shape(body)
    end

    test 'an authored hasEndingMapping never reaches the browser unchecked' do
      data = scenario([], objectives: []).merge('hasEndingMapping' => false)
      assert_not bootstrap(data).key?('hasEndingMapping')
      data = scenario(FORCED.map(&:deep_dup)).merge('hasEndingMapping' => true)
      assert_equal false, bootstrap(data)['hasEndingMapping']
    end
  end
end
