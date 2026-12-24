require 'test_helper'

module BreakEscape
  # Answer-size guard for the player-state sync-delta work (SYNC_DELTAS_PLAN 10.2).
  #
  # The q77 rule: synced player state must stay bounded and change by delta. This test
  # builds games from the real scenarios through Game#generate_scenario_data, posts the
  # bodies the node test (10.1) committed to test/fixtures/files/sync_bodies/* through the
  # real routes, and asserts on response.body.bytesize only. It fails if a network answer
  # ever carries the cloner's saved_cards list, or if an answer grows past its bound.
  #
  # The GET /scenario bounds are the base commit's bootstrap sizes, measured by the builder
  # in the baseline run (section 9) and recorded in SYNC_DELTAS_BUILD_LOG.md's Baseline
  # table on base commit 6a834437c; a branch bootstrap must stay within base + 1 KB.
  class SyncPayloadSizeTest < ActionDispatch::IntegrationTest
    # GET /scenario bootstrap bytes on base commit 6a834437c (build log Baseline table).
    BASE_BOOTSTRAP_BYTES = {
      'test_access_networks' => 5_833,
      'test-rfid'            => 1_103,
      # 2026-12-23, lab minors 4: measured 71,264 B, so the base is raised from 69,125 B. The growth
      # is student feedback the browser works out during play and no later request would fetch:
      # why a pinned item does not help, page-score wording, the second Sofia readiness slot, the
      # folded objective (about 1.5 KB), and the triage feedback before it (about 0.5 KB). The
      # useful items were already marked in the bootstrap (`fact`), so the notes reveal nothing new.
      # 2026-12-23, Escalate payoff: measured 74,297 B, so the base is raised to that figure. The
      # growth is text the browser needs while it judges the send and builds the report, which no
      # later request would fetch: a third pretext, the lines that say why a program does not fit a
      # message, the password-reuse finding with its causes and controls, and two closing-log lines.
      # Only the browser judges sends to this target, so the bootstrap already held her whole rule set.
      'lab_social_engineering' => 74_297,
      # 2026-11-16, slice A2 (rogue AP, Kieran's account, wireless aim and hints): the lab's
      # bootstrap measured 26,619 B, so its base is raised from the 23,762 B of 6a834437c to that
      # figure. The growth is objectives (9,050 B), music, timers and globals; accountProfiles,
      # networks and every secret are withheld from the bootstrap (checked: none in the body).
      # 2026-11-17, merge of main into plant hiding: the lab bootstrap measured 27,966 B, so the
      # base is raised to that figure. Growth since 26,619 B: reception's three AP blink emitters
      # (+379 B, A3), the drop box's seven globals, one optional aim and one credits line (+563 B,
      # B2), P3's gated network_port emitter (+191 B, LED), and the `hideables` entry of about 180 B
      # (H5). H5 removed the duplicate deviceData (3,010 B): the hideable's only room is reception,
      # where the console's device is authored, so the client takes it from GET /room/reception. accountProfiles,
      # networks, the drawn Wi-Fi key, Chris's and the other passwords, PINs and lock answers are
      # still withheld (checked: none in the body).
      # 2026-12-03, fix/lpp-ux3 (merged with the e2e-drift branch): measured 30,188 B, base raised
      # to that figure. Growth since 27,966 B: the e2e-drift cues (post-room buzz, +1,279 B) and the
      # UX3 pickup and lap toasts (three timers, three mappings, three globals, +943 B). Secrets
      # are still withheld (checked: none in the body).
      # 2026-12-03, feat/lpp-reveal-progress (optional reveals and the N-of-3 route cue): measured
      # 33,712 B (re-measured after the pickup reveals became one objective_aim_completed:authorise
      # mapping, and again after room_entered:P1 gained an unlockTask: still 33,712 B), base raised to
      # that figure. Measured growth over 30,188 B: +3,524 B. The parts below are raw rendered sizes of the
      # scenario JSON (before the bootstrap's own withholding), so they do not sum exactly to the measured
      # growth: the four route toasts now carry three conditioned variants each, one per "That's N of 3
      # routes." (about +3.2 KB, the dominant cost: each variant repeats the toast text); the reveal
      # mappings on ruth_phone (14 mappings that carry an unlockTask or unlockAim, plus the existing
      # room_entered:P1 completion, about 1.9 KB raw between them); one global, lw_wireless_known
      # (+26 B); and the objectives (+10 B: opt_* statuses change "active" to "locked", the wireless
      # gate is a globalVariable). Secrets are still withheld (checked: none in the body).
      # 2026-12-24, closing lines that only claim what the player did: measured 34,778 B, base raised to
      # that figure. main measured 34,325 B, so this change is +453 B, all of it in `music`, where the
      # credits are: one catch-all credits line became six, each with its own condition. The browser
      # picks the lines at the end from flags the bootstrap already lists. The other 613 B is earlier growth
      # that fitted inside the 1 KB allowance.
      'lab_physical_pentest' => 34_778
    }.freeze

    FIXTURES = File.expand_path('../fixtures/files/sync_bodies', __dir__)

    def fixture_body(name)
      JSON.parse(File.read(File.join(FIXTURES, "#{name}.json")))
    end

    def game_path(suffix)
      "/break_escape/games/#{@game.id}/#{suffix}"
    end

    # Build a game from a real scenario folder, through the access model loader.
    def build_real_game(scenario_name, player_state = {})
      mission = Mission.create!(name: scenario_name, display_name: scenario_name, published: true, difficulty_level: 1)
      @game = Game.create!(mission: mission, player: break_escape_demo_users(:test_user))
      if player_state.any?
        @game.player_state = (@game.player_state || {}).merge(player_state)
        @game.save!
      end
      @game.reload
    end

    # A 50-card rfid_cloner in the game's inventory, the shape an old save written by
    # update_saved_cards has (SYNC_DELTAS_PLAN 10.2). No real route can fill such a list.
    def seed_legacy_cloner!
      cards = Array.new(50) do |n|
        { 'card_id' => "legacy-#{n}", 'name' => "Legacy card #{n}", 'rfid_protocol' => 'EM4100',
          'rfid_hex' => format('%010X', n), 'rfid_facility' => n % 256, 'rfid_card_number' => n,
          'rfid_data' => { 'cardId' => "legacy-#{n}", 'hex' => format('%010X', n), 'facility' => n % 256, 'cardNumber' => n },
          'timestamp' => 1_731_460_000_000 + n }
      end
      cloner = { 'id' => 'rfid_cloner', 'type' => 'rfid_cloner', 'name' => 'Card copier', 'saved_cards' => cards }
      @game.player_state['inventory'] = Array(@game.player_state['inventory']) + [cloner]
      @game.save!
      @game.reload
    end

    def no_saved_cards?(body)
      !body.to_json.include?('saved_cards')
    end

    # ---- POST /inventory: add and remove, with the legacy cloner held --------------------

    test 'inventory add and remove answer under 100 bytes and carry no saved_cards' do
      build_real_game('test_access_networks', 'inventory' => [{ 'id' => 'probe_item', 'type' => 'note', 'name' => 'Probe' }])
      seed_legacy_cloner!

      post game_path('inventory'), params: { action_type: 'add', item: { id: 'probe_item', type: 'note', name: 'Probe' } }, as: :json
      assert_response :success
      assert_operator response.body.bytesize, :<, 100, "add answer #{response.body.bytesize}B: #{response.body}"
      assert no_saved_cards?(JSON.parse(response.body)), 'add answer carries no saved_cards'

      post game_path('inventory'), params: { action_type: 'remove', item: { id: 'probe_item' } }, as: :json
      assert_response :success
      assert_operator response.body.bytesize, :<, 100, "remove answer #{response.body.bytesize}B: #{response.body}"
      assert no_saved_cards?(JSON.parse(response.body)), 'remove answer carries no saved_cards'
    end

    # ---- POST /network/*: delta answers, with the legacy cloner held ---------------------

    test 'network plant and unplug delta answers stay under 1500 bytes and carry no saved_cards' do
      build_real_game('test_access_networks', 'currentRoom' => 'comms_room',
                       'unlockedRooms' => %w[lobby comms_room desk_room workshop kiosk_room store])
      seed_legacy_cloner!
      # Hold the drop box so the plant succeeds and the unplug adds it back.
      post game_path('inventory'), params: { action_type: 'add', item: { type: 'pc', id: 'kit_dropbox', name: 'Network drop box' } }, as: :json

      post game_path('network/plant'), params: { jack_id: 'comms_port', delta: true }, as: :json
      plant = response
      assert_operator plant.body.bytesize, :<, 1500, "plant answer #{plant.body.bytesize}B: #{plant.body}"
      assert no_saved_cards?(JSON.parse(plant.body)), 'plant delta answer carries no saved_cards'

      post game_path('network/unplug'), params: { jack_id: 'comms_port', delta: true }, as: :json
      unplug = response
      assert_operator unplug.body.bytesize, :<, 1500, "unplug answer #{unplug.body.bytesize}B: #{unplug.body}"
      assert no_saved_cards?(JSON.parse(unplug.body)), 'unplug delta answer carries no saved_cards'
    end

    # ---- POST /clone_card: the MIFARE fixture --------------------------------------------

    test 'clone_card answers under 200 bytes' do
      build_real_game('test-rfid', 'encounteredNPCs' => ['security_guard'])
      body = fixture_body('clone_card_mifare')
      post game_path('clone_card'), params: body, as: :json
      assert_response :success
      answer = JSON.parse(response.body)
      assert answer['recorded'], "the clone records: #{response.body}"
      assert_operator response.body.bytesize, :<, 200, "clone_card answer #{response.body.bytesize}B: #{response.body}"
      assert no_saved_cards?(answer), 'clone_card answer carries no saved_cards'
    end

    # ---- PUT /sync_state: the capture fixtures -------------------------------------------

    test 'a lab_social_engineering credential capture answer stays under 600 bytes' do
      build_real_game('lab_social_engineering', 'currentRoom' => 'office', 'unlockedRooms' => ['office'])
      body = fixture_body('capture_sync_social')
      put game_path('sync_state'), params: body, as: :json
      assert_response :success
      answer = JSON.parse(response.body)
      assert answer.dig('captures', 'lord'), "the answer records lord: #{response.body}"
      assert_operator response.body.bytesize, :<, 600, "capture answer #{response.body.bytesize}B: #{response.body}"
    end

    test 'a lab_physical_pentest foothold capture answer carries the long note whole and stays under 1200 bytes' do
      build_real_game('lab_physical_pentest', 'currentRoom' => 'open_plan', 'unlockedRooms' => ['open_plan'])
      body = fixture_body('capture_sync_physical')
      put game_path('sync_state'), params: body, as: :json
      assert_response :success
      answer = JSON.parse(response.body)
      entry = answer.dig('captures', 'store_controller')
      assert entry, "the answer records store_controller: #{response.body}"
      # The note rides whole (SYNC_DELTAS_PLAN 10.2): the scenario's authored note, 693 chars.
      assert entry['note'].to_s.length > 600, "the note rides whole: #{entry['note'].to_s.length} chars"
      assert_operator response.body.bytesize, :<, 1200, "capture answer #{response.body.bytesize}B: #{response.body}"
    end

    # ---- GET /scenario: the whole bootstrap stays within base + 1 KB ---------------------

    test 'GET /scenario bootstrap stays within the base commit measure plus 1 KB' do
      BASE_BOOTSTRAP_BYTES.each do |scenario_name, base_bytes|
        build_real_game(scenario_name)
        get game_path('scenario'), as: :json
        assert_response :success
        size = response.body.bytesize
        assert_operator size, :<=, base_bytes + 1024,
                        "#{scenario_name} bootstrap #{size}B exceeds base #{base_bytes}B + 1 KB"
      end
    end
  end
end
