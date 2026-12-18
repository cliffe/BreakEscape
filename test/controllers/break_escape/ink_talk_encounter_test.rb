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

    def build(met: [], unlocked: NetworkModelScenario::OPEN_ROOMS.dup)
      data = HS.scenario
      data['rooms']['lobby']['npcs'].each { |n| n['storyPath'] = STORY }
      data['rooms']['lobby']['connections']['south'] = 'locked_office'
      data['rooms']['locked_office'] = {
        'type' => 'room_office', 'connections' => { 'north' => 'lobby' }, 'locked' => true,
        'lockType' => 'pin', 'requires' => '4821',
        'npcs' => [{ 'id' => 'hidden_boss', 'displayName' => 'Hidden Boss', 'npcType' => 'person',
                     'position' => { 'x' => 3, 'y' => 3 }, 'storyPath' => STORY }]
      }
      build_network_game({ 'encounteredNPCs' => met, 'unlockedRooms' => unlocked }, data)
    end

    def met
      @game.reload.player_state['encounteredNPCs']
    end

    def talk(npc)
      get ink_game_url(@game), params: { npc: npc }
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
