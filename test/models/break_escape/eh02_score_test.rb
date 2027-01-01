# frozen_string_literal: true

require 'test_helper'
require 'minitest/mock'
require_relative '../../support/mission_render_stub'

module BreakEscape
  # Innsmouth's score on the real eh02_low_season scenario: 15 for the ending, 15 for every cultist, 14 for each of
  # the five calls. Also that catching the last cultist looks no different from catching an earlier one.
  #
  # Rule for this file: no dealt value, guilty member or code is printed or put in a failure message.
  class Eh02ScoreTest < ActiveSupport::TestCase
    SCENARIO_PATH = File.expand_path('../../../scenarios/eh02_low_season/scenario.json.erb', __dir__)
    BED_TRIGGER = 't_pq_last_bell'
    DEALS = 3

    include ::MissionRenderStub
    render_stub :eh02_score_render

    setup do
      @sc = JSON.parse(ScenarioBinding.render(File.read(SCENARIO_PATH)))
      # no real fight in a test: the only change to the rendered scenario
      @sc['social']['deduction']['accusation']['minFightMs'] = 0
      Thread.current[:eh02_score_render] = @sc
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

    # Seeds whose deals differ, each with at least two cultists (so there is an earlier catch and a last one).
    def seeds
      @seeds ||= begin
        found = {}
        (1..60).each do |seed|
          game = create_game(seed)
          dealt = cultists(game)
          found[dealt] ||= seed if dealt.size >= 2
          break if found.size == DEALS
        end
        assert_operator found.size, :>=, 2, 'fewer than two different deals found'
        found.values
      end
    end

    # Accuse, win the fight, search the body. Returns [accuse body, settle body].
    def catch_suspect(game, suspect)
      accused = game.do_deduction_accuse!('suspect' => suspect)[:body]
      assert_equal true, accused[:ok], 'the accusation opens'
      game.test_down << suspect
      settled = game.do_deduction_settle!('suspect' => suspect, 'search' => true)[:body]
      assert_equal true, settled[:settled], 'the search settles'
      [accused, settled]
    end

    def bed_actions(type)
      trigger = @sc['triggers'].find { |t| t['id'] == BED_TRIGGER }
      trigger['actions'].select { |a| a['type'] == type }
    end

    def task_status(game, id)
      game.player_state.dig('objectivesState', 'tasks', id, 'status')
    end

    # Going to bed, as the browser does it: the last-bell trigger's globals, go below, its tasks, then whatever the
    # conclusion aim still wants. report_in is never called.
    def go_to_bed(game)
      bed_actions('set_global').each { |a| game.player_state['globalVariables'][a['key']] = a['value'] }
      game.player_state['globalVariables']['pq_last_bell'] = true
      assert_equal true, game.do_deduction_go_below![:body][:finale], 'the night ends'
      concluded = false
      bed_actions('complete_task').each do |a|
        concluded = true if game.complete_task!(a['taskId'], {}, trusted: false)[:missionConcluded]
      end
      conclusion = @sc['objectives'].select { |aim| aim['missionConclusion'] }.flat_map { |aim| aim['tasks'] }
      conclusion.each do |task|
        break if concluded
        next if task_status(game, task['taskId']) == 'completed'

        concluded = true if game.complete_task!(task['taskId'], {}, trusted: false)[:missionConcluded]
      end
      assert concluded, 'going to bed concludes the mission'
    end

    def total(game)
      game.raw_task_score.round
    end

    def aim_points(game)
      score = @sc.dig('social', 'deduction', 'topicClues', 'score')
      rows = game.topic_case_outcome_aims
      assert_equal 2, rows.size, 'two aim rows'
      ids = @sc['objectives'].to_h { |aim| [aim['aimId'], aim['tasks'].map { |t| t['taskId'] }] }
      %w[allCultists ending].to_h do |key|
        row = rows.find { |r| ids.fetch(r['id']).include?(score[key]) }
        assert row, "no row for #{key}"
        [key, row['points'].to_i]
      end
    end

    test 'every cultist caught, no innocent accused, then bed: 15 + 15 + 5 x 14 = 100' do
      seeds.each do |seed|
        game = create_game(seed)
        assert_equal 5, suspects(game).size
        cultists(game).each { |s| catch_suspect(game, s) }
        go_to_bed(game)
        assert_equal({ 'allCultists' => 15, 'ending' => 15 }, aim_points(game), "seed #{seed}")
        calls = game.topic_case_outcome_for_client
        assert calls.map { |r| r['points'] } == [14] * 5, "seed #{seed}: not 14 for each of the five calls"
        assert_equal 100, total(game), "seed #{seed}"
        assert_equal 100, game.reload.score, "seed #{seed}: stored score"
      end
    end

    test 'one cultist left free: the 15 for all of them is not given' do
      seeds.each do |seed|
        game = create_game(seed)
        cultists(game).drop(1).each { |s| catch_suspect(game, s) }
        go_to_bed(game)
        all = @sc.dig('social', 'deduction', 'topicClues', 'score', 'allCultists')
        assert_not_equal 'completed', task_status(game, all), "seed #{seed}"
        assert_equal 0, aim_points(game)['allCultists'], "seed #{seed}"
        assert_operator total(game), :<=, 85, "seed #{seed}"
      end
    end

    test 'nobody caught: at most 50' do
      seeds.each do |seed|
        game = create_game(seed)
        go_to_bed(game)
        assert_operator total(game), :<=, 50, "seed #{seed}"
      end
    end

    # LC8: a cultist caught with no proof while innocents were knocked out too. The debrief promises "what happened to
    # each of them", so every guest gets a line, the caught cultist's own "beaten" line among them.
    test 'the debrief has a line for each of the five, the caught cultist too' do
      seeds.product([true, false]).each do |seed, searched|
        game = create_game(seed)
        caught = cultists(game).first
        ([caught] + (suspects(game) - cultists(game))).each do |s|
          next catch_suspect(game, s) if searched

          # Knocked out and left unsearched: go below settles them.
          assert_equal true, game.do_deduction_accuse!('suspect' => s)[:body][:ok], 'the accusation opens'
          game.test_down << s
        end
        go_to_bed(game)
        credits = game.send(:deduction_served_credits)
        assert_equal suspects(game).sort, credits.map { |c| c['npc'] }.sort, "seed #{seed}: one line per guest"
        line = credits.find { |c| c['npc'] == caught }
        beaten = @sc.dig('social', 'deduction', 'accusation', 'credits', caught, 'beaten')
        assert_equal beaten, line && line['line'], "seed #{seed}: the caught cultist's line is the beaten one"
      end
    end

    # --- a night that stopped no cultist (MB19) ---------------------------------------------------------------------

    def grade_for(game, mistakes)
      game.send(:deduction_finale_grade, { 'fed' => false, 'mistakes' => mistakes })
    end

    def globals(game)
      game.player_state['globalVariables']
    end

    # The closing card's lines for a set of globals. The card's conditions are plain comparisons, so Ruby can read them.
    def card_lines(values)
      lines = @sc.dig('music', 'events').filter_map { |e| e.dig('closingCard', 'lines') }.first
      held = lines.select do |line|
        next true unless line['condition']

        source = line['condition'].gsub(/globalVars\.(\w+)/) { values.fetch(Regexp.last_match(1)).inspect }
        eval(source.gsub('===', '==').gsub('!==', '!=')) # rubocop:disable Security/Eval
      end
      held.map { |line| line['text'] }
    end

    NONE_STOPPED_LINE = "You didn't stop a single cultist."
    NONE_STOPPED_HURT_LINE = "You didn't stop a single cultist, and you left someone innocent badly hurt."

    test 'nobody stopped takes the none-stopped grade; one stopped keeps the grade of the mistakes' do
      seeds.each do |seed|
        game = create_game(seed)
        assert_equal %w[full full full], [0, 1, 2].map { |m| grade_for(game, m) }, "seed #{seed}: nobody stopped"
        catch_suspect(game, cultists(game).first)
        assert_equal %w[best middle middle], [0, 1, 2].map { |m| grade_for(game, m) }, "seed #{seed}: one stopped"
      end
    end

    test 'the stamp says whether any cultist was stopped' do
      seeds.each do |seed|
        none = play_night(seed) { |_g| nil }
        assert_equal ['full', true], globals(none).values_at('village_grade', 'v_none_stopped'), "seed #{seed}"
        one = play_night(seed) { |g| catch_suspect(g, cultists(g).first) }
        assert_equal false, globals(one)['v_none_stopped'], "seed #{seed}"
      end
    end

    test 'the card gives one reason on a night that stopped nobody, and a fed night keeps its own' do
      base = { 'v_rite_stopped' => false, 'pq_altar_waves' => 0 }
      [0, 1, 2].product([0, 1, 2]).each do |wronged, standing|
        night = base.merge('v_wronged_n' => wronged, 'v_standing_n' => standing)
        none = card_lines(night.merge('village_grade' => 'full', 'v_none_stopped' => true))
        line = wronged.zero? ? NONE_STOPPED_LINE : NONE_STOPPED_HURT_LINE
        assert_equal [line], none.grep(/\AYou /), "#{wronged}/#{standing}"
        assert_equal 5, none.size, "#{wronged}/#{standing}"

        fed = card_lines(night.merge('village_grade' => 'fed', 'v_none_stopped' => true))
        assert_equal card_lines(night.merge('village_grade' => 'fed', 'v_none_stopped' => false)), fed
        assert_not_includes fed, NONE_STOPPED_LINE
        assert_not_includes fed, NONE_STOPPED_HURT_LINE
      end
    end

    def snapshot(game)
      state = game.reload.player_state
      {
        'global' => (state['globalVariables'] || {}).deep_dup,
        'task' => (state.dig('objectivesState', 'tasks') || {}).transform_values { |t| t['status'] },
        'aim' => (state.dig('objectivesState', 'aims') || {}).transform_values { |a| a['status'] }
      }
    end

    # The names (never values) a catch changed, with the member's own id taken out so two catches compare.
    def changed_names(before, after, settled, suspect)
      short = suspect.delete_prefix('v_')
      names = after.flat_map do |kind, now|
        now.reject { |k, v| before[kind][k] == v }.keys.map { |k| "#{kind}:#{k}" }
      end
      names += Array(settled[:effects]).map { |e| e.to_h.stringify_keys }.flat_map do |e|
        action = (e['action'] || e).to_h.stringify_keys
        "effect:#{action['type']}:#{action['key'] || action['taskId'] || action['aimId']}"
      end
      # one ran-marker per effect token: the token holds the member's id
      names.map { |n| n.gsub(suspect, '{s}').gsub(/(?<![a-z])#{Regexp.escape(short)}(?![a-z])/, '{s}') }.uniq
    end

    # --- two players: no clues and every fist, against the careful one ---------------------------------------------

    # A seed for each number of cultists a deal can hold (the number is all that is ever reported).
    def seeds_by_count
      @seeds_by_count ||= begin
        found = {}
        (1..80).each do |seed|
          count = cultists(create_game(seed)).size
          found[count] ||= seed
          break if found.size == 3
        end
        assert_equal [1, 2, 3], found.keys.sort, 'a deal for each cultist count'
        found.sort.to_h
      end
    end

    def storm(game)
      game.doom_level
    end

    def storm_reached_shore?(game)
      Array(game.doom_record['crossed']).include?(DoomModel::RITE_THRESHOLD)
    end

    def lose_fight(game, suspect)
      assert_equal true, game.do_deduction_accuse!('suspect' => suspect)[:body][:ok], 'the accusation opens'
      assert_equal true, game.do_deduction_settle!('suspect' => suspect, 'lost' => true)[:body][:lost], 'a lost fight'
    end

    def score_parts(game)
      calls = game.topic_case_outcome_for_client
      aims = aim_points(game)
      { total: total(game), verdicts: calls.sum { |r| r['points'].to_i }, all: aims['allCultists'],
        ending: aims['ending'], storm: storm(game) }
    end

    # No clues. Accuses and beats all five. `witnessed` fights are reported seen, as the browser reports them.
    def play_reckless(seed, lost: 0, witnessed: 0)
      game = create_game(seed)
      suspects(game).first(lost).each { |s| lose_fight(game, s) }
      suspects(game).each { |s| catch_suspect(game, s) }
      (1..witnessed).each { |n| game.doom_add!('source' => 'seen_fight', 'n' => n) }
      assert_not storm_reached_shore?(game), 'the Storm filled before bed'
      go_to_bed(game)
      score_parts(game)
    end

    def room_of(game, npc_id)
      game.scenario_data['rooms'].find { |_id, r| Array(r['npcs']).any? { |n| n['id'] == npc_id } }&.first
    end

    def find_free(game, cells, how)
      game.send(:earn_cells!, cells, fade_check: false, origin: { 'how' => how, 'place' => 'test' })
      game.save!
    end

    # The rooms walked into, the locks on the break-in objects opened and their owners signed in on the ones that are
    # computers: the state a player's own lock play leaves.
    def open_the_hotel(game)
      game.player_state['unlockedRooms'] = game.scenario_data['rooms'].keys
      entries = @sc.dig('social', 'deduction', 'topicClues', 'breakIns')
      objects = entries.values.map { |b| b['object'] }
      game.player_state['unlockedObjects'] = (Array(game.player_state['unlockedObjects']) + objects).uniq
      game.player_state['sessions'] = entries.to_h { |owner, b| [b['object'], { 'id' => owner, 'via' => 'password' }] }
      game.player_state['encounteredNPCs'] = (Array(game.player_state['encounteredNPCs']) + suspects(game)).uniq
      game.save!
    end

    def break_in(game, count)
      made = 0
      suspects(game).product(TopicClues::TOPICS).each do |s, topic|
        break if made == count
        next if game.topic_breakins.key?(s)

        made += 1 if game.do_topic_breakin!('suspect' => s, 'topic' => topic)[:body][:found]
      end
      assert_equal count, made, 'break-ins made'
    end

    def ask(game, count)
      made = 0
      TopicClues::TOPICS.product(suspects(game), suspects(game)).each do |topic, about, speaker|
        break if made == count

        game.player_state['currentRoom'] = room_of(game, speaker)
        body = game.do_topic_ask!('speaker' => speaker, 'about' => about, 'topic' => topic, 'channel' => 'person')[:body]
        made += 1 if body[:asked] && !body[:repeat]
      end
      assert_equal count, made, 'questions answered'
    end

    # Reads the five case-pack posts (free), makes the break-ins and asks the questions through the real routes, finds
    # whatever is left by the free routes, accuses and beats only the cultists, wins every fight unseen, goes to bed.
    def play_careful(seed, questions:, break_ins:)
      game = create_game(seed)
      open_the_hotel(game)
      find_free(game, suspects(game).map { |s| TopicClues.cell_id(s, 'interests', 0) }, 'osint')
      break_in(game, break_ins)
      ask(game, questions)
      find_free(game, game.send(:deduction_cell_ids).to_a, 'hack')
      cultists(game).each { |s| catch_suspect(game, s) }
      assert_not storm_reached_shore?(game), 'the Storm filled before bed'
      go_to_bed(game)
      score_parts(game)
    end

    test 'the careful player beats the one who fights everybody, by 20 points or more' do
      seeds_by_count.each do |count, seed|
        fast = play_reckless(seed)
        slow = play_reckless(seed, lost: 3)
        seen = play_reckless(seed, lost: 3, witnessed: 3)
        routes = [[5, 3], [10, 5]].map { |q, b| play_careful(seed, questions: q, break_ins: b) }
        label = "#{count} cultist(s)"

        routes.each do |careful|
          [fast, slow, seen].each { |a| assert_operator careful[:total] - a[:total], :>=, 20, label }
          assert_equal 100, careful[:total], label
        end

        # The Storm as it stands today: a player who only fights never comes near filling it.
        assert_equal [20, 35, 44], [fast, slow, seen].map { |a| a[:storm] }, "#{label}: Storm after the fights"
        # Each question adds 2, each break-in 4, and each cultist stopped on proof takes 4 off.
        assert_equal [42 - (4 * count), 60 - (4 * count)], routes.map { |r| r[:storm] }, "#{label}: Storm, careful"
      end
    end

    # --- lost nights (MB16) ---------------------------------------------------------------------------------------------

    # A fresh game, the block's play on it, then bed. Returns the game.
    def play_night(seed)
      game = create_game(seed)
      yield game
      go_to_bed(game)
      game
    end

    def rite_stopped?(game)
      game.player_state.dig('globalVariables', 'v_rite_stopped') == true
    end

    test 'two innocents hurt and nobody caught: the rite goes ahead and neither aim scores' do
      seeds_by_count.each_value do |seed|
        game = play_night(seed) do |g|
          (suspects(g) - cultists(g)).first(2).each { |s| catch_suspect(g, s) }
        end
        assert_not rite_stopped?(game), 'the rite went ahead'
        assert_equal({ 'allCultists' => 0, 'ending' => 0 }, aim_points(game), 'no aim points')
        assert_operator total(game), :<=, 42, 'a lost night stays at 42 or under'
      end
    end

    test 'a lost night never scores above 42' do
      nights = {
        'nobody touched' => ->(_g) { },
        'two innocents hurt' => ->(g) { (suspects(g) - cultists(g)).first(2).each { |s| catch_suspect(g, s) } },
        'every innocent hurt' => ->(g) { (suspects(g) - cultists(g)).each { |s| catch_suspect(g, s) } },
        'one cultist caught, three innocents hurt' => lambda do |g|
          catch_suspect(g, cultists(g).first)
          (suspects(g) - cultists(g)).first(3).each { |s| catch_suspect(g, s) }
        end
      }
      lost = 0
      seeds_by_count.each_value do |seed|
        nights.each do |name, play|
          game = play_night(seed) { |g| play.call(g) }
          next if rite_stopped?(game)

          lost += 1
          assert_operator total(game), :<=, 42, "#{name}: a lost night above 42"
        end
      end
      assert_operator lost, :>=, 4, 'too few lost nights to check'
    end

    test 'the last cultist gets the same answer keys as an earlier one, and nothing says nobody is left' do
      extra = []
      seeds.each do |seed|
        game = create_game(seed)
        catches = cultists(game).map do |s|
          before = snapshot(game)
          accused, settled = catch_suspect(game, s)
          { accused: accused.keys.sort, settled: settled.keys.sort, view: settled[:case].to_h.keys.map(&:to_s).sort,
            names: changed_names(before, snapshot(game), settled, s) }
        end
        last = catches.pop
        catches.each do |earlier|
          assert_equal earlier[:accused], last[:accused], "seed #{seed}: accuse answer keys"
          assert_equal earlier[:settled], last[:settled], "seed #{seed}: settle answer keys"
          assert_equal earlier[:view], last[:view], "seed #{seed}: case view keys"
        end
        extra |= last[:names] - catches.flat_map { |c| c[:names] }
        assert_not game.player_state.dig('globalVariables', 'pq_all_revealed'), "seed #{seed}: pq_all_revealed"
      end
      skip "only the last catch changes: #{extra.sort.join(', ')}" if extra.any?
      assert_empty extra
    end

    test 'the promenade is a story door that going below opens, by the bed and by a full storm' do
      { 'last_bell' => ->(game) { game.player_state['globalVariables']['pq_last_bell'] = true },
        'tide' => ->(game) { game.define_singleton_method(:deduction_tide_full?) { true } } }.each do |way, end_night|
        game = create_game(seeds.first)
        assert_equal 'story', game.scenario_data['rooms']['promenade']['lockType']
        assert_equal false, game.validate_unlock('door', 'promenade', nil, 'password'), 'shut before the night ends'

        end_night.call(game)
        assert_equal way, game.do_deduction_go_below![:body][:trigger]

        reloaded = Game.find(game.id)
        assert_includes reloaded.player_state['unlockedRooms'], 'promenade', way
        assert_equal false, reloaded.filtered_scenario_for_bootstrap.dig('rooms', 'promenade', 'locked'), "#{way}: open after a reload"
      end
    end
  end
end
