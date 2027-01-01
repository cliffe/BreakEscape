require 'test_helper'

module BreakEscape
  # EH1 slice 3A: the shared PCs in the foyer (members' portal), the bar (stock PC) and the library
  # (catalogue). Each has a keylogger lead beside it. A guest who signs in there is captured, but the
  # server serves their password only once a keylogger has been fitted to a lead (an inventory remove
  # with used_on naming it, recorded in plantedItems). Everything goes through the real requests.
  #
  # Passwords are read into variables and compared with assert(a == b): a failure never prints one.
  class LodgeSharedPcCaptureTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    SCENARIO_PATH = File.expand_path('../../../scenarios/eh_lodge/scenario.json.erb', __dir__)
    PCS = %w[lodge_portal_pc lodge_bar_pc lodge_catalogue_pc].freeze
    LEADS = PCS.to_h { |pc| [pc, "#{pc}_lead"] }.freeze
    ROOMS = %w[lodge_quay lodge_foyer lodge_hall lodge_bar lodge_library].freeze
    SUSPECTS = %w[ded_l_quayle ded_l_oduya ded_l_hargreaves].freeze
    HELD = 'lodge_keylogger_a'
    NEVER_HELD = 'lodge_kwame_keylogger'

    def build_game
      data = JSON.parse(ScenarioBinding.render(File.read(SCENARIO_PATH)))
      @game = Game.create!(mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user),
                           scenario_data: data)
      # A role is chosen before the game has moved: then the rooms the walk would have opened.
      assert_equal :ok, @game.choose_player_role!('technician')[:status] # the kit with two keyloggers
      @game.player_state['unlockedRooms'] = ROOMS
      @game.player_state['currentRoom'] = 'lodge_foyer'
      @game.save!
      @game
    end

    def game_path(suffix)
      "/break_escape/games/#{@game.id}/#{suffix}"
    end

    # The capture a guest's sign-in at this PC writes: their npc_used mapping's addCapture.
    def capture_for(npc_id, pc)
      npc = @game.send(:account_npcs).find { |n| n['id'] == npc_id }
      assert npc, "#{npc_id} is not an account holder"
      mapping = Array(npc['eventMappings']).find { |m| m['eventPattern'] == "npc_used:#{pc}" }
      assert mapping, "#{npc_id} has no sign-in mapping at #{pc}"
      cap = mapping['addCapture']
      assert cap.is_a?(Hash) && cap['targetId'].present?, "#{npc_id} at #{pc}: no addCapture target"
      cap
    end

    def password_of(npc_id)
      @game.send(:account_npcs).find { |n| n['id'] == npc_id }['creds']['password']
    end

    # The sign-in captures the guest's login, as the client syncs it.
    def sign_in(npc_id, pc)
      cap = capture_for(npc_id, pc)
      entry = { 'targetId' => cap['targetId'], 'kind' => 'credential', 'address' => cap['address'], 'at' => 1 }
      put game_path('sync_state'), params: { globalVariables: { 'se_captures' => { cap['targetId'] => entry } } }, as: :json
      assert_response :success
      cap['targetId']
    end

    def secrets
      get game_path('capture_secrets'), as: :json
      assert_response :success
      response.parsed_body['secrets'] || {}
    end

    def fit(item, used_on)
      post game_path('inventory'), params: { action_type: 'remove', item: { id: item }, used_on: used_on }, as: :json
    end

    def planted
      Array(@game.reload.player_state['plantedItems'])
    end

    def assert_served(target, npc_id, label)
      pw = password_of(npc_id)
      assert secrets[target] == pw, "#{label}: #{npc_id}'s password was not served for #{target}"
    end

    def refute_served(target, npc_id, label)
      pw = password_of(npc_id)
      served = secrets
      refute served.key?(target), "#{label}: #{target} was served"
      refute response.body.include?(pw), "#{label}: the capture_secrets answer carries #{npc_id}'s password"
    end

    PCS.each do |pc|
      SUSPECTS.each do |npc_id|
        test "#{pc}, #{npc_id}: a sign-in with no keylogger fitted serves no password" do
          build_game
          target = sign_in(npc_id, pc)
          assert_empty planted
          refute_served(target, npc_id, 'no plant')
        end

        test "#{pc}, #{npc_id}: a keylogger fitted to the lead serves the password" do
          build_game
          target = sign_in(npc_id, pc)
          fit(HELD, LEADS.fetch(pc))
          assert_response :success
          assert_includes planted, { 'item' => HELD, 'on' => LEADS.fetch(pc) }
          assert_served(target, npc_id, 'fitted to the lead')
        end
      end

      test "#{pc}: a keylogger used on the PC itself, not its lead, records nothing and serves nothing" do
        build_game
        target = sign_in('ded_l_oduya', pc)
        fit(HELD, pc)
        assert_empty planted
        refute_served(target, 'ded_l_oduya', 'used on the PC')
      end

      test "#{pc}: a keylogger the player never held records nothing and serves nothing" do
        build_game
        held = Array(@game.player_state['inventory']).map { |i| (i['scenarioData'] || i)['id'] }
        refute_includes held, NEVER_HELD
        target = sign_in('ded_l_quayle', pc)
        fit(NEVER_HELD, LEADS.fetch(pc))
        assert_empty planted
        refute_served(target, 'ded_l_quayle', 'never held')
      end
    end

    # The AV dock is Menon's own keyboard: it proves only his login.
    test 'a keylogger in the AV dock is a plant, but proves only Menon' do
      build_game
      targets = SUSPECTS.to_h { |npc_id| [npc_id, sign_in(npc_id, 'lodge_portal_pc')] }
      menon = sign_in('ded_l_menon', 'lodge_portal_pc')
      fit(HELD, 'lodge_av_dock')
      assert_response :success
      assert_includes planted, { 'item' => HELD, 'on' => 'lodge_av_dock' }
      targets.each { |npc_id, target| refute_served(target, npc_id, 'wrong lead (AV dock)') }
      assert_served(menon, 'ded_l_menon', 'AV dock')
    end

    test 'one lead serves the same guest at every shared PC (the password follows the account)' do
      build_game
      fit(HELD, LEADS.fetch('lodge_bar_pc'))
      PCS.each { |pc| assert_served(sign_in('ded_l_hargreaves', pc), 'ded_l_hargreaves', "bar lead, #{pc}") }
    end
  end
end
