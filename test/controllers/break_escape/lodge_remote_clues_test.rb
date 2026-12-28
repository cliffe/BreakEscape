# frozen_string_literal: true

require 'test_helper'

# EH1 lodge: the door log, the one clue reader also served by a network host (the door-control PC), can be read and its
# one pick spent by a player who holds a session on that PC and has never been in its room, and by nobody without one.
# The PC and its terminal come from the scenario. Prints ids only.
module BreakEscape
  class LodgeRemoteCluesTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    PATH = Engine.root.join('scenarios/eh_lodge/scenario.json.erb')
    SOURCE = 'lodge_door_log'.freeze

    setup do
      @player = break_escape_demo_users(:test_user)
      PlayerPreference.find_or_create_by!(player: @player) do |pref|
        pref.selected_sprite = 'female_hacker_hood_v2'
        pref.in_game_name    = 'TestAgent'
      end
    end

    def data
      @data ||= JSON.parse(ScenarioBinding.render(File.read(PATH)))
    end

    # [pc id, terminal id]: the network-host PC whose contents hold a terminal on the door log
    def remote_reader
      pairs = NetworkModel.hosts_on_all(data).select { |h| h[:kind] == 'pc' }.flat_map do |host|
        Array(host[:object]['contents']).select { |o| o.dig('minigameData', 'logSource') == SOURCE }.map { |o| [host[:id], o['id']] }
      end
      assert_equal 1, pairs.size, 'one network host serves the door log'
      pairs.first
    end

    # The rooms on the way from the start room to the foothold's room (breadth first over connections).
    def path_to(room)
      prev = { data['startRoom'] => nil }
      queue = [data['startRoom']]
      until queue.empty?
        here = queue.shift
        break if here == room

        (data.dig('rooms', here, 'connections') || {}).each_value do |there|
          Array(there).each do |next_room|
            next if prev.key?(next_room)

            prev[next_room] = here
            queue << next_room
          end
        end
      end
      path = []
      at = room
      while at
        path.unshift(at)
        at = prev[at]
      end
      path
    end

    def jack_for(pc_id)
      host = NetworkModel.hosts_on_all(data).find { |h| h[:id] == pc_id }
      NetworkModel.jacks(data).find { |j| j[:network] == host[:network] } ||
        flunk("no jack on #{pc_id}'s network")
    end

    # A dealt game standing at the foothold's room, having walked only the way there, with the drop box in hand.
    def remote_game(pc_id)
      jack = jack_for(pc_id)
      state = { 'currentRoom' => jack[:room_id], 'unlockedRooms' => path_to(jack[:room_id]),
                'encounteredNPCs' => [], 'globalVariables' => {},
                'inventory' => [NetworkModel.rogue_device_definitions(data).first[:item].deep_dup] }
      dealt = Game.new(scenario_data: data.deep_dup)
      assert dealt.deal_topic_clues!(seed: 1), 'eh_lodge is dealt'
      game = create_access_game(mission: break_escape_missions(:ceo_exfil), player: @player, scenario: dealt.scenario_data,
                                player_state: state)
      [game, jack]
    end

    # A session on the PC the way a player gets one over the network: plant the jack, scan, check, confirm a
    # weakness that grants a session, and use a technique card that fits it.
    def open_session!(game, jack, pc_id)
      assert_equal :ok, game.plant_device!(jack[:object]['id'])[:status]
      foothold = "jack_#{jack[:object]['id']}"
      host = NetworkModel.hosts_on_all(data).find { |h| h[:id] == pc_id }
      cards = NetworkModel.technique_items(data).map { |t| t[:item] }
      techniques = NetworkModel.techniques(data)
      service, weakness, card = host[:services].lazy.flat_map do |svc|
        Array(svc['weaknesses']).select { |w| w.dig('grants', 'session') }.filter_map do |w|
          c = cards.find { |item| (t = techniques[item['technique_card']]) && NetworkModel.technique_matches?(t, svc, w) }
          [svc, w, c] if c
        end
      end.first || flunk("#{pc_id}: no session weakness with a fitting card")
      game.player_state['inventory'] << card.deep_dup
      finding = NetworkModel.finding_id(pc_id, service['name'], weakness['id'])
      game.scan_network!(foothold, host[:network])
      game.scan_host!(foothold, pc_id)
      game.check_service!(foothold, pc_id, service['name'])
      assert_equal :ok, game.confirm_finding!(foothold, finding)[:status], "#{pc_id} confirm"
      assert_equal true, game.use_technique!(foothold, finding, card['id'])[:body][:success], "#{pc_id} technique"
      assert_not_nil game.send(:session_access, pc_id), "#{pc_id}: no session"
      game.save!
    end

    # The route the browser names for a log opened over the network
    def route(jack)
      { foothold: "jack_#{jack[:object]['id']}" }
    end

    def log_rows(game, reader, jack)
      get log_rows_game_url(game, object_id: reader, **route(jack))
      response.status == 200
    end

    def pick(game, reader, jack)
      post deduction_log_pick_game_url(game),
           params: { reader: reader, suspect: game.send(:deduction_suspects).first }.merge(route(jack)), as: :json
      assert_response :success, response.body
      response.parsed_body
    end

    test 'refused with no session and no visit; with the session the log opens and the pick is kept on reload' do
      pc, reader = remote_reader
      game, jack = remote_game(pc)
      room = game.login_scope_of(reader)[:room_id]
      assert_not game.send(:player_reached_room?, room), "the walk entered #{room}"
      assert_not log_rows(game, reader, jack), 'log served with no session and no visit'
      assert_equal false, pick(game, reader, jack)['found']

      game.reload
      open_session!(game, jack, pc)
      assert log_rows(game, reader, jack), 'log refused with a session'
      body = pick(game, reader, jack)
      assert_equal true, body['found'], body['reason'].to_s
      cell = body['facts'].keys.first
      assert cell, 'the pick earns a clue'

      game.reload
      assert_includes game.player_state.dig('deduction', 'earned'), cell, 'not in the saved state'
      get scenario_game_url(game)
      assert_response :success
      fresh = response.parsed_body
      assert_includes fresh.dig('deductionCase', 'earned'), cell, 'not in the fresh page load case view'
      assert fresh.dig('social', 'intelFacts').key?(cell), 'not in the fresh page load intelFacts'
    end

    test 'refused once the session has gone' do
      pc, reader = remote_reader
      game, jack = remote_game(pc)
      open_session!(game, jack, pc)
      game.player_state['sessions'] = {}
      game.save!
      assert_nil game.send(:session_access, pc)
      assert_not log_rows(game, reader, jack), 'log served after the session went'
      assert_equal false, pick(game, reader, jack)['found']
    end
  end
end
