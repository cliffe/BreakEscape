require 'test_helper'
require_relative '../../support/deduction_case_scenario'

# A handed-over relic is refused when asked for a second time (handed_in_item_test.rb), and trying changes nothing:
# no second hand-in, nobody else takes it, the same tide and ending.
module BreakEscape
  class LodgeRelicRetakeTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    PATH = Engine.root.join('scenarios/eh_lodge/scenario.json.erb')

    setup do
      @player = break_escape_demo_users(:test_user)
      PlayerPreference.find_or_create_by!(player: @player) do |pref|
        pref.selected_sprite = 'female_hacker_hood_v2'
        pref.in_game_name    = 'TestAgent'
      end
    end

    # [room id, holding object or nil, the item] for an item id
    def locate(data, item_id)
      walk = lambda do |list, room, holder|
        Array(list).each do |o|
          next unless o.is_a?(Hash)
          return [room, holder, o] if o['id'] == item_id

          hit = walk.call(o['contents'], room, o)
          return hit if hit
        end
        nil
      end
      data['rooms'].each { |id, r| (hit = walk.call(r['objects'], id, nil)) && (return hit) }
      nil
    end

    def ids_in(list, out = [])
      Array(list).each { |o| (out << o['id'] if o['id']; ids_in(o['contents'], out)) if o.is_a?(Hash) }
      out
    end

    def game_for(seed)
      game = Game.new(scenario_data: JSON.parse(ScenarioBinding.render(File.read(PATH))))
      assert game.deal_topic_clues!(seed: seed)
      data = game.scenario_data
      suspects = data.dig('social', 'deduction', 'quests').keys
      DeductionCaseScenario.create(break_escape_missions(:ceo_exfil), @player, scenario: data,
                                   state: { 'encounteredNPCs' => suspects, 'unlockedRooms' => data['rooms'].keys,
                                            'unlockedObjects' => data['rooms'].values.flat_map { |r| ids_in(r['objects']) } })
    end

    def json_post(path, params)
      post path, params: params, as: :json
      [response.status, response.parsed_body]
    end

    def take(game, item)
      json_post(inventory_game_url(game), { action_type: 'add', item: { type: item['type'], id: item['id'], name: item['name'] } })
    end

    def diff_keys(a, b, path = '')
      return [] if a == b
      return (a.keys | b.keys).flat_map { |k| diff_keys(a[k], b[k], "#{path}/#{k}") } if a.is_a?(Hash) && b.is_a?(Hash)

      [path]
    end

    # Everybody has asked and `who` has been handed their relic. With `again`, the player then tries to take the relic a second time.
    # With `bell`, the last bell has already rung before anybody asks.
    def handed_in(seed, who, again:, bell: false)
      game = game_for(seed)
      game.player_state['globalVariables'].merge!('pq_last_bell' => true) if bell
      suspects = game.send(:deduction_suspects)
      suspects.each do |s|
        game.player_state['currentRoom'] = game.scenario_data['rooms'].find { |_, r| Array(r['npcs']).any? { |n| n['id'] == s } }.first
        game.save!
        _, ans = json_post(deduction_quest_ask_game_url(game), { suspect: s })
        assert ans['asked'], ans['reason']
        game.reload
      end
      room, holder, item = locate(game.scenario_data, game.relic_wanted_items(who).first)
      assert holder, 'the relic starts in a container'
      game.player_state['currentRoom'] = room
      game.save!
      assert take(game, item).last['success']
      status, body = json_post(deduction_quest_game_url(game), { suspect: who })
      assert_equal 200, status, body['error']
      # The hand-in answers with a remove_item effect and the browser sends the removal
      json_post(inventory_game_url(game), { action_type: 'remove', item: { type: item['type'], id: item['id'], name: item['name'] } })
      assert_not_includes held(game), item['id']
      if again
        status, body = take(game, item)
        assert_equal [422, false], [status, body['success']], 'a handed-in relic cannot be taken again'
        assert_not_includes held(game), item['id']
      end
      [game, suspects, item]
    end

    # Paths that differ, without the clock times two separate games always have
    def timeless(paths)
      paths.reject { |path| path == '/opsLogClockAt' || path.match?(%r{(/|_)(at|time|timestamp)\z}i) }
    end

    def held(game)
      Array(game.reload.player_state['inventory']).map { |i| i['id'] }
    end

    def without_bag(game)
      game.reload.player_state.except('inventory')
    end

    # Why go below failed, for the failure message (it has answered 500 now and then in full-suite runs only). The log is
    # public, so a server error gives its class and the first line of our own code in the trace, never its message.
    def go_below_failure(game, body, raised)
      return "go below raised #{raised.class.name} at #{own_trace_line(raised)}" if raised
      return "go below failed: #{body.class.name} body" unless body.is_a?(Hash)

      flags = game.reload.player_state.fetch('globalVariables', {}).slice('pq_seal', 'pq_last_bell', 'pq_finale')
      "go below refused: #{body.slice('reason', 'error').transform_values { |v| v.to_s[0, 100] }} stored flags #{flags}"
    end

    def own_trace_line(raised)
      ours = %r{\A#{Regexp.escape(Engine.root.to_s)}/((?:app|lib)/\S+?\.rb:\d+)}
      Array(raised.backtrace).filter_map { |l| l[ours, 1] }.first || 'no line of ours'
    end

    def ending(game)
      game.reload
      game.player_state['globalVariables'].merge!('pq_seal' => true, 'pq_last_bell' => true)
      game.save!
      raised = nil
      note = ->(*, payload) { raised = payload[:exception_object] }
      status, body = ActiveSupport::Notifications.subscribed(note, 'process_action.action_controller') do
        json_post(deduction_go_below_game_url(game), {})
      end
      assert_equal 200, status, -> { go_below_failure(game, body, raised) }
      assert game.reload.player_state.dig('deduction', 'finale').is_a?(Hash)
      without_bag(game)
    end

    test 'trying to take a relic a second time is worth nothing: no second hand-in, nobody else takes it, same tide and ending' do
      roles = []
      [1].each do |seed| # one deal holds both kinds of member
        game_for(seed).send(:deduction_suspects).each do |who|
          game, suspects, = handed_in(seed, who, again: true)
          roles << game.send(:deduction_guilty?, who)
          before = without_bag(game).deep_dup

          status, body = json_post(deduction_quest_game_url(game), { suspect: who })
          assert_equal 200, status
          assert_equal before, without_bag(game), 'a second hand-in to the same member changes nothing'
          (suspects - [who]).each do |other|
            status, body = json_post(deduction_quest_game_url(game), { suspect: other })
            assert_equal [422, 'item not held'], [status, body['error']]
          end
          assert_equal before, without_bag(game), 'nobody else takes it'

          plain, = handed_in(seed, who, again: false)
          assert_empty timeless(diff_keys(ending(plain), ending(game))), 'the ending is the same with and without the second try'
        end
      end
      assert_equal [false, true], roles.uniq.sort_by(&:to_s), 'both kinds of member were tried'
    end

    # Errands stop when the player goes below, not at the bell (BE0 ruling, 28 Dec)
    test 'an errand asked for, finished and handed in after the last bell counts the same as before it' do
      game_for(1).send(:deduction_suspects).each do |who|
        after, = handed_in(1, who, again: false, bell: true)
        before, = handed_in(1, who, again: false)
        assert_equal ['/globalVariables/pq_last_bell'], timeless(diff_keys(without_bag(before), without_bag(after))), who
      end
    end
  end
end
