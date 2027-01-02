# frozen_string_literal: true

require 'test_helper'
require 'minitest/mock'
require_relative '../../support/mission_render_stub'

module BreakEscape
  # PLAYB 1: waking after a lost fight says what it cost. The real eh03 onLost list runs through the server's own
  # accuse and lost-settle routes and counts the losses that moved Off Course (s_lost_n, at most three, as the
  # lost_fight source repeats); the handler's rows then show the course line once per such loss, and a favour line
  # only when an agreed favour was still open.
  #
  # Rule for this file: no dealt value or guilty member is printed or put in a failure message.
  class Eh03LostFightWakeTest < ActiveSupport::TestCase
    PATH = File.expand_path('../../../scenarios/eh03_dead_reckoning/scenario.json.erb', __dir__)
    COURSE = 'You lost that fight. Word got round, and the ship has drifted further off course.'
    CREW = %w[dev joan conor luis beatrix].freeze

    include ::MissionRenderStub
    render_stub :eh03_lost_wake_render

    setup do
      @sc = JSON.parse(ScenarioBinding.render(File.read(PATH)))
      @sc['social']['deduction']['accusation']['minFightMs'] = 0
      Thread.current[:eh03_lost_wake_render] = @sc
      handler = @sc['rooms']['bridge']['npcs'].find { |n| n['id'] == 'handler' }
      @rows = handler['eventMappings'].select do |m|
        Array(m['actions']).any? { |a| a['type'] == 'set_global' && a['key'].to_s.start_with?('s_lost_') }
      end
    end

    def create_game
      mission = Mission.find_or_create_by!(name: 'test_simple_success') do |m|
        m.display_name = 'Simple'
        m.published = true
        m.difficulty_level = 1
      end
      game = DeductionDeal.stub(:new_seed, 7) { Game.create!(mission: mission, player: break_escape_demo_users(:test_user)) }
      game.define_singleton_method(:npc_defeated?) { |_id| false }
      game
    end

    def lose(game, suspect)
      game.do_deduction_accuse!('suspect' => suspect)
      res = game.do_deduction_settle!('suspect' => suspect, 'lost' => true)
      assert_equal true, res[:body][:lost], 'the fight is lost'
      game.reload
    end

    def globals(game)
      game.player_state['globalVariables']
    end

    # The hints a load shows, running each game_loaded row as npc-manager and apply-actions do: the row's condition, then
    # each action's own, with each set_global seen by what follows.
    def wake(g)
      g = g.dup
      shown = []
      @rows.select { |m| m['eventPattern'] == 'game_loaded' }.each do |m|
        next unless ActionCondition.evaluate(m['condition'], g)

        m['actions'].each do |a|
          next if a['condition'] && !ActionCondition.evaluate(a['condition'], g)

          shown << a['message'] if a['type'] == 'hint'
          g[a['key']] = a['value'] if a['type'] == 'set_global'
        end
      end
      [shown, g]
    end

    test 'each lost fight that moves the course counts once, up to three, in step with Off Course' do
      game = create_game
      suspect = game.send(:deduction_suspects).first
      assert_includes [0, nil], globals(game)['s_lost_n']
      start = game.doom_level
      3.times do |i|
        lose(game, suspect)
        assert_equal i + 1, globals(game)['s_lost_n'], "loss #{i + 1}"
        assert_equal start + (5 * (i + 1)), game.doom_level, "loss #{i + 1} moves the course"
      end
      lose(game, suspect)
      assert_equal 3, globals(game)['s_lost_n'], 'a fourth loss is not counted'
      assert_equal start + 15, game.doom_level, 'a fourth loss does not move the course'
    end

    test 'on waking the course line shows once per counted loss, and not on the next load' do
      base = @sc['globalVariables']
      assert_equal [], wake(base).first, 'nothing before any loss'
      (1..3).each do |k|
        shown, after = wake(base.merge('s_lost_n' => k, 's_lost_told' => k - 1))
        assert_equal [COURSE], shown, "loss #{k}"
        assert_equal k, after['s_lost_told']
        assert_equal [], wake(after).first, "loss #{k}, reloaded"
      end
      assert_equal [], wake(base.merge('s_lost_n' => 3, 's_lost_told' => 3)).first, 'a loss that moved nothing says nothing'
    end

    test 'the favour line shows only for an agreed favour still open, once' do
      base = @sc['globalVariables']
      CREW.each do |s|
        lost = base.merge("pq_#{s}_lost" => true)
        assert_equal [], wake(lost).first, "#{s}: no favour agreed"
        agreed = lost.merge("s_fav_#{s}_agreed" => true)
        shown, after = wake(agreed)
        assert_equal 1, shown.size, "#{s}: agreed and open"
        assert_includes shown.first, "You accused #{s.capitalize},", s
        assert_equal [], wake(after).first, "#{s}: reloaded"
        assert_equal 1, wake(agreed.merge("pq_#{s}_handed" => true)).first.size, "#{s}: keepsake in, job open"
        assert_equal 1, wake(agreed.merge("s_fav_#{s}_done" => true)).first.size, "#{s}: job done, keepsake open"
        assert_equal [], wake(agreed.merge("pq_#{s}_handed" => true, "s_fav_#{s}_done" => true)).first, "#{s}: all done"
        assert_equal [], wake(agreed.merge("s_fav_#{s}_refused" => true)).first, "#{s}: said no"
        assert_equal [], wake(agreed.merge('pq_finale' => true)).first, "#{s}: finale"
      end
    end

    test 'a won fight against someone with an agreed favour says it is off, in the same words, once' do
      rows = @sc['rooms']['bridge']['npcs'].find { |n| n['id'] == 'handler' }['eventMappings'].select do |m|
        Array(m['actions']).any? { |a| a['type'] == 'set_global' && a['key'].to_s.start_with?('s_ko_fav_told_') }
      end
      assert_equal 4 * CREW.size, rows.size
      said = lambda do |event, g|
        rows.select { |m| m['eventPattern'] == event && ActionCondition.evaluate(m['condition'], g) }
            .map { |m| m['actions'].find { |a| a['type'] == 'hint' }['message'] }
      end
      CREW.each do |s|
        agreed = @sc['globalVariables'].merge("s_fav_#{s}_agreed" => true, "s_down_#{s}" => true)
        lost_line = wake(agreed.merge("pq_#{s}_lost" => true)).first
        ["npc_ko:#{s}", 'game_loaded'].each do |event|
          assert_equal lost_line, said.call(event, agreed), "#{s}: #{event}, the same words as a lost fight"
          assert_equal [], said.call(event, agreed.merge("s_ko_fav_told_#{s}" => true)), "#{s}: #{event}, told"
          assert_equal [], said.call(event, agreed.merge("s_lost_fav_told_#{s}" => true)), "#{s}: #{event}, told at a loss"
          assert_equal [], said.call(event, agreed.merge("s_fav_#{s}_agreed" => false)), "#{s}: #{event}, no favour"
        end
        assert_equal false, @sc['globalVariables']["s_ko_fav_told_#{s}"], s
      end
    end

    test 'a favour marked too late after a loss stays so once a knock-out clears the lost flag' do
      CREW.each do |s|
        tasks = @sc['objectives'].find { |a| a['aimId'] == "s_fav_#{s}" }['tasks']
        tasks.each { |t| assert_equal 'Too late', t['lostWhenGlobal']["s_lost_fav_told_#{s}"], t['taskId'] }
      end
    end

    test 'the wake rows have a twin on the global they read, and every global they use is declared' do
      loaded = @rows.count { |m| m['eventPattern'] == 'game_loaded' }
      assert_equal 3 + (2 * CREW.size), loaded
      assert_equal loaded * 2, @rows.size
      %w[s_lost_n s_lost_told].each { |k| assert_equal 0, @sc['globalVariables'][k], k }
      CREW.each { |s| assert_equal false, @sc['globalVariables']["s_lost_fav_told_#{s}"], s }
      @rows.each do |m|
        assert ActionCondition.well_formed?(m['condition']), m['condition']
        refute_includes m['condition'], '||', 'a mapping condition takes no ||'
      end
    end
  end
end
