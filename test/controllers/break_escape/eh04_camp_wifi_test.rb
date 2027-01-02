require 'test_helper'

module BreakEscape
  # R'lyeh's camp Wi-Fi ashore: any role joins "Island Camp" in the square, sweeps, reads the station's share and takes
  # the survey plot; the mast logger is the Hacker's extra. Nothing of either is served before it is earned.
  class Eh04CampWifiTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    PATH = BreakEscape::Engine.root.join('scenarios/eh04_rlyeh/scenario.json.erb')
    SECRETS = ['survey_plot_MBELL.txt', 'log_0311.txt', 'Third night of the hum', 'Sent by the laptop, not by hand'].freeze

    setup do
      @data = JSON.parse(ScenarioBinding.render(File.read(PATH)))
      @game = Game.create!(mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user),
                           scenario_data: @data.deep_dup)
      assert_equal :ok, @game.choose_player_role!('examiner')[:status]
      @game.reload.deal_topic_clues!(seed: 1)
      @game.save!
      state = @game.reload.player_state.deep_dup
      state['unlockedRooms'] = @data['rooms'].keys
      state['currentRoom'] = 'square'
      @game.update!(player_state: state)
    end

    def body
      response.parsed_body
    end

    def facts
      @game.reload.earned_fact_ids.to_a
    end

    def assert_not_served(where)
      SECRETS.each { |text| refute_includes response.body, text, "#{where} serves #{text}" }
    end

    # The container route has no name.
    def open_share
      get "#{game_url(@game)}/container/station_share"
    end

    def join
      post network_join_game_url(@game), params: { ap_id: 'camp_ap' }, as: :json
      assert_response :success, response.body
    end

    def sweep
      post network_scan_game_url(@game), params: { foothold: 'wifi_camp_wifi', network_id: 'camp_wifi' }, as: :json
      assert_response :success, response.body
    end

    test 'the station share is earned by joining and sweeping, and the plot marks Bell' do
      get scenario_game_url(@game)
      assert_response :success
      assert_not_served 'the bootstrap'
      get room_game_url(@game, room_id: 'square')
      assert_response :success
      assert_not_served 'the square'
      open_share
      assert_response :not_found

      join
      get network_game_url(@game)
      assert_response :success
      assert_not_served 'the view before a sweep'
      refute_includes response.body, 'STATION'

      sweep
      get network_game_url(@game)
      assert_includes response.body, 'STATION'
      open_share
      assert_response :success
      plot = body['contents'].find { |item| item['id'] == 'station_survey_plot' }
      assert plot, response.body
      refute_includes facts, 'r_bell_mark'
      post inventory_game_url(@game), params: { action_type: 'add', item: plot, source_resource_id: 'station_share' },
                                      as: :json
      assert_response :success, response.body
      assert_includes facts, 'r_bell_mark'
    end

    test 'the mast logger opens over the camp Wi-Fi and nothing leads on from it' do
      get scenario_game_url(@game)
      refute_includes response.body, 'Relayed from the supply ship'
      get room_game_url(@game, room_id: 'square')
      refute_includes response.body, 'Relayed from the supply ship'
      refute_includes response.body, 'Island Camp, clients last night'
      assert_nil @data['networkLinks']

      join
      sweep
      route = { foothold: 'wifi_camp_wifi' }
      post network_scan_game_url(@game), params: route.merge(host_id: 'mast_logger'), as: :json
      assert_response :success, response.body
      post network_check_game_url(@game), params: route.merge(host_id: 'mast_logger', service: 'admin'), as: :json
      assert_response :success, response.body
      finding = 'mast_logger.admin.maker_login'
      post network_confirm_game_url(@game), params: route.merge(finding_id: finding), as: :json
      assert_response :success, response.body
      post network_technique_game_url(@game), params: route.merge(finding_id: finding, item_id: 'card_default_logins'),
                                              as: :json
      assert_response :success, response.body

      get "#{game_url(@game)}/container/mast_logger", params: route
      assert_response :success, response.body
      clients = body['contents'].find { |item| item['id'] == 'logger_clients' }
      assert clients, response.body
      assert_includes response.body, 'Relayed from the supply ship'
      post inventory_game_url(@game), params: { action_type: 'add', item: clients, source_pc_id: 'mast_logger' }.merge(route),
                                      as: :json
      assert_response :success, response.body
      assert_includes facts, 'r_ito_mark'
    end
  end
end
