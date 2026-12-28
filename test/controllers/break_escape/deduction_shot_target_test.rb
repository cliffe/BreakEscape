# frozen_string_literal: true

require 'test_helper'
require_relative '../../support/deduction_case_scenario'

# shot.accuses "target" (K0): a shot accuses only its target, and a new accusation needs the player in the target's
# server-known room. The setting is on in test_shot_target (Vale and Ross in the hall, Nkem in the snug) and absent in
# test_body_search (all three in the hall), whose results must stay exactly as on main.
module BreakEscape
  class DeductionShotTargetTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    VALE = 'ded_pq_vale'
    ROSS = 'ded_pq_ross'
    NKEM = 'ded_pq_nkem'
    STEWARD = 'bs_steward'
    ROUNDS = 'bs_rounds'
    NOW = Time.utc(2026, 12, 27, 12, 0, 0)
    NOW_MS = (NOW.to_f * 1000).to_i

    setup do
      @player = break_escape_demo_users(:test_user)
      PlayerPreference.find_or_create_by!(player: @player) do |pref|
        pref.selected_sprite = 'female_hacker_hood_v2'
        pref.in_game_name    = 'TestAgent'
      end
    end

    def scenario(name)
      path = Engine.root.join("scenarios/#{name}/scenario.json.erb")
      data = JSON.parse(BreakEscape::ScenarioBinding.render(File.read(path)))
      case_obj = data.dig('rooms', 'pq_hall', 'objects').find { |o| o['id'] == 'bs_display_case' }
      data['startItemsInInventory'] << case_obj['contents'].first.dup
      game = Game.new(scenario_data: data)
      game.deal_deduction_case!(seed: nil, fixture: 'A')
      game.scenario_data
    end

    def game_for(name = 'test_shot_target', data: nil, room: 'pq_hall')
      state = { 'currentRoom' => room, 'unlockedRooms' => %w[pq_hall pq_snug], 'unlockedObjects' => [],
                'encounteredNPCs' => [VALE, ROSS, NKEM, STEWARD] }
      DeductionCaseScenario.create(break_escape_missions(:ceo_exfil), @player, state: state, scenario: data || scenario(name))
    end

    def shoot(game, target, members: [], id: SecureRandom.hex(6), extra: {})
      post deduction_shot_game_url(game), params: { target: target, members: members, shotId: id }.merge(extra), as: :json
      response.parsed_body
    end

    def state(game)
      game.reload.player_state
    end

    def accusations(game)
      state(game).dig('deduction', 'accusations') || {}
    end

    def rounds(game)
      state(game).dig('globalVariables', ROUNDS)
    end

    def noise(game)
      state(game).dig('doom', 'applied', 'shot').to_i
    end

    def edit(game)
      g = game.reload
      yield g.player_state
      g.save!
    end

    def assert_refused(game, reason, target, members: [VALE, ROSS, NKEM], id: SecureRandom.hex(6), extra: {})
      before = state(game).deep_dup
      body = shoot(game, target, members: members, id: id, extra: extra)
      assert_response :unprocessable_entity, "#{reason}: #{target.inspect}"
      assert_equal({ 'ok' => false, 'reason' => reason }, body, "target #{target.inspect}")
      assert_equal before, state(game), "#{reason} spent or wrote something"
    end

    def assert_fired(body, left)
      assert_equal [true, left], body.values_at('ok', 'rounds')
    end

    # A clues-by-topic case: `dealt` false leaves it as a failed deal (deduction_topic_undealt?), true gives it a deal.
    def topic_case!(game, dealt:, early_catch: false)
      g = game.reload
      tc = {}
      tc['dealt'] = { 'tiles' => {} } if dealt
      tc['earlyCatch'] = { 'doomSource' => 'shot' } if early_catch
      g.scenario_data['social']['deduction']['topicClues'] = tc
      g.save!
      game
    end

    # ---- a failed topic deal (not_dealt): the shot is refused like the accusation, before anything is spent ------

    { 'absent' => 'test_body_search', 'on' => 'test_shot_target' }.each do |setting, name|
      test "#{setting}: a failed topic deal refuses a shot at a member with nothing spent, as an accusation is" do
        game = topic_case!(game_for(name), dealt: false)
        post deduction_accuse_game_url(game), params: { suspect: VALE }, as: :json
        assert_equal({ 'ok' => false, 'reason' => 'not_dealt' }, response.parsed_body)
        assert_refused(game, 'not_dealt', VALE)
        assert_refused(game, 'not_dealt', VALE, members: [])
        assert_equal [{}, 6, 0], [accusations(game), rounds(game), noise(game)]
        assert_nil state(game).dig('deduction', 'shots'), 'no shot recorded, so a retry is a new shot'
      end

      test "#{setting}: a failed topic deal still lets a shot at a fighter or the creature through, accusing nobody" do
        data = scenario(name)
        creature = JSON.parse(data['rooms']['pq_hall']['npcs'].find { |n| n['id'] == 'bs_bruiser' }.to_json)
        data['rooms']['pq_hall']['npcs'] << creature.merge('id' => 'bs_tide', 'tideCreature' => true)
        game = topic_case!(game_for(data: data), dealt: false)
        assert_fired(shoot(game, 'bs_bruiser'), 5)
        assert_fired(shoot(game, 'bs_tide', members: [VALE]), 4)
        assert_equal [{}, 2], [accusations(game), noise(game)]
      end
    end

    # CF5 (minor 3): only a shot whose own target is a member is refused; the calm members in the line are left out
    test 'absent: a failed topic deal still fires at a fighter, leaving the calm members in the line unaccused' do
      game = topic_case!(game_for('test_body_search'), dealt: false)
      assert_fired(shoot(game, 'bs_bruiser', members: [ROSS, VALE]), 5)
      assert_equal [{}, 5, 1], [accusations(game), rounds(game), noise(game)]
      assert_refused(game, 'not_dealt', ROSS, members: [ROSS, VALE])
      assert_equal [{}, 5, 1], [accusations(game), rounds(game), noise(game)]
    end

    # CF6: the answer says the members in the line were left out, so the browser turns none of them. It depends only
    # on the request and the scenario's member list: each member alone, whatever their role, gets the same answer.
    test 'absent: a fighter shot that leaves members out answers members false, the same whoever is in the line' do
      game = topic_case!(game_for('test_body_search'), dealt: false)
      answers = [VALE, ROSS, NKEM].each_with_index.map do |member, i|
        body = shoot(game, 'bs_bruiser', members: [member], id: "cf6-#{i}")
        assert_fired(body, 5 - i)
        assert_equal false, body['members'], member
        body.except('rounds', 'serverGlobals', 'doom', 'doomEffects')
      end
      assert_equal [{ 'ok' => true, 'members' => false }], answers.uniq
      # a lost first answer is retried under the same id: the retry says it too
      before = state(game).deep_dup
      assert_equal false, shoot(game, 'bs_bruiser', members: [VALE], id: 'cf6-0')['members']
      assert_equal before, state(game)
      # nobody left out: the field is absent, on the first answer and on its retry
      [[[], 'cf6-none'], [[STEWARD, 'nobody'], 'cf6-staff']].each do |members, id|
        2.times { assert_not shoot(game, 'bs_bruiser', members: members, id: id).key?('members'), members.inspect }
      end
      assert_equal({}, accusations(game))
    end

    test 'a dealt case never answers with a members field' do
      game = topic_case!(game_for('test_body_search'), dealt: true)
      body = shoot(game, 'bs_bruiser', members: [ROSS, VALE])
      assert_fired(body, 5)
      assert_not body.key?('members')
    end

    # topicClues.earlyCatch: a shot at somebody the player's found clues already prove opens a proved accusation, as a
    # punch does; one at a member with no found cells carries no 'proved' key. With and without the setting.
    { 'absent' => 'test_body_search', 'on' => 'test_shot_target' }.each do |setting, name|
      test "#{setting}: a shot at a member already proved by found clues counts as proved" do
        data = scenario(name)
        facts = data.dig('social', 'intelFacts')
        { 'pq_vale_w' => 'w_mark', 'pq_vale_o' => 'o_mark' }.each do |id, clue|
          assert facts[id].is_a?(Hash), "#{name} has #{id}"
          (facts[id]['deduction'] ||= {})['clue'] = clue
        end
        game = topic_case!(game_for(data: data), dealt: true, early_catch: true)
        edit(game) { |ps| (ps['deduction'] ||= {})['earned'] = %w[pq_vale_w pq_vale_o] } # found, no told origin
        assert_fired(shoot(game, VALE, members: [VALE, ROSS]), 5)
        assert_fired(shoot(game, ROSS), 4) if setting == 'on'
        assert_equal true, accusations(game).dig(VALE, 'proved'), "#{setting}: the proved member"
        assert_equal 'open', accusations(game).dig(ROSS, 'state'), "#{setting}: the other member is accused"
        assert_not accusations(game)[ROSS].key?('proved'), "#{setting}: no found cells, no proved key"
      end
    end

    # ---- the setting absent: the lodge's path, full results -------------------------------------------------------

    test 'absent: target plus named members, an ineligible one, staff and junk give exactly main\'s record' do
      travel_to(NOW) do
        game = game_for('test_body_search')
        edit(game) { |ps| ps['deduction'] = (ps['deduction'] || {}).merge('accusations' => { NKEM => { 'at' => 1, 'state' => 'settled' } }) }
        body = shoot(game, VALE, members: [ROSS, NKEM, STEWARD, 'nobody', 7])
        assert_response :ok
        assert_equal %w[doom doomEffects ok rounds serverGlobals], body.keys.sort
        assert_fired(body, 5)
        assert_equal({ VALE => { 'at' => NOW_MS - 4000, 'state' => 'open' }, ROSS => { 'at' => NOW_MS, 'state' => 'open' },
                       NKEM => { 'at' => 1, 'state' => 'settled' } }, accusations(game))
        assert_equal [5, 1], [rounds(game), noise(game)]
      end
    end

    test 'absent: a repeat shotId answers the stored count and writes nothing' do
      game = game_for('test_body_search')
      shoot(game, VALE, members: [ROSS], id: 'k0-one')
      before = state(game).deep_dup
      assert_fired(shoot(game, VALE, members: [NKEM], id: 'k0-one'), 5)
      assert_equal before, state(game)
      assert_equal [ROSS, VALE], accusations(game).keys.sort
    end

    test 'absent: a punch (accuse) opens one accusation and spends no round or noise' do
      travel_to(NOW) do
        game = game_for('test_body_search')
        post deduction_accuse_game_url(game), params: { suspect: VALE }, as: :json
        assert_response :ok
        assert_equal({ 'ok' => true }, response.parsed_body)
        assert_equal({ VALE => { 'at' => NOW_MS, 'state' => 'open' } }, accusations(game))
        assert_equal [6, 0], [rounds(game), noise(game)]
      end
    end

    test 'absent: a finale shot and a shot at the creature accuse nobody' do
      data = scenario('test_body_search')
      data['rooms']['pq_hall']['npcs'].find { |n| n['id'] == 'bs_bruiser' }['tideCreature'] = true
      game = game_for(data: data)
      assert_fired(shoot(game, 'bs_bruiser', members: [VALE]), 5)
      assert_equal [{}, 1], [accusations(game), noise(game)]
      edit(game) { |ps| ps['deduction'] = (ps['deduction'] || {}).merge('finale' => { 'standing' => [ROSS] }) }
      assert_fired(shoot(game, ROSS, members: [VALE, ROSS]), 4)
      assert_equal [{}, 1], [accusations(game), noise(game)]
    end

    test 'absent: a suspect in another room is still accused and the round spent' do
      travel_to(NOW) do
        game = game_for('test_body_search', room: 'pq_snug')
        assert_fired(shoot(game, VALE), 5)
        assert_equal({ VALE => { 'at' => NOW_MS - 4000, 'state' => 'open' } }, accusations(game))
        assert_equal [5, 1, 'pq_snug'], [rounds(game), noise(game), state(game)['currentRoom']]
      end
    end

    # ---- the setting on -------------------------------------------------------------------------------------------

    test 'on: one shot is one accusation; client members and a client room are ignored' do
      travel_to(NOW) do
        game = game_for
        body = shoot(game, VALE, members: [ROSS, NKEM], extra: { currentRoom: 'pq_snug', room: 'pq_snug' })
        assert_response :ok
        assert_fired(body, 5)
        assert_equal({ VALE => { 'at' => NOW_MS - 4000, 'state' => 'open' } }, accusations(game))
        assert_equal [5, 1, 'pq_hall'], [rounds(game), noise(game), state(game)['currentRoom']]
      end
    end

    test 'on: a target in another room is not_here, and a client-claimed room does not help' do
      game = game_for
      assert_refused(game, 'not_here', NKEM)
      assert_refused(game, 'not_here', NKEM, extra: { currentRoom: 'pq_snug', room: 'pq_snug' })
      edit(game) { |ps| ps['currentRoom'] = 'pq_snug' }
      assert_fired(shoot(game, NKEM), 5)
      assert_equal [NKEM], accusations(game).keys
    end

    test 'on: unknown, blank and non-string targets are bad_target' do
      game = game_for
      ['nobody', '', nil, 7, [VALE], { 'id' => VALE }].each { |t| assert_refused(game, 'bad_target', t) }
    end

    test 'on: a suspect who has left the room or the mission is not_here' do
      game = game_for
      edit(game) { |ps| ps['npcVisibility'] = { VALE => false } }
      assert_refused(game, 'not_here', VALE)
      edit(game) { |ps| ps['room_states'] = { 'pq_hall' => { 'npcs_removed' => [ROSS] } } }
      assert_refused(game, 'not_here', ROSS)
    end

    test 'on: down, settled or revealed is bad_target' do
      game = game_for
      edit(game) { |ps| ps['npcHostility'] = { VALE => { 'ko' => true } } }
      assert_refused(game, 'bad_target', VALE)
      edit(game) { |ps| ps['deduction'] = (ps['deduction'] || {}).merge('accusations' => { ROSS => { 'at' => 1, 'state' => 'settled' } }) }
      assert_refused(game, 'bad_target', ROSS)
      edit(game) do |ps|
        ps['currentRoom'] = 'pq_snug'
        ps['deduction']['accusations'][NKEM] = { 'at' => 1, 'state' => 'lost', 'result' => 'beaten' }
      end
      assert_refused(game, 'bad_target', NKEM)
    end

    test 'on: an open accusation still standing skips the room check, and the shot is the finishing blow' do
      travel_to(NOW) do
        game = game_for(room: 'pq_snug')
        edit(game) { |ps| ps['deduction'] = (ps['deduction'] || {}).merge('accusations' => { VALE => { 'at' => NOW_MS, 'state' => 'open' } }) }
        assert_fired(shoot(game, VALE), 5)
        assert_equal({ VALE => { 'at' => NOW_MS - 4000, 'state' => 'open' } }, accusations(game))
      end
    end

    test 'on: the npcs_added room wins over the scenario room' do
      game = game_for(room: 'pq_snug')
      edit(game) do |ps|
        ps['room_states'] = { 'pq_snug' => { 'npcs_removed' => [NKEM] }, 'pq_hall' => { 'npcs_added' => [{ 'id' => NKEM }] } }
      end
      assert_refused(game, 'not_here', NKEM)
      edit(game) { |ps| ps['currentRoom'] = 'pq_hall' }
      assert_fired(shoot(game, NKEM), 5)
    end

    test 'on: the same shotId twice spends one round; an older id replays its own answer' do
      game = game_for
      assert_fired(shoot(game, VALE, id: 'k0-a'), 5)
      assert_fired(shoot(game, ROSS, id: 'k0-b'), 4)
      before = state(game).deep_dup
      assert_fired(shoot(game, VALE, id: 'k0-a'), 5)
      assert_fired(shoot(game, ROSS, id: 'k0-b'), 4)
      assert_equal before, state(game)
    end

    test 'on: a retry after a lost answer gets the stored answer even after the player or target moved' do
      game = game_for
      assert_fired(shoot(game, VALE, id: 'k0-lost'), 5)
      edit(game) do |ps|
        ps['currentRoom'] = 'pq_snug'
        ps['npcVisibility'] = { VALE => false }
      end
      before = state(game).deep_dup
      body = shoot(game, VALE, id: 'k0-lost')
      assert_response :ok
      assert_fired(body, 5)
      assert_equal before, state(game)
    end

    test 'on: finale shots, rite figures, fighters and the creature skip the room check as on main' do
      data = scenario('test_shot_target')
      data['social']['deduction']['accusation'] = (data['social']['deduction']['accusation'] || {}).merge('riteMembers' => { ROSS => 'rite_ross' })
      data['rooms']['pq_hall']['npcs'] << { 'id' => 'rite_ross', 'displayName' => 'rite_ross', 'npcType' => 'person',
                                            'position' => { 'x' => 2, 'y' => 2 }, 'behavior' => { 'pushable' => false } }
      creature = JSON.parse(data['rooms']['pq_hall']['npcs'].find { |n| n['id'] == 'bs_bruiser' }.to_json)
      data['rooms']['pq_hall']['npcs'] << creature.merge('id' => 'bs_tide', 'tideCreature' => true)
      game = game_for(data: data, room: 'pq_snug')
      assert_fired(shoot(game, 'bs_bruiser'), 5)
      assert_fired(shoot(game, 'bs_tide'), 4)
      assert_equal [{}, 2], [accusations(game), noise(game)]
      edit(game) { |ps| ps['deduction'] = (ps['deduction'] || {}).merge('finale' => { 'standing' => [ROSS] }) }
      assert_fired(shoot(game, ROSS), 3)
      assert_fired(shoot(game, 'rite_ross'), 2)
      assert_equal [{}, 2], [accusations(game), noise(game)]
    end
  end
end
