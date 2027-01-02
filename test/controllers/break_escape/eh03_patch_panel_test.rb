require 'test_helper'

module BreakEscape
  # The corridor patch panel and the bridge network behind it, on the real mission render and the real server paths.
  #
  # Nothing here prints a dealt value or a code.
  class Eh03PatchPanelTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    PATH = BreakEscape::Engine.root.join('scenarios/eh03_dead_reckoning/scenario.json.erb')
    ROLES = %w[examiner technician con_artist private_eye].freeze
    SPARE = 'corridor_port_spare'.freeze
    LABELLED = %w[corridor_port_brg corridor_port_eng corridor_port_rad corridor_port_wif].freeze
    BOXES = %w[s_role_drop_box s_found_drop_box].freeze
    # PC => [account-only NPC, job file, global the job sets, the person who asks]
    PCS = {
      'engine_pc' => %w[bridge_watch engine_governor_off s_fav_joan_done joan],
      'scanner_pc' => %w[radio_watch scanner_radio_move s_fav_conor_done conor]
    }.freeze
    SERVICES = { 'engine_pc' => 'signin', 'scanner_pc' => 'console' }.freeze

    setup do
      @data = JSON.parse(ScenarioBinding.render(File.read(PATH)))
    end

    def nodes(node = @data, found = [])
      case node
      when Hash
        found << node
        node.each_value { |v| nodes(v, found) }
      when Array
        node.each { |v| nodes(v, found) }
      end
      found
    end

    def thing(id)
      nodes.find { |n| n['id'] == id } || flunk("nothing called #{id}")
    end

    def build(role)
      @game = Game.create!(mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user),
                           scenario_data: @data.deep_dup)
      assert_equal :ok, @game.choose_player_role!(role)[:status]
      @game.reload.deal_topic_clues!(seed: 1)
      @game.save!
      patch_state do |state|
        state['unlockedRooms'] = @data['rooms'].keys
        state['currentRoom'] = 'crew_corridor'
      end
    end

    def patch_state
      state = @game.reload.player_state.deep_dup
      yield state
      @game.update!(player_state: state)
      @game.reload
    end

    def held(*ids)
      Array(@game.reload.player_state['inventory']).count { |i| ids.include?((i['scenarioData'] || i)['id']) }
    end

    def answer
      JSON.parse(response.body)
    end

    def plant(jack)
      post network_plant_game_url(@game), params: { jack_id: jack }, as: :json
      response.status
    end

    def view
      get network_game_url(@game)
      assert_response :success
      answer['footholds']
    end

    def blocks
      view.flat_map { |f| Array(f['networks']) }
    end

    # The bridge network lists its machines only once it has been swept.
    def swept_hosts(foothold)
      post network_scan_game_url(@game), params: { foothold: foothold, network_id: 'bridge_lan' }, as: :json
      assert_response :success, 'sweep'
      answer['network']['hosts'].map { |h| h['id'] }
    end

    def desktop(pc, route = {})
      get inventory_game_url(@game).sub(/inventory\z/, "container/#{pc}"), params: route
      response.status
    end

    def job_in(contents, id)
      contents.find { |c| c['id'] == id }
    end

    def keyboard_sign_in(pc)
      creds = thing(PCS[pc][0])['creds']
      post login_game_url(@game), params: { pc_id: pc, username: creds['username'], password: creds['password'] }, as: :json
      assert response.successful?, "#{pc}: the keyboard sign-in is taken (#{response.status})"
    end

    # Every technique card in the mission goes into the bag, then each is tried on the confirmed finding.
    def hack(foothold, pc, service = SERVICES[pc])
      cards = nodes.select { |n| n['type'] == 'technique_card' && n['id'] }.uniq { |n| n['id'] }
      patch_state { |state| state['inventory'] = Array(state['inventory']) | cards.map(&:deep_dup) }

      post network_scan_game_url(@game), params: { foothold: foothold, network_id: 'bridge_lan' }, as: :json
      assert_response :success, "#{pc}: sweep"
      post network_scan_game_url(@game), params: { foothold: foothold, host_id: pc }, as: :json
      assert_response :success, "#{pc}: host scan"
      post network_check_game_url(@game), params: { foothold: foothold, host_id: pc, service: service }, as: :json
      assert_response :success, "#{pc}: service check"

      statuses = answer['findings'].flat_map do |finding|
        post network_confirm_game_url(@game), params: { foothold: foothold, finding_id: finding['id'] }, as: :json
        next [] unless response.successful? && !answer['finding'].key?('falseBecause')

        cards.map do |card|
          post network_technique_game_url(@game),
               params: { foothold: foothold, finding_id: finding['id'], item_id: card['id'] }, as: :json
          response.successful? && answer['grant'] == 'session'
        end
      end
      assert statuses.any?, "#{pc}: a held card opens a session"
    end

    def foothold_id
      view.first['id']
    end

    def condition_holds?(condition, globals)
      condition.split('&&').map(&:strip).all? do |term|
        match = term.match(/\A(!)?globalVars\.(\w+)(?: === true)?\z/) || flunk("unread term in a job's condition: #{term}")
        match[1] ? globals[match[2]] != true : globals[match[2]] == true
      end
    end

    def doing(job)
      job['triggerOnInteract'].find { |t| t['type'] == 'confirm_action' }
    end

    test 'the spare port takes the box and the bridge network opens' do
      build('technician')
      post network_join_game_url(@game), params: { ap_id: 'crew_ap' }, as: :json
      assert_response :success
      wifi = foothold_id
      assert_not_includes blocks.map { |n| n['id'] }, 'bridge_lan', 'the crew Wi-Fi does not reach the bridge network'
      post network_scan_game_url(@game), params: { foothold: wifi, network_id: 'bridge_lan' }, as: :json
      assert_not response.successful?, 'nor can it sweep it'

      assert_equal 200, plant(SPARE)
      assert_equal 0, held('s_role_drop_box'), 'the box left the bag'
      box = view.map { |f| f['id'] } - [wifi]
      assert_equal 1, box.size, 'one new way in'
      assert_equal PCS.keys.sort, (PCS.keys & swept_hosts(box.first)).sort
    end

    test 'each labelled port refuses and the box stays in the bag' do
      build('technician')
      LABELLED.each do |jack|
        assert_equal 422, plant(jack), jack
        assert_equal 'port_security', answer['reason'], jack
        assert_equal 1, held('s_role_drop_box'), jack
      end
      assert_empty view
    end

    test 'both keyboard sign-ins open the desktop with its job' do
      build('examiner')
      PCS.each do |pc, (_, job, _, _)|
        keyboard_sign_in(pc)
        assert_equal 200, desktop(pc), pc
        assert job_in(answer['contents'], job), "#{pc}: #{job} is on the desktop"
      end
    end

    PCS.each do |pc, (_, job, global, person)|
      test "#{pc}: a hacked session offers the same job as the keyboard, and it does nothing before the ask" do
        build('technician')
        assert_equal 200, plant(SPARE)
        route = { foothold: foothold_id }
        assert_not_equal 200, desktop(pc, route), "#{pc}: closed before the hack"

        hack(route[:foothold], pc)
        assert_equal 200, desktop(pc, route), pc
        hacked = job_in(answer['contents'], job)
        assert hacked, "#{pc}: #{job} is on the hacked desktop"

        agreed = "s_fav_#{person}_agreed"
        condition = doing(hacked)['condition']
        before = @game.reload.player_state['globalVariables'] || {}
        assert_not condition_holds?(condition, before), "#{pc}: no doing before the ask"
        hints = hacked['triggerOnInteract'].select { |t| t['type'] == 'hint' }
        assert(hints.none? { |t| Array(t['onConfirm']).any? }, "#{pc}: the taps before the ask only tell")
        assert condition_holds?(condition, before.merge(agreed => true)), "#{pc}: offered after the yes"
        assert_equal [global], doing(hacked)['onConfirm'].select { |c| c['type'] == 'set_global' }.map { |c| c['key'] }

        put sync_state_game_url(@game), params: { globalVariables: { agreed => true, global => true } }, as: :json
        assert_response :success
        assert_equal true, @game.reload.player_state.dig('globalVariables', global), "#{pc}: the job is recorded"

        keyboard_sign_in(pc)
        assert_equal 200, desktop(pc), pc
        assert_equal hacked, job_in(answer['contents'], job), "#{pc}: one job file, whichever way in"
      end
    end

    # The scanner PC has two network ways in, the open screen and the maker's login. Each opens the desktop alone, as
    # the one shared watch account.
    %w[screen console].each do |service|
      test "scanner_pc: the #{service} way in alone opens the desktop as the watch account" do
        build('technician')
        assert_equal 200, plant(SPARE)
        route = { foothold: foothold_id }
        hack(route[:foothold], 'scanner_pc', service)
        assert_equal 200, desktop('scanner_pc', route), service
        assert_equal PCS['scanner_pc'][0], @game.reload.send(:session_identity, 'scanner_pc')&.dig('id'), service
      end
    end

    test 'unplugging the box closes the way in to both' do
      build('technician')
      assert_equal 200, plant(SPARE)
      route = { foothold: foothold_id }
      PCS.each_key do |pc|
        hack(route[:foothold], pc)
        assert_equal 200, desktop(pc, route), pc
      end

      post network_unplug_game_url(@game), params: { jack_id: SPARE }, as: :json
      assert_response :success
      assert_equal 1, held('s_role_drop_box'), 'the box is back'
      assert_empty view
      PCS.each_key { |pc| assert_not_equal 200, desktop(pc, route), "#{pc}: closed" }
    end

    def take_from_locker
      locker = thing('spares_locker')
      post unlock_game_url(@game), params: { targetType: 'object', targetId: 'spares_locker',
                                             attempt: locker['requires'], method: 'pin' }, as: :json
      assert response.successful?, "the spares locker opens (#{response.status})"
      post inventory_game_url(@game), params: { action_type: 'add', item: thing('s_found_drop_box') }, as: :json
    end

    ROLES.each do |role|
      test "#{role}: one drop box, never two" do
        build(role)
        start = role == 'technician' ? 1 : 0
        assert_equal start, held(*BOXES), 'what the role starts with'
        take_from_locker
        take_from_locker
        assert_equal 1, held(*BOXES)
      end

      test "#{role}: no second box while the first is plugged in" do
        build(role)
        take_from_locker unless role == 'technician'
        assert_equal 200, plant(SPARE)
        take_from_locker
        assert_equal 0, held(*BOXES), 'the locker gives nothing while one is in use'
        post network_unplug_game_url(@game), params: { jack_id: SPARE }, as: :json
        assert_equal 1, held(*BOXES)
      end
    end
  end
end
