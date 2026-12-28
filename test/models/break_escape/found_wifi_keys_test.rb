require 'test_helper'

module BreakEscape
  # Found Wi-Fi keys (FoundWifiKeys): a network key is listed only when the server's own records
  # show the player has it, never because the scenario merely contains it.
  class FoundWifiKeysTest < ActiveSupport::TestCase
    KEY_A = 'Lantern-Ferry-42'.freeze
    KEY_B = 'Copper-Kettle-77'.freeze

    def networks(told: nil)
      wifi_b = { 'ssid' => 'BackOffice', 'psk' => KEY_B }
      wifi_b.merge!(told) if told
      {
        'guest' => { 'name' => 'Guest', 'wifi' => { 'ssid' => 'GuestNet', 'psk' => KEY_A } },
        'back' => { 'name' => 'Back office', 'wifi' => wifi_b },
        'open' => { 'name' => 'Open', 'wifi' => { 'ssid' => 'Lobby' } }
      }
    end

    def scenario(objects: [], told: nil, extra_rooms: {}, start_items: nil, social: nil)
      data = {
        'startRoom' => 'lobby',
        'networks' => networks(told: told),
        'globalVariables' => { 'told_key' => false },
        'rooms' => {
          'lobby' => { 'type' => 'room_office', 'connections' => {}, 'objects' => objects }
        }.merge(extra_rooms)
      }
      data['startItemsInInventory'] = start_items if start_items
      data['social'] = social if social
      data
    end

    def note(id, text, **extra)
      { 'id' => id, 'type' => 'notes1', 'name' => "Note #{id}", 'readable' => true, 'takeable' => true,
        'text' => text }.merge(extra.transform_keys(&:to_s))
    end

    def card(id, text)
      { 'id' => id, 'type' => 'notes1', 'name' => 'Wall card', 'readable' => true, 'takeable' => false,
        'addToNotes' => false, 'text' => text }
    end

    def build_game(data, player_state = {})
      game = Game.new(
        mission: break_escape_missions(:ceo_exfil),
        player: break_escape_demo_users(:test_user),
        scenario_data: data,
        player_state: player_state
      )
      game.save(validate: false)
      game
    end

    def secrets(game)
      game.found_wifi_keys_for_client.map { |e| e[:secret] }
    end

    test 'a scenario with no keyed network has no Wi-Fi keys at all' do
      data = scenario
      data['networks'] = { 'open' => { 'name' => 'Open', 'wifi' => { 'ssid' => 'Lobby', 'psk' => '   ' } } }
      game = build_game(data)
      assert_not game.wifi_keys_possible?
      assert_equal [], game.found_wifi_keys_for_client
    end

    test 'a fresh game lists nothing, though a note in the start room holds a key' do
      game = build_game(scenario(objects: [note('n1', "Guest Wi-Fi: #{KEY_A}")]))
      assert game.wifi_keys_possible?
      assert_equal [], game.found_wifi_keys_for_client
    end

    test 'a key held by an account with no person behind it is never found; a person\'s is once given' do
      holder = lambda do |id, key, **extra|
        { 'id' => id, 'npcType' => 'person', 'itemsHeld' => [note("#{id}_note", "Wi-Fi: #{key}")] }.merge(extra.transform_keys(&:to_s))
      end
      data = scenario
      data['rooms']['lobby']['npcs'] = [holder.call('len', KEY_A), holder.call('deskadmin', KEY_B, accountOnly: true)]
      game = build_game(data, 'inventory' => %w[len_note deskadmin_note].map { |id| { 'id' => id, 'type' => 'notes1' } })
      assert_equal [KEY_A], secrets(game)
    end

    test 'a collected note is found through the server inventory' do
      game = build_game(scenario(objects: [note('n1', "Guest Wi-Fi: #{KEY_A}")]),
                        'inventory' => [{ 'id' => 'n1', 'type' => 'notes1' }])
      entry = game.found_wifi_keys_for_client.sole
      assert_equal KEY_A, entry[:secret]
      assert_equal 'Note n1', entry[:where]
      assert_match(/\Awk_\h{12}\z/, entry[:id])
      assert_nil entry[:network], 'the note does not name the network'
    end

    test 'a client-added inventory item counts for nothing' do
      game = build_game(scenario(objects: [note('n1', "Guest Wi-Fi: #{KEY_A}")]),
                        'inventory' => [{ 'id' => 'n1', ItemIdentity::CLIENT_ADDED_MARKER => true }])
      assert_equal [], game.found_wifi_keys_for_client
    end

    test 'a start item holding a key is found from the start' do
      game = build_game(scenario(start_items: [note('s1', "Key #{KEY_B}")]))
      assert_equal [KEY_B], secrets(game)
    end

    test 'a synced note alone, with no served text, is not found' do
      data = scenario(extra_rooms: { 'vault' => { 'type' => 'room_office', 'connections' => {},
                                                  'objects' => [note('v1', "Back office #{KEY_B}")] } })
      game = build_game(data, 'notes' => [{ 'id' => 'x', 'text' => "Back office #{KEY_B}" }])
      assert_equal [], game.found_wifi_keys_for_client
    end

    test 'a synced note plus a served text holding the key is found, and names the network it mentions' do
      data = scenario(extra_rooms: { 'vault' => { 'type' => 'room_office', 'connections' => {},
                                                  'objects' => [note('v1', "BackOffice key: #{KEY_B}")] } })
      game = build_game(data, 'unlockedRooms' => ['vault'], 'notes' => [{ 'id' => 'x', 'text' => "BackOffice key: #{KEY_B}" }])
      entry = game.found_wifi_keys_for_client.sole
      assert_equal KEY_B, entry[:secret]
      assert_equal 'BackOffice', entry[:network]
    end

    test 'a note inside a locked container counts only once the server opened it' do
      safe = { 'id' => 'safe1', 'type' => 'safe', 'locked' => true, 'lockType' => 'pin', 'requires' => '1234',
               'contents' => [note('inner', "Guest #{KEY_A}")] }
      state = { 'notes' => [{ 'id' => 'x', 'text' => "Guest #{KEY_A}" }] }
      assert_equal [], build_game(scenario(objects: [safe]), state).found_wifi_keys_for_client
      assert_equal [KEY_A], secrets(build_game(scenario(objects: [safe]), state.merge('unlockedObjects' => ['safe1'])))
    end

    # Review R1 M2: a crafted wifiCardsSeen id or a forged note never lists a key the room and
    # container filters hold back. One test per held-back kind, each with the crafted request.
    def crafted(data, extra = {})
      game = build_game(data, extra)
      game.merge_wifi_cards_seen!({ 'gcard' => true }, scenario: data)
      game.player_state['notes'] = [{ 'id' => 'forged', 'text' => "#{KEY_A} #{KEY_B}" }]
      game
    end

    def gated_card(**extra)
      card('gcard', "GuestNet #{KEY_A}").merge(extra.transform_keys(&:to_s))
    end

    test 'M2: a card inside a step-gated container is not listed until the step opens it' do
      box = { 'id' => 'box', 'type' => 'safe', 'locked' => false, 'secondStep' => { 'kind' => 'push', 'owner' => 'amy' },
              'contents' => [gated_card] }
      assert_equal [], crafted(scenario(objects: [box])).found_wifi_keys_for_client
      assert_equal [KEY_A], secrets(crafted(scenario(objects: [box]), 'unlockedObjects' => ['box']))
    end

    test 'M2: a card with giveRequires unmet has its text withheld, so it is not listed' do
      data = scenario(objects: [gated_card('giveRequires' => { 'kind' => 'flag', 'id' => 'never' })])
      assert_equal [], crafted(data).found_wifi_keys_for_client
    end

    test 'M2: a card with withholdTextUntilGiven is not listed' do
      data = scenario(objects: [gated_card('withholdTextUntilGiven' => true)])
      assert_equal [], crafted(data).found_wifi_keys_for_client
    end

    test 'M2: a card inside a container whose giveRequires is unmet is not listed' do
      bag = { 'id' => 'bag', 'type' => 'bag1', 'giveRequires' => { 'kind' => 'flag', 'id' => 'never' },
              'contents' => [gated_card] }
      assert_equal [], crafted(scenario(objects: [bag])).found_wifi_keys_for_client
    end

    test 'M2: a finale altar object is not listed before the stamp' do
      game = crafted(scenario(objects: [gated_card]))
      game.define_singleton_method(:deduction_quests_case?) { true }
      game.define_singleton_method(:deduction_finale?) { false }
      game.define_singleton_method(:deduction_accusation_config) { { 'altarObjects' => { 'm1' => 'gcard' } } }
      assert_equal [], game.found_wifi_keys_for_client
    end

    test 'M2: an id-less locked container counts as never opened' do
      safe = { 'type' => 'safe', 'locked' => true, 'lockType' => 'pin', 'requires' => '1234',
               'contents' => [note('inner', "Guest #{KEY_A}")] }
      game = build_game(scenario(objects: [safe]), 'notes' => [{ 'id' => 'x', 'text' => "Guest #{KEY_A}" }])
      assert_equal [], game.found_wifi_keys_for_client
    end

    test 'M2: the same card with no gate is listed (the crafted request is otherwise honest)' do
      assert_equal [KEY_A], secrets(crafted(scenario(objects: [gated_card])))
    end

    # Review R1 M3: a fixed text file counts once read, and one on a PC desktop only with a session
    test 'M3: a fixed text file is in view; one on a PC desktop is kept only with its session' do
      file = { 'id' => 'tf1', 'type' => 'text_file', 'name' => 'wifi.txt', 'takeable' => false,
               'text' => "GuestNet #{KEY_A}" }
      pc = { 'id' => 'pc1', 'type' => 'pc', 'name' => 'Desk PC', 'locked' => true, 'lockType' => 'login',
             'contents' => [file.merge('id' => 'tf2', 'text' => "BackOffice #{KEY_B}")] }
      data = scenario(objects: [file, pc])
      game = build_game(data)
      game.merge_wifi_cards_seen!({ 'tf1' => true, 'tf2' => true }, scenario: data)
      assert_equal ['tf1'], game.player_state['wifiCardsSeen'], 'no session: the desktop file is dropped'
      assert_equal [KEY_A], secrets(game)
      game.player_state['signedInPcs'] = ['pc1']
      game.merge_wifi_cards_seen!({ 'tf2' => true }, scenario: data)
      assert_equal %w[tf1 tf2], game.player_state['wifiCardsSeen']
      assert_equal [KEY_A, KEY_B], secrets(game)
    end

    test 'a fixed card counts only once the player has looked at it' do
      data = scenario(objects: [card('wallcard', "GuestNet password #{KEY_A}")])
      assert_equal [], build_game(data).found_wifi_keys_for_client, 'served but not looked at'
      entry = build_game(data, 'wifiCardsSeen' => ['wallcard']).found_wifi_keys_for_client.sole
      assert_equal 'GuestNet', entry[:network]
      assert_equal 'Wall card', entry[:where]
    end

    test 'm3: a card counts only on what the page records: readable, with the key in its text' do
      unread = card('unread', "Key #{KEY_A}").except('readable')
      observed = card('seen', 'A card.').merge('observations' => "Key #{KEY_B}")
      data = scenario(objects: [unread, observed])
      game = build_game(data)
      game.merge_wifi_cards_seen!({ 'unread' => true, 'seen' => true }, scenario: data)
      assert_nil game.player_state['wifiCardsSeen']
    end

    test 'merge_wifi_cards_seen! keeps a served card holding a key and drops everything else' do
      data = scenario(objects: [card('wallcard', "Key #{KEY_A}"), card('flavour', 'Mind the step')],
                      extra_rooms: { 'vault' => { 'type' => 'room_office', 'connections' => {},
                                                  'objects' => [card('vaultcard', "Key #{KEY_B}")] } })
      game = build_game(data)
      game.merge_wifi_cards_seen!({ 'wallcard' => true, 'flavour' => true, 'vaultcard' => true, 'nope' => true,
                                    'x' * 500 => true }, scenario: data)
      assert_equal ['wallcard'], game.player_state['wifiCardsSeen'], 'only the served card holding a key'
      game.player_state['unlockedRooms'] = ['vault']
      game.merge_wifi_cards_seen!({ 'vaultcard' => true, 'wallcard' => true }, scenario: data)
      assert_equal %w[wallcard vaultcard], game.player_state['wifiCardsSeen'], 'grows, no duplicates'
      game.merge_wifi_cards_seen!({ 'wallcard' => false }, scenario: data)
      game.merge_wifi_cards_seen!('junk', scenario: data)
      assert_equal %w[wallcard vaultcard], game.player_state['wifiCardsSeen'], 'never shrinks'
    end

    test 'the same key in two notes is one entry, and two networks sharing a key are one entry' do
      data = scenario(objects: [note('n1', "a #{KEY_A}"), note('n2', "b #{KEY_A}")])
      data['networks']['back']['wifi']['psk'] = KEY_A
      game = build_game(data, 'inventory' => [{ 'id' => 'n1' }, { 'id' => 'n2' }])
      list = game.found_wifi_keys_for_client
      assert_equal 1, list.size
      assert_equal 'Note n1', list.first[:where], 'the first authored source wins'
    end

    test 'm5: "found in" names the source whose wording the note holds, else the first with the key' do
      data = scenario(objects: [note('n1', "Old list: #{KEY_A}"), note('n2', "Guest desk: #{KEY_A}")])
      read = build_game(data, 'notes' => [{ 'id' => 'x', 'text' => "Note n2\n\nGuest desk: #{KEY_A}" }])
      assert_equal 'Note n2', read.found_wifi_keys_for_client.sole[:where]
      bare = build_game(data, 'notes' => [{ 'id' => 'x', 'text' => "I saw #{KEY_A} somewhere" }])
      assert_equal 'Note n1', bare.found_wifi_keys_for_client.sole[:where]
    end

    test 'a key told in a chat counts once its toldWhen global is true, labelled toldBy' do
      data = scenario(told: { 'toldWhen' => 'told_key', 'toldBy' => 'Priya' })
      assert_equal [], build_game(data).found_wifi_keys_for_client
      game = build_game(data, 'globalVariables' => { 'told_key' => true })
      entry = game.found_wifi_keys_for_client.sole
      assert_equal [KEY_B, 'Priya'], [entry[:secret], entry[:where]]
      assert_nil entry[:network], 'the chat text is not known, so no network without a foothold'
      default = build_game(scenario(told: { 'toldWhen' => 'told_key' }), 'globalVariables' => { 'told_key' => true })
      assert_equal 'Told in a chat', default.found_wifi_keys_for_client.sole[:where]
      truthy = build_game(data, 'globalVariables' => { 'told_key' => 'yes' })
      assert_equal [], truthy.found_wifi_keys_for_client, 'only true counts'
    end

    test 'a key also served as a capture is marked harvested; a capture alone still lists it' do
      social = {
        'captures' => { 'revealSecret' => true },
        'landingPages' => [{ 'id' => 'p', 'capture' => { 'address' => 'ap@guest.example', 'secret' => KEY_A, 'note' => 'n' } }],
        'phishTargets' => [{ 'id' => 'ap', 'address' => 'ap@guest.example' }]
      }
      earned = { 'globalVariables' => { 'se_captures' => {
        'ap' => { 'targetId' => 'ap', 'kind' => 'credential', 'address' => 'ap@guest.example', 'at' => 1 }
      } } }
      only = build_game(scenario(social: social), earned).found_wifi_keys_for_client.sole
      assert_equal [KEY_A, 'Capture', true], [only[:secret], only[:where], only[:harvested]]
      both = build_game(scenario(objects: [note('n1', KEY_A)], social: social),
                        earned.merge('inventory' => [{ 'id' => 'n1' }])).found_wifi_keys_for_client.sole
      assert_equal ['Note n1', true], [both[:where], both[:harvested]]
    end

    test 'the network is named when the player holds its Wi-Fi foothold' do
      game = build_game(scenario(objects: [note('n1', "key #{KEY_A}")]), 'inventory' => [{ 'id' => 'n1' }])
      game.define_singleton_method(:network_footholds) { { 'wifi_guest' => true } }
      assert_equal 'GuestNet', game.found_wifi_keys_for_client.sole[:network]
    end

    test 'hostile notes: non-hash entries, huge text and ten thousand notes neither raise nor count alone' do
      notes = [nil, 7, 'str', { 'text' => 5 }, { 'text' => 'z' * 1_000_000 }] +
              Array.new(10_000) { |i| { 'id' => i, 'text' => "#{KEY_A} #{i}" } }
      # One source not served, one served whose key no note holds: there is something to list wrongly
      data = scenario(objects: [note('n1', "b #{KEY_B}")],
                      extra_rooms: { 'vault' => { 'type' => 'room_office', 'connections' => {},
                                                  'objects' => [note('v1', "a #{KEY_A}")] } })
      game = build_game(data, 'notes' => notes, 'inventory' => 'junk', 'wifiCardsSeen' => { 'a' => 1 })
      assert_equal [], game.found_wifi_keys_for_client
    end

    test 'a note past the read bound does not count' do
      data = scenario(objects: [note('n1', "x #{KEY_A}", takeable: false)])
      notes = Array.new(FoundWifiKeys::MAX_NOTES_READ) { |i| { 'id' => i, 'text' => 'filler' } }
      notes << { 'id' => 'late', 'text' => KEY_A }
      assert_equal [], build_game(data, 'notes' => notes).found_wifi_keys_for_client
    end

    test 'a note file on a PC counts only with a session on that PC' do
      pc = { 'id' => 'pc1', 'type' => 'pc', 'name' => 'Desk PC', 'locked' => true, 'lockType' => 'login',
             'contents' => [note('f1', "Guest #{KEY_A}")] }
      state = { 'notes' => [{ 'id' => 'x', 'text' => "Guest #{KEY_A}" }] }
      assert_equal [], build_game(scenario(objects: [pc]), state).found_wifi_keys_for_client
      assert_equal [KEY_A], secrets(build_game(scenario(objects: [pc]), state.merge('signedInPcs' => ['pc1'])))
    end

    test 'an email counts once noted and its mailbox is reached' do
      social = { 'mailClient' => {
        'accounts' => [{ 'id' => 'amy', 'kind' => 'found', 'unlockedBy' => 'told_key' }],
        'seededMessages' => [{ 'mailbox' => 'amy', 'subject' => 'Wi-Fi', 'body' => "Guest key #{KEY_A}" }]
      } }
      noted = { 'notes' => [{ 'id' => 'x', 'text' => "Guest key #{KEY_A}" }] }
      assert_equal [], build_game(scenario(social: social), noted).found_wifi_keys_for_client
      reached = noted.merge('globalVariables' => { 'told_key' => true })
      assert_equal 'Wi-Fi', build_game(scenario(social: social), reached).found_wifi_keys_for_client.sole[:where]
    end

    test 'a picked role brings its own kit, so a key in it is found' do
      game = build_game(scenario)
      game.send(:apply_player_role!, { 'id' => 'tech', 'items' => [note('kit', "Guest #{KEY_A}")] })
      assert_equal [KEY_A], secrets(game)
    end

    test 'Start over forgets the cards looked at' do
      game = build_game(scenario(objects: [card('wallcard', "Key #{KEY_A}")]), 'wifiCardsSeen' => ['wallcard'])
      assert_equal [KEY_A], secrets(game)
      game.reset_player_state!
      assert_nil game.player_state['wifiCardsSeen']
      assert_equal [], game.found_wifi_keys_for_client
    end

    test 'R2-m1: a card a story action has removed is not taken as looked at' do
      data = scenario(objects: [card('wallcard', "Key #{KEY_A}")])
      game = build_game(data, 'room_states' => { 'lobby' => { 'objects_removed' => ['wallcard'] } })
      game.merge_wifi_cards_seen!({ 'wallcard' => true }, scenario: data)
      assert_nil game.player_state['wifiCardsSeen']
    end

    test 'a long source name is cut to the where bound' do
      long = note('n1', KEY_A, name: 'N' * 200)
      game = build_game(scenario(objects: [long]), 'inventory' => [{ 'id' => 'n1' }])
      assert_equal FoundWifiKeys::MAX_WHERE_CHARS, game.found_wifi_keys_for_client.sole[:where].length
    end

    test 'a reload (fresh copy) and a new scenario copy answer from what is stored' do
      game = build_game(scenario(objects: [note('n1', KEY_A)]), 'inventory' => [{ 'id' => 'n1' }])
      assert_equal [KEY_A], secrets(game)
      assert_equal [KEY_A], secrets(Game.find(game.id))
      game.scenario_data = scenario(objects: [note('n1', KEY_B)])
      game.send(:forget_scenario_memos!)
      assert_equal [KEY_B], secrets(game), 'the memos are cleared with the scenario copy'
    end
  end
end
