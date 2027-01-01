require 'test_helper'

module BreakEscape
  class PlayerPreferencesControllerTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    setup do
      @player = break_escape_demo_users(:test_user)
      # Ensure a preference record exists for the test player
      @preference = PlayerPreference.find_or_create_by!(
        player: @player
      ) do |pref|
        pref.selected_sprite = 'female_hacker_hood_v2'
        pref.in_game_name    = 'TestAgent'
      end
      # Guarantee the fields we expect
      @preference.update!(selected_sprite: 'female_hacker_hood_v2', in_game_name: 'TestAgent')
    end

    teardown do
      # Clean up preferences created during tests to avoid cross-test pollution
      PlayerPreference.where(player: @player).destroy_all
    end

    # ─── GET /configuration ──────────────────────────────────────────────────

    # Mounted in a host with nobody signed in: current_user is nil, so the page
    # must turn the visitor away instead of raising "Player must exist".
    test 'show signed out in a host redirects (html) or 403s (json) without creating a preference' do
      was_standalone = BreakEscape.configuration.standalone_mode
      BreakEscape.configuration.standalone_mode = false
      ApplicationController.send(:define_method, :current_user) { nil }
      begin
        assert_no_difference 'PlayerPreference.count' do
          get configuration_url
          assert_response :redirect
          get configuration_url, headers: { 'Accept' => 'application/json' }
          assert_response :forbidden
        end
      ensure
        ApplicationController.send(:remove_method, :current_user)
        BreakEscape.configuration.standalone_mode = was_standalone
      end
    end

    test 'show returns 200 and renders the configuration page' do
      get configuration_url
      assert_response :success
    end

    test 'show exposes available sprites to the view' do
      get configuration_url
      assert_response :success
      # The view uses @available_sprites; check that at least one known sprite is in the body
      assert_match(/female_hacker_hood/, response.body)
    end

    test 'show displays current player name and sprite' do
      get configuration_url
      assert_response :success
      assert_match(/TestAgent/, response.body)
    end

    test 'show lists an avatar unlocked by a completed mission, and update accepts it' do
      game = Game.create!(
        mission: break_escape_missions(:ceo_exfil), player: @player,
        scenario_data: { 'startRoom' => 'lobby', 'rooms' => { 'lobby' => { 'npcs' => [
          { 'id' => 'mole', 'displayName' => 'Nightshade', 'npcType' => 'person', 'spriteSheet' => 'nightshade' }
        ] } } },
        player_state: { 'encounteredNPCs' => ['mole'] }
      )
      game.update!(status: 'completed', mission_concluded_at: Time.current)

      get configuration_url
      assert_response :success
      assert_match(/nightshade_headshot/, response.body)
      assert_match(/Nightshade/, response.body)
      assert_match(/avatar-unlocked/, response.body)

      patch configuration_url,
            params: { player_preference: { selected_sprite: 'nightshade', in_game_name: 'TestAgent' } },
            headers: { 'Accept' => 'application/json' }
      assert_response :success
      assert_equal 'nightshade', @preference.reload.selected_sprite
    ensure
      game&.destroy
    end

    test 'show draws locked characters as disabled cards' do
      Mission.create!(name: 'm08_the_mole', display_name: 'The Mole', published: true)
      get configuration_url
      assert_response :success
      assert_match(/avatar-locked/, response.body)
      assert_match(/Complete The Mole to unlock/, response.body)
      assert_match(/id="sprite_nightshade"[^>]*disabled|disabled[^>]*id="sprite_nightshade"/, response.body)
    end

    test 'update accepts a validSprites character only with that game' do
      Mission.create!(name: 'm08_the_mole', display_name: 'The Mole', published: true)
      game = Game.create!(
        mission: break_escape_missions(:ceo_exfil), player: @player,
        scenario_data: { 'startRoom' => 'lobby', 'rooms' => {}, 'validSprites' => ['netherton'] },
        player_state: {}
      )
      patch configuration_url,
            params: { player_preference: { selected_sprite: 'netherton', in_game_name: 'TestAgent' } },
            headers: { 'Accept' => 'application/json' }
      assert_response :unprocessable_entity

      patch configuration_url,
            params: { game_id: game.id, player_preference: { selected_sprite: 'netherton', in_game_name: 'TestAgent' } },
            headers: { 'Accept' => 'application/json' }
      assert_response :success
      assert_equal 'netherton', @preference.reload.selected_sprite
    ensure
      game&.destroy
    end

    test 'an unlocked character is selectable in a game with a validSprites list' do
      done = Game.create!(
        mission: break_escape_missions(:ceo_exfil), player: @player,
        scenario_data: { 'startRoom' => 'lobby', 'rooms' => { 'lobby' => { 'npcs' => [
          { 'id' => 'mole', 'displayName' => 'Nightshade', 'npcType' => 'person', 'spriteSheet' => 'nightshade' }
        ] } } },
        player_state: { 'encounteredNPCs' => ['mole'] }
      )
      done.update!(status: 'completed', mission_concluded_at: Time.current)
      game = Game.create!(
        mission: break_escape_missions(:ceo_exfil), player: @player,
        scenario_data: { 'startRoom' => 'lobby', 'rooms' => {}, 'validSprites' => %w[female_hacker_hood] },
        player_state: {}
      )

      get configuration_url(game_id: game.id)
      assert_response :success
      assert_select 'label.sprite-card.avatar-mission[data-sprite="female_hacker_hood_v2"]', count: 1
      assert_select 'label.sprite-card.avatar-unlocked[data-sprite="nightshade"]:not(.invalid)', count: 1
      assert_select 'input#sprite_nightshade:not([disabled])', count: 1
      assert_select 'label.sprite-card.avatar-locked[data-sprite="male_spy_v2"]', count: 1

      patch configuration_url,
            params: { game_id: game.id, player_preference: { selected_sprite: 'nightshade', in_game_name: 'TestAgent' } },
            headers: { 'Accept' => 'application/json' }
      assert_response :success
    ensure
      game&.destroy
      done&.destroy
    end

    test 'update refuses a character avatar that is not unlocked' do
      patch configuration_url,
            params: { player_preference: { selected_sprite: 'nightshade', in_game_name: 'TestAgent' } },
            headers: { 'Accept' => 'application/json' }
      assert_response :unprocessable_entity
    end

    # ─── PATCH /configuration — JSON ─────────────────────────────────────────

    test 'update with valid sprite and name returns JSON success' do
      patch configuration_url,
            params: { player_preference: { selected_sprite: 'male_spy_v2', in_game_name: 'Agent99' } },
            headers: { 'Accept' => 'application/json' }

      assert_response :success
      json = JSON.parse(response.body)
      assert json['success']
      assert_equal 'male_spy_v2', json['data']['selected_sprite']
      assert_equal 'Agent99',  json['data']['in_game_name']

      @preference.reload
      assert_equal 'male_spy_v2', @preference.selected_sprite
      assert_equal 'Agent99',  @preference.in_game_name
    end

    test 'update persists selected_sprite to database' do
      patch configuration_url,
            params: { player_preference: { selected_sprite: 'male_nerd_v2', in_game_name: 'TestAgent' } },
            headers: { 'Accept' => 'application/json' }

      assert_response :success
      @preference.reload
      assert_equal 'male_nerd_v2', @preference.selected_sprite
    end

    test 'update persists in_game_name to database' do
      patch configuration_url,
            params: { player_preference: { selected_sprite: 'female_hacker_hood', in_game_name: 'HackerZero' } },
            headers: { 'Accept' => 'application/json' }

      assert_response :success
      @preference.reload
      assert_equal 'HackerZero', @preference.in_game_name
    end

    # ─── PATCH /configuration — validation failures ───────────────────────────

    test 'update returns 422 when sprite is not in the allowed list' do
      patch configuration_url,
            params: { player_preference: { selected_sprite: 'invalid_sprite_xyz', in_game_name: 'TestAgent' } },
            headers: { 'Accept' => 'application/json' }

      assert_response :unprocessable_entity
      json = JSON.parse(response.body)
      assert_equal false, json['success']
      assert json['errors'].any?
    end

    test 'update returns 422 when in_game_name is blank' do
      patch configuration_url,
            params: { player_preference: { selected_sprite: 'female_hacker_hood_v2', in_game_name: '' } },
            headers: { 'Accept' => 'application/json' }

      assert_response :unprocessable_entity
      json = JSON.parse(response.body)
      assert_equal false, json['success']
    end

    test 'update returns 422 when in_game_name exceeds 20 characters' do
      patch configuration_url,
            params: { player_preference: { selected_sprite: 'female_hacker_hood_v2', in_game_name: 'A' * 21 } },
            headers: { 'Accept' => 'application/json' }

      assert_response :unprocessable_entity
      json = JSON.parse(response.body)
      assert_equal false, json['success']
    end

    test 'update returns 422 when in_game_name contains invalid characters' do
      patch configuration_url,
            params: { player_preference: { selected_sprite: 'female_hacker_hood_v2', in_game_name: 'Agent<script>' } },
            headers: { 'Accept' => 'application/json' }

      assert_response :unprocessable_entity
      json = JSON.parse(response.body)
      assert_equal false, json['success']
    end

    test 'update re-renders the form with the code name error' do
      patch configuration_url,
            params: { player_preference: { selected_sprite: 'female_hacker_hood_v2', in_game_name: 'wave1&p10' } }

      assert_response :unprocessable_entity
      assert_select 'p.field-error', /Code name can use letters \(accents included\), numbers, spaces, hyphens, apostrophes and underscores/
    end

    test 'update JSON error names the code name problem' do
      patch configuration_url,
            params: { player_preference: { selected_sprite: 'female_hacker_hood_v2', in_game_name: 'wave1&p10' } },
            headers: { 'Accept' => 'application/json' }

      assert_response :unprocessable_entity
      assert_match(/In game name/, JSON.parse(response.body)['error'])
    end

    test 'suggested code name from a dotted handle is sanitised' do
      @preference.update!(in_game_name: 'Zero')
      @player.update!(handle: 'wave1.p10')
      get configuration_url
      assert_select 'input[name="player_preference[in_game_name]"][value=?]', 'wave1_p10'
    end

    test 'suggested code name keeps a hyphen from the handle' do
      @preference.update!(in_game_name: 'Zero')
      @player.update!(handle: 'wave1-p10')
      get configuration_url
      assert_select 'input[name="player_preference[in_game_name]"][value=?]', 'wave1-p10'
    end

    test 'update does not persist invalid data on failure' do
      original_sprite = @preference.selected_sprite

      patch configuration_url,
            params: { player_preference: { selected_sprite: 'totally_fake_sprite', in_game_name: 'TestAgent' } },
            headers: { 'Accept' => 'application/json' }

      assert_response :unprocessable_entity
      @preference.reload
      assert_equal original_sprite, @preference.selected_sprite
    end

    # ─── PATCH /configuration — HTML redirect ────────────────────────────────

    test 'update with valid params redirects to configuration page for HTML requests' do
      patch configuration_url,
            params: { player_preference: { selected_sprite: 'male_nerd', in_game_name: 'Nerd42' } }

      assert_redirected_to configuration_url
    end

    test 'update with valid params and game_id redirects to the game' do
      mission = break_escape_missions(:ceo_exfil)
      game = Game.create!(
        mission: mission,
        player: @player,
        scenario_data: { 'startRoom' => 'lobby', 'rooms' => {} },
        player_state: {
          'currentRoom' => 'lobby', 'unlockedRooms' => ['lobby'],
          'unlockedObjects' => [], 'inventory' => [], 'encounteredNPCs' => [],
          'globalVariables' => {}, 'biometricSamples' => [], 'biometricUnlocks' => [],
          'bluetoothDevices' => [], 'notes' => [], 'health' => 100
        }
      )

      patch configuration_url,
            params: {
              game_id: game.id,
              player_preference: { selected_sprite: 'male_nerd', in_game_name: 'Nerd42' }
            }

      assert_redirected_to game_url(game)
    end

    # ─── PlayerPreferencePolicy ───────────────────────────────────────────────
    # In standalone mode current_player owns the preference, so show/update succeed.
    # The policy class is exercised implicitly via authorize(@player_preference).

    test 'policy allows the preference owner to view configuration' do
      get configuration_url
      # 200 proves Pundit did not raise NotAuthorizedError
      assert_response :success
    end

    test 'policy allows the preference owner to update configuration' do
      patch configuration_url,
            params: { player_preference: { selected_sprite: 'female_scientist', in_game_name: 'TestAgent' } },
            headers: { 'Accept' => 'application/json' }
      assert_response :success
    end

    # ─── Scenario-scoped avatar filtering ────────────────────────────────────

    test 'all sprites are selectable when no game_id is given' do
      # The menu also lists every published mission's characters, locked; one left by another test is not this test's
      BreakEscape::Mission.update_all(published: false)
      get configuration_url
      assert_response :success
      assert_select 'label.sprite-card.invalid', count: 0
    end

    test 'configuration screen with a female_* restriction marks male sprites as invalid' do
      game = Game.create!(
        mission: break_escape_missions(:ceo_exfil),
        player: @player,
        scenario_data: { 'startRoom' => 'lobby', 'rooms' => {}, 'validSprites' => ['female_*'] },
        player_state: {
          'currentRoom' => 'lobby', 'unlockedRooms' => ['lobby'],
          'unlockedObjects' => [], 'inventory' => [], 'encounteredNPCs' => [],
          'globalVariables' => {}, 'biometricSamples' => [], 'biometricUnlocks' => [],
          'bluetoothDevices' => [], 'notes' => [], 'health' => 100
        }
      )

      get configuration_url(game_id: game.id)
      assert_response :success

      # Female sprites must be selectable: no invalid class, radio not disabled
      assert_select 'label.invalid[data-sprite="female_telecom_v2"]', count: 0
      assert_select 'label.invalid[data-sprite="female_scientist_v2"]', count: 0
      assert_select 'input.sprite-radio[value="female_telecom_v2"][disabled]', count: 0
      assert_select 'input.sprite-radio[value="female_scientist_v2"][disabled]', count: 0

      # Male sprites must be locked: invalid class + disabled radio
      assert_select 'label.invalid[data-sprite="male_spy_v2"]',    count: 1
      assert_select 'label.invalid[data-sprite="male_nerd_v2"]',   count: 1
      assert_select 'input.sprite-radio[value="male_spy_v2"][disabled]'
      assert_select 'input.sprite-radio[value="male_nerd_v2"][disabled]'
    end

    test 'configuration screen with a wildcard restriction marks all sprites as valid' do
      game = Game.create!(
        mission: break_escape_missions(:ceo_exfil),
        player: @player,
        scenario_data: { 'startRoom' => 'lobby', 'rooms' => {}, 'validSprites' => ['*'] },
        player_state: {
          'currentRoom' => 'lobby', 'unlockedRooms' => ['lobby'],
          'unlockedObjects' => [], 'inventory' => [], 'encounteredNPCs' => [],
          'globalVariables' => {}, 'biometricSamples' => [], 'biometricUnlocks' => [],
          'bluetoothDevices' => [], 'notes' => [], 'health' => 100
        }
      )

      get configuration_url(game_id: game.id)
      assert_response :success
      assert_select 'label.sprite-card.invalid', count: 0
    end

    # ─── "Select your character" prompt (m12 of the m01 gate playtest) ───────

    def prompt_game(valid_sprites)
      Game.create!(
        mission: break_escape_missions(:ceo_exfil),
        player: @player,
        scenario_data: { 'startRoom' => 'lobby', 'rooms' => {}, 'validSprites' => valid_sprites },
        player_state: {}
      )
    end

    test 'prompt is hidden when a valid choice for the mission is already saved' do
      game = prompt_game(%w[female_hacker_hood])
      get configuration_url(game_id: game.id)
      assert_response :success
      assert_select 'p.config-prompt', count: 0
      assert_select 'p.selection-required', count: 0
    ensure
      game&.destroy
    end

    test 'prompt shows when no character is saved' do
      @preference.update_columns(selected_sprite: nil)
      game = prompt_game(%w[female_hacker_hood])
      get configuration_url(game_id: game.id)
      assert_response :success
      assert_select 'p.config-prompt', count: 1
      assert_select 'p.config-prompt', text: /select your character before starting the mission/
    ensure
      game&.destroy
    end

    test 'prompt shows when the saved choice is not valid for the mission' do
      @preference.update_columns(selected_sprite: 'male_nerd_v2')
      game = prompt_game(['female_*'])
      get configuration_url(game_id: game.id)
      assert_response :success
      assert_select 'p.config-prompt', count: 1
    ensure
      game&.destroy
    end

    test 'prompt never shows without a game_id' do
      @preference.update_columns(selected_sprite: nil)
      get configuration_url
      assert_response :success
      assert_select 'p.config-prompt', count: 0
    end

    test 'prompt and selection notice carry no emoji' do
      @preference.update_columns(selected_sprite: nil)
      game = prompt_game(%w[female_hacker_hood])
      get configuration_url(game_id: game.id)
      assert_select 'p.config-prompt', count: 1
      assert_no_match(/\u26A0/, response.body)
    ensure
      game&.destroy
    end

    test 'with no character chosen only the prompt shows, not the second selection line' do
      @preference.update_columns(selected_sprite: nil)
      game = prompt_game(%w[female_hacker_hood])
      get configuration_url(game_id: game.id)
      assert_select 'p.config-prompt', count: 1
      assert_select 'p.selection-required', count: 0
    ensure
      game&.destroy
    end

    test 'opened from the menu with no character chosen the selection line shows once, no prompt' do
      @preference.update_columns(selected_sprite: nil)
      get configuration_url
      assert_response :success
      assert_select 'p.config-prompt', count: 0
      assert_select 'p.selection-required', count: 1
    end

    test 'another player game: prompt follows the current player own rules and the foreign game is not loaded (prompt count is the guard)' do
      other = break_escape_demo_users(:other_user)
      foreign = Game.create!(
        mission: break_escape_missions(:ceo_exfil),
        player: other,
        scenario_data: { 'startRoom' => 'lobby', 'rooms' => {}, 'validSprites' => ['female_*'] },
        player_state: {}
      )
      # saved male_nerd_v2 would be rejected by the foreign scenario's validSprites
      @preference.update_columns(selected_sprite: 'male_nerd_v2')
      get configuration_url(game_id: foreign.id)
      assert_response :success
      assert_select 'p.config-prompt', count: 0
      with_blank = response.body
      @preference.update_columns(selected_sprite: nil)
      get configuration_url(game_id: foreign.id)
      assert_response :success
      assert_select 'p.config-prompt', count: 1
      assert_not_equal with_blank, response.body
    ensure
      foreign&.destroy
    end

    test 'missing game_id: 200, no prompt with a saved sprite, prompt only when blank' do
      get configuration_url(game_id: 0)
      assert_response :success
      assert_select 'p.config-prompt', count: 0
      @preference.update_columns(selected_sprite: nil)
      get configuration_url(game_id: 0)
      assert_response :success
      assert_select 'p.config-prompt', count: 1
    end

    test 'no preferences view carries the warning emoji' do
      dir = BreakEscape::Engine.root.join('app/views/break_escape/player_preferences')
      files = Dir[dir.join('*.erb').to_s]
      assert_operator files.size, :>=, 3
      files.each do |f|
        assert_no_match(/\u26A0/, File.read(f), "#{File.basename(f)} has an emoji")
      end
    end

    # ─── Available sprites constant ───────────────────────────────────────────

    test 'PlayerPreference::AVAILABLE_SPRITES offers only the v2 sprites' do
      sprites = PlayerPreference::AVAILABLE_SPRITES
      assert_includes sprites, 'female_hacker_hood_v2'
      assert_includes sprites, 'male_spy_v2'
      assert_includes sprites, 'male_hacker_hood_down_v2'
      assert_equal 14, sprites.length
      assert sprites.all? { |s| s.end_with?('_v2') }, "Menu should only offer v2 sprites: #{sprites.inspect}"
      assert_not_includes sprites, 'female_hacker_hood'
      assert_not_includes sprites, 'male_spy'
      assert_not_includes sprites, 'male_scientist_v2'
      assert_not_includes sprites, 'female_spy_v2'
    end

    # Character atlases are loaded by key (systems/character-textures.js), so a menu
    # sprite only needs its atlas files in assets/characters.
    test 'every available sprite has an atlas the game can load by key' do
      characters = Engine.root.join('public/break_escape/assets/characters')
      PlayerPreference::AVAILABLE_SPRITES.each do |sprite|
        %w[png json].each do |ext|
          assert characters.join("#{sprite}.#{ext}").exist?, "menu sprite '#{sprite}' has no #{sprite}.#{ext}"
        end
      end
    end

    # ─── Legacy (pre-v2) sprite keys ─────────────────────────────────────────

    test 'LEGACY_SPRITES maps each original key to its v2 redraw' do
      assert_equal 'male_spy_v2', PlayerPreference::LEGACY_SPRITES['male_spy']
      assert_equal 'female_hacker_hood_down_v2', PlayerPreference::LEGACY_SPRITES['female_hacker_hood_down']
      assert_equal PlayerPreference::AVAILABLE_SPRITES.sort, PlayerPreference::LEGACY_SPRITES.values.sort
      assert_equal 'male_spy_v2', PlayerPreference.current_sprite('male_spy_v2')
      assert_nil PlayerPreference.current_sprite(nil)
    end

    test 'a saved selection of a retired sprite falls back to the default male sprite' do
      %w[male_scientist_v2 male_scientist female_spy_v2 female_spy].each do |retired|
        @preference.update_column(:selected_sprite, retired)
        @preference.reload
        assert_equal PlayerPreference::RETIRED_FALLBACK_SPRITE, @preference.selected_sprite
        assert_includes PlayerPreference::AVAILABLE_SPRITES, @preference.selected_sprite
        assert @preference.valid?, @preference.errors.full_messages.join(', ')
      end
      refute_includes PlayerPreference::AVAILABLE_SPRITES, 'male_scientist_v2'
      refute_includes PlayerPreference::AVAILABLE_SPRITES, 'female_spy_v2'
    end

    test 'a saved legacy sprite reads back as its v2 key and stays valid' do
      @preference.update_column(:selected_sprite, 'male_spy')
      @preference.reload
      assert_equal 'male_spy', @preference.read_attribute_before_type_cast(:selected_sprite)
      assert_equal 'male_spy_v2', @preference.selected_sprite
      assert @preference.valid?, @preference.errors.full_messages.join(', ')
      assert @preference.sprite_valid_for_scenario?({ 'validSprites' => ['male_*'] })
    end

    test 'update accepts a legacy sprite key and stores the v2 key' do
      patch configuration_url,
            params: { player_preference: { selected_sprite: 'female_telecom', in_game_name: 'TestAgent' } },
            headers: { 'Accept' => 'application/json' }

      assert_response :success
      assert_equal 'female_telecom_v2', JSON.parse(response.body)['data']['selected_sprite']
      assert_equal 'female_telecom_v2', @preference.reload.read_attribute_before_type_cast(:selected_sprite)
    end

    test 'configuration screen marks the v2 card selected for a saved legacy sprite' do
      @preference.update_column(:selected_sprite, 'male_nerd')
      get configuration_url
      assert_response :success
      assert_select 'label.sprite-card.selected[data-sprite="male_nerd_v2"]', count: 1
      assert_select 'label.sprite-card[data-sprite="male_nerd"]', count: 0
      assert_select 'label.sprite-card[data-sprite="male_nerd_v2"] .sprite-label', text: 'Male nerd'
    end

    test 'every available sprite has an atlas and a headshot on disk' do
      dir = Engine.root.join('public/break_escape/assets/characters')
      PlayerPreference::AVAILABLE_SPRITES.each do |sprite|
        %W[#{sprite}.png #{sprite}.json #{sprite}_headshot.png].each do |file|
          assert File.exist?(dir.join(file)), "Missing #{file} for menu sprite '#{sprite}'"
        end
      end
    end

    test 'an exact validSprites name also accepts its _v2 redraw, and nothing else' do
      scenario = { 'validSprites' => %w[male_hacker_hood female_hacker_hood_down] }
      @preference.update!(selected_sprite: 'male_hacker_hood_v2')
      assert @preference.sprite_valid_for_scenario?(scenario)
      @preference.update!(selected_sprite: 'female_hacker_hood_down_v2')
      assert @preference.sprite_valid_for_scenario?(scenario)
      @preference.update!(selected_sprite: 'male_hacker_hood_down_v2')
      assert_not @preference.sprite_valid_for_scenario?(scenario)
      @preference.update!(selected_sprite: 'male_security_guard_v2')
      assert_not @preference.sprite_valid_for_scenario?(scenario)
    end

    test 'configuration screen shows v2 hacker sprites as selectable under an exact validSprites list' do
      game = Game.create!(
        mission: break_escape_missions(:ceo_exfil),
        player: @player,
        scenario_data: { 'startRoom' => 'lobby', 'rooms' => {}, 'validSprites' => %w[male_hacker_hood female_hacker_hood] },
        player_state: {
          'currentRoom' => 'lobby', 'unlockedRooms' => ['lobby'],
          'unlockedObjects' => [], 'inventory' => [], 'encounteredNPCs' => [],
          'globalVariables' => {}, 'biometricSamples' => [], 'biometricUnlocks' => [],
          'bluetoothDevices' => [], 'notes' => [], 'health' => 100
        }
      )

      get configuration_url(game_id: game.id)
      assert_response :success
      assert_select 'label.sprite-card[data-sprite="male_hacker_hood_v2"]', count: 1
      assert_select 'label.invalid[data-sprite="male_hacker_hood_v2"]', count: 0
      assert_select 'label.invalid[data-sprite="female_hacker_hood_v2"]', count: 0
      assert_select 'label.invalid[data-sprite="male_security_guard_v2"]', count: 1
      assert_select 'img.sprite-headshot[src^="/break_escape/assets/characters/female_security_guard_v2_headshot.png"]',
                    count: 1
    end

    test 'each available sprite is accepted by update' do
      # Spot-check a sample of sprites to ensure none are rejected by validation
      sample = PlayerPreference::AVAILABLE_SPRITES.first(4)
      sample.each do |sprite|
        patch configuration_url,
              params: { player_preference: { selected_sprite: sprite, in_game_name: 'TestAgent' } },
              headers: { 'Accept' => 'application/json' }
        assert_response :success, "Expected sprite '#{sprite}' to be accepted"
      end
    end

    # ─── Opened from a host game shell, with no game ─────────────────────────

    def with_shell_picker(hook)
      previous = BreakEscape.configuration.shell_picker
      BreakEscape.configuration.shell_picker = hook
      yield
    ensure
      BreakEscape.configuration.shell_picker = previous
    end

    SHELL_HOOK = lambda do |return_to|
      next nil unless return_to == '/play/1'

      { back_url: '/play/1', back_label: 'Back to title', heading: 'Agent file', ui_theme: 'spy',
        backdrop_style: 'background-image: url(/art.jpg);' }
    end

    test 'a return_to the host recognises gives the shell look and a Back link to the host page' do
      with_shell_picker(SHELL_HOOK) do
        get configuration_url(return_to: '/play/1')
        assert_response :success
        assert_includes response.body, 'data-ui-theme="spy"' # the test app wraps the page in its own layout
        assert_includes response.body, 'configuration-page shell-picker'
        assert_select '.shell-picker-backdrop[style*="/art.jpg"]'
        assert_select 'h1', 'Agent file'
        assert_select 'a#config-back-link[href=?]', '/play/1', text: 'Back to title'
        assert_select 'input[type=hidden][name=return_to][value=?]', '/play/1'
        assert_select 'a', text: 'Cancel', count: 0
        assert_select 'link[href*=ui-themes]'
      end
    end

    test 'saving from the shell look goes back to the host page' do
      with_shell_picker(SHELL_HOOK) do
        patch configuration_url,
              params: { return_to: '/play/1', player_preference: { selected_sprite: 'female_hacker_hood_v2', in_game_name: 'TestAgent' } }
        assert_redirected_to '/play/1'
      end
    end

    test 'a return_to the host does not recognise, or no hook, leaves the plain page' do
      with_shell_picker(SHELL_HOOK) do
        get configuration_url(return_to: 'https://evil.example/')
        assert_not_includes response.body, 'shell-picker'
        assert_select 'a#config-back-link', false
        assert_select 'a', text: 'Cancel'
      end
      with_shell_picker(nil) do
        get configuration_url(return_to: '/play/1')
        assert_not_includes response.body, 'shell-picker'
      end
    end

    test 'a hook whose back_url is not a path on this site leaves the plain page' do
      ['//evil.example/x', 'https://evil.example/', '/\\evil.example'].each do |back|
        hook = ->(_return_to) { { back_url: back, heading: 'Agent file' } }
        with_shell_picker(hook) do
          get configuration_url(return_to: '/play/1')
          assert_not_includes response.body, 'shell-picker', "back_url #{back.inspect}"
        end
      end
    end

    test 'a hook that takes two arguments is told who is asking' do
      seen = nil
      hook = lambda do |return_to, player|
        seen = player
        { back_url: return_to, heading: 'Agent file' }
      end
      with_shell_picker(hook) do
        get configuration_url(return_to: '/play/1')
        assert_includes response.body, 'configuration-page shell-picker'
        assert_not_nil seen
      end
    end

    test 'a failing hook leaves the plain page' do
      with_shell_picker(->(_return_to) { raise 'boom' }) do
        get configuration_url(return_to: '/play/1')
        assert_response :success
        assert_not_includes response.body, 'shell-picker'
      end
    end

    test 'with a game the shell look is not used' do
      with_shell_picker(SHELL_HOOK) do
        get configuration_url(return_to: '/play/1', game_id: 0)
        assert_not_includes response.body, 'shell-picker'
      end
    end
  end
end
