# frozen_string_literal: true

require 'test_helper'
require_relative '../../support/helpdesk_reenrol_scenario'

module BreakEscape
  # GET /ink is what a conversation start fetches. It records the NPC as encountered, but only when
  # the server already counts the NPC's room as served (unlocked or the start room). A form POST made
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
