# frozen_string_literal: true

require 'test_helper'
require_relative '../../support/helpdesk_reenrol_scenario'

module BreakEscape
  # GET /ink is what a conversation start fetches. It records the NPC as encountered, but only when
  # the server already counts the NPC's room as served (unlocked or the start room), or, for a needs
  # walker (a `needs` or `interests` block), a room of its scenario needsRooms leash. A form POST made
  # straight after a talk (the helpdesk reset) can beat the room GET; this closes that race without
  # trusting a client claim.
  class InkTalkEncounterTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers
    include NetworkRequests

    HS = HelpdeskRouteScenario
    STORY = 'scenarios/ink/test-npc.json'

    # `state` merges into player_state; the block may change the scenario before the game is made.
    def build(met: [], unlocked: NetworkRequests::OPEN_ROOMS.dup, state: {})
      data = HS.scenario
      data['rooms']['lobby']['npcs'].each { |n| n['storyPath'] = STORY }
      data['rooms']['lobby']['connections']['south'] = 'locked_office'
      data['rooms']['locked_office'] = {
        'type' => 'room_office', 'connections' => { 'north' => 'lobby' }, 'locked' => true,
        'lockType' => 'pin', 'requires' => '4821',
        'npcs' => [{ 'id' => 'hidden_boss', 'displayName' => 'Hidden Boss', 'npcType' => 'person',
                     'position' => { 'x' => 3, 'y' => 3 }, 'storyPath' => STORY }]
      }
      data['rooms']['locked_office']['npcs'] << { 'id' => 'wanderer', 'displayName' => 'Wanderer', 'npcType' => 'person',
                                                  'position' => { 'x' => 4, 'y' => 4 }, 'storyPath' => STORY }
      data['rooms']['lobby']['objects'] << { 'id' => 'story_terminal', 'type' => 'pc', 'name' => 'Terminal', 'storyPath' => STORY }
      data['social'] = (data['social'] || {}).merge('characters' => { 'pierce' => {
        'displayName' => 'Pierce', 'channels' => { 'email' => 'pierce_mail' }, 'emailRecord' => { 'storyPath' => STORY }
      } })
      yield data if block_given?
      build_network_game({ 'encounteredNPCs' => met, 'unlockedRooms' => unlocked }.merge(state), data)
    end

    def met
      @game.reload.player_state['encounteredNPCs']
    end

    def talk(npc)
      get ink_game_url(@game), params: { npc: npc }
      response
    end

    def ask
      post game_path('helpdesk/request'),
           params: { desk_id: 'it_desk', username: 'sokafor', what: 'password', answers: HS::RIGHT_SAM }, as: :json
      response.parsed_body
    end

    test 'a talk in a served room records the NPC before the room GET has' do
      build
      assert_not_includes met, 'ria'
      talk('ria')
      assert_response :success
      assert_includes met, 'ria'
      assert_equal 1, met.count('ria')
    end

    test 'a talk records only the NPC talked to, not the others in the room' do
      build
      talk('ria')
      assert_equal ['ria'], met
    end

    test 'a talk for an NPC behind a room the server has not served records nothing' do
      build
      talk('hidden_boss')
      assert_response :success
      assert_not_includes met, 'hidden_boss'
    end

    test 'hostile: a locked-room NPC talked to leaves the helpdesk refusing, as now' do
      data = HS.scenario('npc' => 'hidden_boss')
      build
      @game.update!(scenario_data: @game.scenario_data.merge('helpdesks' => data['helpdesks']))
      talk('hidden_boss')
      body = ask
      assert_response :unprocessable_entity
      assert_equal 'unavailable', body['reason']
      assert_not_includes met, 'hidden_boss'
    end

    test 'a forged or unknown npc id records nothing' do
      build
      before = met.dup
      talk('no_such_npc')
      assert_response :not_found
      talk("ria\u0000")
      assert_equal before, met
      talk('')
      assert_response :bad_request
      assert_equal before, met
    end

    test 'a client-sent room id is ignored: only the server-recorded rooms count' do
      build
      get ink_game_url(@game), params: { npc: 'hidden_boss', room: 'lobby', room_id: 'lobby', currentRoom: 'lobby' }
      assert_not_includes met, 'hidden_boss'
    end

    test 'EH1: an NPC whose only reached room is a route room is not recorded at talk' do
      build(state: { 'npcRouteRooms' => ['locked_office'] })
      assert_equal true, @game.reload.in_npc_route_room?('locked_office')
      assert_equal 200, talk('hidden_boss').status
      assert_not_includes met, 'hidden_boss'
    end

    test 'the start room counts although it is not in unlockedRooms' do
      build(unlocked: [])
      assert_not_includes @game.reload.player_state['unlockedRooms'], 'lobby'
      talk('ria')
      assert_includes met, 'ria'
      talk('hidden_boss')
      assert_not_includes met, 'hidden_boss'
    end

    test 'the awareness world room counts although it is not unlocked' do
      build do |data|
        data['social'] = data['social'].merge('awarenessEpisode' => { 'world' => { 'room' => 'locked_office' } })
      end
      talk('hidden_boss')
      assert_includes met, 'hidden_boss'
    end

    test 'an NPC removed from a reached room is not recorded; one added to it is' do
      build(state: { 'room_states' => { 'lobby' => { 'npcs_removed' => ['ria'],
                                                     'npcs_added' => [{ 'id' => 'wanderer' }] } } })
      assert_equal 200, talk('ria').status
      assert_not_includes met, 'ria'
      assert_equal 200, talk('wanderer').status
      assert_includes met, 'wanderer'
    end

    test 'a room object or a headless mail record with a storyPath records nothing' do
      build
      before = met.dup
      # Both resolve and the story is served (room objects and the mail runner fetch /ink), yet
      # neither names a room NPC, so the list must not move.
      assert_equal 200, talk('story_terminal').status
      assert_equal before, met
      assert_equal 200, talk('pierce_mail').status
      assert_equal before, met
    end

    test 'an already-met NPC is not added twice and nothing is written' do
      build(met: %w[ria])
      stamp = @game.reload.updated_at
      talk('ria')
      talk('ria')
      assert_equal 1, met.count('ria')
      assert_equal stamp, @game.reload.updated_at
    end

    # Needs walker leash (eh_lodge ded_l_secretary shape): the walker's home room is locked, and it
    # roams its scenario needsRooms leash. The leash counts at talk only from the scenario.
    WALKER_NOTE = { 'type' => 'notes', 'id' => 'wanderer_note', 'name' => 'Rota', 'takeable' => true }.freeze

    # `walks: false` leaves out the needs block, so the engine would never walk the NPC
    def build_walker(leash, walks: true, avoid: nil, **opts)
      build(**opts) do |data|
        data['rooms']['vault'] = { 'type' => 'room_office', 'connections' => { 'west' => 'locked_office' },
                                   'locked' => true, 'lockType' => 'pin', 'requires' => '9137' }
        data['rooms']['locked_office']['connections']['east'] = 'vault'
        wanderer = data['rooms']['locked_office']['npcs'].find { |n| n['id'] == 'wanderer' }
        wanderer['needsRooms'] = leash
        wanderer['needsAvoidRooms'] = avoid if avoid
        wanderer['needs'] = { 'coffee' => { 'initial' => 50 } } if walks
        wanderer['itemsHeld'] = [WALKER_NOTE.dup]
      end
    end

    def give_from(npc)
      post inventory_game_url(@game), params: { action_type: 'add', item: WALKER_NOTE, source_npc_id: npc }, as: :json
      response
    end

    test 'walker leash: a locked-home walker talked to with an earned leash room is recorded, then can give' do
      build_walker(%w[locked_office lobby])
      assert_not @game.reload.room_earned?('locked_office')
      assert_equal 200, talk('wanderer').status
      assert_includes met, 'wanderer'
      assert_equal 1, met.count('wanderer')
      res = give_from('wanderer')
      assert_equal 200, res.status, res.body
      assert_includes @game.reload.player_state['inventory'].map { |i| i['id'] }, 'wanderer_note'
    end

    test 'walker leash: no earned leash room records nothing and the give is still refused' do
      build_walker(%w[locked_office vault])
      assert_equal 200, talk('wanderer').status
      assert_not_includes met, 'wanderer'
      assert_equal false, @game.reload.npc_talk_encounter_due?('wanderer')
      res = give_from('wanderer')
      assert_equal 422, res.status
      # the "NPC not encountered" refusal, masked as an invented item while the home room is
      # unreached (S4b R2 N2), so the answer does not name the NPC
      assert_match(/Item not found in scenario/, res.parsed_body['message'])
      assert_not_includes Array(@game.reload.player_state['inventory']).map { |i| i['id'] }, 'wanderer_note'
    end

    test 'walker leash: a route room in the leash does not count' do
      build_walker(%w[locked_office vault], state: { 'npcRouteRooms' => ['vault'] })
      talk('wanderer')
      assert_not_includes met, 'wanderer'
    end

    test 'walker leash: a walker removed from its home room gets no leash encounter' do
      build_walker(%w[locked_office lobby],
                   state: { 'room_states' => { 'locked_office' => { 'npcs_removed' => ['wanderer'] } } })
      talk('wanderer')
      assert_not_includes met, 'wanderer'
    end

    test 'walker leash: needsRooms without a needs or interests block is not a walker, so no leash encounter' do
      build_walker(%w[locked_office lobby], walks: false)
      assert_equal 200, talk('wanderer').status
      assert_not_includes met, 'wanderer'
      assert_equal false, @game.reload.npc_talk_encounter_due?('wanderer')
      assert_equal 422, give_from('wanderer').status
    end

    test 'walker leash: an empty needs block is not a walker either' do
      build_walker(%w[locked_office lobby], walks: false) # no block yet; add an empty one below
      data = @game.scenario_data
      data['rooms']['locked_office']['npcs'].find { |n| n['id'] == 'wanderer' }['needs'] = {}
      @game.update!(scenario_data: data)
      talk('wanderer')
      assert_not_includes met, 'wanderer'
    end

    test 'walker leash: a leash room the walker avoids does not count' do
      build_walker(%w[locked_office lobby], avoid: %w[lobby])
      talk('wanderer')
      assert_not_includes met, 'wanderer'
    end

    # S2 (R1): the widened "met" is read by other gates too, not only give_item. Pinned on the KO
    # claim: a leash-met walker whose home is still locked is claimable. This is the current
    # behaviour EH1 approved (20 Dec): leash-met unlocks every encounter gate. If the rule narrows,
    # this test is the one to change.
    test 'walker leash: a leash-met walker is also met for the KO claim gate' do
      build_walker(%w[locked_office lobby])
      assert_equal false, @game.reload.npc_ko_claimable?('wanderer')
      talk('wanderer')
      assert_equal true, @game.reload.npc_ko_claimable?('wanderer')
      assert_not @game.room_earned?('locked_office')
    end

    # S3 (R1): a scenario event (move_npc_to_room!) puts the walker into another room's npcs_added.
    # Current behaviour: it keeps the leash of its scenario entry, so with the new room locked it is
    # still met from an earned leash room. A scenario that moves a walker into a holding room and
    # expects it to stay unmeetable must drop its needs block or its leash.
    test 'walker leash: a walker moved into a locked room by an event keeps its scenario leash' do
      build_walker(%w[locked_office lobby])
      assert @game.reload.move_npc_to_room!('wanderer', 'locked_office', 'vault')
      @game.save!
      assert_equal ['vault'], @game.send(:npc_scenario_room_ids, 'wanderer').to_a
      talk('wanderer')
      assert_includes met, 'wanderer'
    end

    test 'helpdesk end to end: unmet desk is unavailable, then a talk, then the request is not unavailable' do
      build
      body = ask
      assert_response :unprocessable_entity
      assert_equal 'unavailable', body['reason']
      talk('ria')
      assert_response :success
      body = ask
      assert_response :success, body.to_s
      assert_not_equal 'unavailable', body['reason']
    end
  end
end
