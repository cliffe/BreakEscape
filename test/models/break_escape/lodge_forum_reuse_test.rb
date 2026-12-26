# frozen_string_literal: true

require 'test_helper'

# EH1 forum reuse hop (eh_lodge): Ravi Menon's captured password also signs in at the forum PC, at the keyboard and
# remotely through the hall jack, and nowhere else new. The password is read from the game into a variable and
# never printed; no answer body may carry it.
module BreakEscape
  class LodgeForumReuseTest < ActiveSupport::TestCase
    PATH = Engine.root.join('scenarios/eh_lodge/scenario.json.erb')
    FORUM = 'lodge_forum_pc'
    DOORCTL = 'lodge_doorctl_pc'
    PORTAL = 'lodge_portal_pc'
    JACK = 'lodge_hall_jack'
    FOOTHOLD = 'jack_lodge_hall_jack'
    MAIL_SOURCE = 'oduya_mail_relay'

    def build(room: 'lodge_office', jack: false)
      data = JSON.parse(ScenarioBinding.render(File.read(PATH)))
      state = { 'currentRoom' => room, 'unlockedRooms' => data['rooms'].keys,
                'encounteredNPCs' => %w[ded_l_menon ded_l_secretary] }
      state['inventory'] = [NetworkModel.rogue_device_definitions(data).first[:item].deep_dup] if jack
      create_access_game(mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user),
                         scenario: data, player_state: state)
    end

    def creds(game, npc_id)
      game.send(:account_npcs).find { |npc| npc['id'] == npc_id }['creds']
    end

    def plant_jack(game)
      game.player_state['currentRoom'] = 'lodge_hall'
      r = game.plant_device!(JACK); assert_equal :ok, r[:status], r.inspect
      game.player_state['currentRoom'] = 'lodge_office'
    end

    def assert_no_secret(secret, *bodies)
      bodies.each { |body| assert_not body.to_json.include?(secret), 'answer carries a password' }
    end

    test 'Menon\'s captured password signs him in at the forum PC from the office' do
      game = build
      menon = creds(game, 'ded_l_menon')
      result = game.attempt_login!(FORUM, menon['username'], menon['password'])
      assert_equal :ok, result[:status]
      assert_equal true, result[:body][:success]
      assert_includes game.signed_in_pcs, FORUM
      assert_no_secret(menon['password'], result[:body])
    end

    # The forum PC is on the office network, so a drop box in the hall jack reaches it. Without the jack it is
    # reached only from the office.
    test 'the hall jack reaches the forum PC for Menon and Siobhan, and nothing reaches it without the jack' do
      %w[ded_l_menon ded_l_secretary].each do |npc_id|
        game = build(jack: true)
        account = creds(game, npc_id)
        refused = game.attempt_login!(FORUM, account['username'], account['password'], foothold: FOOTHOLD)
        assert_equal :forbidden, refused[:status], npc_id
        plant_jack(game)
        result = game.attempt_login!(FORUM, account['username'], account['password'], foothold: FOOTHOLD)
        assert_equal :ok, result[:status], npc_id
        assert_no_secret(account['password'], refused[:body], result[:body])
      end
    end

    # Each of the two office findings a card fits opens the PC that holds a log worth reading.
    [[FORUM, 'forum_web', 'old_build'], [DOORCTL, 'door_admin', 'old_firmware']].each do |pc_id, service, weakness|
      test "the missing updates card opens #{pc_id} through the hall jack, and only through it" do
        game = build(jack: true)
        card = CredentialModel.item_definition(game.scenario_data, 'card_fixed').deep_dup
        game.player_state['inventory'] << card
        finding = "#{pc_id}.#{service}.#{weakness}"
        assert_equal :not_found, game.use_technique!(FOOTHOLD, finding, 'card_fixed')[:status], 'no jack planted'
        plant_jack(game)
        game.scan_network!(FOOTHOLD, 'office_lan')
        game.scan_host!(FOOTHOLD, pc_id)
        checked = game.check_service!(FOOTHOLD, pc_id, service)
        assert_equal :ok, checked[:status], checked[:body].to_json
        confirmed = game.confirm_finding!(FOOTHOLD, finding)
        assert_equal :ok, confirmed[:status], confirmed[:body].to_json
        result = game.use_technique!(FOOTHOLD, finding, 'card_fixed')
        assert_equal true, result[:body][:success], result[:body].to_json
        assert_equal 'session', result[:body][:grant]
        assert_includes game.signed_in_pcs, pc_id
        assert_no_secret(creds(game, 'ded_l_secretary')['password'], checked[:body], confirmed[:body], result[:body])
      end
    end

    # The Reader log can be read over the network by a player who has never been in the office: a live session on the
    # door controller counts as being there, and nothing less does.
    test 'the reader log clues are granted over the network with a session, and refused without one' do
      game = build(room: 'lodge_hall', jack: true)
      game.player_state['unlockedRooms'] = %w[lodge_foyer lodge_hall]
      game.player_state['inventory'] << CredentialModel.item_definition(game.scenario_data, 'card_fixed').deep_dup
      claims = { 'lodge_menon_w' => 't_lodge_02', 'lodge_oduya_w' => 't_lodge_03' }
      allowed = -> { claims.map { |fact, id| game.send(:deduction_claim_ok?, fact, 'trigger', id) } }

      assert_equal :ok, game.plant_device!(JACK)[:status]
      finding = "#{DOORCTL}.door_admin.old_firmware"
      game.scan_network!(FOOTHOLD, 'office_lan')
      game.scan_host!(FOOTHOLD, DOORCTL)
      game.check_service!(FOOTHOLD, DOORCTL, 'door_admin')
      game.confirm_finding!(FOOTHOLD, finding)
      assert_equal [false, false], allowed.call, 'no session on the controller yet'
      assert_equal true, game.use_technique!(FOOTHOLD, finding, 'card_fixed')[:body][:success]
      assert_equal [true, true], allowed.call
      assert_not game.send(:player_reached_room?, 'lodge_office'), 'the player never went into the office'

      held = game.player_state['footholds']
      game.player_state['footholds'] = {}
      assert_equal [false, false], allowed.call, 'the drop box is out, so the session has no way in'
      game.player_state['footholds'] = held
      assert_equal [true, true], allowed.call

      game.player_state['sessions'] = {}
      assert_equal [false, false], allowed.call, 'the session has gone'
    end

    test 'the missing updates card fits both office findings, and the forum card only the forum one' do
      data = build.scenario_data
      weakness = lambda do |pc_id|
        pc = data['rooms']['lodge_office']['objects'].find { |o| o['id'] == pc_id }
        [pc['services'].first, pc['services'].first['weaknesses'].first]
      end
      fits = ->(technique, pc_id) { NetworkModel.technique_matches?(data['techniques'][technique], *weakness.call(pc_id)) }
      assert_equal [true, true], [FORUM, DOORCTL].map { |pc| fits.call('missing_updates', pc) }
      assert_equal [true, false], [FORUM, DOORCTL].map { |pc| fits.call('forum_module', pc) }
    end

    test 'Menon is still not permitted at the door controller (not "incorrect")' do
      game = build(jack: true)
      plant_jack(game)
      menon = creds(game, 'ded_l_menon')
      result = game.attempt_login!(DOORCTL, menon['username'], menon['password'], foothold: FOOTHOLD)
      assert_equal :unprocessable_entity, result[:status]
      assert_equal true, result[:body][:notPermitted]
      assert_equal Game::LOGIN_NOT_PERMITTED, result[:body][:message]
      assert_nil result[:body][:attemptsLeft]
      assert_not_includes game.signed_in_pcs, DOORCTL
      assert_no_secret(menon['password'], result[:body])
    end

    test 'the portal PC still admits Menon' do
      game = build(room: 'lodge_foyer')
      menon = creds(game, 'ded_l_menon')
      result = game.attempt_login!(PORTAL, menon['username'], menon['password'])
      assert_equal :ok, result[:status]
      assert_includes game.signed_in_pcs, PORTAL
    end

    test 'a wrong password at the forum PC is incorrect, not "not permitted"; the PC has no policy, so no lockout' do
      game = build
      menon = creds(game, 'ded_l_menon')
      assert_nil game.send(:login_max_attempts, game.find_login_pc(FORUM)[:object])
      3.times do
        result = game.attempt_login!(FORUM, menon['username'], 'not-the-password')
        assert_equal :unprocessable_entity, result[:status]
        assert_equal Game::LOGIN_INCORRECT, result[:body][:message]
        assert_nil result[:body][:notPermitted]
      end
      assert_equal :ok, game.attempt_login!(FORUM, menon['username'], menon['password'])[:status]
    end

    test 'with a policy attached, the lockout is that PC and that name only' do
      game = build
      game.scenario_data['rooms']['lodge_office']['objects'].find { |o| o['id'] == FORUM }['policy'] = 'lodge_default'
      menon = creds(game, 'ded_l_menon')
      max = game.send(:login_max_attempts, game.find_login_pc(FORUM)[:object])
      assert_equal 8, max
      (1...max).each do |n|
        result = game.attempt_login!(FORUM, menon['username'], 'not-the-password')
        assert_equal Game::LOGIN_INCORRECT, result[:body][:message]
        assert_equal max - n, result[:body][:attemptsLeft]
      end
      locked = game.attempt_login!(FORUM, menon['username'], 'not-the-password')
      assert_not_equal Game::LOGIN_INCORRECT, locked[:body][:message]
      assert_not_equal :ok, game.attempt_login!(FORUM, menon['username'], menon['password'])[:status]
      siobhan = creds(game, 'ded_l_secretary')
      assert_equal :ok, game.attempt_login!(FORUM, siobhan['username'], siobhan['password'])[:status]
      game.player_state['currentRoom'] = 'lodge_foyer'
      assert_equal :ok, game.attempt_login!(PORTAL, menon['username'], menon['password'])[:status]
    end

    test 'reading the forum mail log ticks Oduya step 1 (log_read oduya_mail_relay), as a Siobhan session would' do
      game = build
      menon = creds(game, 'ded_l_menon')
      assert_not game.quest_evidence_met?('log_read', MAIL_SOURCE)
      assert_equal :ok, game.attempt_login!(FORUM, menon['username'], menon['password'])[:status]
      assert_not game.quest_evidence_met?('log_read', MAIL_SOURCE), 'signing in alone reads nothing'
      before = game.player_state.deep_dup
      assert_equal :added, game.record_log_read!(MAIL_SOURCE)
      assert game.quest_evidence_met?('log_read', MAIL_SOURCE)
      assert_equal before.except('logsRead'), game.player_state.except('logsRead'), 'reading the log changes only logsRead'
      assert_equal before['logsRead'].to_a + [MAIL_SOURCE], game.player_state['logsRead']
    end

    # The keylogger on the dock is one way to his sign-in; opening the laptop with a password found elsewhere is another.
    test 'opening Menon\'s laptop ticks his sign-in step without a capture, and leaves the bag step alone' do
      game = build
      assert_equal [false, false], game.deduction_quest_steps('ded_l_menon')
      game.player_state['unlockedObjects'] = ['lodge_av_laptop']
      assert_equal [true, false], game.deduction_quest_steps('ded_l_menon')
      game.player_state['unlockedObjects'] = ['lodge_menon_bag']
      assert_equal [false, true], game.deduction_quest_steps('ded_l_menon')
      game.player_state['seCaptures'] = { 'lodge_dock_menon' => { 'proven' => true } }
      assert_equal [true, true], game.deduction_quest_steps('ded_l_menon')
    end

    test 'the forum sign-in screen lists a Menon tile, and no tile or answer carries a password' do
      game = build
      menon = creds(game, 'ded_l_menon')
      tiles = game.send(:login_account_tiles, game.find_login_pc(FORUM)[:object])
      assert_includes tiles.map { |tile| tile['username'] }, menon['username']
      assert_no_secret(menon['password'], tiles)
      assert_not_includes game.send(:login_account_tiles, game.find_login_pc(DOORCTL)[:object]).map { |tile| tile['username'] },
                          menon['username']
    end
  end
end
