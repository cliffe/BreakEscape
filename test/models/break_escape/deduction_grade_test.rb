require 'test_helper'
require_relative '../../support/deduction_case_scenario'

# Graded endings: the go-below record counts the wrong calls (wronged, standing, altar), `accusation.fedAt` feeds the
# altar on that count, and the finaleGlobals kinds `grade` and `lost_ids` report it. Then go below settles every
# member who is down before it builds the record. Without the new keys, the old fed rule and no grade.
module BreakEscape
  class DeductionGradeTest < ActiveSupport::TestCase
    PATH = Engine.root.join('scenarios/test_pq_finale/scenario.json.erb')
    VALE = 'ded_pq_vale'.freeze
    ROSS = 'ded_pq_ross'.freeze
    NKEM = 'ded_pq_nkem'.freeze
    MEMBERS = %w[m_a m_b m_c m_d m_e].freeze
    OUTCOMES = %w[beaten wronged standing altar untouched helped].freeze
    GRADES = [{ 'max' => 0, 'id' => 'clean' }, { 'max' => 1, 'id' => 'costly' }, { 'max' => 3, 'id' => 'grim' }].freeze
    KINDS = { 'x_grade' => 'grade', 'x_lost' => 'lost_ids' }.freeze

    # ---- the record and the two kinds, every deal of five members ---------------------------------------------------

    # A five-member case in memory: no rows, the truth given.
    def five(cultists, outcomes, accusation: { 'fedAt' => 4, 'grades' => GRADES })
      credits = MEMBERS.to_h { |s| [s, OUTCOMES.to_h { |o| [o == 'altar' ? 'handed_cultist' : o == 'helped' ? 'helped_innocent' : o, "#{s} #{o}"] }] }
      config = { 'suspects' => MEMBERS, 'quests' => MEMBERS.to_h { |s| [s, {}] },
                 'accusation' => { 'finaleGlobals' => KINDS, 'credits' => credits }.merge(accusation) }
      handed = MEMBERS.select { |s| %w[altar helped].include?(outcomes[s]) }
      accusations = MEMBERS.select { |s| %w[beaten wronged].include?(outcomes[s]) }
                           .to_h { |s| [s, { 'state' => 'settled', 'result' => outcomes[s] }] }
      globals = MEMBERS.select { |s| outcomes[s] == 'altar' }.to_h { |s| ["pq_#{s}_revealed", true] }
      game = Game.new(scenario_data: { 'social' => { 'deduction' => config } },
                      player_state: { 'globalVariables' => globals,
                                      'deduction' => { 'earned' => [], 'quests' => handed, 'accusations' => accusations } })
      truth = MEMBERS.to_h { |s| [s, { 'status' => cultists.include?(s) ? DeductionEval::GUILTY : 'clear' }] }
      game.instance_variable_set(:@deduction_truth, truth)
      game
    end

    def every_deal
      (MEMBERS.combination(1).to_a + MEMBERS.combination(2).to_a).each do |cultists|
        choices = MEMBERS.map { |s| cultists.include?(s) ? %w[beaten altar standing] : %w[wronged helped untouched] }
        choices.first.product(*choices.drop(1)).each { |row| yield cultists, MEMBERS.zip(row).to_h }
      end
    end

    def grade_for(mistakes)
      return 'fed' if mistakes >= 4

      mistakes.zero? ? 'clean' : mistakes == 1 ? 'costly' : 'grim'
    end

    test 'every deal and outcome gives the count, the grade, the sorted lost ids and matching credits' do
      seen = Hash.new(0)
      every_deal do |cultists, outcomes|
        game = five(cultists, outcomes)
        rec = game.deduction_finale_record('tide')
        lost = MEMBERS.select { |s| %w[wronged standing altar].include?(outcomes[s]) }.sort
        assert_equal lost, rec['lost']
        assert_equal lost.length, rec['mistakes']
        assert_equal lost.length >= 4, rec['fed']
        assert_equal({ 'x_grade' => grade_for(lost.length), 'x_lost' => lost.join(',') }, game.deduction_finale_globals(rec))
        lines = rec['credits'].map { |c| c['line'] }
        assert_equal(MEMBERS.map { |s| "#{s} #{outcomes[s]}" }, lines)
        seen[[cultists.length, lost.length]] += 1
      end
      [1, 2].each { |n| [0, 1, 3, 4].each { |m| assert_operator seen[[n, m]], :>, 0, "#{n} cultist(s), M #{m}" } }
    end

    # A five-member case where a and b are the cultists, with a barman's quest beside the members' and `taken` accepted.
    def errands(outcomes, taken:, staff_handed: false, strip: [], globals: {})
      game = five(%w[m_a m_b], MEMBERS.to_h { |s| [s, 'untouched'] }.merge('m_a' => 'beaten', 'm_b' => 'beaten').merge(outcomes))
      config = game.scenario_data.dig('social', 'deduction')
      config['quests']['barman'] = {}
      credits = config['accusation']['credits']
      MEMBERS.each { |s| credits[s]['errand_open'] = "#{s} open" }
      credits['barman'] = { 'errand_done' => 'barman done', 'errand_open' => 'barman open' }
      strip.each { |id, key| credits[id].delete(key) }
      game.player_state['deduction']['quests'] << 'barman' if staff_handed
      taken.each { |s| game.player_state['globalVariables']["pq_#{s}_taken"] = true }
      game.player_state['globalVariables'].merge!(globals)
      game.deduction_finale_record('tide')
    end

    def lines_of(rec)
      rec['credits'].to_h { |c| [c['npc'], c['line']] }
    end

    test 'an errand taken on and left gets its own line, and only where nothing else happened to the person' do
      rec = errands({ 'm_a' => 'standing', 'm_c' => 'wronged', 'm_d' => 'helped' }, taken: MEMBERS)
      assert_equal({ 'm_a' => 'm_a standing', 'm_b' => 'm_b beaten', 'm_c' => 'm_c wronged', 'm_d' => 'm_d helped',
                     'm_e' => 'm_e open' }, lines_of(rec))
      assert_equal 'm_e untouched', lines_of(errands({}, taken: []))['m_e'], 'an errand never taken on'
      assert_equal 'm_e untouched', lines_of(errands({}, taken: MEMBERS, strip: [%w[m_e errand_open]]))['m_e'], 'no line authored'
      assert_equal 'm_e untouched', lines_of(errands({}, taken: [], globals: { 'pq_m_e_taken' => 'yes' }))['m_e'], 'not a true flag'
    end

    test 'another quest giver is named only once their errand was taken on, after the members' do
      assert_not lines_of(errands({}, taken: [])).key?('barman')
      rec = errands({}, taken: %w[barman])
      assert_equal({ 'npc' => 'barman', 'line' => 'barman open' }, rec['credits'].last)
      assert_equal 'barman done', lines_of(errands({}, taken: %w[barman], staff_handed: true))['barman']
      assert_equal 'barman done', lines_of(errands({}, taken: [], staff_handed: true))['barman'], 'handed in is enough'
      assert_not lines_of(errands({}, taken: %w[barman], strip: [%w[barman errand_open]])).key?('barman')
    end

    test 'the errand lines change no count, grade or list of the lost' do
      plain, all = [[], MEMBERS + %w[barman]].map { |taken| errands({ 'm_a' => 'standing' }, taken: taken) }
      assert_equal plain.except('credits', 'at'), all.except('credits', 'at')
    end

    test 'without fedAt the altar is fed only when every cultist is on it and nobody else was rewarded or wronged' do
      every_deal do |cultists, outcomes|
        rec = five(cultists, outcomes, accusation: {}).deduction_finale_record('tide')
        want = cultists.all? { |s| outcomes[s] == 'altar' } && outcomes.values.none? { |o| %w[helped wronged].include?(o) }
        assert_equal want, rec['fed'], "#{cultists} #{outcomes}"
      end
    end

    test 'a grade list that covers nothing gives the last id, and nobody lost gives an empty string' do
      outcomes = MEMBERS.to_h { |s| [s, s == 'm_a' ? 'beaten' : 'untouched'] }
      game = five(%w[m_a], outcomes.merge('m_b' => 'wronged', 'm_c' => 'wronged'),
                  accusation: { 'fedAt' => 4, 'grades' => [{ 'max' => 0, 'id' => 'clean' }, { 'max' => 1, 'id' => 'costly' }] })
      assert_equal 'costly', game.deduction_finale_globals(game.deduction_finale_record('tide'))['x_grade']
      clean = five(%w[m_a], outcomes)
      assert_equal({ 'x_grade' => 'clean', 'x_lost' => '' }, clean.deduction_finale_globals(clean.deduction_finale_record('tide')))
    end

    # ---- go below settles first -------------------------------------------------------------------------------------

    setup do
      @player = break_escape_demo_users(:test_user)
    end

    def graded(extra: {}, cultists: nil, globals: { 'pq_seal' => true })
      data = JSON.parse(BreakEscape::ScenarioBinding.render(File.read(PATH)))
      dealer = Game.new(scenario_data: data)
      dealer.deal_deduction_case!(seed: nil, fixture: 'A')
      data = dealer.scenario_data
      acc = data['social']['deduction']['accusation']
      acc.merge!('fedAt' => 4, 'grades' => GRADES, 'finaleGlobals' => (acc['finaleGlobals'] || {}).merge(KINDS))
      data['social']['deduction']['quests'].each_value do |q|
        q['onBeaten'] = Array(q['onBeaten']) + [{ 'type' => 'hint', 'title' => 'T', 'message' => 'beaten' }]
        q['onWronged'] = Array(q['onWronged']) + [{ 'type' => 'hint', 'title' => 'T', 'message' => 'wronged' }]
      end
      state = { 'encounteredNPCs' => [VALE, ROSS, NKEM], 'inventory' => [], 'globalVariables' => globals }.merge(extra)
      game = DeductionCaseScenario.create(break_escape_missions(:ceo_exfil), @player, state: state, scenario: data)
      if cultists
        truth = [VALE, ROSS, NKEM].to_h { |s| [s, { 'status' => cultists.include?(s) ? DeductionEval::GUILTY : 'clear' }] }
        game.instance_variable_set(:@deduction_truth, truth)
      end
      game
    end

    def open_fight!(game, who, age_ms)
      rec = game.send(:deduction_record!)
      (rec['accusations'] ||= {})[who] = { 'at' => (Time.now.to_f * 1000).to_i - age_ms, 'state' => 'open' }
      game.save!
    end

    def ko!(game, who)
      game.player_state['npcHostility'] = (game.player_state['npcHostility'] || {}).merge(who => { 'ko' => true })
      game.save!
    end

    def finale(game)
      game.reload.player_state.dig('deduction', 'finale')
    end

    def tokens(answer)
      answer[:body][:effects].map { |e| e['token'] }
    end

    # VALE is the cultist of fixture A; ROSS is innocent. With two cultists, VALE and NKEM.
    [[nil, 'one cultist'], [[VALE, NKEM], 'two cultists']].each do |cultists, size|
      [[60_000, 'a long fight'], [1_000, 'a fight one second old']].each do |age, length|
        test "go below settles a member who is down: #{size}, #{length}" do
          guilty = cultists || [VALE]
          [[VALE, 'beaten'], [ROSS, 'wronged']].each do |who, result|
            game = graded(cultists: cultists)
            open_fight!(game, who, age)
            ko!(game, who)
            answer = game.do_deduction_go_below!
            assert_equal :ok, answer[:status]
            rec = finale(game)
            lost = (guilty - (result == 'beaten' ? [who] : []) + (result == 'wronged' ? [who] : [])).sort
            assert_equal result, game.player_state.dig('deduction', 'accusations', who, 'result')
            assert_equal true, game.player_state['globalVariables']["pq_#{who}_#{result}"]
            assert_equal lost, rec['lost']
            assert_equal lost.length, rec['mistakes']
            assert_equal lost.join(','), game.player_state['globalVariables']['x_lost']
            assert_equal(result == 'wronged' ? [who] : [], rec['wronged'])
            assert_equal((guilty - [who]).sort, rec['standing'])
            line = rec['credits'].find { |c| c['npc'] == who }
            want = game.scenario_data.dig('social', 'deduction', 'accusation', 'credits', who, result)
            assert_equal want, line && line['line']
            assert_equal "s:#{who}", tokens(answer).first, 'the settle effects come ahead of the stamp'
            assert(tokens(answer).drop(1).all? { |t| t.start_with?('gb:') })
          end
        end
      end
    end

    test 'the tier is read after the settle, and every earned cell of the settled member is held' do
      game = graded
      base = game.doom_level
      game.player_state['doom']['added'] = game.player_state['doom']['added'].to_i + 40 - base
      game.save!
      open_fight!(game, ROSS, 1_000)
      ko!(game, ROSS)
      game.do_deduction_go_below!
      assert_operator game.doom_level, :>=, 50, 'the wrong knockout raised the tide'
      assert_equal 1, finale(game)['tierIndex']
      cells = game.deduction_favour_cells(ROSS)
      assert_equal 4, cells.length
      assert_empty cells - game.deduction_earned_cells
    end

    test 'a settle effect marked run is not replayed by a later bootstrap or repeat answer' do
      game = graded
      open_fight!(game, ROSS, 1_000)
      ko!(game, ROSS)
      game.do_deduction_go_below!
      assert_includes game.deduction_pending_effects.map { |e| e['token'] }, "s:#{ROSS}"
      game.player_state['globalVariables']["ded_ran:s:#{ROSS}"] = true
      game.save!
      assert_not_includes game.reload.deduction_pending_effects.map { |e| e['token'] }, "s:#{ROSS}"
      assert(tokens(game.do_deduction_go_below!).all? { |t| t.start_with?('gb:') })
    end

    test 'a repeat go below after a lost first answer brings the settle effects and cells once' do
      game = graded
      open_fight!(game, ROSS, 1_000)
      ko!(game, ROSS)
      game.do_deduction_go_below! # the answer is lost
      again = game.reload.do_deduction_go_below!
      assert_equal "s:#{ROSS}", tokens(again).first
      assert_equal game.deduction_favour_cells(ROSS).sort, again[:body][:facts].keys.sort
      assert_equal true, again[:body][:case]['finale']
      game.player_state['globalVariables']["ded_ran:s:#{ROSS}"] = true
      game.save!
      third = game.reload.do_deduction_go_below!
      assert(tokens(third).all? { |t| t.start_with?('gb:') })
    end

    test 'go below answers with the cells its settle earned, and none without a settle' do
      game = graded
      open_fight!(game, ROSS, 1_000)
      ko!(game, ROSS)
      body = game.do_deduction_go_below![:body]
      assert_equal game.deduction_favour_cells(ROSS).sort, body[:facts].keys.sort
      assert(body[:facts].values.all? { |f| f.dig('deduction', 'suspect') == ROSS })
      assert_not graded.do_deduction_go_below![:body].key?(:facts)
    end

    test 'without a trigger nothing settles' do
      game = graded(globals: {})
      open_fight!(game, ROSS, 60_000)
      ko!(game, ROSS)
      assert_equal 'no_trigger', game.do_deduction_go_below![:body][:reason]
      assert_equal 'open', game.reload.player_state.dig('deduction', 'accusations', ROSS, 'state')
      assert_nil finale(game)
    end

    test 'a settle that cannot be graded refuses and stamps nothing' do
      game = graded
      open_fight!(game, ROSS, 60_000)
      ko!(game, ROSS)
      game.define_singleton_method(:deduction_truth) { raise BreakEscape::DeductionCase::InvalidCase, 'bad rule' }
      answer = game.do_deduction_go_below!
      assert_equal({ ok: false, reason: 'not_available' }, answer[:body])
      assert_nil finale(game)
      assert_not_equal true, game.player_state['globalVariables']['pq_finale']
      assert_equal 'open', game.player_state.dig('deduction', 'accusations', ROSS, 'state')
    end

    test 'a member still standing in an open fight is closed: an innocent counts for nothing, a cultist is missed' do
      game = graded
      open_fight!(game, ROSS, 60_000)
      open_fight!(game, VALE, 60_000)
      answer = game.do_deduction_go_below!
      assert_equal %w[closed closed], game.player_state['deduction']['accusations'].values_at(ROSS, VALE).map { |a| a['state'] }
      assert_equal [VALE], finale(game)['lost']
      assert(tokens(answer).all? { |t| t.start_with?('gb:') })
      assert_equal 'costly', game.player_state['globalVariables']['x_grade']
    end
  end
end
