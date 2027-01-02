# frozen_string_literal: true

require 'test_helper'
require 'minitest/mock'
require_relative '../../support/mission_render_stub'

module BreakEscape
  # The ship's score on the real eh03_dead_reckoning scenario: five calls at 14 each, 15 for every cultist caught with
  # nobody else hurt, 15 for the ending. A lost ending pays neither aim. Drives the server's own routes.
  #
  # Rule for this file: no dealt value, guilty member or code is printed or put in a failure message.
  class Eh03ScoreTest < ActiveSupport::TestCase
    DIR = File.expand_path('../../../scenarios/eh03_dead_reckoning', __dir__)
    SCENARIO_PATH = File.join(DIR, 'scenario.json.erb')
    LAST_BELL = 't_pq_last_bell'
    DEALS = 3

    include ::MissionRenderStub
    render_stub :eh03_score_render

    setup do
      @sc = JSON.parse(ScenarioBinding.render(File.read(SCENARIO_PATH)))
      # no real fight in a test: the only change to the rendered scenario
      @sc['social']['deduction']['accusation']['minFightMs'] = 0
      Thread.current[:eh03_score_render] = @sc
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

    # Accuse and knock out, leaving the body unsearched (go below settles it).
    def knock_out(game, suspect)
      assert_equal true, game.do_deduction_accuse!('suspect' => suspect)[:body][:ok], 'the accusation opens'
      game.test_down << suspect
    end

    def room_of(game, npc_id)
      game.scenario_data['rooms'].find { |_id, r| Array(r['npcs']).any? { |n| n['id'] == npc_id } }&.first
    end

    # The quest, through the real routes: taken on, the server holds its steps' evidence, reported back.
    def run_errand(game, suspect)
      game.player_state['currentRoom'] = room_of(game, suspect)
      game.player_state['encounteredNPCs'] = (Array(game.player_state['encounteredNPCs']) + [suspect]).uniq
      globals = (game.player_state['globalVariables'] ||= {})
      globals["pq_#{suspect}_taken"] = true
      Array(game.scenario_data.dig('social', 'deduction', 'quests', suspect, 'steps')).each do |step|
        assert_equal 'global', step['kind'], 'this test only knows how to tick a global step'
        globals[step['id']] = true
      end
      answer = game.do_deduction_quest!('suspect' => suspect)
      assert_equal :ok, answer[:status], "the hand-in is taken: #{answer.dig(:body, :error)}"
      assert_includes game.send(:deduction_quests_handed), suspect, 'the errand is handed in'
    end

    def task_status(game, id)
      game.player_state.dig('objectivesState', 'tasks', id, 'status')
    end

    # Signing the log, as the browser does it: the last bell's globals, go forward, then the foredeck aim's tasks.
    def sign_off(game)
      trigger = @sc['triggers'].find { |t| t['id'] == LAST_BELL }
      trigger['actions'].select { |a| a['type'] == 'set_global' }.each { |a| game.player_state['globalVariables'][a['key']] = a['value'] }
      game.player_state['globalVariables']['pq_last_bell'] = true
      assert_equal true, game.do_deduction_go_below![:body][:finale], 'the night ends'
      concluded = false
      @sc['objectives'].select { |aim| aim['missionConclusion'] }.flat_map { |aim| aim['tasks'] }.each do |task|
        break if concluded
        next if task_status(game, task['taskId']) == 'completed'

        concluded = true if game.complete_task!(task['taskId'], {}, trusted: false)[:missionConcluded]
      end
      assert concluded, 'signing off concludes the mission'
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
      all = @sc['objectives'].find { |aim| aim['tasks'].any? { |t| t['taskId'] == score_cfg['allCultists'] } }
      assert_equal 'Stop every cultist, hurt nobody else', all && all['title']
    end

    test 'the careful player catches every cultist, hurts nobody: 100' do
      seeds_by_count.each do |count, seed|
        game = create_game(seed)
        cultists(game).each { |s| catch_suspect(game, s) }
        sign_off(game)
        label = "#{count} cultist(s)"
        assert_equal({ 'allCultists' => 15, 'ending' => 15 }, aim_points(game), label)
        assert_equal [14] * 5, game.topic_case_outcome_for_client.map { |r| r['points'].to_i }, label
        assert_equal 100, total(game), label
        assert_equal 100, game.reload.score, "#{label}: stored score"
        credits_cover_everyone(game, label)
      end
    end

    test 'two innocents hurt, nobody caught, ending lost: a low score and neither aim' do
      seeds_by_count.each do |count, seed|
        game = create_game(seed)
        innocents(game).first(2).each { |s| catch_suspect(game, s) }
        sign_off(game)
        label = "#{count} cultist(s)"
        assert_equal({ 'allCultists' => 0, 'ending' => 0 }, aim_points(game), label)
        assert_operator total(game), :<=, 15, label
        credits_cover_everyone(game, label)
      end
    end

    test 'a lost ending is never above 50, even with a cultist caught' do
      seeds.each do |seed|
        game = create_game(seed)
        catch_suspect(game, cultists(game).first)
        innocents(game).each { |s| catch_suspect(game, s) }
        sign_off(game)
        assert_equal({ 'allCultists' => 0, 'ending' => 0 }, aim_points(game), "seed #{seed}")
        assert_operator total(game), :<=, 50, "seed #{seed}"
      end
    end

    test 'nobody accused: neither aim, no verdict pays, and everyone still gets a line' do
      seeds_by_count.each do |count, seed|
        game = create_game(seed)
        sign_off(game)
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
        sign_off(game)
        verdict = score_cfg['verdicts'][helped]
        assert_not_equal 'completed', task_status(game, verdict), "seed #{seed}: the helped call pays"
        assert_equal 0, aim_points(game)['allCultists'], "seed #{seed}"
        assert_operator total(game), :<=, 71, "seed #{seed}"
      end
    end

    def closing_card(node = @sc)
      case node
      when Hash then node['closingCard'] || node.values.filter_map { |v| closing_card(v) }.first
      when Array then node.filter_map { |v| closing_card(v) }.first
      end
    end

    # The card's reason rows that would show for this game. The conditions are the browser's, read here as Ruby.
    def card_reasons(game)
      vars = game.player_state['globalVariables']
      closing_card['lines'].filter_map do |line|
        next unless line['text'].start_with?('You ')

        ruby = line['condition'].gsub(/globalVars\.(\w+)/) { vars[Regexp.last_match(1)].inspect }
        line['text'] if eval(ruby.gsub('!==', '!=').gsub('===', '==')) # rubocop:disable Security/Eval
      end
    end

    # One game on a one-cultist deal, so that with the cultist stopped the mistakes are just the innocents hurt.
    def night(stopped:, hurt:)
      game = create_game(seeds_by_count.fetch(1))
      cultists(game).each { |s| catch_suspect(game, s) } if stopped
      innocents(game).first(hurt).each { |s| catch_suspect(game, s) }
      sign_off(game)
      game
    end

    def ending_of(game)
      game.player_state['globalVariables'].values_at('ship_grade', 's_none_stopped')
    end

    NOBODY_REASON = "You didn't stop a single cultist."
    NOBODY_REASONS = [NOBODY_REASON, "You didn't stop a single cultist, and you knocked out someone innocent.",
                      "You didn't stop a single cultist, and you knocked out innocent people."].freeze

    test 'a night with nobody stopped takes the mildest lost grade, and the card says why' do
      cfg = @sc.dig('social', 'deduction', 'accusation')
      lost_grades = cfg['grades'].map { |g| g['id'] } - score_cfg['wonGrades']
      assert_equal lost_grades.first, cfg['noneStoppedGrade'], 'the mildest grade that does not win'

      { 0 => 'best', 1 => 'middle', 2 => 'middle' }.each do |hurt, old_grade|
        label = "#{hurt} hurt"
        missed = night(stopped: false, hurt: hurt)
        assert_equal [lost_grades.first, true], ending_of(missed), label
        assert_equal [NOBODY_REASONS[hurt]], card_reasons(missed), label

        stopped = night(stopped: true, hurt: hurt)
        assert_equal [old_grade, false], ending_of(stopped), label
        assert_equal 1, card_reasons(stopped).size, "#{label}: one reason"
        assert_empty card_reasons(stopped) & NOBODY_REASONS, label
      end
    end

    test 'the worst ending keeps its own grade and reason when nobody was stopped' do
      game = night(stopped: false, hurt: 4)
      assert_equal ['fed', true], ending_of(game)
      refute_empty card_reasons(game)
      assert_empty card_reasons(game) & NOBODY_REASONS
    end

    test 'the foredeck is a story door, open once the night ends and still open after a reload' do
      door = @sc['rooms']['foredeck']
      assert_equal ['story', true], door.values_at('lockType', 'locked')
      refute_includes door.keys, 'requires'
      game = create_game(seeds.first)
      refute_includes Array(game.player_state['unlockedRooms']), 'foredeck'
      sign_off(game)
      assert_includes Array(game.reload.player_state['unlockedRooms']), 'foredeck'
    end

    test 'after signing, the door, the task and the handler all name the go-forward step' do
      button = @sc.dig('doom', 'riteStrings', 'go')
      hint = @sc['rooms']['foredeck']['lockedHint']
      task = @sc['objectives'].flat_map { |aim| aim['tasks'] }.find { |t| t['taskId'] == 's_go_below' }
      [hint, task['title']].each { |text| assert_includes text, button }
      assert_match(/Handler/, hint)
      assert_match(/Handler/, task['title'])
      assert_includes File.read(File.join(DIR, 'ink', 's_handler.json')), "Show me #{button}."
    end

    test 'things that never hold anything are a look, not an empty container' do
      objects = @sc['rooms'].values.flat_map { |room| Array(room['objects']) }.index_by { |o| o['id'] }
      assert_equal ['notes', false], objects.fetch('joan_drawer').values_at('type', 'takeable')
      refute objects.fetch('joan_drawer').key?('contents')
      # SH32 (owner point 25): scenery has no text and no handled type, so it offers nothing to click.
      %w[galley_counter].each do |id|
        obj = objects.fetch(id)
        assert_equal false, obj['takeable'], id
        %w[contents observations text].each { |k| refute obj.key?(k), "#{id} #{k}" }
      end
      # The clipboard is read for Dev's favour: readable, but it stays where it hangs and holds nothing.
      clipboard = objects.fetch('engine_clipboard')
      assert_equal [false, false], [clipboard['takeable'], clipboard.key?('contents')], 'engine_clipboard'
    end

    # SB3: each footlocker is an unlocked container with the owner's note on top.
    # CB2: where the bunk drawer key is, the same whoever is guilty. Joan never locks her drawer, so there is no key;
    # Conor keeps his in the key box by the bunk; the other three keep theirs under the note in the footlocker.
    DRAWER_KEY_IN = { 'dev' => 'footlocker_dev', 'joan' => nil, 'conor' => 'key_hooks_conor',
                      'luis' => 'footlocker_luis', 'beatrix' => 'footlocker_beatrix' }.freeze

    test 'every cabin has an unlocked footlocker, and any locked bunk drawer has its key to hand beside it' do
      cabins = @sc['rooms'].select { |id, _| id.start_with?('cabin_') }
      assert_equal DRAWER_KEY_IN.keys.map { |s| "cabin_#{s}" }.sort, cabins.keys.sort
      held = @sc['rooms'].values.flat_map { |r| Array(r['npcs']).flat_map { |n| Array(n['itemsHeld']) } }
      boxes = @sc['rooms'].values.flat_map { |r| Array(r['objects']) }
      DRAWER_KEY_IN.each do |s, holder|
        rid = "cabin_#{s}"
        here = Array(cabins[rid]['objects']).index_by { |o| o['id'] }
        locker = here.fetch("footlocker_#{s}")
        assert_equal false, locker['locked'], rid
        assert_includes Array(locker['contents']).map { |c| c['id'] }, "locker_top_#{s}", rid

        key_id = "drawer_key_#{s}"
        holders = boxes.select { |o| Array(o['contents']).any? { |c| c['id'] == key_id } }.map { |o| o['id'] }
        assert_equal Array(holder), holders, rid
        assert_empty boxes.select { |o| o['id'] == key_id } + held.select { |i| i['id'] == key_id }, "#{rid}: a loose copy"
        drawer = here.fetch("bunk_drawer_#{s}")
        if holder.nil?
          assert_equal false, drawer['locked'], rid
          next
        end
        assert_equal true, drawer['locked'], rid
        assert_equal false, here.fetch(holder)['locked'], rid
        key = here.fetch(holder)['contents'].find { |c| c['id'] == key_id }
        # Compared without printing: pins are secrets.
        assert(key['keyPins'].present? && key['keyPins'] == drawer['keyPins'], "#{rid}: the key does not fit the drawer")
      end
    end

    test 'every person gets a closing line, knocked out and unsearched too' do
      seeds.product([true, false]).each do |seed, searched|
        game = create_game(seed)
        ([cultists(game).first] + innocents(game)).each { |s| searched ? catch_suspect(game, s) : knock_out(game, s) }
        sign_off(game)
        credits_cover_everyone(game, "seed #{seed}")
      end
    end
  end
end
