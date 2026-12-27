require 'test_helper'
require_relative '../../support/deduction_t5'
require_relative '../../support/deduction_case_scenario'

# P10-S1, plan §11.9 "Public view" and T5 (§4.10 invariant 6): the deduction public view, and the
# byte-identical bootstrap and player_state of scenarios without `social.deduction`.
module BreakEscape
  class DeductionBootstrapTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    setup do
      @player = break_escape_demo_users(:test_user)
      PlayerPreference.find_or_create_by!(player: @player) do |pref|
        pref.selected_sprite = 'female_hacker_hood_v2'
        pref.in_game_name    = 'TestAgent'
      end
    end

    # ---------------------------------------------------------------- T5 goldens
    DeductionT5::SCENARIOS.each do |name|
      test "T5 #{name}: bootstrap and new player_state are byte-identical to the golden" do
        live = DeductionT5.opening(self, name, @player)
        assert_equal 200, live['status']
        assert_equal DeductionT5.golden(name, 'opening', live), JSON.pretty_generate(live)
      end
    end

    test 'T5: a game row stored before the change gains no deduction key on show and deduction/fact is 404' do
      game = DeductionT5.new_game('test_simple_success', @player)
      before = game.reload.player_state.deep_dup
      get scenario_game_url(game)
      assert_response :success
      %w[deductionCase deductionEffects deductionReveal].each { |k| assert_not response.parsed_body.key?(k), k }
      get game_url(game)
      assert_equal before, game.reload.player_state
      assert_not game.player_state.key?('serverDeductionGlobals')
      assert_not game.player_state.key?('deduction')
      post deduction_fact_game_url(game), params: { fact: 'x', via: 'npc', id: 'y' }, as: :json
      assert_response :not_found
      assert_equal({ 'error' => 'no case' }, response.parsed_body)
    end

    # ---------------------------------------------------------------- the public view (T10)
    def case_game(state = {})
      DeductionCaseScenario.create(break_escape_missions(:ceo_exfil), @player, state: state)
    end

    def bootstrap(game)
      get scenario_game_url(game)
      assert_response :success
      response.parsed_body
    end

    # EH1 "gone quiet": the bootstrap case view carries the quiet cell ids only when a route has closed
    test 'the bootstrap deductionCase has no quiet key at the start and lists the quiet cells once a closing global is true' do
      assert_not bootstrap(case_game)['deductionCase'].key?('quiet')
      view = bootstrap(case_game('globalVariables' => { 'gate_closed' => true }))['deductionCase']
      assert_equal ['c_b_closed'], view['quiet']
      assert_not_includes JSON.generate(view), 'gate_closed'
      assert_not_includes JSON.generate(view), 'witness'
    end

    test 'the bootstrap strips closedText from intel facts; only a closed route text arrives, in quietText' do
      with_texts = lambda do |state|
        game = case_game(state)
        data = game.scenario_data.deep_dup
        data.dig('social', 'intelFacts', 'c_a_said', 'deduction', 'routes')[0]['closedText'] = 'Earned route words.'
        routes = data.dig('social', 'intelFacts', 'c_b_closed', 'deduction', 'routes')
        routes[0]['closedText'] = 'Closed route words.'
        routes << { 'via' => 'object', 'id' => 'desk', 'place' => 'the desk', 'closedText' => 'Open route words.' }
        game.update!(scenario_data: data)
        bootstrap(game)
      end

      body = with_texts.call('deduction' => { 'v' => 1, 'earned' => ['c_a_said'] }, 'globalVariables' => { 'gate_closed' => true })
      entry = body.dig('social', 'intelFacts', 'c_a_said')
      assert_equal 'ded_a', entry.dig('deduction', 'suspect')
      assert(entry.dig('deduction', 'routes').none? { |r| r.key?('closedText') })
      assert_equal({ 'c_b_closed' => 'Closed route words.' }, body.dig('deductionCase', 'quietText'))
      ['Earned route words.', 'Open route words.'].each { |s| assert_not_includes JSON.generate(body), s }
      assert_equal 1, JSON.generate(body).scan('Closed route words.').size

      body = with_texts.call({})
      assert_not body['deductionCase'].key?('quietText')
      ['Closed route words.', 'Open route words.'].each { |s| assert_not_includes JSON.generate(body), s }
    end

    test 'a slot emptyHint reaches the browser with the slot' do
      game = case_game
      data = game.scenario_data.deep_dup
      data['social']['deduction']['slots'][0]['emptyHint'] = 'Ask at the desk.'
      game.update!(scenario_data: data)
      slots = bootstrap(game).dig('social', 'deduction', 'slots')
      assert_equal 'Ask at the desk.', slots[0]['emptyHint']
      assert_not slots[1].key?('emptyHint')
    end

    REMOVED = %w[solution escalation onClose onEarn allowEarly].freeze

    test 'the public view drops every removed key and keeps the public ones as authored' do
      authored = DeductionCaseScenario.deduction
      view = bootstrap(case_game).dig('social', 'deduction')
      REMOVED.each { |k| assert_not view.key?(k), k }
      %w[onRightGuilty onWrongGuilty onMissedGuilty onRightClear suspects twistNote].each do |k|
        assert_not view['stakes'].key?(k), "stakes.#{k}"
      end
      assert_equal({ 'heading' => 'Debrief' }, view['debrief'])
      assert_equal({ 'ded_b' => { 'unlockFact' => 'c_b_office', 'room' => 'lobby', 'item' => 'mug' } }, view['favours'])
      %w[title verdictNoun suspects slots clues profiles guiltyCount brief verdicts closeHint strings nudge].each do |k|
        assert_equal authored[k], view[k], k
      end
      assert_equal authored['stakes'].slice('rigidity', 'disclosure', 'briefText', 'retry', 'solvedTask'), view['stakes']
      text = JSON.generate(view)
      ['It was A all along.', 'note text', 'B helped.', 'secret twist', 'a_key_sighted', 'insider"}'].each do |s|
        assert_not text.include?(s), s
      end
    end

    test 'the skeleton is exact: one entry per cell in fact order, suspect and slot only (plus gates where every route is closable)' do
      game = case_game
      skeleton = bootstrap(game).dig('social', 'deduction', 'skeleton')
      # fact order is the stored scenario's (jsonb keeps its own key order)
      assert_equal DeductionRoutes.cell_ids(game.reload.scenario_data), skeleton.keys
      assert_equal DeductionCaseScenario::CELLS.sort, skeleton.keys.sort
      assert_equal({ 'suspect' => 'ded_a', 'slot' => 'motive' }, skeleton['c_a_motive'])
      assert(skeleton.values.all? { |v| (v.keys - %w[gates]).sort == %w[slot suspect] })
      facts = game.reload.scenario_data.dig('social', 'intelFacts')
      skeleton.each do |id, v|
        routes = facts.dig(id, 'deduction', 'routes') || []
        closable = routes.any? && routes.all? { |r| Array(r['closedBy']).any? }
        assert_equal closable, v.key?('gates'), "#{id}: gates only when every route is closable"
      end
    end

    test 'unearned cells are absent from intelFacts and an earned cell is present with its deduction field' do
      facts = bootstrap(case_game).dig('social', 'intelFacts')
      assert_empty facts.keys & DeductionCaseScenario::CELLS
      assert facts.key?('open_fact')

      facts = bootstrap(case_game('deduction' => { 'v' => 1, 'earned' => ['c_a_said'] })).dig('social', 'intelFacts')
      assert_equal ['c_a_said'], facts.keys & DeductionCaseScenario::CELLS
      assert_equal 'ded_a', facts.dig('c_a_said', 'deduction', 'suspect')
    end

    test 'the bootstrap carries the case view, and deductionReveal only once disclosed' do
      body = bootstrap(case_game)
      assert_equal({ 'verdicts' => {}, 'closed' => false, 'retry' => 'none', 'disclosed' => false, 'finished' => false,
                     'favours' => [], 'outcomes' => {}, 'deduced' => {}, 'earned' => [], 'fadedEarned' => [] }, body['deductionCase'])
      assert_equal [], body['deductionEffects']
      assert_not body.key?('deductionReveal')

      rec = { 'v' => 1, 'earned' => [], 'closed' => true, 'disclosed' => true,
              'verdicts' => { 'ded_a' => { 'value' => 'guilty', 'kind' => 'report', 'outcome' => 'right_guilty' } } }
      body = bootstrap(case_game('deduction' => rec))
      assert_equal 'It was A all along.', body.dig('deductionReveal', 'closingLine')
      assert_equal 'right_guilty', body.dig('deductionReveal', 'suspects', 'ded_a', 'outcome')
      assert_equal({ 'ded_a' => 'right_guilty' }, body.dig('deductionCase', 'outcomes'))
      assert_not body.dig('social', 'deduction').key?('solution')
    end

    test 'deductionEffects drop an effect whose ded_ran mark is stored, in the payload only' do
      effects = [{ 'token' => 'v:ded_a', 'actions' => [{ 'type' => 'toast' }] }, { 'token' => 'close', 'actions' => [] }]
      game = case_game('deduction' => { 'v' => 1, 'earned' => [], 'effects' => effects },
                       'globalVariables' => { 'ded_ran:v:ded_a' => true })
      assert_equal ['close'], bootstrap(game)['deductionEffects'].map { |e| e['token'] }
      assert_equal 2, game.reload.player_state.dig('deduction', 'effects').length
    end

    # X3 R3-1, R3-3: a string or object `facts` on a trigger or timer grant_facts is coerced, numbered and withheld.
    [['a string', ->(id) { id }], ['an object', ->(id) { { id => true } }]].each do |label, wrap|
      { 'triggers' => %w[t_desk c_b_trig], 'timers' => %w[tm1 c_b_timer] }.each do |list, (src, cell)|
        test "#{label} facts on a #{list.chomp('s')} grant_facts never ships its cell id raw (X3 R3-1)" do
          scenario = DeductionCaseScenario.scenario
          scenario[list].find { |x| x['id'] == src }['actions'] = [{ 'type' => 'grant_facts', 'facts' => wrap.call(cell) }]
          game = DeductionCaseScenario.create(break_escape_missions(:ceo_exfil), @player, scenario: scenario)
          body = bootstrap(game)
          assert_not_includes JSON.generate(body.except('social')), cell # the public skeleton names every cell
          assert_empty DeductionCaseScenario.cell_ties(body)
          shipped = body[list].find { |x| x['id'] == src }['actions'][0]
          assert_equal [], shipped['facts']
          assert_equal 0, shipped['route']
          # the numbered copy and cell_grants agree: the route claim is granted and the cell earned (X3 R4-3)
          post deduction_fact_game_url(game), params: { via: list.chomp('s'), id: src, n: 0 }, as: :json
          assert_response :success
          assert response.parsed_body['granted'], "claim refused: #{response.parsed_body}"
          assert_includes game.reload.player_state.dig('deduction', 'earned'), cell
        end
      end
    end

    test 'no cell tie ships in the bootstrap: triggers, timers, hooks and the playerInventory echo' do
      item = { 'id' => 'card', 'type' => 'keycard', 'name' => 'Card', 'revealsFacts' => %w[c_a_said plain_fact] }
      game = case_game('inventory' => [item])
      body = bootstrap(game)
      assert_empty DeductionCaseScenario.cell_ties(body)
      assert_equal ['t_desk'], body['triggers'].map { |t| t['id'] }
      assert_equal({ 'type' => 'grant_fact', 'route' => 0 }, body['triggers'][0]['actions'][0])
      assert_equal({ 'type' => 'grant_fact', 'route' => 0 }, body['timers'][0]['actions'][0])
      assert_equal ['plain_fact'], body['playerInventory'][0]['revealsFacts']
      assert_equal %w[c_a_said plain_fact], game.reload.player_state['inventory'][0]['revealsFacts']
    end
  end
end
