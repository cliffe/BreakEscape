require 'test_helper'
require_relative '../../support/deduction_case_scenario'

# Dealt hearsay (roleSets) reaches the casebook: the bootstrap withholds a dealt hearsay card's entry until earned, so the
# NPC who says it (ink #grant_fact) earns it through POST deduction/fact. test_pq_quests, fixture A: Ife Nkem's
# heard_vale knot says pq_hs_vale_w; Sam Ross says no hearsay.
module BreakEscape
  class DeductionHearsayEarnTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    PATH = Engine.root.join('scenarios/test_pq_quests/scenario.json.erb')
    HS = 'pq_hs_vale_w'.freeze
    NKEM = 'ded_pq_nkem'.freeze
    ROSS = 'ded_pq_ross'.freeze

    setup do
      @player = break_escape_demo_users(:test_user)
      PlayerPreference.find_or_create_by!(player: @player) do |pref|
        pref.selected_sprite = 'female_hacker_hood_v2'
        pref.in_game_name    = 'TestAgent'
      end
    end

    def dealt_scenario(fixture: 'A')
      game = Game.new(scenario_data: JSON.parse(BreakEscape::ScenarioBinding.render(File.read(PATH))))
      game.deal_deduction_case!(seed: nil, fixture: fixture)
      game.scenario_data
    end

    def game_for(met: [NKEM, ROSS], globals: {}, earned_facts: nil, fixture: 'A')
      state = { 'encounteredNPCs' => met, 'globalVariables' => globals }
      state['earnedFacts'] = earned_facts if earned_facts
      DeductionCaseScenario.create(break_escape_missions(:ceo_exfil), @player, state: state, scenario: dealt_scenario(fixture: fixture))
    end

    def claim(game, body)
      post deduction_fact_game_url(game), params: body, as: :json
      assert_response :success
      response.parsed_body
    end

    def bootstrap(game)
      get scenario_game_url(game), as: :json
      assert_response :success
      response.parsed_body
    end

    def facts_of(body)
      body.dig('social', 'intelFacts') || body.dig('scenario', 'social', 'intelFacts') || {}
    end

    def deduction_of(body)
      body.dig('social', 'deduction') || body.dig('scenario', 'social', 'deduction') || {}
    end

    def dealt_entry(game)
      game.scenario_data.dig('social', 'intelFacts', HS)
    end

    test 'the NPC who says a dealt hearsay line earns it, once, with the dealt text and no debrief line' do
      %w[A B C].each do |fixture|
        game = game_for(fixture: fixture)
        before = bootstrap(game)
        assert_not_includes facts_of(before).keys, HS, "#{fixture}: unearned hearsay is withheld"
        assert_equal true, deduction_of(before)['hearsayClaims'], "#{fixture}: the constant claim flag ships"
        assert_not_includes before.to_json, "\"#{HS}\"", "#{fixture}: no payload before the claim carries the id"
        assert_not_includes JSON.generate(deduction_of(before).keys), 'hearsayIds'
        assert_not_includes before.to_json, dealt_entry(game)['text']
        cells_before = Array(game.reload.player_state.dig('deduction', 'earned'))

        body = claim(game, fact: HS, via: 'npc', id: NKEM)
        assert body['granted'], fixture
        assert_equal [HS], body['facts'].keys
        assert_equal dealt_entry(game)['text'], body['facts'][HS]['text']
        assert_equal dealt_entry(game)['hearsay']['clue'], body.dig('facts', HS, 'hearsay', 'clue')
        assert_not_includes response.body, 'debriefText'
        game.reload
        assert_includes game.player_state['earnedFacts'], HS
        assert_equal cells_before, Array(game.player_state.dig('deduction', 'earned')), 'hearsay is never a cell'

        again = claim(game, fact: HS, via: 'npc', id: NKEM)
        assert_equal body['facts'], again['facts'], 'a repeat replays the entry'
        assert_equal 1, game.reload.player_state['earnedFacts'].count(HS)

        after = bootstrap(game)
        assert_equal dealt_entry(game)['text'], facts_of(after).dig(HS, 'text'), "#{fixture}: an earned card ships after a reload"
        assert_not_includes after.to_json, 'debriefText'
      end
    end

    test 'said and the said label are withheld until the claim, whose answer carries them' do
      scenario = dealt_scenario
      entry = scenario.dig('social', 'intelFacts', HS)
      entry['hearsay']['said'] = 'Walked past the desk twice'
      entry['label'] = 'Heard from Ife: Walked past the desk twice'
      game = DeductionCaseScenario.create(break_escape_missions(:ceo_exfil), @player,
                                          state: { 'encounteredNPCs' => [NKEM], 'globalVariables' => {} }, scenario: scenario)
      assert_not_includes bootstrap(game).to_json, 'Walked past the desk twice'

      body = claim(game, fact: HS, via: 'npc', id: NKEM)
      assert_equal 'Walked past the desk twice', body.dig('facts', HS, 'hearsay', 'said')
      assert_equal 'Heard from Ife: Walked past the desk twice', body.dig('facts', HS, 'label')
    end

    test 'a claim from an NPC who does not say it, an unmet NPC, another route, an unknown id or a missing NPC is refused' do
      game = game_for(met: [ROSS])
      [{ fact: HS, via: 'npc', id: ROSS },          # met, but the line is not in Ross's story
       { fact: HS, via: 'npc', id: NKEM },          # says it, not met
       { fact: HS, via: 'object', id: 'pq_case' },  # not a talk route
       { fact: HS, via: 'osint' },
       { fact: HS, via: 'npc', id: 'nobody' },
       { fact: 'pq_hs_nope', via: 'npc', id: NKEM },
       { fact: 'pq_hs_ross_o', via: 'npc', id: ROSS }].each do |b| # a card with no intel fact
        assert_equal({ 'granted' => false, 'facts' => {} }, claim(game, b), b.inspect)
      end
      assert_not_includes Array(game.reload.player_state['earnedFacts']), HS
      assert_not_includes facts_of(bootstrap(game)).keys, HS
    end

    test 'the refusals for an id that does not exist, an undealt id and a dealt id this NPC does not say are identical' do
      game = game_for(met: [NKEM, ROSS])
      answers = [{ fact: 'pq_hs_nope', via: 'npc', id: ROSS },     # no such id
                 { fact: 'pq_hs_ross_o', via: 'npc', id: ROSS },   # a card that is not an intel fact (undealt here)
                 { fact: HS, via: 'npc', id: ROSS }].map do |b|    # dealt, but Ross does not say it
        post deduction_fact_game_url(game), params: b, as: :json
        [response.status, response.content_type, response.body]
      end
      assert_equal 1, answers.uniq.size, answers.inspect
      assert_equal 200, answers.first[0]
      assert_equal({ 'granted' => false, 'facts' => {} }, JSON.parse(answers.first[2]))
      assert_not_includes game.reload.player_state['earnedFacts'].to_a, HS
    end

    test 'a save whose hearsay global is already true recovers the entry on load only when the claim test passes' do
      game = game_for(globals: { "se_intel_#{HS}" => true })
      assert_equal dealt_entry(game)['text'], facts_of(bootstrap(game)).dig(HS, 'text'), 'the old save recovers'

      game = game_for(met: [ROSS], globals: { "se_intel_#{HS}" => true })
      assert_not_includes facts_of(bootstrap(game)).keys, HS, 'a global alone, without the speaker met, ships nothing'
    end

    test 'recovery on load grants nothing when no met NPC says the id' do
      [[], [ROSS]].each do |met|
        game = game_for(met: met, globals: { "se_intel_#{HS}" => true })
        body = bootstrap(game)
        assert_not_includes facts_of(body).keys, HS, met.inspect
        assert_not_includes body.to_json, dealt_entry(game)['text'], met.inspect
        assert_not_includes game.reload.player_state['earnedFacts'].to_a, HS, met.inspect
      end
    end

    test 'once earned, a repeat claim is answered from the stored fact, whoever it names' do
      game = game_for
      first = claim(game, fact: HS, via: 'npc', id: NKEM)
      assert first['granted']
      again = claim(game, fact: HS, via: 'npc', id: ROSS) # Ross does not say it: only the held fact can answer
      assert again['granted']
      assert_equal first['facts'], again['facts']
      assert_equal 1, game.reload.player_state['earnedFacts'].count(HS)
    end

    test 'a speaker whose talk a wrong name closed is refused' do
      game = game_for
      data = game.scenario_data.deep_dup # this game's stored copy only
      deduction = data['social']['deduction']
      deduction['stakes'] = (deduction['stakes'] || {}).merge('wrongNameClosesTalk' => true)
      deduction['verdicts'] = (deduction['verdicts'] || {}).merge('reveal' => 'now')
      state = game.player_state.merge('deduction' => { 'v' => 1, 'earned' => [],
                                                      'verdicts' => { NKEM => { 'outcome' => 'wrong_guilty' } } })
      game.update!(scenario_data: data, player_state: state)

      assert_equal({ 'granted' => false, 'facts' => {} }, claim(game, fact: HS, via: 'npc', id: NKEM))
      assert_not_includes game.reload.player_state['earnedFacts'].to_a, HS
    end

    test 'a scenario without roleSets is unchanged: no hearsayClaims, and a hearsay-shaped claim is refused' do
      data = DeductionCaseScenario.scenario
      data['social']['intelFacts']['hs_plain'] = { 'text' => 'Heard it.', 'label' => 'Heard',
                                                   'hearsay' => { 'suspect' => 'ded_a', 'clue' => 'clue_said', 'source' => 'witness' } }
      game = DeductionCaseScenario.create(break_escape_missions(:ceo_exfil), @player, state: { 'encounteredNPCs' => ['witness'] }, scenario: data)
      body = bootstrap(game)
      assert_not deduction_of(body).key?('hearsayClaims')
      assert_equal 'Heard it.', facts_of(body).dig('hs_plain', 'text'), 'undealt hearsay ships as before'
      assert_equal({ 'granted' => false, 'facts' => {} }, claim(game, fact: 'hs_plain', via: 'npc', id: 'witness'))
    end
  end
end
