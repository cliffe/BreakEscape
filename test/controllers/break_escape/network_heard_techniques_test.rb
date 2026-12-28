require 'test_helper'
require_relative '../../support/network_ops_scenario'

module BreakEscape
  # GET /network?heard=a,b: the names of techniques the player has heard of, and nothing else.
  class NetworkHeardTechniquesTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers
    include NetworkOpsRequests

    def setup
      build_ops_game({}, NetworkOpsScenario.techniques_scenario)
    end

    def heard(query)
      get "#{game_path('network')}?#{query}"
      assert_response :success, "#{query[0, 60]}: #{response.body[0, 200]}"
      response.body
    end

    test 'known ids add their name and class and nothing else' do
      plain = heard('')
      body = JSON.parse(heard('heard=unheld_flaw,no_such_id'))
      assert_equal({ 'unheld_flaw' => { 'name' => 'Unheld flaw', 'worksOn' => { 'class' => 'weak_auth' } } },
                   body.delete('heardTechniques'))
      assert_equal JSON.parse(plain), body
    end

    test 'without a known id the reply is byte for byte as without heard' do
      plain = heard('')
      ['heard=', 'heard=no_such_id', 'heard[]=unheld_flaw', 'heard[unheld_flaw]=1', 'heard[a][b]=c',
       'heard=%3Cscript%3E', "heard=#{(1..5000).map { |i| "x#{i}" }.join(',')}", 'other=unheld_flaw'].each do |query|
        assert_equal plain, heard(query), query[0, 60]
      end
    end

    test 'a game with no network and no cards still gets its names' do
      data = NetworkOpsScenario.techniques_scenario.slice('startRoom', 'rooms', 'globalVariables', 'techniques')
      data['rooms'] = { 'lobby' => { 'type' => 'room_office', 'objects' => [] } }
      data['startRoom'] = 'lobby'
      build_ops_game({}, data)
      assert_equal({ 'footholds' => [] }, JSON.parse(heard('')))
      assert_equal ['footholds', 'heardTechniques'], JSON.parse(heard('heard=unheld_flaw')).keys
    end

    test "another player's game is refused" do
      @game.update_columns(player_id: @game.player_id + 1)
      get game_path('network')
      refused = [response.status, response.body]
      assert_not_equal 200, response.status
      get "#{game_path('network')}?heard=unheld_flaw"
      assert_equal refused, [response.status, response.body]
      refute_includes response.body, 'Unheld'
    end
  end
end
