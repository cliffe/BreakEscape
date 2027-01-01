require 'test_helper'

# The read-only knockedOutNpcs bootstrap field: GET /scenario lists the NPCs the save holds as
# knocked out, so after a reload the objectives panel can show a lost favour as closed before that
# NPC's room has loaded. It changes nothing the server counts.
module BreakEscape
  class KnockedOutNpcsBootstrapTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    def make_game(npc_states)
      Game.create!(
        mission: break_escape_missions(:ceo_exfil),
        player: break_escape_demo_users(:test_user),
        scenario_data: {
          'startRoom' => 'lobby',
          'rooms' => { 'lobby' => { 'type' => 'room_office', 'locked' => false, 'connections' => {}, 'objects' => [],
                                    'npcs' => [{ 'id' => 'mara', 'npcType' => 'person' },
                                               { 'id' => 'theo', 'npcType' => 'person' }] } },
          'globalVariables' => {}
        },
        player_state: { 'currentRoom' => 'lobby', 'unlockedRooms' => ['lobby'], 'unlockedObjects' => [],
                        'inventory' => [], 'globalVariables' => {}, 'notes' => [], 'encounteredNPCs' => %w[mara theo],
                        'room_states' => { 'lobby' => { 'npc_states' => npc_states } } }
      )
    end

    def scenario_json(game)
      get scenario_game_url(game)
      assert_response :success
      response.parsed_body
    end

    test 'a knocked-out NPC is listed, and only that one' do
      json = scenario_json(make_game('mara' => { 'isKO' => true }, 'theo' => { 'isKO' => false }))
      assert_equal ['mara'], json['knockedOutNpcs']
    end

    # The whole list against npc_defeated? asked id by id: both KO records, and everyone who must not count
    test 'the list is every recorded KO that counts one by one, in record order' do
      game = make_game('theo' => { 'isKO' => true }, 'ghost' => { 'isKO' => true }, 'unmet' => { 'isKO' => true },
                       'stone' => { 'isKO' => true }, 'voice' => { 'isKO' => true }, 'calm' => { 'isKO' => true })
      game.scenario_data['rooms']['lobby']['npcs'] += [
        { 'id' => 'unmet', 'npcType' => 'person' }, { 'id' => 'stone', 'npcType' => 'person', 'koImmune' => true },
        { 'id' => 'voice', 'npcType' => 'phone' }, { 'id' => 'calm', 'npcType' => 'person', 'nonCombatant' => true }
      ]
      game.player_state['encounteredNPCs'] = %w[mara theo ghost stone voice calm]
      game.player_state['npcHostility'] = { 'mara' => { 'ko' => true }, 'theo' => { 'ko' => false } }
      game.save!

      assert_equal %w[theo mara], game.knocked_out_npc_ids
      one_by_one = %w[theo ghost unmet stone voice calm mara].select { |id| game.npc_defeated?(id) }
      assert_equal one_by_one, game.knocked_out_npc_ids
    end

    test 'the field is absent when nobody is knocked out' do
      assert_not scenario_json(make_game({})).key?('knockedOutNpcs')
    end
  end
end
