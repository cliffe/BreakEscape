# frozen_string_literal: true

require 'test_helper'

# EH1 lodge: every clue whose evidence can be read over the network reaches the casebook from a player who holds a
# session on that PC and has never been in its room, and from nobody without one. The rows come from the scenario:
# a deduction route whose source object (an object route's id, a trigger's objectId/itemId, or an object that writes
# the global a trigger waits on) sits on a sign-in PC that is a network host. A new remote PC or route is covered
# without editing this file. Prints ids only.
module BreakEscape
  class LodgeRemoteCluesTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    PATH = Engine.root.join('scenarios/eh_lodge/scenario.json.erb')
    DOOR_ROWS = [%w[lodge_menon_w t_lodge_02], %w[lodge_oduya_w t_lodge_03]].freeze

    # Rows the network session deliberately does not open, by [cell, route id], with the reason. Each one is still
    # checked: its route room must lie on the only way from the start room to the foothold, so a player holding the
    # session has always been there.
    LOCAL_ONLY = {
      %w[lodge_oduya_m t_lodge_pq_oduya_m] =>
        'The same mail-relay log is in the foyer (lodge_relay_log) and on the forum PC; the route room is the foyer, ' \
        'which every player passes to reach the hall jack, and DL30 lets remotePc name only a PC in the route room.'
    }.freeze

    setup do
      @player = break_escape_demo_users(:test_user)
      PlayerPreference.find_or_create_by!(player: @player) do |pref|
        pref.selected_sprite = 'female_hacker_hood_v2'
        pref.in_game_name    = 'TestAgent'
      end
    end

    def self.data
      @data ||= JSON.parse(ScenarioBinding.render(File.read(PATH))).freeze
    end

    def data
      self.class.data
    end

    # The objects that write a global in their own actions (a log's flagActions, a completion list), by global name.
    def self.global_writers(data)
      out = Hash.new { |h, k| h[k] = [] }
      AccessIdentities.room_objects(data).each do |entry|
        DeductionRoutes.each_own_hash(entry[:object]) do |h|
          out[h['key']] << entry[:object]['id'] if h['type'] == 'set_global' && h['key'].is_a?(String)
        end
      end
      out
    end

    # Object id => the network-host sign-in PC it sits on (the PC itself included).
    def self.remote_pc_of(data)
      out = {}
      walk = lambda do |list, pc_id|
        Array(list).each do |obj|
          next unless obj.is_a?(Hash)

          out[obj['id']] = pc_id if obj['id'].is_a?(String)
          walk.call(obj['contents'], pc_id)
        end
      end
      NetworkModel.hosts_on_all(data).select { |h| h[:kind] == 'pc' }.each do |host|
        out[host[:id]] = host[:id]
        walk.call(host[:object]['contents'], host[:id])
      end
      out
    end

    # [{ cell:, route:, pc:, global: }] for every cell route whose evidence sits on a network host.
    def self.rows(data)
      writers = global_writers(data)
      on_pc = remote_pc_of(data)
      triggers = DeductionRoutes.list(data['triggers'])
      DeductionRoutes.intel_facts(data).flat_map do |cell, entry|
        routes = entry.is_a?(Hash) && entry['deduction'].is_a?(Hash) ? Array(entry['deduction']['routes']) : []
        routes.filter_map do |route|
          next unless route.is_a?(Hash)

          sources = [route['id']]
          global = nil
          if route['via'] == 'trigger' && (trigger = triggers.find { |t| t['id'] == route['id'] })
            where = trigger['where'].is_a?(Hash) ? trigger['where'] : {}
            sources += where.values_at('objectId', 'itemId').grep(String)
            global = trigger['on'].to_s[/\Aglobal_variable_changed:(.+)\z/, 1]
            sources += writers[global] if global
          end
          pcs = sources.filter_map { |id| on_pc[id] }.uniq
          { cell: cell, route: route, pc: pcs.first, global: global } if pcs.any?
        end
      end
    end

    def rows
      self.class.rows(data)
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

    # A game standing at the foothold's room, having walked only the way there, with the drop box in hand.
    def remote_game(pc_id)
      jack = jack_for(pc_id)
      state = { 'currentRoom' => jack[:room_id], 'unlockedRooms' => path_to(jack[:room_id]),
                'encounteredNPCs' => [], 'globalVariables' => {},
                'inventory' => [NetworkModel.rogue_device_definitions(data).first[:item].deep_dup] }
      game = create_access_game(mission: break_escape_missions(:ceo_exfil), player: @player, scenario: data,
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

    # The evidence read: the flag the log sets (a client-written global, as the browser's sync stores it).
    def read_evidence!(game, row)
      return unless row[:global]

      trigger = DeductionRoutes.list(data['triggers']).find { |t| t['id'] == row[:route]['id'] }
      value = trigger.dig('where', 'value')
      game.player_state['globalVariables'][row[:global]] = value.nil? ? true : value
      game.save!
    end

    def claim(game, row)
      post deduction_fact_game_url(game), params: { fact: row[:cell], via: row[:route]['via'], id: row[:route]['id'] },
                                          as: :json
      assert_response :success
      response.parsed_body['granted'] == true
    end

    def key(row)
      [row[:cell], row[:route]['id']]
    end

    test 'the remote rows come from the scenario, are not empty and hold both door clues' do
      found = rows.map { |r| key(r) }
      assert_not_empty found
      DOOR_ROWS.each { |k| assert_includes found, k }
      assert_empty LOCAL_ONLY.keys - found, 'an exception names a row that is no longer remote'
      found.each { |k| puts "remote row: #{k.join(' ')}" } if ENV['VERBOSE']
    end

    test 'every remote row has a way in: remotePc names its PC, unless it is a named exception' do
      rows.each do |row|
        next if LOCAL_ONLY.key?(key(row))

        assert_equal row[:pc], row[:route]['remotePc'], "#{key(row).join(' ')}: no remotePc for #{row[:pc]}"
      end
    end

    test 'each remote row: refused with no session and no visit, granted with the session, and kept on reload' do
      rows.reject { |row| LOCAL_ONLY.key?(key(row)) }.each do |row|
        game, = remote_game(row[:pc])
        room = DeductionRoutes.room_of(data, row[:route])
        assert_not game.send(:player_reached_room?, room), "#{key(row).join(' ')}: the walk entered #{room}"
        read_evidence!(game, row)
        assert_not claim(game, row), "#{key(row).join(' ')}: granted with no session and no visit"

        game.reload
        open_session!(game, jack_for(row[:pc]), row[:pc])
        assert claim(game, row), "#{key(row).join(' ')}: refused with a session"

        game.reload
        assert_includes game.player_state.dig('deduction', 'earned'), row[:cell], 'not in the saved state'
        get scenario_game_url(game)
        assert_response :success
        body = response.parsed_body
        assert_includes body.dig('deductionCase', 'earned'), row[:cell], 'not in the fresh page load case view'
        assert body.dig('social', 'intelFacts').key?(row[:cell]), 'not in the fresh page load intelFacts'
      end
    end

    test 'each remote row: refused once the session has gone' do
      rows.reject { |row| LOCAL_ONLY.key?(key(row)) }.each do |row|
        game, jack = remote_game(row[:pc])
        open_session!(game, jack, row[:pc])
        read_evidence!(game, row)
        game.player_state['sessions'] = {}
        game.save!
        assert_nil game.send(:session_access, row[:pc])
        assert_not claim(game, row), "#{key(row).join(' ')}: granted after the session went"
      end
    end

    test 'each local-only row: its route room is on the way to the foothold, and a visit there earns it' do
      rows.select { |row| LOCAL_ONLY.key?(key(row)) }.each do |row|
        game, jack = remote_game(row[:pc])
        room = DeductionRoutes.room_of(data, row[:route])
        assert_includes path_to(jack[:room_id]), room, "#{key(row).join(' ')}: #{room} is not on the way in"
        read_evidence!(game, row)
        assert claim(game, row), "#{key(row).join(' ')}: refused after the visit"
      end
    end
  end
end
