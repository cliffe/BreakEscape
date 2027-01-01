# frozen_string_literal: true

require 'test_helper'
require 'minitest/mock'
require_relative '../../support/mission_render_stub'

module BreakEscape
  # R'lyeh's score on the real eh04_rlyeh scenario: five calls at 14 each, 15 for every cultist stopped with nobody
  # else hurt, 15 for the ending. A lost ending pays neither aim and never more than 42. Drives the server's own routes.
  #
  # Rule for this file: no dealt value, guilty member or code is printed or put in a failure message.
  class Eh04ScoreTest < ActiveSupport::TestCase
    DIR = File.expand_path('../../../scenarios/eh04_rlyeh', __dir__)
    SCENARIO_PATH = File.join(DIR, 'scenario.json.erb')
    LAST_BELL = 't_pq_last_bell'
    DEALS = 3

    include ::MissionRenderStub
    render_stub :eh04_score_render

    setup do
      @sc = JSON.parse(ScenarioBinding.render(File.read(SCENARIO_PATH)))
      # no real fight in a test: the only change to the rendered scenario
      @sc['social']['deduction']['accusation']['minFightMs'] = 0
      Thread.current[:eh04_score_render] = @sc
    end

    def create_game(seed)
      mission = Mission.find_or_create_by!(name: 'test_simple_success') do |m|
        m.display_name = 'Simple'
        m.published = true
        m.difficulty_level = 1
      end
      game = DeductionDeal.stub(:new_seed, seed) do
        Game.create!(mission: mission, player: break_escape_demo_users(:test_user))
      end
      down = []
      game.define_singleton_method(:npc_defeated?) { |id| down.include?(id) }
      game.define_singleton_method(:test_down) { down }
      game
    end

    def suspects(game)
      game.send(:deduction_suspects)
    end

    def cultists(game)
      suspects(game).select { |s| game.send(:deduction_guilty?, s) }
    end

    def innocents(game)
      suspects(game) - cultists(game)
    end

    def score_cfg
      @sc.dig('social', 'deduction', 'topicClues', 'score') || {}
    end

    def seven
      (score_cfg['verdicts'] || {}).values + [score_cfg['allCultists'], score_cfg['ending']]
    end

    # Seeds whose deals differ, each with at least two cultists.
    def seeds
      @seeds ||= begin
        found = {}
        (1..60).each do |seed|
          dealt = cultists(create_game(seed))
          found[dealt] ||= seed if dealt.size >= 2
          break if found.size == DEALS
        end
        assert_operator found.size, :>=, 2, 'fewer than two different deals found'
        found.values
      end
    end

    # A seed for each number of cultists a deal can hold (the number is all that is ever reported).
    def seeds_by_count
      @seeds_by_count ||= begin
        found = {}
        (1..80).each do |seed|
          found[cultists(create_game(seed)).size] ||= seed
          break if found.size == 3
        end
        assert_equal [1, 2, 3], found.keys.sort, 'a deal for each cultist count'
        found.sort.to_h
      end
    end

    # Accuse, win the fight, search the body.
    def catch_suspect(game, suspect)
      assert_equal true, game.do_deduction_accuse!('suspect' => suspect)[:body][:ok], 'the accusation opens'
      game.test_down << suspect
      settled = game.do_deduction_settle!('suspect' => suspect, 'search' => true)[:body]
      assert_equal true, settled[:settled], 'the search settles'
    end

    # Accuse and knock out, leaving the body unsearched (going below settles it).
    def knock_out(game, suspect)
      assert_equal true, game.do_deduction_accuse!('suspect' => suspect)[:body][:ok], 'the accusation opens'
      game.test_down << suspect
    end

    def room_of(game, npc_id)
      game.scenario_data['rooms'].find { |_id, r| Array(r['npcs']).any? { |n| n['id'] == npc_id } }&.first
    end

    # The errand, through the real routes: they ask in person, the player holds the relic they named, hands it over.
    def run_errand(game, suspect)
      game.player_state['currentRoom'] = room_of(game, suspect)
      game.player_state['encounteredNPCs'] = (Array(game.player_state['encounteredNPCs']) + [suspect]).uniq
      assert_equal true, game.do_relic_quest_ask!('suspect' => suspect)[:body][:asked], 'the errand is asked for'
      clue = TopicClues.wanted_relic(game.scenario_data, suspect)
      id = TopicClues.relic_for(game.scenario_data, clue)['items'].first
      game.player_state['inventory'] = [{ 'id' => id, 'type' => id, 'name' => id, 'scenarioData' => { 'id' => id, 'type' => id } }]
      assert_equal :ok, game.do_deduction_quest!('suspect' => suspect)[:status], 'the hand-in is taken'
      assert_includes game.send(:deduction_quests_handed), suspect, 'the errand is handed in'
    end

    def task_status(game, id)
      game.player_state.dig('objectivesState', 'tasks', id, 'status')
    end

    # Sounding the muster, as the browser does it: the alarm's globals, go below, then the run deck aim's tasks.
    def sound_muster(game)
      trigger = @sc['triggers'].find { |t| t['id'] == LAST_BELL }
      trigger['actions'].select { |a| a['type'] == 'set_global' }.each { |a| game.player_state['globalVariables'][a['key']] = a['value'] }
      game.player_state['globalVariables']['pq_last_bell'] = true
      assert_equal true, game.do_deduction_go_below![:body][:finale], 'the muster ends'
      assert_includes game.player_state['unlockedRooms'], 'run_deck', 'the stamp opens the run deck, and it is saved'
      concluded = false
      @sc['objectives'].select { |aim| aim['missionConclusion'] }.flat_map { |aim| aim['tasks'] }.each do |task|
        break if concluded
        next if task_status(game, task['taskId']) == 'completed'

        concluded = true if game.complete_task!(task['taskId'], {}, trusted: false)[:missionConcluded]
      end
      assert concluded, 'the run deck concludes the mission'
    end

    def total(game)
      game.raw_task_score.round
    end

    def aim_points(game)
      rows = game.topic_case_outcome_aims
      assert_equal 2, rows.size, 'two aim rows'
      ids = @sc['objectives'].to_h { |aim| [aim['aimId'], aim['tasks'].map { |t| t['taskId'] }] }
      %w[allCultists ending].to_h do |key|
        row = rows.find { |r| ids.fetch(r['id']).include?(score_cfg[key]) }
        assert row, "no row for #{key}"
        [key, row['points'].to_i]
      end
    end

    def credits_cover_everyone(game, label)
      credits = game.send(:deduction_served_credits)
      assert_equal suspects(game).sort, credits.map { |c| c['npc'] }.sort, "#{label}: one closing line per person"
      assert(credits.all? { |c| c['line'].is_a?(String) && !c['line'].strip.empty? }, "#{label}: every line has words")
    end

    def aim_with(task_id)
      @sc['objectives'].find { |aim| aim['tasks'].any? { |t| t['taskId'] == task_id } }
    end

    test 'scored: exactly the five calls and the two aims, nothing authored ticks them' do
      game = create_game(seeds.first)
      assert_equal 5, (score_cfg['verdicts'] || {}).size, 'five verdict tasks'
      assert_equal 5, game.total_tasks, 'five scored tasks'
      assert_equal 2, game.total_aims, 'two scored aims'
      actions = @sc['triggers'].flat_map { |t| Array(t['actions']) }
      ticked = actions.select { |a| %w[complete_task skip_task].include?(a['type']) }.map { |a| a['taskId'] }
      assert_empty ticked & seven, 'a trigger ticks a scored task'
      Dir[File.join(DIR, 'ink', '*.ink')].each do |path|
        src = File.read(path)
        seven.each { |id| refute src.include?(id), "#{File.basename(path)} names a scored task" }
      end
      assert_equal 'Stop every cultist, hurt nobody else', aim_with(score_cfg['allCultists'])&.dig('title')
      # The "How you did" list shows these titles: neither may say how many cultists there are.
      [score_cfg['allCultists'], score_cfg['ending']].each do |id|
        title = aim_with(id)&.dig('title').to_s
        refute_empty title, "the aim of #{id} has a title"
        refute_match(/\d|\b(one|two|three|four|five)\b/i, title, "the aim of #{id} names a number")
      end
    end

    test 'the careful player stops every cultist, hurts nobody: 100' do
      seeds_by_count.each do |count, seed|
        game = create_game(seed)
        cultists(game).each { |s| catch_suspect(game, s) }
        sound_muster(game)
        label = "#{count} cultist(s)"
        assert_equal({ 'allCultists' => 15, 'ending' => 15 }, aim_points(game), label)
        assert_equal [14] * 5, game.topic_case_outcome_for_client.map { |r| r['points'].to_i }, label
        assert_equal 100, total(game), label
        assert_equal 100, game.reload.score, "#{label}: stored score"
        credits_cover_everyone(game, label)
      end
    end

    test 'hurting one innocent loses the all-of-them aim, keeps the ending' do
      seeds.each do |seed|
        game = create_game(seed)
        cultists(game).each { |s| catch_suspect(game, s) }
        catch_suspect(game, innocents(game).first)
        sound_muster(game)
        assert_equal({ 'allCultists' => 0, 'ending' => 15 }, aim_points(game), "seed #{seed}")
        assert_equal 71, total(game), "seed #{seed}"
      end
    end

    test 'two innocents hurt, nobody stopped, ending lost: a low score and neither aim' do
      seeds_by_count.each do |count, seed|
        game = create_game(seed)
        innocents(game).first(2).each { |s| catch_suspect(game, s) }
        sound_muster(game)
        label = "#{count} cultist(s)"
        assert_equal({ 'allCultists' => 0, 'ending' => 0 }, aim_points(game), label)
        assert_operator total(game), :<=, 15, label
        credits_cover_everyone(game, label)
      end
    end

    test 'a lost ending is never above 42, even with a cultist stopped' do
      seeds.each do |seed|
        game = create_game(seed)
        catch_suspect(game, cultists(game).first)
        innocents(game).each { |s| catch_suspect(game, s) }
        sound_muster(game)
        assert_equal({ 'allCultists' => 0, 'ending' => 0 }, aim_points(game), "seed #{seed}")
        assert_operator total(game), :<=, 42, "seed #{seed}"
      end
    end

    def grade_for(game, mistakes, fed: false)
      game.send(:deduction_finale_grade, { 'fed' => fed, 'mistakes' => mistakes })
    end

    test 'nobody stopped takes the set grade at 0, 1 and 2 mistakes; one stopped keeps the old grade' do
      set = @sc.dig('social', 'deduction', 'accusation', 'noneStoppedGrade')
      assert set, 'a grade is set'
      refute_includes score_cfg['wonGrades'], set, 'the set grade is not a won one'
      seeds_by_count.each do |count, seed|
        label = "#{count} cultist(s)"
        game = create_game(seed)
        assert_equal([set] * 3, [0, 1, 2].map { |n| grade_for(game, n) }, "#{label}: nobody stopped")
        assert_equal 'fed', grade_for(game, 2, fed: true), "#{label}: the worst ending keeps its own grade"
        catch_suspect(game, cultists(game).first)
        assert_equal(%w[best middle middle], [0, 1, 2].map { |n| grade_for(game, n) }, "#{label}: one stopped")
      end
    end

    test 'the muster writes the grade and the nobody-stopped flag the closing card reads' do
      seeds_by_count.each do |count, seed|
        game = create_game(seed)
        sound_muster(game)
        written = game.player_state['globalVariables']
        assert_equal true, written['r_none_stopped'], "#{count} cultist(s): nobody stopped"
        assert_equal @sc.dig('social', 'deduction', 'accusation', 'noneStoppedGrade'), written['rlyeh_grade'], "#{count} cultist(s)"

        game = create_game(seed)
        catch_suspect(game, cultists(game).first)
        sound_muster(game)
        assert_equal false, game.player_state['globalVariables']['r_none_stopped'], "#{count} cultist(s): one stopped"
      end
    end

    test 'nobody accused: neither aim, no verdict pays, and everyone still gets a line' do
      seeds_by_count.each do |count, seed|
        game = create_game(seed)
        sound_muster(game)
        label = "#{count} cultist(s)"
        assert_equal({ 'allCultists' => 0, 'ending' => 0 }, aim_points(game), label)
        assert_equal 0, total(game), label
        credits_cover_everyone(game, label)
      end
    end

    test "running a cultist's errand loses that verdict and the all-of-them aim" do
      seeds.each do |seed|
        game = create_game(seed)
        helped, *rest = cultists(game)
        run_errand(game, helped)
        rest.each { |s| catch_suspect(game, s) }
        sound_muster(game)
        verdict = score_cfg['verdicts'][helped]
        assert_not_equal 'completed', task_status(game, verdict), "seed #{seed}: the helped call pays"
        assert_equal 0, aim_points(game)['allCultists'], "seed #{seed}"
        assert_operator total(game), :<=, 71, "seed #{seed}"
      end
    end

    test 'every person gets a closing line, knocked out and unsearched too' do
      seeds.product([true, false]).each do |seed, searched|
        game = create_game(seed)
        ([cultists(game).first] + innocents(game)).each { |s| searched ? catch_suspect(game, s) : knock_out(game, s) }
        sound_muster(game)
        credits_cover_everyone(game, "seed #{seed}")
      end
    end
  end
end
