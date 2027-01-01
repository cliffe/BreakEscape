require 'test_helper'

module BreakEscape
  # GET /games/:id/captured_passwords over the wire (tmp/handover/be0-captured/PLAN.md sections 4 to 6):
  # found codes listed only from a named source the player has read, seen or holds; `available`
  # answering one identical "no" for every target it must not confirm; a pure read (no write, no
  # attempt, no value in the log); hostile params; another player's game; codeFoundIn never served.
  # All values are made up for this file.
  class CapturedPasswordsRoutesTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    PIN = '8264'.freeze
    WORD = 'Marlin-Quay-73'.freeze
    BOX = '5170'.freeze
    PSK = 'copper-lantern-19'.freeze
    AVERY_PW = 'Test-Avery-Orchard-6'.freeze
    BACKUP_PW = 'Test-Backup-Pebble-2'.freeze
    ALL_VALUES = [PIN, WORD, BOX, PSK, AVERY_PW, BACKUP_PW].freeze

    def card(id, name, text)
      { 'id' => id, 'type' => 'notes', 'name' => name, 'readable' => true, 'takeable' => false,
        'addToNotes' => false, 'text' => text }
    end

    def pin_lock(id, code, extra = {})
      { 'id' => id, 'type' => 'safe', 'name' => id, 'locked' => true, 'lockType' => 'pin', 'requires' => code,
        'contents' => [{ 'id' => "#{id}_doc", 'type' => 'text_file', 'name' => 'doc.txt', 'readable' => true,
                         'takeable' => false, 'text' => 'inside' }] }.merge(extra)
    end

    def scenario(step: false, reveal: true, wifi: true, codes: true)
      office_objects = [
        card('pin_card', 'Desk card', "Safe code: #{PIN}"),
        pin_lock('pin_safe', PIN, 'codeFoundIn' => ['pin_card']),
        { 'id' => 'cabinet_slip', 'type' => 'notes', 'name' => 'Cabinet slip', 'readable' => true, 'takeable' => true,
          'text' => "The cabinet password is #{WORD}" },
        { 'id' => 'toolbox_note', 'type' => 'notes', 'name' => 'Old toolbox note', 'readable' => true, 'takeable' => true,
          'text' => "Scrawled on the back of a parts list: #{WORD}" },
        pin_lock('word_cabinet', WORD, 'lockType' => 'password', 'codeFoundIn' => ['cabinet_slip']),
        # A key safe holding a card with a code, and a PIN box inside it whose code is the desk card's
        { 'id' => 'key_safe', 'type' => 'safe', 'name' => 'Key safe', 'locked' => true, 'lockType' => 'key',
          'requires' => 'k1', 'contents' => [card('boxed_card', 'Boxed card', "Box code: #{BOX}"),
                                             pin_lock('inner_box', PIN)] },
        pin_lock('box_pin', BOX, 'codeFoundIn' => ['boxed_card']),
        { 'id' => 'shared_pc', 'type' => 'pc', 'name' => 'Shared PC', 'locked' => true, 'lockType' => 'login',
          'access' => { 'people' => %w[avery backup] },
          'contents' => [pin_lock('pc_folder', PIN, 'type' => 'folder')] },
        card('wifi_card', 'Wi-Fi card', "Wi-Fi: Test-Office\nKey: #{PSK}"),
        { 'id' => 'test_ap', 'type' => 'pc', 'name' => 'Access point', 'wifiAp' => true, 'network' => 'test_wifi' }
      ]
      if step
        office_objects << pin_lock('step_safe', '1111', 'secondStep' => { 'kind' => 'push', 'owner' => 'avery' },
                                                        'contents' => [pin_lock('step_inner', PIN)])
      end
      office_objects.each { |o| o.delete('codeFoundIn') } unless codes
      data = {
        'startRoom' => 'office',
        'globalVariables' => {},
        'rooms' => {
          'office' => {
            'type' => 'room_office', 'connections' => { 'north' => 'vault', 'east' => 'pin_room' },
            'objects' => office_objects,
            'npcs' => [
              { 'id' => 'avery', 'displayName' => 'Avery Cole', 'npcType' => 'person',
                'creds' => { 'username' => 'a.cole', 'password' => AVERY_PW },
                'eventMappings' => [{ 'eventPattern' => 'global_variable_changed:logger_planted', 'onceOnly' => true,
                                      'addCapture' => { 'targetId' => 'cole', 'kind' => 'credential',
                                                        'address' => 'a.cole' } }] },
              { 'id' => 'backup', 'displayName' => 'Nightly jobs', 'npcType' => 'person', 'accountOnly' => true,
                'staff' => false, 'creds' => { 'username' => 'svc.backup', 'password' => BACKUP_PW } }
            ]
          },
          'vault' => { 'type' => 'room_office', 'locked' => true, 'lockType' => 'key', 'requires' => 'vk',
                       'connections' => { 'south' => 'office' }, 'objects' => [pin_lock('vault_safe', PIN)] },
          'pin_room' => { 'type' => 'room_office', 'locked' => true, 'lockType' => 'pin', 'requires' => PIN,
                          'connections' => { 'west' => 'office' }, 'objects' => [] }
        }
      }
      data['social'] = { 'captures' => { 'revealSecret' => true } } if reveal
      data['networks'] = { 'test_wifi' => { 'name' => 'Test', 'wifi' => { 'ssid' => 'Test-Office', 'psk' => PSK } } } if wifi
      data
    end

    def base_state
      { 'currentRoom' => 'office', 'unlockedRooms' => ['office'], 'unlockedObjects' => [], 'inventory' => [],
        'notes' => [], 'globalVariables' => {}, 'encounteredNPCs' => [] }
    end

    def build_game(player_state: {}, **opts)
      Game.create!(mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user),
                   scenario_data: scenario(**opts), player_state: base_state.merge(player_state))
    end

    def ask(game, **params)
      get captured_passwords_game_url(game), params: params
      response.parsed_body
    end

    def values(game, screen: 'password', **params)
      body = ask(game, screen: screen, **params)
      assert_response :success
      body['rows'].map { |r| r['value'] }
    end

    # Avery's password, recorded under the capture route's own target id
    def cole_capture(address: 'a.cole')
      { 'seCaptures' => { 'cole' => { 'kind' => 'credential', 'address' => address, 'proven' => true } } }
    end

    def note(id, text)
      { 'id' => id, 'title' => 'n', 'text' => text }
    end

    # ---- found codes: only from a named source --------------------------------------------

    test 'no found code is listed before its named source is read, though its room is served' do
      game = build_game
      assert_equal [], values(game) & [PIN, WORD, BOX]
    end

    test 'a fixed card listed once the sync keeps it, in a scenario with no Wi-Fi network' do
      game = build_game(wifi: false)
      put sync_state_game_url(game), params: { wifiCardsSeen: { 'pin_card' => true } }, as: :json
      assert_response :success
      assert_equal ['pin_card'], game.reload.player_state['wifiCardsSeen']
      rows = ask(game, screen: 'pin')['rows']
      assert_equal [PIN], rows.map { |r| r['value'] }
      assert_equal({ 'value' => PIN, 'source' => 'found', 'where' => 'Desk card' }, rows.first.except('id'))
    end

    test 'DECOY: a note from the unnamed toolbox note never lists the cabinet code' do
      game = build_game
      put sync_state_game_url(game), params: { notes: [note('n1', "Scrawled on the back of a parts list: #{WORD}")] },
                                     as: :json
      assert_response :success
      refute_includes values(game), WORD
      refute_includes response.body, WORD
    end

    test 'DECOY: a note holding the bare code alone does not list it' do
      game = build_game(player_state: { 'notes' => [note('n1', WORD)] })
      refute_includes values(game), WORD
    end

    test 'DECOY: holding the unnamed toolbox note does not list the code' do
      game = build_game(player_state: { 'inventory' => [{ 'id' => 'toolbox_note', 'type' => 'notes', 'name' => 'Old toolbox note' }] })
      refute_includes values(game), WORD
    end

    test 'a note quoting the named slip lists the code, labelled with the slip' do
      game = build_game(player_state: { 'notes' => [note('n1', "The cabinet password is #{WORD}")] })
      rows = ask(game, screen: 'password')['rows']
      row = rows.find { |r| r['value'] == WORD }
      assert row
      assert_equal %w[found Cabinet\ slip], [row['source'], row['where']]
    end

    test 'DECOY: when an unnamed note repeats the slip line word for word, a note proves nothing; holding the slip still does' do
      data = scenario
      data['rooms']['office']['objects'].find { |o| o['id'] == 'toolbox_note' }['text'] = "The cabinet password is #{WORD}"
      game = Game.create!(mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user),
                          scenario_data: data,
                          player_state: base_state.merge('notes' => [note('n1', "The cabinet password is #{WORD}")]))
      refute_includes values(game), WORD
      game.update!(player_state: game.player_state.merge('inventory' => [{ 'id' => 'cabinet_slip', 'type' => 'notes',
                                                                            'name' => 'Cabinet slip' }]))
      assert_includes values(game), WORD
    end

    test 'holding the named slip lists the code' do
      game = build_game(player_state: { 'inventory' => [{ 'id' => 'cabinet_slip', 'type' => 'notes', 'name' => 'Cabinet slip' }] })
      assert_includes values(game), WORD
    end

    test 'a note quoting the slip while its room is not served lists nothing' do
      game = build_game(player_state: { 'unlockedRooms' => [], 'notes' => [note('n1', "The cabinet password is #{WORD}")] })
      game.update_column(:scenario_data, game.scenario_data.merge('startRoom' => 'vault'))
      refute_includes values(game), WORD
    end

    test 'a code on a card in an unopened locked container is not listed, even with the id forged' do
      game = build_game(player_state: { 'wifiCardsSeen' => ['boxed_card'],
                                        'notes' => [note('n1', "Box code: #{BOX}")] })
      put sync_state_game_url(game), params: { wifiCardsSeen: { 'boxed_card' => true } }, as: :json
      refute_includes values(game, screen: 'pin'), BOX
    end

    test 'the code on a card in a container listed once the container is open and the card seen' do
      game = build_game(player_state: { 'unlockedObjects' => ['key_safe'] })
      put sync_state_game_url(game), params: { wifiCardsSeen: { 'boxed_card' => true } }, as: :json
      assert_includes values(game, screen: 'pin'), BOX
    end

    # ---- codeFoundIn never served ----------------------------------------------------------

    test 'codeFoundIn is absent from the bootstrap, GET /room and GET /container' do
      game = build_game(player_state: { 'unlockedObjects' => ['key_safe'] })
      get scenario_game_url(game), as: :json
      assert_response :success
      refute_includes response.body, 'codeFoundIn'
      get room_game_url(game, room_id: 'office'), as: :json
      assert_response :success
      refute_includes response.body, 'codeFoundIn'
      game.update!(player_state: game.player_state.merge('unlockedRooms' => %w[office pin_room]))
      get room_game_url(game, room_id: 'pin_room'), as: :json
      refute_includes response.body, 'codeFoundIn'
      get "/break_escape/games/#{game.id}/container/key_safe", as: :json
      assert_response :success
      refute_includes response.body, 'codeFoundIn'
    end

    test 'a door codeFoundIn is not served either' do
      data = scenario
      data['rooms']['office']['objects'] << card('door_card', 'Door card', "Door: #{PIN}")
      data['rooms']['pin_room']['codeFoundIn'] = ['door_card']
      game = Game.create!(mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user),
                          scenario_data: data, player_state: base_state.merge('unlockedRooms' => %w[office pin_room]))
      get scenario_game_url(game), as: :json
      refute_includes response.body, 'codeFoundIn'
      get room_game_url(game, room_id: 'pin_room'), as: :json
      refute_includes response.body, 'codeFoundIn'
      get room_game_url(game, room_id: 'office'), as: :json
      refute_includes response.body, 'codeFoundIn'
    end

    # ---- page config flag ------------------------------------------------------------------

    def page_flags(game)
      get scenario_game_url(game), as: :json
      assert_response :success
      refute response.parsed_body.key?('capturedPasswords'), 'the scenario answer is unchanged'
      BreakEscape::PlayerPreference.find_or_create_by!(player: game.player) { |p| p.selected_sprite = 'female_hacker_hood' }
                                   .update!(selected_sprite: 'female_hacker_hood')
      get game_url(game)
      assert_response :success
      found = response.body.scan(/^\s*capturedPasswords: (.*),$/)
      assert_equal 1, found.size
      JSON.parse(found[0][0])
    end

    test 'the flags are in the page config and never in the scenario answer' do
      # The bare scenario still has an account with a capture route but revealSecret off, no
      # registry, no help desk, no Wi-Fi and no codes: nothing can ever be listed
      assert_nil page_flags(build_game(reveal: false, wifi: false, codes: false))
      assert_equal({ 'text' => true, 'pin' => true }, page_flags(build_game))
      assert_equal({ 'text' => true, 'pin' => false }, page_flags(build_game(codes: false)))
    end

    test 'the flags are nil for a game with no scenario data' do
      assert_nil BreakEscape::Game.new(scenario_data: nil).captured_passwords_flags
    end

    # ---- a pure read -----------------------------------------------------------------------

    test 'a read writes nothing and counts no attempt, with and without hints, asked again and again' do
      game = build_game(player_state: { 'wifiCardsSeen' => ['pin_card'], 'crackedAccounts' => ['avery'] })
      before_state = game.reload.player_state.deep_dup
      before_at = game.updated_at
      3.times do
        ask(game, screen: 'pin', target: 'pin_safe', type: 'object', hints: 1)
        assert_equal true, response.parsed_body['available']
        ask(game, screen: 'signin', target: 'shared_pc', hints: 1)
        ask(game, screen: 'wifi', target: 'test_ap', hints: 1)
        ask(game, screen: 'password', target: 'word_cabinet', type: 'object')
        assert_equal 'no-store', response.headers['Cache-Control']
      end
      game.reload
      assert_equal before_state, game.player_state
      assert_equal before_at, game.updated_at
    end

    test 'a read logs no value, and the probe lines are quietened' do
      game = build_game(player_state: { 'wifiCardsSeen' => ['pin_card'], 'crackedAccounts' => %w[avery backup] })
      io = StringIO.new
      old = Rails.logger
      Rails.logger = ActiveSupport::Logger.new(io).tap { |l| l.level = Logger::DEBUG }
      begin
        ask(game, screen: 'pin', target: 'pin_safe', type: 'object', hints: 1)
        ask(game, screen: 'password', target: 'pin_room', type: 'door', hints: 1)
        ask(game, screen: 'signin', target: 'shared_pc', hints: 1)
        ask(game, screen: 'wifi', target: 'test_ap', hints: 1)
      ensure
        Rails.logger = old
      end
      # The log also prints the game's number and the time, which can match a test code by chance.
      log = io.string.gsub(%r{/games/\d+/}, '/games/N/').gsub(/ for \S+ at .*$/, '')
      assert_includes log, '/games/N/captured_passwords'
      ALL_VALUES.each { |v| refute_includes log, v }
      refute_includes log, 'validate_unlock', 'the per-value probe is not logged as an attempt'
    end

    # ---- hostile params --------------------------------------------------------------------

    test 'hostile params: a missing or array screen is 400; odd targets answer false, never 500' do
      game = build_game(player_state: { 'wifiCardsSeen' => ['pin_card'] })
      get captured_passwords_game_url(game)
      assert_response :bad_request
      get "#{captured_passwords_game_url(game)}?screen[]=pin"
      assert_response :bad_request
      get captured_passwords_game_url(game), params: { screen: 'admin' }
      assert_response :bad_request
      [
        "screen=pin&type=object&hints=1&target[]=pin_safe",
        "screen=pin&type=object&hints=1&target[a]=pin_safe",
        "screen=pin&type=object&hints=1&target=#{'x' * 5000}",
        "screen=pin&type[]=object&hints=1&target=pin_safe",
        "screen=pin&type=object&hints[]=1&target=pin_safe"
      ].each do |query|
        get "#{captured_passwords_game_url(game)}?#{query}"
        assert_response :success, query
        refute_equal true, response.parsed_body['available'], query
      end
      get "#{captured_passwords_game_url(game)}?screen=signin&from=nowhere"
      assert_response :bad_request
      get "#{captured_passwords_game_url(game)}?screen=pin&pinLength=abc"
      assert_response :success
      assert_equal [PIN], response.parsed_body['rows'].map { |r| r['value'] }
      get "#{captured_passwords_game_url(game)}?screen=pin&pinLength=6"
      assert_equal [], response.parsed_body['rows']
    end

    test "another player's game: refused, and no value in the body" do
      game = build_game(player_state: { 'wifiCardsSeen' => ['pin_card'], 'crackedAccounts' => ['avery'] })
      game.update!(player: break_escape_demo_users(:other_user))
      get captured_passwords_game_url(game), params: { screen: 'pin', target: 'pin_safe', type: 'object', hints: 1 }
      refute response.successful?
      ALL_VALUES.each { |v| refute_includes response.body, v }
    end

    # ---- available: every no is the same -------------------------------------------------

    def available_answer(game, **params)
      get captured_passwords_game_url(game), params: params.merge(hints: 1)
      assert_response :success
      response.parsed_body
    end

    test 'available is absent without hints' do
      game = build_game(player_state: { 'wifiCardsSeen' => ['pin_card'] })
      refute ask(game, screen: 'pin', target: 'pin_safe', type: 'object').key?('available')
    end

    test 'the lock answers true once its code is held and the lock is reached' do
      game = build_game(player_state: { 'wifiCardsSeen' => ['pin_card'] })
      assert_equal true, available_answer(game, screen: 'pin', target: 'pin_safe', type: 'object')['available']
      assert_equal true, available_answer(game, screen: 'pin', target: 'pin_room', type: 'door')['available']
      assert_equal true, available_answer(game, screen: 'pin', target: 'pin_safe', type: 'item')['available']
    end

    test 'every lock no is one identical answer' do
      game = build_game(step: true, player_state: { 'wifiCardsSeen' => ['pin_card'] })
      reached = available_answer(game, screen: 'pin', target: 'pin_safe', type: 'object')
      assert_equal true, reached['available']
      expected = reached.merge('available' => false)
      nos = {
        'unknown id' => { target: 'no_such_lock', type: 'object' },
        'unreached room' => { target: 'vault_safe', type: 'object' },
        'in an unopened locked container' => { target: 'inner_box', type: 'object' },
        'on a PC with no session' => { target: 'pc_folder', type: 'object' },
        'behind an unfinished step' => { target: 'step_inner', type: 'object' },
        'wrong lock type' => { target: 'word_cabinet', type: 'object' },
        'wrong type word' => { target: 'pin_safe', type: 'room' },
        'door named as object' => { target: 'pin_room', type: 'object' },
        'key-locked door' => { target: 'vault', type: 'door' },
        'no type' => { target: 'pin_safe' },
        'no target' => {}
      }
      nos.each do |why, params|
        assert_equal expected, available_answer(game, screen: 'pin', **params), why
      end
      game.update!(player_state: game.player_state.merge('unlockedObjects' => ['pin_safe'], 'unlockedRooms' => %w[office pin_room]))
      assert_equal expected, available_answer(game, screen: 'pin', target: 'pin_safe', type: 'object'), 'already open'
      assert_equal expected, available_answer(game, screen: 'pin', target: 'pin_room', type: 'door'), 'door already open'
    end

    test 'nothing held: false even for a reached lock' do
      game = build_game
      assert_equal({ 'rows' => [], 'available' => false },
                   available_answer(game, screen: 'pin', target: 'pin_safe', type: 'object'))
    end

    test 'Wi-Fi: true once the key is held, false once joined, false for a non-AP' do
      game = build_game(player_state: { 'wifiCardsSeen' => ['wifi_card'] })
      assert_equal true, available_answer(game, screen: 'wifi', target: 'test_ap')['available']
      assert_equal false, available_answer(game, screen: 'wifi', target: 'pin_safe')['available']
      post network_join_game_url(game), params: { ap_id: 'test_ap', key: PSK }, as: :json
      assert_response :success
      assert_equal false, available_answer(game, screen: 'wifi', target: 'test_ap')['available']
    end

    test 'sign-in: true with a held password at the keyboard; false on a relay, unknown PC or with nothing that fits' do
      game = build_game(player_state: { 'crackedAccounts' => ['avery'] })
      assert_equal true, available_answer(game, screen: 'signin', target: 'shared_pc')['available']
      assert_equal false, available_answer(game, screen: 'signin', target: 'shared_pc', relay: 1)['available']
      assert_equal false, available_answer(game, screen: 'signin', target: 'no_pc')['available']
      assert_equal false, available_answer(game, screen: 'signin', target: 'pin_safe')['available']
      game.update!(player_state: game.player_state.merge('crackedAccounts' => [], 'wifiCardsSeen' => ['wifi_card']))
      assert_equal false, available_answer(game, screen: 'signin', target: 'shared_pc')['available']
    end

    test 'sign-in with an account: true only when something held fits that account; the rows never change' do
      game = build_game(player_state: { 'crackedAccounts' => ['avery'] })
      at = { screen: 'signin', target: 'shared_pc' }
      plain = available_answer(game, **at)
      assert_equal true, plain['available']
      ['a.cole', '  A.COLE '].each do |account|
        assert_equal plain, available_answer(game, **at, account: account), account.inspect
      end
      no = plain.merge('available' => false)
      ['svc.backup', 'nobody', '', '   ', 'a.cole' + (' ' * 60), 'x' * 5000, "a.cole' OR 1=1 --"].each do |account|
        assert_equal no, available_answer(game, **at, account: account), account[0, 20].inspect
      end
    end

    test 'sign-in: an account that is not a string is ignored; other screens ignore account' do
      game = build_game(player_state: { 'crackedAccounts' => ['avery'], 'wifiCardsSeen' => ['pin_card'] })
      ['account[]=svc.backup', 'account[a]=svc.backup'].each do |query|
        get "#{captured_passwords_game_url(game)}?screen=signin&target=shared_pc&hints=1&#{query}"
        assert_response :success, query
        assert_equal true, response.parsed_body['available'], query
      end
      assert_equal true, available_answer(game, screen: 'pin', target: 'pin_safe', type: 'object',
                                                account: 'svc.backup')['available']
      refute ask(game, screen: 'signin', target: 'shared_pc', account: 'a.cole').key?('available')
    end

    test 'sign-in: an account this PC does not admit answers the same false, though its password is held' do
      data = scenario
      data['rooms']['office']['objects'].find { |o| o['id'] == 'shared_pc' }['access'] = { 'people' => %w[backup] }
      game = Game.create!(mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user),
                          scenario_data: data, player_state: base_state.merge('crackedAccounts' => %w[avery backup]))
      at = { screen: 'signin', target: 'shared_pc' }
      assert_equal true, available_answer(game, **at, account: 'svc.backup')['available']
      assert_equal false, available_answer(game, **at, account: 'a.cole')['available']
    end

    # ---- awareness -------------------------------------------------------------------------

    test 'awareness: a cracked value is kept unless it is the password of an account with a capture route' do
      game = build_game(reveal: false, player_state: { 'crackedAccounts' => %w[avery backup] })
      vals = values(game, screen: 'signin')
      assert_includes vals, BACKUP_PW
      refute_includes vals, AVERY_PW
      refute_includes response.body, AVERY_PW
      game = build_game(reveal: true, player_state: { 'crackedAccounts' => %w[avery backup] })
      assert_equal [AVERY_PW, BACKUP_PW].sort, (values(game, screen: 'signin') & [AVERY_PW, BACKUP_PW]).sort
    end

    test 'the pin screen lists digits only' do
      game = build_game(player_state: { 'wifiCardsSeen' => %w[pin_card wifi_card], 'crackedAccounts' => ['avery'] })
      assert_equal [PIN], values(game, screen: 'pin')
      # The safe's code is a lock's, not a password: a sign-in leaves it out (CP1)
      assert_equal [AVERY_PW, PSK].sort, values(game, screen: 'signin').sort
    end

    # ---- registry passwords (M1) -----------------------------------------------------------

    def registry_game(proof:, player_state: {})
      data = scenario
      data['rooms']['office']['objects'] << { 'id' => 'pw_file', 'type' => 'notes', 'name' => 'Handover file',
                                              'readable' => true, 'takeable' => true,
                                              'text' => "Avery signs in with #{AVERY_PW}" }
      data['credentials'] = { 'avery_pw' => { 'kind' => 'password', 'account' => 'avery', 'foundIn' => 'pw_file',
                                              'proof' => proof } }
      Game.create!(mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user),
                   scenario_data: data, player_state: base_state.merge(player_state))
    end

    test 'a registry password is not listed on a session or foothold proof: the file was never sent' do
      game = registry_game(proof: { 'session' => 'shared_pc' }, player_state: { 'signedInPcs' => ['shared_pc'] })
      refute_includes values(game, screen: 'signin'), AVERY_PW
      refute_includes response.body, AVERY_PW
      game = registry_game(proof: { 'foothold' => 'f1' }, player_state: { 'footholds' => { 'f1' => {} } })
      refute_includes values(game, screen: 'signin'), AVERY_PW
    end

    test 'a registry password is listed once a held proof holds' do
      game = registry_game(proof: { 'held' => 'pw_file' },
                           player_state: { 'inventory' => [{ 'id' => 'pw_file', 'type' => 'notes',
                                                             'name' => 'Handover file', 'credential' => 'avery_pw' }] })
      row = ask(game, screen: 'signin')['rows'].find { |r| r['value'] == AVERY_PW }
      assert row
      assert_equal ['found', 'Handover file', 'Avery Cole'], row.values_at('source', 'where', 'owner')
    end

    # ---- unreached rooms (M2) --------------------------------------------------------------

    test 'an object in an unreached room answers no before any held value is tried' do
      game = build_game(player_state: { 'wifiCardsSeen' => ['pin_card'] })
      tried = []
      game.define_singleton_method(:validate_unlock) do |type, target, *rest, **opts|
        tried << target
        super(type, target, *rest, **opts)
      end
      answer = game.captured_passwords_for_client(screen: 'pin', target: 'vault_safe', type: 'object', hints: true)
      assert_equal false, answer[:available]
      assert_equal [], tried
    end

    # ---- after a help desk reset (M5) ------------------------------------------------------

    test 'a keylogged password is listed with its owner, though the capture target id is not the NPC id' do
      game = build_game(player_state: cole_capture)
      row = ask(game, screen: 'signin')['rows'].find { |r| r['value'] == AVERY_PW }
      assert row, 'listed'
      assert_equal 'Avery Cole', row['owner']
      assert_equal 'captured', row['source']
      assert_equal true, available_answer(game, screen: 'signin', target: 'shared_pc')['available']
      refute_includes values(build_game(reveal: false, player_state: cole_capture), screen: 'signin'), AVERY_PW
    end

    test 'the reset rule holds for a capture whose target id is not the NPC id' do
      data = scenario
      data['rooms']['office']['npcs'].first['creds']['resetPassword'] = 'Test-Avery-Issued-9'
      state = base_state.merge(cole_capture(address: ' A.Cole '))
      game = Game.create!(mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user),
                          scenario_data: data, player_state: state)
      assert_includes values(game, screen: 'signin'), AVERY_PW, 'listed before the reset'
      game.update!(player_state: game.player_state.merge('accountResets' => { 'avery' => { 'password' => true } }))
      refute_includes values(game, screen: 'signin'), AVERY_PW
    end

    test 'once the desk has reset a password the older captured or cracked one leaves the list' do
      issued = 'Test-Avery-Issued-9'
      data = scenario
      avery = data['rooms']['office']['npcs'].first
      avery['creds']['resetPassword'] = issued
      avery['eventMappings'].first['addCapture']['targetId'] = 'avery'
      captured = { 'seCaptures' => { 'avery' => { 'kind' => 'credential', 'address' => 'a.cole', 'proven' => true } } }
      [captured, { 'crackedAccounts' => ['avery'] }].each do |held|
        game = Game.create!(mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user),
                            scenario_data: data, player_state: base_state.merge(held))
        assert_includes values(game, screen: 'signin'), AVERY_PW, 'listed before the reset'
        game.update!(player_state: game.player_state.merge('accountResets' => { 'avery' => { 'password' => true } }))
        refute_includes values(game, screen: 'signin'), AVERY_PW, held.keys.first
        game.destroy!
      end
    end

    test 'a captured login of an account-only person is listed and names its owner' do
      data = scenario
      data['rooms']['office']['npcs'].last['eventMappings'] = [
        { 'eventPattern' => 'global_variable_changed:backup_planted', 'onceOnly' => true,
          'addCapture' => { 'targetId' => 'bk', 'kind' => 'credential', 'address' => 'svc.backup' } }
      ]
      held = { 'seCaptures' => { 'bk' => { 'kind' => 'credential', 'address' => 'svc.backup', 'proven' => true } } }
      game = Game.create!(mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user),
                          scenario_data: data, player_state: base_state.merge(held))
      row = ask(game, screen: 'signin')['rows'].find { |r| r['value'] == BACKUP_PW }
      assert row, 'listed'
      assert_equal ['captured', 'Nightly jobs'], row.values_at('source', 'owner')
    end

    # ---- access ----------------------------------------------------------------------------

    test 'a signed-out visitor is refused' do
      game = build_game(player_state: { 'wifiCardsSeen' => ['pin_card'], 'crackedAccounts' => ['avery'] })
      was_standalone = BreakEscape.configuration.standalone_mode
      BreakEscape.configuration.standalone_mode = false
      ApplicationController.send(:define_method, :current_user) { nil }
      begin
        get captured_passwords_game_url(game), params: { screen: 'pin', target: 'pin_safe', type: 'object', hints: 1 }
        refute response.successful?
        ALL_VALUES.each { |v| refute_includes response.body, v }
      ensure
        ApplicationController.send(:remove_method, :current_user)
        BreakEscape.configuration.standalone_mode = was_standalone
      end
    end

    # ---- CP1: a sign-in note, and lock codes left out at a sign-in -------------------------

    AVERY_ISSUED = 'Test-Avery-Issued-4'.freeze

    # The shared PC names a fixed card stating Avery's password. `twin` adds a password lock whose
    # code is Avery's password too, named by its own card, before (:before) or after (:after) the PC.
    def signin_note_scenario(twin: nil, **opts)
      data = scenario(**opts)
      objects = data['rooms']['office']['objects']
      objects << card('avery_card', 'Sticky note', "Avery's sign-in: #{AVERY_PW}")
      objects.find { |o| o['id'] == 'shared_pc' }['codeFoundIn'] = ['avery_card']
      data['rooms']['office']['npcs'].first['creds']['resetPassword'] = AVERY_ISSUED
      if twin
        lock = pin_lock('twin_cabinet', AVERY_PW, 'lockType' => 'password', 'codeFoundIn' => ['twin_card'])
        objects << card('twin_card', 'Cabinet label', "Cabinet: #{AVERY_PW}")
        twin == :before ? objects.insert(objects.index { |o| o['id'] == 'shared_pc' }, lock) : objects << lock
      end
      data
    end

    def signin_note_game(player_state: {}, **opts)
      Game.create!(mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user),
                   scenario_data: signin_note_scenario(**opts), player_state: base_state.merge(player_state))
    end

    def see_cards(game, *ids)
      put sync_state_game_url(game), params: { wifiCardsSeen: ids.to_h { |id| [id, true] } }, as: :json
      assert_response :success
    end

    test 'CP1: a sign-in note lists the password at a sign-in once that note is read, not before' do
      game = signin_note_game
      refute_includes values(game, screen: 'signin'), AVERY_PW
      assert_equal false, available_answer(game, screen: 'signin', target: 'shared_pc')['available']
      see_cards(game, 'avery_card')
      assert_equal ['avery_card'], game.reload.player_state['wifiCardsSeen'], 'the sync keeps the named card'
      row = ask(game, screen: 'signin')['rows'].find { |r| r['value'] == AVERY_PW }
      assert row, 'listed after reading'
      assert_equal({ 'source' => 'found', 'where' => 'Sticky note' }, row.slice('source', 'where'))
      assert_equal true, available_answer(game, screen: 'signin', target: 'shared_pc')['available']
    end

    test 'CP1: another note holding the password lists nothing; only the named one does' do
      data = signin_note_scenario
      data['rooms']['office']['objects'] << card('other_card', 'Other note', "Avery's sign-in: #{AVERY_PW}")
      game = Game.create!(mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user),
                          scenario_data: data, player_state: base_state)
      see_cards(game, 'other_card')
      refute_includes values(game, screen: 'signin'), AVERY_PW
    end

    test 'CP1: once a desk resets the password, the note lists neither the old nor the new one' do
      game = signin_note_game(player_state: { 'wifiCardsSeen' => ['avery_card'] })
      assert_includes values(game, screen: 'signin'), AVERY_PW, 'listed before the reset'
      game.update!(player_state: game.player_state.merge('accountResets' => { 'avery' => { 'password' => true } }))
      # The desk's own row gives the issued password (source reset); the note gives nothing
      %w[signin password].each do |screen|
        rows = ask(game, screen: screen)['rows']
        refute_includes rows.map { |r| r['value'] }, AVERY_PW, screen
        assert_equal [], rows.select { |r| r['source'] == 'found' || r['where'] == 'Sticky note' }.map { |r| r['value'] } &
                         [AVERY_PW, AVERY_ISSUED], screen
      end
      # The desk's row would hide a note row with the same value, so ask the note reader itself
      assert_equal [], Game.find(game.id).found_codes_for_client.map { |c| c[:value] } & [AVERY_PW, AVERY_ISSUED]
      # Only the desk's row fits now; the note adds nothing a sign-in can use
      assert_equal true, available_answer(game, screen: 'signin', target: 'shared_pc')['available']
    end

    test 'CP1: a safe, cabinet or door code is not offered at a sign-in; the PIN pad, door and password lock still offer it' do
      data = scenario
      data['rooms']['pin_room']['codeFoundIn'] = ['pin_card']
      game = Game.create!(mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user),
                          scenario_data: data,
                          player_state: base_state.merge('wifiCardsSeen' => ['pin_card'],
                                                         'inventory' => [{ 'id' => 'cabinet_slip', 'type' => 'notes',
                                                                           'name' => 'Cabinet slip' }]))
      assert_equal [], values(game, screen: 'signin') & [PIN, WORD]
      assert_includes values(game, screen: 'pin'), PIN
      assert_includes values(game, screen: 'password'), WORD
      assert_includes values(game, screen: 'password'), PIN
      assert_equal true, available_answer(game, screen: 'pin', target: 'pin_safe', type: 'object')['available']
      assert_equal true, available_answer(game, screen: 'pin', target: 'pin_room', type: 'door')['available']
      assert_equal true, available_answer(game, screen: 'password', target: 'word_cabinet', type: 'object')['available']
    end

    test 'CP1: a lock code that is also a held password stays at a sign-in, whichever source comes first' do
      data = scenario
      data['rooms']['office']['npcs'].last['creds']['password'] = WORD
      game = Game.create!(mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user),
                          scenario_data: data,
                          player_state: base_state.merge('crackedAccounts' => ['backup'],
                                                         'inventory' => [{ 'id' => 'cabinet_slip', 'type' => 'notes',
                                                                           'name' => 'Cabinet slip' }]))
      assert_includes values(game, screen: 'signin'), WORD, 'cracked and a lock code'
      assert_equal true, available_answer(game, screen: 'signin', target: 'shared_pc', account: 'svc.backup')['available']

      %i[before after].each do |order|
        game = signin_note_game(twin: order)
        see_cards(game, 'twin_card')
        refute_includes values(game, screen: 'signin'), AVERY_PW, "#{order}: the lock's card alone"
        assert_includes values(game, screen: 'password'), AVERY_PW, "#{order}: the lock still offers it"
        see_cards(game, 'avery_card')
        assert_equal 1, ask(game, screen: 'signin')['rows'].count { |r| r['value'] == AVERY_PW }, "#{order}: both cards"
        assert_equal true, available_answer(game, screen: 'signin', target: 'shared_pc')['available'], order.to_s
      end
    end

    test 'CP1: a sign-in answer is the same whether or not a lock code the player has read exists' do
      game = build_game(player_state: { 'crackedAccounts' => ['avery'] })
      queries = [{ screen: 'signin' }, { screen: 'signin', target: 'shared_pc', hints: 1 },
                 { screen: 'signin', target: 'shared_pc', hints: 1, account: 'svc.backup' },
                 { screen: 'signin', target: 'no_pc', hints: 1 }]
      before = queries.map { |q| ask(game, **q) }
      see_cards(game, 'pin_card')
      game.update!(player_state: game.reload.player_state.merge('inventory' => [{ 'id' => 'cabinet_slip', 'type' => 'notes',
                                                                                   'name' => 'Cabinet slip' }]))
      assert_includes values(game, screen: 'pin'), PIN, 'the card was read'
      queries.zip(before).each { |q, was| assert_equal was, ask(game, **q), q.inspect }
    end

    test 'CP1: codeFoundIn on a sign-in PC is never served, at any depth' do
      data = signin_note_scenario
      data['rooms']['office']['objects'] << { 'id' => 'open_bin', 'type' => 'bin', 'name' => 'Bin', 'contents' => [
        { 'id' => 'bin_pc', 'type' => 'pc', 'name' => 'Old laptop', 'locked' => true, 'lockType' => 'login',
          'access' => { 'people' => ['avery'] }, 'codeFoundIn' => ['avery_card'] }
      ] }
      game = Game.create!(mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user),
                          scenario_data: data, player_state: base_state.merge('wifiCardsSeen' => ['avery_card'],
                                                                              'unlockedObjects' => ['open_bin']))
      [scenario_game_url(game), room_game_url(game, room_id: 'office'),
       "/break_escape/games/#{game.id}/container/open_bin"].each do |url|
        get url, as: :json
        assert_response :success
        refute_includes response.body, 'codeFoundIn', url
      end
      get "/break_escape/games/#{game.id}/login_accounts", params: { pc_id: 'shared_pc' }, as: :json
      refute_includes response.body, 'codeFoundIn'
      refute_includes response.body, 'avery_card'
    end

    test 'CP1: a mission whose only source is a sign-in note gets the text button and no PIN button' do
      bare = { reveal: false, wifi: false, codes: false }
      assert_nil page_flags(build_game(**bare))
      assert_equal({ 'text' => true, 'pin' => false }, page_flags(signin_note_game(**bare)))
    end

    # A shared PC that names `source`, which sits in `room`
    def named_source_game(source, room: 'office', player_state: {}, code_found_in: nil)
      data = scenario
      data['rooms'][room]['objects'] << source
      data['rooms']['office']['objects'].find { |o| o['id'] == 'shared_pc' }['codeFoundIn'] = code_found_in || [source['id']]
      data['rooms']['office']['npcs'].first['creds']['resetPassword'] = AVERY_ISSUED
      Game.create!(mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user),
                   scenario_data: data, player_state: base_state.merge(player_state))
    end

    def signin_slip
      card('avery_slip', 'Sign-in slip', "Avery's sign-in: #{AVERY_PW}").except('addToNotes').merge('takeable' => true)
    end

    # Booleans, so that a failure prints no value
    def signin_listed?(game, value = AVERY_PW)
      values(game, screen: 'signin').include?(value)
    end

    def sync_note(game, text)
      put sync_state_game_url(game), params: { notes: [note('n1', text)] }, as: :json
      assert_response :success
    end

    test 'CP1: a synced note quoting the named sign-in slip lists the password' do
      game = named_source_game(signin_slip)
      assert !signin_listed?(game), 'listed before any note'
      sync_note(game, signin_slip['text'])
      assert signin_listed?(game), 'not listed from the quoting note'
    end

    test 'CP1: a made-up note for a source in an unserved room lists nothing' do
      game = named_source_game(signin_slip, room: 'vault')
      sync_note(game, signin_slip['text'])
      assert !signin_listed?(game), 'listed from an unserved room'
    end

    test 'CP1: a note copying an unnamed card lists nothing' do
      game = named_source_game(signin_slip)
      text = "Spare copy: #{AVERY_PW}"
      game.scenario_data['rooms']['office']['objects'] << card('copy_card', 'Copy', text)
      game.save!
      sync_note(game, text)
      assert !signin_listed?(game), 'listed from a copy of an unnamed card'
    end

    test 'CP1: a sign-in codeFoundIn of the wrong shape or naming no object neither crashes nor lists' do
      source = card('avery_card', 'Sticky note', "Avery's sign-in: #{AVERY_PW}")
      ['no_such_card', { 'avery_card' => true }, 7, ['no_such_card'], [7]].each do |shape|
        game = named_source_game(source, code_found_in: shape, player_state: { 'wifiCardsSeen' => ['avery_card'] })
        see_cards(game, 'avery_card')
        assert !signin_listed?(game), "listed for #{shape.inspect}"
      end
    end

    test 'CP1: a sign-in PC admitting no account with a password lists nothing' do
      source = card('avery_card', 'Sticky note', "Avery's sign-in: #{AVERY_PW}")
      game = named_source_game(source, player_state: { 'wifiCardsSeen' => ['avery_card'] })
      game.scenario_data['rooms']['office']['objects'].find { |o| o['id'] == 'shared_pc' }['access'] =
        { 'people' => ['nobody'] }
      game.save!
      assert !signin_listed?(game), 'listed with no admitted account'
      assert Game.find(game.id).found_codes_for_client.empty?, 'the note reader gave a row'
    end

    test 'CP1: a note stating the issued password lists it only after the desk reset' do
      source = card('issued_card', 'Desk reply', "Your new password: #{AVERY_ISSUED}")
      game = named_source_game(source)
      see_cards(game, 'issued_card')
      assert !signin_listed?(game, AVERY_ISSUED), 'listed before the reset'
      game.update!(player_state: game.reload.player_state.merge('accountResets' => { 'avery' => { 'password' => true } }))
      # The desk's own row has the same value, so ask the note reader itself
      rows = Game.find(game.id).found_codes_for_client
      assert rows.any? { |r| r[:value] == AVERY_ISSUED && r[:where] == 'Desk reply' }, 'the note does not list it'
    end

    # ---- the real test scenario's decoy ---------------------------------------------------

    test 'test_captured_passwords: reading only the toolbox note lists no cabinet code; reading the slip does' do
      path = File.expand_path('../../../scenarios/test_captured_passwords/scenario.json.erb', __dir__)
      data = JSON.parse(ScenarioBinding.render(File.read(path)))
      lock = data['rooms']['office']['objects'].find { |o| o['id'] == 'word_cabinet' }
      decoy = data['rooms']['office']['objects'].find { |o| o['id'] == 'toolbox_note' }
      slip = data['rooms']['office']['objects'].find { |o| o['id'] == 'cabinet_slip' }
      code = lock['requires']
      game = Game.create!(mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user),
                          scenario_data: data, player_state: base_state)
      put sync_state_game_url(game), params: { notes: [note('d1', decoy['text'])] }, as: :json
      assert_response :success
      get captured_passwords_game_url(game), params: { screen: 'password', target: 'word_cabinet', type: 'object', hints: 1 }
      refute_includes response.body, code
      assert_equal false, response.parsed_body['available']
      put sync_state_game_url(game), params: { notes: [note('s1', slip['text'])] }, as: :json
      get captured_passwords_game_url(game), params: { screen: 'password', target: 'word_cabinet', type: 'object', hints: 1 }
      assert_includes response.parsed_body['rows'].map { |r| r['value'] }, code
      assert_equal true, response.parsed_body['available']
    end
  end
end
