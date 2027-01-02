# frozen_string_literal: true

require 'test_helper'

# EH start screens: You, Difficulty, then the role, before a new game of a mission with startScreens.
# The difficulty is one of three words, saved by the server only, and only before the game starts.
module BreakEscape
  class StartScreensTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    SCENARIO_PATH = File.expand_path('../../../scenarios/test_start_screens/scenario.json.erb', __dir__)

    setup do
      @player = break_escape_demo_users(:test_user)
      @other = break_escape_demo_users(:other_user)
      BreakEscape::PlayerPreference.find_or_create_by!(player: @player) do |pref|
        pref.selected_sprite = 'female_hacker_hood_v2'
        pref.in_game_name = 'TestAgent'
      end
      @mission = Mission.find_or_create_by!(name: 'test_start_screens') do |m|
        m.display_name = 'Test: start screens'
        m.published = true
        m.difficulty_level = 1
      end
    end

    def data
      JSON.parse(File.read(SCENARIO_PATH))
    end

    def new_game(player: @player, scenario: data)
      Game.create!(mission: @mission, player: player, scenario_data: scenario)
    end

    # The player may hold one in-progress game per mission
    def shelve(game)
      game.update_columns(status: 'abandoned')
    end

    def choose(game, value)
      post choose_difficulty_game_url(game), params: { difficulty: value }, as: :json
      response.parsed_body
    end

    def pick(game, role = 'technician')
      post choose_role_game_url(game), params: { roleId: role }, as: :json
      response.parsed_body
    end

    def saved(game)
      game.reload.player_state['playerDifficulty']
    end

    def assert_refused(game, value, status, reason)
      before = game.reload.player_state
      body = choose(game, value)
      assert_response status, "#{value.inspect[0, 40]} -> #{response.status}"
      assert_equal reason, body['reason']
      assert_equal false, body['success']
      assert_equal before, game.reload.player_state, 'a refusal changes nothing'
    end

    test 'the order is You, Difficulty, Role, then the game, each with Back' do
      game = new_game
      get game_url(game)
      assert_redirected_to configuration_path(game_id: game.id)

      get configuration_url(game_id: game.id)
      assert_response :success
      assert_select '.ss-you-page .role-pick-bar input[type=submit][value=Next]'
      patch configuration_url, params: { game_id: game.id, player_preference: { selected_sprite: 'female_hacker_hood_v2', in_game_name: 'TestAgent' } }
      assert_redirected_to difficulty_page_game_path(game)

      get difficulty_page_game_url(game)
      assert_response :success
      assert_select 'input[name=difficulty]', 3
      assert_select 'input[name=difficulty][value=normal][checked]'
      assert_select 'a#difficulty-back[href=?]', configuration_path(game_id: game.id)

      body = choose(game, 'easy')
      assert_response :success
      assert_equal role_page_game_path(game), body['redirect_url']
      get game_url(game)
      assert_redirected_to role_page_game_path(game)

      get role_page_game_url(game)
      assert_select 'input[name=roleId]', 4
      assert_select 'a#role-pick-back[href=?]', difficulty_page_game_path(game)

      pick(game)
      assert_response :success
      get game_url(game)
      assert_response :success
      assert_match(/difficulty: "easy"/, response.body)
      get configuration_url(game_id: game.id)
      assert_select 'input[type=submit][value=Next]', 0
      assert_select '.ss-you-page, .role-pick-bar', 0
      assert_select '.form-actions input[type=submit][value="Save Configuration"]'
    end

    test 'the role cards carry ++ and ONLY THIS ROLE as the owner set them' do
      game = new_game
      get role_page_game_url(game)
      {
        'technician' => %w[hacking], 'con_artist' => %w[social], 'forensics' => [], 'private_eye' => []
      }.each do |role, boosted|
        view = game.role_technique_view(game.player_roles.find { |r| r['id'] == role })
        assert_equal boosted, view['boost'].select { |_, v| v }.keys, role
        assert_equal %w[hacking social], view['techniques'].map { |t| t['group'] }.uniq.sort, role
      end
      assert_select '.ss-group-word > .ss-plus', 2
      assert_select '.ss-group-word', /\AEngineering(\+\+)?\z/
      assert_select '.ss-only', 4
      pictures = css_select('.ss-tech img').map { |i| [i.parent.at('.ss-tech-name').text, i['src'][%r{objects/([\w-]+)\.png}, 1]] }.to_h
      shown = pictures.values_at('Old service', 'Open share', 'QR code scam', 'Tailgating')
      assert_equal shown.compact.uniq, shown, 'four different pictures'
      kit = css_select('.ss-role-card .role-kit-item').to_h { |i| [i.text.strip, i.at('img')&.[]('src').to_s[%r{objects/([\w-]+)\.png}, 1]] }
      shown = kit.values_at('Old service', 'Open share', 'QR code scam', 'Tailgating')
      assert_equal shown.compact.uniq, shown, 'four different pictures in the kit lists'
      assert_select 'img.ss-role-icon[width="64"][height="64"]', 4
      assert_not_includes response.body, 'worksOn'
    end

    test "the start role cards carry the assistant's line only where it works on people" do
      get role_page_game_url(game = new_game)
      assert_select '.ss-role-card .role-card-tokens', 0
      shelve(game)
      get role_page_game_url(new_game(scenario: data.merge('networkView' => { 'assistant' => { 'people' => true } })))
      assert_select '.ss-role-card .role-card-tokens', 4
      assert_select '.ss-role-card .role-card-tokens', '3,200 Mythos tokens, for machines or people.'
    end

    test 'each of the three words is saved and shown to the game' do
      %w[easy normal tough].each do |word|
        game = new_game
        choose(game, word)
        assert_response :success
        assert_equal word, saved(game)
        pick(game)
        get game_url(game)
        assert_match(/difficulty: "#{word}"/, response.body)
        shelve(game)
      end
    end

    test 'anything but the three words is refused and changes nothing' do
      game = new_game
      ['', 'EASY', 'Easy', ' easy', 'hard', 'easy' * 5000, nil, 1, 0, true, ['easy'], [], { 'easy' => 'tough' }].each do |bad|
        assert_refused game, bad, :unprocessable_entity, 'bad_difficulty'
      end
      post choose_difficulty_game_url(game), as: :json
      assert_response :unprocessable_entity
      assert_nil saved(game)
    end

    test 'a second submit before the start replaces the first' do
      game = new_game
      choose(game, 'easy')
      choose(game, 'tough')
      assert_response :success
      assert_equal 'tough', saved(game)
      get difficulty_page_game_url(game)
      assert_select 'input[value=tough][checked]'
    end

    test 'refused once the role is picked, and once there is progress' do
      game = new_game
      choose(game, 'normal')
      pick(game)
      assert_refused game, 'easy', :conflict, 'started'
      get difficulty_page_game_url(game)
      assert_select 'form#difficulty-form', 0
      assert_select '.role-pick-note', /Normal/
      shelve(game)

      played = new_game
      put sync_state_game_url(played), params: { globalVariables: { 'found_safe_number' => true } }, as: :json
      assert_refused played, 'easy', :conflict, 'started'
      get game_url(played)
      assert_response :success, 'a game under way is never sent back to the start screens'
    end

    test 'a mission without roles goes from Difficulty to the game' do
      game = new_game(scenario: data.except('playerRoles'))
      get game_url(game)
      assert_redirected_to configuration_path(game_id: game.id)
      body = choose(game, 'tough')
      assert_response :success
      assert_equal game_path(game), body['redirect_url']
      get game_url(game)
      assert_response :success
    end

    test 'Start over keeps the difficulty and the role' do
      game = new_game
      choose(game, 'tough')
      get role_page_game_url(game)
      assert_select '#role-pick-final', 'This kit stays, even if you start over.'
      pick(game, 'con_artist')
      kit = -> { game.reload.player_state['inventory'].to_a.filter_map { |i| i['technique_card'] } }
      before = kit.call
      assert_includes before, 'qr_scam'
      post reset_game_url(game), as: :json
      assert_response :success
      assert_equal 'tough', saved(game)
      assert_equal 'con_artist', game.player_state['playerRole']
      assert_equal before.sort, kit.call.sort, 'the same kit is back after Start over'
      get game_url(game)
      assert_response :success
      assert_match(/difficulty: "tough"/, response.body)
      get role_page_game_url(game)
      assert_select '.role-pick-fixed', "Your role can't be changed, even if you start over."
    end

    test 'a new session asks again, preselecting the last choices' do
      game = new_game
      choose(game, 'tough')
      pick(game, 'forensics')
      post new_session_game_url(game), as: :json
      assert_response :success
      fresh = Game.where(player: @player, mission: @mission, status: 'in_progress').sole
      assert_not_equal game.id, fresh.id
      assert_nil saved(fresh)
      get game_url(fresh)
      assert_redirected_to configuration_path(game_id: fresh.id)
      get difficulty_page_game_url(fresh)
      assert_select 'input[value=tough][checked]'
      choose(fresh, 'easy')
      get role_page_game_url(fresh)
      assert_select 'input[name=roleId][value=forensics][checked]'
    end

    test "prefill never reads another player's game" do
      theirs = new_game(player: @other)
      theirs.update_columns(player_state: theirs.player_state.merge('playerDifficulty' => 'tough', 'playerRole' => 'private_eye'))
      game = new_game
      get difficulty_page_game_url(game)
      assert_select 'input[value=normal][checked]'
      get role_page_game_url(game)
      assert_select 'input[name=roleId][value=technician][checked]'
    end

    test "another player's game is refused" do
      game = new_game(player: @other)
      assert_not choose(game, 'easy')['success']
      assert_not response.successful?
      assert_nil saved(game)
      get difficulty_page_game_url(game)
      assert_not response.successful?
      patch configuration_url, params: { game_id: game.id, player_preference: { selected_sprite: 'female_hacker_hood_v2', in_game_name: 'TestAgent' } }
      assert_not_equal difficulty_page_game_path(game), URI(response.location.to_s).path
    end

    test 'an admin sees the page read-only and cannot choose for a player' do
      @player.update!(role: 'admin')
      game = new_game(player: @other)
      get difficulty_page_game_url(game)
      assert_response :success
      assert_select 'form#difficulty-form', 0
      assert_refused game, 'easy', :forbidden, 'not_your_game'
    end

    # Someone who isn't the player, opening a game that has not started
    def assert_viewer_sees_waiting_pages
      game = new_game(player: @other)
      get game_url(game)
      assert_redirected_to difficulty_page_game_path(game)
      follow_redirect!
      assert_response :success
      assert_select 'form#difficulty-form', 0
      assert_select '.role-pick-note', /player chooses before the game starts/
      assert_select 'a#start-viewer-back[href=?]', root_path
      assert_select "a[href='#{game_path(game)}']", 0

      game.update_columns(player_state: game.player_state.merge('playerDifficulty' => 'normal'))
      get game_url(game)
      assert_redirected_to role_page_game_path(game)
      follow_redirect!
      assert_select 'form#role-pick-form', 0
      assert_select '.role-pick-note', /No role chosen yet/
      assert_select 'a#start-viewer-back[href=?]', root_path
    end

    test 'an admin opening a game not yet started sees the read-only pages, never the avatar page' do
      @player.update!(role: 'admin')
      assert_viewer_sees_waiting_pages
    end

    test 'an observer (account manager) sees the same' do
      @player.update!(role: 'account_manager')
      assert_viewer_sees_waiting_pages
    end

    test 'another player opening it is refused, with no redirect loop' do
      game = new_game(player: @other)
      get game_url(game)
      assert_not response.successful?
      assert_not_includes response.location.to_s, 'configuration'
      assert_not_includes response.location.to_s, "games/#{game.id}"
    end

    test "the viewer's way back is the host's return page when it has one" do
      @player.update!(role: 'admin')
      game = new_game(player: @other)
      before = BreakEscape.configuration.shell_links
      BreakEscape.configuration.shell_links = ->(_) { { return_url: '/host/missions', return_label: 'Back to missions' } }
      get difficulty_page_game_url(game)
      assert_select 'a#start-viewer-back[href=?]', '/host/missions', 'Back to missions'
    ensure
      BreakEscape.configuration.shell_links = before
    end

    test 'pictures draw at twice their size: the attributes say so and no CSS overrides them' do
      game = new_game
      get role_page_game_url(game)
      assert_select 'img.ss-group-pic[width="64"][height="64"]', 8
      assert_select 'img.ss-role-icon.role-card-icon', 0
      css = File.read(BreakEscape::Engine.root.join('public/break_escape/css/player_preferences.css'))
      css.scan(/([^{}]*\.ss-(?:role-icon|group-pic)[^{}]*)\{([^}]*)\}/).each do |selector, body|
        assert_no_match(/(^|[\s;])(max-)?(width|height):/, body, selector)
      end
    end

    test 'every start-screen card has a place for the SELECTED word' do
      game = new_game
      get role_page_game_url(game)
      assert_select '.ss-role-card .role-card-tag', 4
      get difficulty_page_game_url(game)
      assert_select '.ss-diff-card .role-card-tag', 3
    end

    test 'Easy turns "Show techniques that fit" on, Tough off, and Normal follows the mission' do
      %w[ask show].each do |default|
        game = new_game(scenario: data.merge('techniqueHints' => default))
        [%w[tough ask], %w[easy show], ['normal', default], %w[tough ask], ['normal', default]].each do |word, mode|
          choose(game, word)
          assert_response :success
          assert_equal mode, game.reload.technique_hints_mode, "#{default}/#{word}"
        end
        choose(game, 'tough')
        pick(game)
        post technique_hints_game_url(game), params: { on: true }, as: :json
        assert_equal 'show', game.reload.technique_hints_mode, 'the player can still switch it'
        shelve(game)
      end
      game = new_game(scenario: data.except('techniqueHints'))
      choose(game, 'tough')
      assert_not game.reload.player_state.key?('techniqueHintsChoice')
    end

    test 'not signed in is refused' do
      game = new_game
      GamesController.define_method(:current_player) { nil }
      choose(game, 'easy')
      assert_response :forbidden
      get difficulty_page_game_url(game)
      assert_not response.successful?
      assert_nil saved(game)
    ensure
      GamesController.remove_method(:current_player)
    end

    test 'a state sync cannot write playerDifficulty' do
      game = new_game
      choose(game, 'tough')
      pick(game)
      put sync_state_game_url(game), params: {
        playerDifficulty: 'easy', player_state: { playerDifficulty: 'easy' },
        globalVariables: { 'playerDifficulty' => 'easy' }, currentRoom: 'office'
      }, as: :json
      assert_equal 'tough', saved(game)
    end

    test 'a mission without startScreens is as it was on configuration, role and show' do
      plain = data.except('startScreens')
      game = new_game(scenario: plain)
      get game_url(game)
      assert_redirected_to role_page_game_path(game)

      get configuration_url(game_id: game.id)
      assert_select 'input[type=submit][value=Next]', 0
      patch configuration_url, params: { game_id: game.id, player_preference: { selected_sprite: 'female_hacker_hood_v2', in_game_name: 'TestAgent' } }
      assert_redirected_to game_path(game)

      get role_page_game_url(game)
      assert_response :success
      assert_select '.ss-role-card, .ss-techs, .ss-groups, #role-pick-back', 0
      assert_select 'label.role-card.selected input[value=technician][checked]'
      assert_select '#role-pick-confirm', 'Take this kit'

      assert_refused game, 'easy', :unprocessable_entity, 'no_start_screens'
      get difficulty_page_game_url(game)
      assert_redirected_to game_path(game)

      pick(game)
      get game_url(game)
      assert_response :success
      assert_no_match(/difficulty: "/, response.body)
    end

    test 'startScreens must be the boolean true' do
      ['true', 1, false, nil].each do |value|
        game = new_game(scenario: data.merge('startScreens' => value))
        assert_not game.start_screens?, value.inspect
        shelve(game)
      end
    end
  end
end
