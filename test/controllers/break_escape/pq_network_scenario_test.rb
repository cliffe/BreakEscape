require 'test_helper'
require_relative '../../support/network_model_scenario'

module BreakEscape
  # Personal quests slice 2 (PERSONAL_QUESTS_PLAN.md 1.3, 6, 9.1): the real
  # scenarios/test_pq_network/scenario.json.erb driven through the routes. Covers the
  # logsRead record (POST log_read), the nine step-evidence reads, and the hall jack that
  # lets a scan reach the door controller. Every assertion reads a re-read game.
  class PqNetworkScenarioTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers
    include NetworkRequests

    SCENARIO_PATH = File.expand_path('../../../scenarios/test_pq_network/scenario.json.erb', __dir__)
    DROP_BOX = NetworkModelScenario::DROP_BOX
    OPEN = %w[foyer hall office library bar].freeze

    def scenario
      JSON.parse(ScenarioBinding.render(File.read(SCENARIO_PATH)))
    end

    def build(player_state = {}, scenario: self.scenario)
      @game = create_access_game(
        mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user), scenario: scenario,
        player_state: { 'currentRoom' => 'hall', 'unlockedRooms' => OPEN.dup,
                        'encounteredNPCs' => %w[quayle siobhan facilities ria member],
                        'inventory' => [DROP_BOX.dup] }.merge(player_state)
      )
    end

    def fresh
      Game.find(@game.id)
    end

    def read_source(object_id, **extra)
      post game_path('log_read'), params: { object_id: object_id }.merge(extra), as: :json
      [response.status, response.parsed_body]
    end

    def rows_for(object_id, **extra)
      get game_path('log_rows'), params: { object_id: object_id }.merge(extra), as: :json
      [response.status, response.parsed_body]
    end

    def scan(foothold, **target)
      post game_path('network/scan'), params: { foothold: foothold }.merge(target), as: :json
      response.parsed_body
    end

    def plant_hall
      plant('hall_port')
      assert_response :success, response.body
    end

    # ---- the scenario itself ----

    test 'the scenario declares its log sources, networks and the hall jack, and opens with an empty logsRead' do
      build
      data = fresh.scenario_data
      assert_equal %w[door_controller forum_signins oduya_mail_relay], data['logSources'].keys.sort
      assert_equal %w[guest_wifi members_lan office_lan], data['networks'].keys.sort
      assert_equal [], fresh.logs_read
      assert_includes data['startItemsInInventory'].map { |i| i['id'] }, 'kit_dropbox'
    end

    # ---- the hall jack ----

    test 'a drop box on the hall jack lets a scan reach the door controller; a sign-in alone reaches nothing' do
      build
      get game_path('network'), as: :json
      refute_includes response.body, 'Lodge office LAN'
      refute_includes response.body, 'Door controller'
      sign_in('doorctl01', 'admin', 'admin')
      refute_equal true, response.parsed_body['success'], 'a remote sign-in needs a foothold'
      assert_equal [], fresh.signed_in_pcs
      plant_hall
      body = network_view('hall_port')
      assert_includes body['footholds'].map { |f| f['id'] }, 'hall_port'
      swept = scan('hall_port', network_id: 'office_lan')
      assert_response :success, response.body
      assert_includes swept.to_json, 'Door controller'
    end

    test 'the door controller reader is refused without the jack and signed-in session, then served with both' do
      build
      assert_equal [404, { 'success' => false, 'reason' => 'not_found' }], rows_for('door_log')
      plant_hall
      assert_equal 404, rows_for('door_log', foothold: 'hall_port').first, 'a foothold alone does not open the reader'
      sign_in('doorctl01', 'admin', 'admin', foothold: 'hall_port')
      assert_response :success, response.body
      assert_includes fresh.signed_in_pcs, 'doorctl01'
      status, body = rows_for('door_log', foothold: 'hall_port')
      assert_equal 200, status, body.inspect
      assert body['rows'].is_a?(Array) || body.key?('rows')
    end

    # ---- logsRead ----

    test 'log_read records the source of a reached reader once and a repeat saves nothing' do
      build('unlockedRooms' => OPEN.dup)
      plant_hall
      sign_in('doorctl01', 'admin', 'admin', foothold: 'hall_port')
      status, body = read_source('door_log', foothold: 'hall_port')
      assert_equal [200, true], [status, body['success']], body.inspect
      assert_equal ['door_controller'], fresh.logs_read
      before = fresh.updated_at
      read_source('door_log', foothold: 'hall_port')
      assert_equal ['door_controller'], fresh.logs_read
      assert_equal before, fresh.updated_at, 'a second log_read for the same source saves nothing'
    end

    test 'a refused reader writes nothing and answers as log_rows does' do
      build
      cases = [
        ['door_log', {}],                 # not reached: no foothold, no session
        ['forum_pc', {}],                 # an object that is not a reader
        ['invented_reader', {}],          # an id that exists nowhere
        ['', {}]
      ]
      cases.each do |id, extra|
        rows = rows_for(id, **extra)
        read = read_source(id, **extra)
        assert_equal rows, read.then { |s, b| [s, b.reject { |k, _| k == 'rows' }] }.then { |s, b| [s, b] }, "same refusal for #{id.inspect}" if rows.first != 200
        assert_equal [], fresh.logs_read, "#{id.inspect} wrote nothing"
      end
    end

    test 'GET log_rows writes nothing to logsRead' do
      build
      plant_hall
      sign_in('doorctl01', 'admin', 'admin', foothold: 'hall_port')
      assert_equal 200, rows_for('door_log', foothold: 'hall_port').first
      assert_equal [], fresh.logs_read
    end

    test 'logsRead is capped at the declared sources' do
      build
      game = fresh
      declared = OpsLog.sources_for(game.scenario_data).map(&:first)
      declared.each { |id| assert_equal :added, game.record_log_read!(id) }
      assert_equal declared.sort, game.logs_read
      assert_nil game.record_log_read!('invented_source')
      assert_nil game.record_log_read!('x' * 300)
      assert_equal declared.length, fresh.logs_read.length
      assert_equal :known, game.record_log_read!(declared.first)
    end

    test 'logsRead is server-only: never in the bootstrap, a sync body or an answer' do
      build
      fresh.record_log_read!('door_controller')
      get game_path('bootstrap'), as: :json
      refute_includes response.body, 'logsRead'
      put game_path('sync_state'), params: { logsRead: %w[forum_signins] }, as: :json
      assert_equal ['door_controller'], fresh.logs_read, 'a client body cannot write it'
    end

    # ---- the nine evidence kinds ----

    test 'signed_in: true after a real sign-in, false before' do
      build
      refute fresh.quest_evidence_met?('signed_in', 'doorctl01')
      plant_hall
      sign_in('doorctl01', 'admin', 'admin', foothold: 'hall_port')
      assert fresh.quest_evidence_met?('signed_in', 'doorctl01')
      refute fresh.quest_evidence_met?('signed_in', 'lectern_laptop')
    end

    test 'helpdesk_reset: true after a verified desk reset for the NPC' do
      build
      refute fresh.quest_evidence_met?('helpdesk_reset', 'quayle')
      post game_path('helpdesk/request'), params: { desk_id: 'lodge_desk', username: 'quayle', what: 'password',
                                                  answers: { staff_no: '40733', manager: 'Ms Hart' } }, as: :json
      assert_equal true, response.parsed_body['success'], response.body
      assert fresh.quest_evidence_met?('helpdesk_reset', 'quayle')
      refute fresh.quest_evidence_met?('helpdesk_reset', 'siobhan')
    end

    test 'helpdesk_reset: wrong answers record nothing' do
      build
      post game_path('helpdesk/request'), params: { desk_id: 'lodge_desk', username: 'quayle', what: 'password',
                                                  answers: { staff_no: '1', manager: 'Nobody' } }, as: :json
      refute fresh.quest_evidence_met?('helpdesk_reset', 'quayle')
    end

    test 'the reset password signs in at the lectern laptop' do
      build
      post game_path('helpdesk/request'), params: { desk_id: 'lodge_desk', username: 'quayle', what: 'password',
                                                  answers: { staff_no: '40733', manager: 'Ms Hart' } }, as: :json
      sign_in('lectern_laptop', 'quayle', 'Heron-Lantern-5521')
      assert_includes fresh.signed_in_pcs, 'lectern_laptop'
    end

    test 'held: true for an inventory item, false for a client-forged one' do
      build
      assert fresh.quest_evidence_met?('held', 'kit_dropbox')
      refute fresh.quest_evidence_met?('held', 'wrona_tablet')
    end

    test 'unlocked, cracked, capture, talked, log_read and feed_fact read their own records' do
      build
      game = fresh
      %w[unlocked cracked capture talked log_read feed_fact].each { |k| refute game.quest_evidence_met?(k, 'x'), k }
      game.player_state['unlockedObjects'] = %w[wrona_case]
      game.player_state['crackedAccounts'] = %w[portaladmin]
      game.player_state['plantedItems'] = [{ 'item' => 'keylogger', 'on' => 'av_dock' }]
      game.player_state['feedRevealed'] = %w[siobhan_build]
      game.player_state['globalVariables'] = (game.player_state['globalVariables'] || {}).merge('met_quayle' => true)
      game.save!
      game = fresh
      assert game.quest_evidence_met?('unlocked', 'wrona_case')
      assert game.quest_evidence_met?('cracked', 'portaladmin')
      assert game.quest_evidence_met?('capture', 'av_dock')
      assert game.quest_evidence_met?('talked', 'met_quayle')
      assert game.quest_evidence_met?('feed_fact', 'siobhan_build')
      game.record_log_read!('forum_signins')
      assert game.quest_evidence_met?('log_read', 'forum_signins')
      refute game.quest_evidence_met?('log_read', 'door_controller')
      refute game.quest_evidence_met?('unknown_kind', 'x')
    end
  end
end
