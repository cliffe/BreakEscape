require 'test_helper'
require 'json'
require 'break_escape/scenario_binding'

module BreakEscape
  # SERVER_TRUST_FIX_PLAN.md S5: the m09 and m10 doors HaX opens (method npc, attempt agent_0x99) carry
  # npcUnlockRequires. Each test runs on the rendered shipped scenario through the real routes: the start
  # room is served (which meets HaX), a hostile POST /unlock is refused 422 while the evidence is unmet,
  # and the same call opens the door once the evidence is earned the honest way (POST /flags for a flag
  # task; a room counts as reached once the server has unlocked it, which is how the chain runs). Another player's game answers 403.
  class M09M10NpcDoorEvidenceTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    def render(mission)
      JSON.parse(BreakEscape::ScenarioBinding.render(
        BreakEscape::Engine.root.join('scenarios', mission, 'scenario.json.erb').read, {}
      ))
    end

    def build(scenario, player: :test_user, globals: {}, inventory: nil)
      state = { 'currentRoom' => scenario['startRoom'], 'unlockedRooms' => [scenario['startRoom']] }
      state['inventory'] = inventory if inventory
      # The way a real game gets a carried-in value: importOverrides at creation (the path new-game.rb
      # --imports uses), which CarryOver resolves into the scenario globals and records as imported.
      state[CarryOver::OVERRIDES_KEY] = globals if globals.any?
      game = create_access_game(mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(player),
                                scenario: scenario, player_state: state)
      game
    end

    def start(game)
      get room_game_url(game, room_id: game.scenario_data['startRoom']), as: :json
      assert_response :success, response.body
    end

    def submit(game, station, flag)
      post flags_game_url(game), params: { flag: flag, stationId: station }, as: :json
      assert_response :success, response.body
      assert_equal true, JSON.parse(response.body)['success'], response.body
    end

    def hax_unlock(game, room)
      post unlock_game_url(game), params: { targetType: 'door', targetId: room, attempt: 'agent_0x99', method: 'npc' }, as: :json
    end

    def assert_refused(game, room)
      hax_unlock(game, room)
      assert_response :unprocessable_entity, "#{room} should be refused"
      assert_equal 'Invalid attempt', JSON.parse(response.body)['message']
      assert_not_includes game.reload.player_state['unlockedRooms'], room
    end

    def assert_opens(game, room)
      hax_unlock(game, room)
      assert_response :success, "#{room}: #{response.body}"
      assert_includes game.reload.player_state['unlockedRooms'], room
    end

    def assert_other_player_forbidden(scenario, room)
      other = build(scenario, player: :other_user)
      hax_unlock(other, room)
      assert_response :forbidden
      assert_not_includes other.reload.player_state['unlockedRooms'], room
    end

    # --- m09 ---

    def m09
      @m09 ||= render('m09_digital_archaeology')
    end

    test 'every opted-in door carries the plan spec' do
      m10 = render('m10_full_disclosure')
      assert_equal({ 'task' => 'submit_catalogue_flag' }, m09['rooms']['restricted_stacks']['npcUnlockRequires'])
      assert_equal [{ 'roomReached' => 'restricted_stacks' },
                    { 'serverGlobal' => { 'name' => 'm03_victoria_fate', 'equals' => 'recruited' } }],
                   m09['rooms']['restricted_cage']['npcUnlockRequires']
      assert_equal({ 'roomReached' => 'restricted_cage' }, m09['rooms']['sorensen_office']['npcUnlockRequires'])
      assert_equal({ 'task' => 'submit_flag_1' }, m10['rooms']['blast_tunnel']['npcUnlockRequires'])
      assert_equal({ 'roomReached' => 'blast_tunnel' }, m10['rooms']['security_office']['npcUnlockRequires'])
      assert_equal({ 'roomReached' => 'security_office' }, m10['rooms']['workshop_floor']['npcUnlockRequires'])
      assert_equal [{ 'task' => 'submit_flag_2' }, { 'task' => 'submit_flag_3' }], m10['rooms']['gallery']['npcUnlockRequires']
    end

    test 'm09 restricted_stacks: refused before the catalogue flag, opens after it' do
      game = build(m09)
      start(game)
      assert_refused(game, 'restricted_stacks')
      submit(game, 'drop_terminal', 'flag{m09_catalogue_index}')
      assert_opens(game, 'restricted_stacks')
      assert_other_player_forbidden(m09, 'restricted_stacks')
    end

    test 'm09 restricted_cage: needs the stacks reached and Victoria recruited' do
      recruited = { 'm03_victoria_fate' => 'recruited' }
      game = build(m09, globals: recruited)
      assert game.imported_global?('m03_victoria_fate'), 'the value is server-owned, as in a normally created game'
      start(game)
      assert_refused(game, 'restricted_cage') # recruited, but the stacks were never reached
      submit(game, 'drop_terminal', 'flag{m09_catalogue_index}')
      assert_opens(game, 'restricted_stacks')
      assert_opens(game, 'restricted_cage')
      assert_other_player_forbidden(m09, 'restricted_cage')
    end

    test 'm09 restricted_cage: a player who did not recruit Victoria is refused even in the stacks' do
      game = build(m09, globals: { 'm03_victoria_fate' => 'arrested' })
      start(game)
      submit(game, 'drop_terminal', 'flag{m09_catalogue_index}')
      assert_opens(game, 'restricted_stacks')
      assert_refused(game, 'restricted_cage')
    end

    test 'm09 restricted_cage: the card route still opens it with no m03 import' do
      game = build(m09, inventory: [{ 'type' => 'keycard', 'id' => 'sorensen_stacks_card', 'name' => 'Stacks Card, M. Sorensen',
                                      'card_id' => 'stacks_card' }])
      start(game)
      post unlock_game_url(game), params: { targetType: 'door', targetId: 'restricted_cage', method: 'rfid' }, as: :json
      assert_response :success, response.body
      assert_includes game.reload.player_state['unlockedRooms'], 'restricted_cage'
    end

    test 'm09 sorensen_office: flag 1 plus the stacks is not enough, the cage must be unlocked' do
      game = build(m09, globals: { 'm03_victoria_fate' => 'recruited' })
      start(game)
      assert_refused(game, 'sorensen_office')
      submit(game, 'drop_terminal', 'flag{m09_catalogue_index}')
      assert_opens(game, 'restricted_stacks')
      assert_refused(game, 'sorensen_office') # hostile POST: flag 1 and stacks only
      assert_opens(game, 'restricted_cage')
      assert_opens(game, 'sorensen_office')
      assert_other_player_forbidden(m09, 'sorensen_office')
    end

    # --- m10 ---

    def m10
      @m10 ||= render('m10_full_disclosure')
    end

    test 'm10 blast_tunnel: refused before flag 1, opens after it' do
      game = build(m10)
      start(game)
      assert_refused(game, 'blast_tunnel')
      submit(game, 'gate_terminal', 'flag{m10_monitoring_foothold}')
      assert_opens(game, 'blast_tunnel')
      assert_other_player_forbidden(m10, 'blast_tunnel')
    end

    test 'm10 security_office: refused until the blast tunnel is reached' do
      game = build(m10)
      start(game)
      submit(game, 'gate_terminal', 'flag{m10_monitoring_foothold}')
      assert_refused(game, 'security_office')
      assert_opens(game, 'blast_tunnel')
      assert_opens(game, 'security_office')
      assert_other_player_forbidden(m10, 'security_office')
    end

    test 'm10 workshop_floor: refused until the security office is reached' do
      game = build(m10)
      start(game)
      submit(game, 'gate_terminal', 'flag{m10_monitoring_foothold}')
      assert_opens(game, 'blast_tunnel')
      assert_refused(game, 'workshop_floor')
      assert_opens(game, 'security_office')
      assert_opens(game, 'workshop_floor')
      assert_other_player_forbidden(m10, 'workshop_floor')
    end

    test 'm10 gallery: refused until flags 2 and 3 are both in' do
      game = build(m10)
      start(game)
      assert_refused(game, 'gallery')
      submit(game, 'release_console', 'flag{m10_staging_schedule}')
      assert_refused(game, 'gallery')
      submit(game, 'sealed_hatch', 'flag{m10_container_escape}')
      assert_opens(game, 'gallery')
      assert_other_player_forbidden(m10, 'gallery')
    end

    test 'm10 gallery: flag 3 alone is refused too' do
      game = build(m10)
      start(game)
      submit(game, 'sealed_hatch', 'flag{m10_container_escape}')
      assert_refused(game, 'gallery')
    end
  end
end
