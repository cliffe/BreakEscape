# frozen_string_literal: true

require 'test_helper'
require 'minitest/mock'
require_relative '../../support/mission_render_stub'

module BreakEscape
  # Innsmouth: a player must never be told for nothing that they have caught everybody. The answer is written here by
  # hand (the truth is stubbed, never read from a deal), and the same person is caught through the real routes as the
  # last cultist and as an earlier one. Everything the browser is sent must change in the same way both times.
  #
  # The same seed and the same person both times, so their name, id and clues match exactly and need no allowance.
  # Failures name key paths only, never values.
  class Eh02LastCatchTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers
    include ::MissionRenderStub
    render_stub :eh02_last_catch_render

    SCENARIO_DIR = File.expand_path('../../../scenarios/eh02_low_season', __dir__)
    SEED = 7
    X = 'v_samira'
    Y = 'v_colin'
    THIRD = 'v_grace'
    INNOCENT_BEFORE = 'v_rhys'
    INNOCENT_AFTER = 'v_lorna'
    TWO = [X, Y].freeze
    THREE = [X, Y, THIRD].freeze

    # Values that differ between any two games or any two moments, and say nothing: clocks and the run's own id.
    VOLATILE = /(\A|\.)(at|ts|runId|serverTime|updatedAt|createdAt|startedAt|completedAt)\z/.freeze
    # Running totals of what the player did (the Storm's level and its history).
    TOTALS = /(\A|\.)(doom|causes)(\.|\[|\z).*(level|total|count|amount|n|points|drift)\z|\A(rite|.*\.doom)\.(level|drift)\z/.freeze

    HELD = /(\A|\.)tc_held_\w+(\[\])?\z/.freeze

    RESUME_COUNT = /(No tasks done yet|\d+ tasks? done|\d+ clues? found), played/.freeze

    setup do
      @sc = JSON.parse(ScenarioBinding.render(File.read(File.join(SCENARIO_DIR, 'scenario.json.erb'))))
      @sc['social']['deduction']['accusation']['minFightMs'] = 0 # no real fight in a test
      Thread.current[:eh02_last_catch_render] = @sc
      PlayerPreference.find_or_create_by!(player: break_escape_demo_users(:test_user)) do |pref|
        pref.selected_sprite = 'female_hacker_hood_v2'
        pref.in_game_name = 'TestAgent'
      end
    end

    # The hand-written answer in place of the one the deal's cells give.
    def with_answer(cultists, &block)
      suspects = @sc.dig('social', 'deduction', 'suspects').map { |s| s['id'] }
      truth = suspects.to_h do |s|
        [s, { 'status' => cultists.include?(s) ? DeductionEval::GUILTY : 'clear', 'matched' => nil }]
      end
      DeductionEval.stub(:truth, truth, &block)
    end

    def new_game(cultists)
      mission = Mission.find_or_create_by!(name: 'test_simple_success') do |m|
        m.display_name = 'Simple'
        m.published = true
        m.difficulty_level = 1
      end
      game = DeductionDeal.stub(:new_seed, SEED) do
        Game.create!(mission: mission, player: break_escape_demo_users(:test_user))
      end
      assert_equal :ok, game.choose_player_role!('examiner')[:status]
      data = game.scenario_data
      data['social']['deduction']['topicClues']['dealt']['guilty'] = cultists.dup # who lies when asked
      data['social']['deduction']['solution'] = data['social']['deduction']['solution'].to_h { |s, _| [s, nil] }
      state = game.player_state
      state['unlockedRooms'] = data['rooms'].keys
      state['encounteredNPCs'] = data['rooms'].values.flat_map { |r| Array(r['npcs']).map { |n| n['id'] } }
      state['currentRoom'] = data['startRoom']
      game.update!(scenario_data: data, player_state: state)
      game
    end

    def json(path_params = nil)
      assert_includes [200, 201], response.status, "a request was refused (#{response.parsed_body['reason']}): #{path_params || request.path}"
      response.parsed_body.deep_dup
    end

    def post_route(game, route, params = {})
      post public_send("deduction_#{route}_game_url", game), params: params, as: :json
      json
    end

    def sync(game, extra = {})
      put sync_state_game_url(game), params: extra, as: :json
      json
    end

    # What the page, the bootstrap, a state sync and the read-only casebook routes give at this moment.
    def look(game)
      get game_url(game)
      assert_equal 200, response.status, 'the game page'
      page = response.body.lines.map { |l| l.strip.gsub(%r{/games/#{game.id}\b}, '/games/G') }
                     .reject { |l| l.empty? || l.match?(/csrf|authenticity|nonce|gameId|game_id/i) }
                     # The resume line: the save's own number and clock time differ per game; its task count stays in.
                     .map { |l| l.gsub(/Session #\d+/, 'Session #N').gsub(%r{<time\b.*?</time>}, '<time/>') }
      get scenario_game_url(game)
      scenario = json
      get objectives_game_url(game)
      {
        'page' => page, 'scenario' => scenario, 'objectives' => json, 'sync' => sync(game),
        'rite' => post_route(game, :rite), 'quest_steps' => post_route(game, :quest_steps),
        'reach' => post_route(game, :reach)
      }
    end

    # Every answer of one catch, then what the browser can see next.
    def catch_member(game, member)
      accuse = post_route(game, :accuse, suspect: member)
      knocked_out = sync(game, { npcHostility: { member => { hostile: true, ko: true } } })
      settle = post_route(game, :settle, suspect: member, search: true)
      assert_equal true, settle['settled'], 'the search settles'
      { 'accuse' => accuse, 'ko_sync' => knocked_out, 'settle' => settle, 'after' => look(game) }
    end

    # [path, value] pairs. A list's entries are told apart by their id where they have one, never by position.
    def flat(node, path = '', out = Set.new)
      case node
      when Hash
        out << [path, 'map']
        node.each { |k, v| flat(v, path.empty? ? k.to_s : "#{path}.#{k}", out) }
      when Array
        out << [path, 'list']
        node.each do |v|
          id = v.is_a?(Hash) && (v.values_at('token', 'id', 'aimId', 'taskId', 'npc').compact.first)
          flat(v, id ? "#{path}[#{id}]" : "#{path}[]", out)
        end
      else
        # The held-clue ids the inks read are one comma-joined string: compare them as a list
        if path.match?(HELD) && node.is_a?(String)
          node.split(',').each { |v| out << ["#{path}[]", v] }
          return out << [path, 'list']
        end
        value = path.match?(VOLATILE) || path.match?(TOTALS) ? '*' : node.inspect
        out << [path, value]
      end
      out
    end

    # What one catch changed: the answers, and the difference between the look before and the look after.
    def change(before, caught)
      was = flat(before)
      now = flat(caught['after'])
      held = flat({ 'case' => before.dig('scenario', 'deductionCase') })
      answers = flat(caught.slice('accuse', 'ko_sync')) |
                (flat(caught['settle']) - held).map { |p, v| ["settle.#{p}", v] }.to_set
      answers |
        (now - was).map { |p, v| ["new:#{p}", v] }.to_set |
        (was - now).map { |p, v| ["gone:#{p}", v] }.to_set
    end

    def differing_paths(one, other)
      ((one - other) | (other - one)).map(&:first).uniq.sort
    end

    # Beats `order` in a new game and returns each catch: its change, and the look after it.
    def play(cultists, order)
      with_answer(cultists) do
        game = new_game(cultists)
        before = look(game)
        order.map do |member|
          caught = catch_member(game, member)
          row = { member: member, change: change(before, caught), after: caught['after'],
                  globals: game.reload.player_state['globalVariables'].deep_dup }
          before = caught['after']
          row
        end
      end
    end

    def handler_flags(globals)
      names = Dir[File.join(SCENARIO_DIR, 'ink', 'v_handler*.ink')].flat_map { |f| File.read(f).scan(/^VAR (\w+)/).flatten }
      assert_operator names.size, :>, 0, 'no Handler variables found'
      globals.slice(*names.uniq)
    end

    def assert_same_catch(earlier, last, label, reordered: false)
      assert_equal earlier[:member], last[:member], 'compare one person with themselves'
      a, b = earlier[:change], last[:change]
      # With the two caught in the other order, the player also holds the other one's clues by now: the "held a clue
      # on this topic" values the inks read are already set, and lists that were empty before are not. Only there.
      if reordered
        a, b = [a, b].map { |set| set.reject { |p, v| p.match?(HELD) || %w[list map].include?(v) } }
        # The resume line counts what the player has finished or found so far, so its number follows the order too.
        # The two-against-three tests above keep the number in, and would catch one that gives the last catch away.
        a, b = [a, b].map { |set| set.to_set { |p, v| [p, p.end_with?('page[]') ? v.gsub(RESUME_COUNT, 'N done, played') : v] } }
      end
      assert_equal [], differing_paths(a, b), "#{label}: the last catch differs at these paths"
    end

    # The end-of-night state: the objectives, the Handler's flags and the rite screen (what going to bed reads).
    def assert_same_night(one, other, label)
      paths = ->(a, b) { differing_paths(flat(a), flat(b)) }
      assert_equal [], paths.call(one[:after]['objectives'], other[:after]['objectives']), "#{label}: objectives"
      assert_equal [], paths.call(handler_flags(one[:globals]), handler_flags(other[:globals])), "#{label}: Handler flags"
      assert_equal [], paths.call(one[:after]['rite'], other[:after]['rite']), "#{label}: end-of-night answer"
    end

    { 'no innocent' => [[], []], 'an innocent beaten before and after' => [[INNOCENT_BEFORE], [INNOCENT_AFTER]] }.each do |name, (pre, post)|
      test "the second of two cultists looks like the second of three, both orders, #{name}" do
        [TWO, TWO.reverse].each do |pair|
          order = pre + pair + post
          two = play(TWO, order)
          three = play(THREE, order)
          (pre.size...order.size).each do |i|
            label = "#{order[i]} in place #{i + 1}"
            assert_same_catch(three[i], two[i], label)
            assert_same_night(three[i], two[i], label)
          end
        end
      end

      test "a cultist caught last looks like the same cultist caught first, #{name}" do
        xy = play(TWO, pre + TWO)
        yx = play(TWO, pre + TWO.reverse)
        first = pre.size
        assert_same_catch(xy[first], yx[first + 1], "#{X} first against #{X} last", reordered: true)
        assert_same_catch(yx[first], xy[first + 1], "#{Y} first against #{Y} last", reordered: true)
        assert_same_night(xy.last, yx.last, 'after both catches')
      end
    end

    test 'the comparison does see a giveaway field' do
      with_answer(TWO) do
        game = new_game(TWO)
        before = look(game)
        caught = catch_member(game, X)
        altered = caught.deep_dup
        altered['settle']['madeUpNobodyLeft'] = true
        altered['after']['sync']['madeUpNobodyLeft'] = true
        assert_equal %w[new:sync.madeUpNobodyLeft settle.madeUpNobodyLeft],
                     differing_paths(change(before, caught), change(before, altered))
      end
    end
  end
end
