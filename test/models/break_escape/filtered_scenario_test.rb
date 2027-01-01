require 'test_helper'

module BreakEscape
  class FilteredScenarioTest < ActiveSupport::TestCase
    setup do
      @scenario_data = {
        "scenario_brief" => "Test mission",
        "startRoom" => "start",
        "startItemsInInventory" => [
          { "type" => "phone", "name" => "Test Phone" }
        ],
        "rooms" => {
          "start" => {
            "type" => "room_office",
            "connections" => { "north" => "next_room" },
            "locked" => false,
            "objects" => [
              { "type" => "desk", "name" => "Desk", "takeable" => false }
            ],
            "npcs" => [
              { "id" => "npc1", "displayName" => "NPC One" }
            ]
          },
          "next_room" => {
            "type" => "room_server",
            "connections" => { "south" => "start" },
            "locked" => true,
            "lockType" => "key",
            "requires" => "key123",
            "objects" => [
              { "type" => "server", "name" => "Server", "takeable" => false }
            ]
          }
        }
      }
    end

    test 'filtered_scenario_for_bootstrap removes room contents' do
      # Create a game with custom scenario data, bypassing the generate callback
      mission = break_escape_missions(:ceo_exfil)
      player = break_escape_demo_users(:test_user)

      game = Game.new(
        mission: mission,
        player: player,
        scenario_data: @scenario_data
      )
      # Manually skip callback and save
      game.save(validate: false)

      filtered = game.filtered_scenario_for_bootstrap

      # Check top-level fields are preserved
      assert_equal "Test mission", filtered["scenario_brief"]
      assert_equal "start", filtered["startRoom"]
      assert filtered["startItemsInInventory"].present?

      # Check rooms structure exists
      assert filtered["rooms"].present?
      assert filtered["rooms"]["start"].present?
      assert filtered["rooms"]["next_room"].present?
    end

    test 'filtered_scenario_for_bootstrap preserves navigation structure' do
      mission = break_escape_missions(:ceo_exfil)
      player = break_escape_demo_users(:test_user)

      game = Game.new(mission: mission, player: player, scenario_data: @scenario_data)
      game.save(validate: false)

      filtered = game.filtered_scenario_for_bootstrap

      start_room = filtered["rooms"]["start"]

      # Keep connections for navigation
      assert_equal({ "north" => "next_room" }, start_room["connections"])

      # Keep type for room rendering
      assert_equal "room_office", start_room["type"]

      # Keep lock info for validation
      assert_equal false, start_room["locked"]
    end

    test 'filtered_scenario_for_bootstrap keeps a room chatBackground' do
      mission = break_escape_missions(:ceo_exfil)
      player = break_escape_demo_users(:test_user)
      data = @scenario_data.deep_dup
      data["rooms"]["next_room"]["chatBackground"] = "assets/backgrounds/rooms/server.png"

      game = Game.new(mission: mission, player: player, scenario_data: data)
      game.save(validate: false)

      filtered = game.filtered_scenario_for_bootstrap
      assert_equal "assets/backgrounds/rooms/server.png", filtered["rooms"]["next_room"]["chatBackground"]
      assert_not filtered["rooms"]["start"].key?("chatBackground")
    end

    test 'filtered_scenario_for_bootstrap keeps a room doorStyle' do
      mission = break_escape_missions(:ceo_exfil)
      player = break_escape_demo_users(:test_user)
      data = @scenario_data.deep_dup
      data["rooms"]["next_room"]["doorStyle"] = { "style" => "default", "tint" => "#7a6a8a" }

      game = Game.new(mission: mission, player: player, scenario_data: data)
      game.save(validate: false)

      filtered = game.filtered_scenario_for_bootstrap
      assert_equal({ "style" => "default", "tint" => "#7a6a8a" }, filtered["rooms"]["next_room"]["doorStyle"])
      assert_not filtered["rooms"]["start"].key?("doorStyle")
    end

    test 'filtered_scenario_for_bootstrap slices every doorStyle to style and tint' do
      mission = break_escape_missions(:ceo_exfil)
      player = break_escape_demo_users(:test_user)
      data = @scenario_data.deep_dup
      data["doorStyle"] = { "style" => "default", "tint" => "#111111", "extra" => "top-secret" }
      data["rooms"]["next_room"]["doorStyle"] = { "style" => "default", "tint" => "#7a6a8a", "nested" => { "a" => "hidden-room" } }
      data["rooms"]["next_room"]["doors"] = [
        { "connectedRoom" => "start", "direction" => "west", "doorStyle" => { "style" => "default", "tint" => "#3a8a6a", "note" => "hidden-door" } }
      ]

      game = Game.new(mission: mission, player: player, scenario_data: data)
      game.save(validate: false)

      filtered = game.filtered_scenario_for_bootstrap
      assert_equal({ "style" => "default", "tint" => "#111111" }, filtered["doorStyle"])
      assert_equal({ "style" => "default", "tint" => "#7a6a8a" }, filtered["rooms"]["next_room"]["doorStyle"])
      assert_equal [{ "connectedRoom" => "start", "direction" => "west", "doorStyle" => { "style" => "default", "tint" => "#3a8a6a" } }], filtered["rooms"]["next_room"]["doorStyles"]
      assert_not_includes filtered.to_json, "hidden-"
      assert_not_includes filtered.to_json, "top-secret"
    end

    test 'filtered_scenario_for_bootstrap keeps a room wallTop (string and object) only where it is set' do
      mission = break_escape_missions(:ceo_exfil)
      player = break_escape_demo_users(:test_user)
      data = @scenario_data.deep_dup
      data["rooms"]["next_room"]["wallTop"] = { "material" => "stone", "tint" => "#8a9a96" }
      data["rooms"]["start"]["wallTop"] = "oak"

      game = Game.new(mission: mission, player: player, scenario_data: data)
      game.save(validate: false)

      filtered = game.filtered_scenario_for_bootstrap
      assert_equal({ "material" => "stone", "tint" => "#8a9a96" }, filtered["rooms"]["next_room"]["wallTop"])
      assert_equal "oak", filtered["rooms"]["start"]["wallTop"]
      assert_not filtered.key?("wallTop")
    end

    test 'filtered_scenario_for_bootstrap without wallTop is unchanged' do
      mission = break_escape_missions(:ceo_exfil)
      player = break_escape_demo_users(:test_user)
      game = Game.new(mission: mission, player: player, scenario_data: @scenario_data.deep_dup)
      game.save(validate: false)

      before = game.filtered_scenario_for_bootstrap
      assert_not before.key?("wallTop")
      before["rooms"].each_value { |room| assert_not room.key?("wallTop") }

      # adding then deleting the key on a copy leaves the bootstrap JSON identical
      data = @scenario_data.deep_dup
      data["wallTop"] = "oak"
      data["rooms"]["start"]["wallTop"] = "stone"
      data.delete("wallTop")
      data["rooms"]["start"].delete("wallTop")
      other = Game.new(mission: mission, player: player, scenario_data: data)
      other.save(validate: false)
      # keyPins are seeded per game, so they are dropped from both sides
      without_pins = ->(h) { h.deep_dup.tap { |d| d["rooms"].each_value { |r| r.delete("keyPins") } }.to_json }
      assert_equal without_pins.call(before), without_pins.call(other.filtered_scenario_for_bootstrap)
    end

    test 'filtered_scenario_for_bootstrap slices every wallTop to material and tint strings, dropping hostile nested keys' do
      mission = break_escape_missions(:ceo_exfil)
      player = break_escape_demo_users(:test_user)
      data = @scenario_data.deep_dup
      data["wallTop"] = { "material" => "oak", "tint" => "#111111", "extra" => "top-secret" }
      data["rooms"]["next_room"]["wallTop"] = { "material" => "stone", "tint" => { "x" => "hidden-tint" }, "nested" => { "a" => "hidden-room" } }
      data["rooms"]["start"]["wallTop"] = ["hidden-array"]

      game = Game.new(mission: mission, player: player, scenario_data: data)
      game.save(validate: false)

      filtered = game.filtered_scenario_for_bootstrap
      assert_equal({ "material" => "oak", "tint" => "#111111" }, filtered["wallTop"])
      assert_equal({ "material" => "stone" }, filtered["rooms"]["next_room"]["wallTop"])
      assert_nil filtered["rooms"]["start"]["wallTop"]

      # the /room answer slices it the same way
      assert_equal({ "material" => "stone" }, game.filtered_room_data("next_room")["wallTop"])
      assert_not_includes filtered.to_json, "hidden-"
      assert_not_includes filtered.to_json, "top-secret"
    end

    test 'filtered_scenario_for_bootstrap sends doors[] doorStyle entries as doorStyles and nothing else of the door' do
      mission = break_escape_missions(:ceo_exfil)
      player = break_escape_demo_users(:test_user)
      data = @scenario_data.deep_dup
      data["rooms"]["next_room"]["doors"] = [
        { "connectedRoom" => "start", "direction" => "west", "doorStyle" => { "style" => "default", "tint" => "#3a8a6a" }, "locked" => true, "requires" => "secret-value" },
        { "connectedRoom" => "elsewhere", "direction" => "east", "locked" => true }
      ]

      game = Game.new(mission: mission, player: player, scenario_data: data)
      game.save(validate: false)

      room = game.filtered_scenario_for_bootstrap["rooms"]["next_room"]
      assert_equal [{ "connectedRoom" => "start", "direction" => "west", "doorStyle" => { "style" => "default", "tint" => "#3a8a6a" } }], room["doorStyles"]
      assert_not room.key?("doors")
      assert_not game.filtered_scenario_for_bootstrap["rooms"]["start"].key?("doorStyles")
    end

    test 'filtered_scenario_for_bootstrap sends doors[] tile entries as doorTiles and nothing else of the door' do
      data = @scenario_data.deep_dup
      data["rooms"]["next_room"]["doors"] = [
        { "connectedRoom" => "start", "direction" => "south", "tile" => 5, "locked" => true, "requires" => "secret-value" },
        { "connectedRoom" => "elsewhere", "direction" => "north", "tile" => { "requires" => "secret-value" } },
        { "connectedRoom" => "elsewhere", "direction" => "north", "tile" => "secret-value" },
        { "connectedRoom" => { "requires" => "secret-value" }, "direction" => "north", "tile" => 5 },
        { "connectedRoom" => "elsewhere", "direction" => "secret-value", "tile" => 5 },
        { "connectedRoom" => "elsewhere", "direction" => "east", "tile" => 5 },
        nil
      ]
      game = Game.new(mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user), scenario_data: data)
      game.save(validate: false)

      rooms = game.filtered_scenario_for_bootstrap["rooms"]
      assert_equal [{ "connectedRoom" => "start", "direction" => "south", "tile" => 5 }], rooms["next_room"]["doorTiles"]
      assert_not rooms["next_room"].key?("doors")
      assert_not rooms["next_room"].key?("doorStyles")
      assert_not rooms["start"].key?("doorTiles")
      assert_not_includes rooms["next_room"].to_json, "secret-value"
    end

    test 'filtered_scenario_for_bootstrap keeps a room lockedHint' do
      # lockedHint is the door's "how to get the key" line. unlock-system.js appends it
      # to the locked-door toast, so it must survive the bootstrap filter (lab R3 F1):
      # the hint is authored on the room but never reached the client before.
      mission = break_escape_missions(:ceo_exfil)
      player = break_escape_demo_users(:test_user)
      data = @scenario_data.deep_dup
      data["rooms"]["next_room"]["lockedHint"] = "Collect the key from Ruth once your plan is signed off."

      game = Game.new(mission: mission, player: player, scenario_data: data)
      game.save(validate: false)

      filtered = game.filtered_scenario_for_bootstrap
      assert_equal "Collect the key from Ruth once your plan is signed off.",
                   filtered["rooms"]["next_room"]["lockedHint"]
      assert_not filtered["rooms"]["start"].key?("lockedHint")
    end

    test 'filtered_scenario_for_bootstrap keeps a room combatOpen only when it is exactly true' do
      # combatOpen lets a door's lock panel open mid-fight (unlock-system.js refuseForFight). The
      # door reads it from the bootstrap room data, before the room loads.
      mission = break_escape_missions(:ceo_exfil)
      player = break_escape_demo_users(:test_user)
      data = @scenario_data.deep_dup
      data["rooms"]["next_room"]["combatOpen"] = true
      data["rooms"]["start"]["combatOpen"] = "true"

      game = Game.new(mission: mission, player: player, scenario_data: data)
      game.save(validate: false)

      filtered = game.filtered_scenario_for_bootstrap
      assert_equal true, filtered["rooms"]["next_room"]["combatOpen"]
      assert_not filtered["rooms"]["start"].key?("combatOpen")
    end

    test 'filtered_scenario_for_bootstrap keeps a room wrongPinHint' do
      # wrongPinHint is a PIN door's line after a wrong PIN (never the code); a door pad that
      # opens before its room loads reads it from the bootstrap room data (m10 blind R1 m1).
      mission = break_escape_missions(:ceo_exfil)
      player = break_escape_demo_users(:test_user)
      data = @scenario_data.deep_dup
      data["rooms"]["next_room"]["wrongPinHint"] = "Not the code. Read the face plate again."

      game = Game.new(mission: mission, player: player, scenario_data: data)
      game.save(validate: false)

      filtered = game.filtered_scenario_for_bootstrap
      assert_equal "Not the code. Read the face plate again.", filtered["rooms"]["next_room"]["wrongPinHint"]
      assert_not filtered["rooms"]["start"].key?("wrongPinHint")
    end

    test 'filtered_scenario_for_bootstrap keeps a room outdoor block and adds none otherwise' do
      # outdoor (open sides, backdrop key) is not secret: the client needs it for a neighbour before it loads
      mission = break_escape_missions(:ceo_exfil)
      player = break_escape_demo_users(:test_user)
      data = @scenario_data.deep_dup
      data["rooms"]["next_room"]["outdoor"] = { "openSides" => ["south"], "joinFeatherPx" => 48, "_comment" => "authoring note", "extra" => 1 }

      game = Game.new(mission: mission, player: player, scenario_data: data)
      game.save(validate: false)

      filtered = game.filtered_scenario_for_bootstrap
      # only openSides, backdrop and joinFeatherPx travel: an authoring _comment (or anything else) stays on the server
      assert_equal({ "openSides" => ["south"], "joinFeatherPx" => 48 }, filtered["rooms"]["next_room"]["outdoor"])
      assert_not filtered["rooms"]["start"].key?("outdoor")
    end

    test 'filtered_scenario_for_bootstrap removes objects and npcs' do
      mission = break_escape_missions(:ceo_exfil)
      player = break_escape_demo_users(:test_user)

      game = Game.new(mission: mission, player: player, scenario_data: @scenario_data)
      game.save(validate: false)

      filtered = game.filtered_scenario_for_bootstrap

      start_room = filtered["rooms"]["start"]

      # Objects and NPCs should be removed
      assert_nil start_room["objects"]
      assert_nil start_room["npcs"]
    end

    test 'filtered_scenario_for_bootstrap keeps the lock state but never the answer' do
      mission = break_escape_missions(:ceo_exfil)
      player = break_escape_demo_users(:test_user)

      game = Game.new(mission: mission, player: player, scenario_data: @scenario_data)
      game.save(validate: false)

      filtered = game.filtered_scenario_for_bootstrap

      locked_room = filtered["rooms"]["next_room"]

      # The client needs to know the door is locked and how; the server validates against its own
      # scenario_data, so the answer itself never leaves this method (hardening step 3).
      assert_equal true, locked_room["locked"]
      assert_equal "key", locked_room["lockType"]
      assert_nil locked_room["requires"]
      refute_includes filtered.to_json, "key123"
    end

    test 'filtered_scenario_for_bootstrap gives a PIN room its pad length, drops the PIN, keeps an rfid card ref' do
      data = @scenario_data.deep_dup
      data['rooms']['next_room'].merge!('lockType' => 'pin', 'requires' => '48213')
      data['rooms']['card_room'] = { 'type' => 'room_office', 'connections' => {}, 'locked' => true,
                                     'lockType' => 'rfid', 'requires' => ['staff_badge'] }
      game = Game.new(mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user),
                      scenario_data: data)
      game.save(validate: false)

      rooms = game.filtered_scenario_for_bootstrap['rooms']
      assert_nil rooms['next_room']['requires']
      assert_equal 5, rooms['next_room']['pinLength']
      assert_equal ['staff_badge'], rooms['card_room']['requires']
      refute_includes game.filtered_scenario_for_bootstrap.to_json, '48213'
    end

    # ─── targetFlags security tests ──────────────────────────────────────────

    OBJECTIVES_WITH_FLAGS = [
      {
        "aimId"  => "capture_flag",
        "title"  => "Capture the Flag",
        "tasks"  => [
          {
            "taskId"      => "submit_flag_1",
            "type"        => "submit_flags",
            "title"       => "Submit the CTF flag",
            "targetFlags" => ["FLAG{s3cr3t_v4lu3}", "FLAG{4n0th3r_s3cr3t}"]
          },
          {
            "taskId"     => "visit_server",
            "type"       => "enter_room",
            "title"      => "Enter the server room",
            "targetRoom" => "next_room"
          }
        ]
      }
    ].freeze

    test 'filtered_scenario_for_bootstrap strips targetFlags from objectives' do
      mission = break_escape_missions(:ceo_exfil)
      player  = break_escape_demo_users(:test_user)
      data    = @scenario_data.merge("objectives" => OBJECTIVES_WITH_FLAGS)

      game = Game.new(mission: mission, player: player, scenario_data: data)
      game.save(validate: false)

      filtered = game.filtered_scenario_for_bootstrap

      assert filtered["objectives"].present?, "Objectives should still be present"
      filtered["objectives"].each do |aim|
        aim["tasks"]&.each do |task|
          assert_nil task["targetFlags"],
            "targetFlags must be stripped from client-facing scenario (task: #{task['taskId']})"
        end
      end
    end

    test 'filtered_scenario_for_bootstrap preserves objective structure without targetFlags' do
      mission = break_escape_missions(:ceo_exfil)
      player  = break_escape_demo_users(:test_user)
      data    = @scenario_data.merge("objectives" => OBJECTIVES_WITH_FLAGS)

      game = Game.new(mission: mission, player: player, scenario_data: data)
      game.save(validate: false)

      filtered   = game.filtered_scenario_for_bootstrap
      aim        = filtered["objectives"].first
      flag_task  = aim["tasks"].find { |t| t["taskId"] == "submit_flag_1" }
      enter_task = aim["tasks"].find { |t| t["taskId"] == "visit_server" }

      assert_equal "capture_flag",          aim["aimId"]
      assert_equal "Capture the Flag",      aim["title"]
      assert_equal "submit_flags",          flag_task["type"]
      assert_equal "Submit the CTF flag",   flag_task["title"]
      assert_nil   flag_task["targetFlags"], "targetFlags removed"
      assert_equal "next_room",             enter_task["targetRoom"]
    end

    test 'filtered_scenario_for_bootstrap does not mutate the stored scenario_data' do
      mission = break_escape_missions(:ceo_exfil)
      player  = break_escape_demo_users(:test_user)
      data    = @scenario_data.merge("objectives" => OBJECTIVES_WITH_FLAGS)

      game = Game.new(mission: mission, player: player, scenario_data: data)
      game.save(validate: false)

      game.filtered_scenario_for_bootstrap

      # Original stored objectives must retain targetFlags for server-side validation
      original_task = game.scenario_data["objectives"].first["tasks"].first
      assert_equal ["FLAG{s3cr3t_v4lu3}", "FLAG{4n0th3r_s3cr3t}"],
        original_task["targetFlags"],
        "Stored scenario_data must not be mutated — server needs targetFlags for validation"
    end

    test 'objectives_state strips targetFlags' do
      mission = break_escape_missions(:ceo_exfil)
      player  = break_escape_demo_users(:test_user)
      data    = @scenario_data.merge("objectives" => OBJECTIVES_WITH_FLAGS)

      game = Game.new(mission: mission, player: player, scenario_data: data)
      game.save(validate: false)

      state = game.objectives_state
      assert state["objectives"].present?
      state["objectives"].each do |aim|
        aim["tasks"]&.each do |task|
          assert_nil task["targetFlags"],
            "targetFlags must be stripped from objectives_state (task: #{task['taskId']})"
        end
      end
    end

    test 'objectives_state does not mutate stored scenario_data' do
      mission = break_escape_missions(:ceo_exfil)
      player  = break_escape_demo_users(:test_user)
      data    = @scenario_data.merge("objectives" => OBJECTIVES_WITH_FLAGS)

      game = Game.new(mission: mission, player: player, scenario_data: data)
      game.save(validate: false)

      game.objectives_state

      original_task = game.scenario_data["objectives"].first["tasks"].first
      assert_equal ["FLAG{s3cr3t_v4lu3}", "FLAG{4n0th3r_s3cr3t}"],
        original_task["targetFlags"],
        "objectives_state must not mutate stored scenario_data"
    end

    test 'filtered_scenario_for_bootstrap does not modify original' do
      mission = break_escape_missions(:ceo_exfil)
      player = break_escape_demo_users(:test_user)

      game = Game.new(mission: mission, player: player, scenario_data: @scenario_data)
      game.save(validate: false)

      original_rooms = game.scenario_data["rooms"].keys
      filtered = game.filtered_scenario_for_bootstrap

      # Original should still have all data
      assert game.scenario_data["rooms"]["start"]["objects"].present?
      assert game.scenario_data["rooms"]["start"]["npcs"].present?

      # Filtered should not
      assert_nil filtered["rooms"]["start"]["objects"]
      assert_nil filtered["rooms"]["start"]["npcs"]
    end

    # ── Flag-answer leak guard ──────────────────────────────────────────────
    #
    # Flag values are the answers. They are validated server-side, and the
    # client only ever needs a count. A regression here hands every player the
    # solutions via DevTools, silently — which is exactly what happened when
    # flag-station objects carried their own `flags` array into lazily-loaded
    # room payloads. These tests fail loudly if any client-facing payload ever
    # carries a flag value again.

    FLAG_VALUE_PATTERN = /flag\{[^}]*\}/i.freeze

    def game_with_flag_scenario
      scenario = @scenario_data.deep_dup
      scenario['flags'] = {
        'target_vm' => { 'flag_1' => 'flag{alpha_secret}', 'flag_2' => 'flag{beta_secret}' }
      }
      scenario['rooms']['next_room']['objects'] << {
        'type' => 'flag-station',
        'id' => 'dropsite',
        'acceptsVms' => ['target_vm'],
        'flags' => ['flag{alpha_secret}', 'target_vm:flag_2'],
        'hintOnlyFlags' => { 'flag{alpha_secret}' => 'Used elsewhere' }
      }
      scenario['rooms']['next_room']['npcs'] = [
        { 'id' => 'courier', 'displayName' => 'Courier',
          'itemsHeld' => [
            { 'type' => 'launch-device', 'id' => 'held_device',
              'flags' => ['flag{beta_secret}'] }
          ] }
      ]

      game = Game.new(mission: break_escape_missions(:ceo_exfil),
                      player: break_escape_demo_users(:test_user),
                      scenario_data: scenario)
      game.save(validate: false)
      game
    end

    test 'bootstrap payload contains no flag values' do
      game = game_with_flag_scenario
      assert_no_match FLAG_VALUE_PATTERN, game.filtered_scenario_for_bootstrap.to_json
    end

    test 'room payloads contain no flag values, including NPC-held stations' do
      game = game_with_flag_scenario

      game.scenario_data['rooms'].each_key do |room_id|
        json = game.send(:filtered_room_data, room_id).to_json
        assert_no_match FLAG_VALUE_PATTERN, json,
                        "room '#{room_id}' leaked a flag value to the client"
      end
    end

    test 'flag stations expose a count instead of the flag values' do
      game = game_with_flag_scenario
      room = game.send(:filtered_room_data, 'next_room')

      station = room['objects'].find { |o| o['type'] == 'flag-station' }
      assert station, 'flag-station should still be present'
      assert_nil station['flags'], 'flag values must not reach the client'
      assert_equal 2, station['flagCount'], 'client needs the count for its UI'
      assert_nil station['hintOnlyFlags'], 'hint-only flags are server-side only'

      # Non-secret fields the client genuinely uses must survive.
      assert_equal ['target_vm'], station['acceptsVms']
      assert_equal 'dropsite', station['id']
    end

    test 'characterSprites lists person and both NPC sheets and the player sheet once each' do
      @scenario_data['player'] = { 'id' => 'player', 'spriteSheet' => 'female_hacker_hood_v2' }
      @scenario_data['rooms']['start']['npcs'] = [
        { 'id' => 'guard', 'npcType' => 'person', 'spriteSheet' => 'male_security_guard_v2', 'storyPath' => 'secret.json' },
        { 'id' => 'guard2', 'npcType' => 'person', 'spriteSheet' => 'male_security_guard_v2' },
        { 'id' => 'default_sprite', 'npcType' => 'person' },
        { 'id' => 'handler', 'npcType' => 'phone', 'spriteSheet' => 'agent_hax', 'phoneId' => 'player_phone' }
      ]
      @scenario_data['rooms']['next_room']['npcs'] = [
        { 'id' => 'manager', 'npcType' => 'both', 'spriteSheet' => 'female_office_worker_v2' },
        { 'id' => 'patient', 'npcType' => 'person', 'spriteSheet' => 'bed_ms_chen' },
        { 'id' => 'player_double', 'npcType' => 'person', 'spriteSheet' => 'female_hacker_hood_v2' }
      ]
      game = Game.new(mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user),
                      scenario_data: @scenario_data)
      game.save(validate: false)

      filtered = game.filtered_scenario_for_bootstrap

      assert_equal %w[male_security_guard_v2 hacker female_office_worker_v2 bed_ms_chen female_hacker_hood_v2],
                   filtered['characterSprites']
      assert_not_includes filtered['characterSprites'], 'agent_hax', 'phone NPCs have no world sprite'

      # Only the keys reach the client: rooms still carry no NPC data at all.
      filtered['rooms'].each do |room_id, room|
        assert_nil room['npcs'], "room '#{room_id}' leaked NPCs into the bootstrap payload"
      end
      json = filtered.to_json
      %w[guard handler manager secret.json player_phone].each do |npc_detail|
        assert_no_match(/"#{Regexp.escape(npc_detail)}"/, json, "bootstrap payload leaked '#{npc_detail}'")
      end
    end

    # ---- referenced: true|false on room objects (card 20b) ----

    def referenced_game(rooms_objects, npcs: nil, extra: {})
      @scenario_data['rooms']['start']['objects'] = rooms_objects[:start] if rooms_objects[:start]
      @scenario_data['rooms']['start']['npcs'] = npcs if npcs
      @scenario_data['rooms']['next_room']['objects'] = rooms_objects[:next] if rooms_objects[:next]
      @scenario_data.merge!(extra)
      game = Game.new(mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user),
                      scenario_data: @scenario_data)
      game.save(validate: false)
      game
    end

    def flags(room)
      flat = {}
      walk = lambda do |list|
        Array(list).each do |o|
          flat[o['id']] = o['referenced'] == true if o['id']
          walk.call(o['contents'])
        end
      end
      walk.call(room['objects'])
      flat
    end

    test 'bootstrap carries no referencedObjectIds and no object ids of unopened rooms' do
      game = referenced_game({ start: [{ 'type' => 'chair', 'id' => 'plain_chair' }],
                             next: [{ 'type' => 'door_panel', 'id' => 'secret_panel_id', 'unlocks' => 'plain_chair' }] })
      boot = game.filtered_scenario_for_bootstrap
      assert_not boot.key?('referencedObjectIds')
      assert_no_match(/secret_panel_id|plain_chair/, boot.to_json)
    end

    test 'the room payload marks objects named elsewhere with referenced: true, nested contents included, and no others' do
      game = referenced_game(
        { start: [
          { 'type' => 'chair', 'id' => 'plain_chair' },
          { 'type' => 'lamp', 'id' => 'mapped_lamp' },
          { 'type' => 'desk', 'id' => 'front_desk', 'contents' => [{ 'type' => 'note', 'id' => 'nested_note' }] }
        ],
          next: [{ 'type' => 'door_panel', 'id' => 'panel', 'unlocks' => 'nested_note' }] },
        npcs: [{ 'id' => 'npc1', 'eventMappings' => [{ 'eventPattern' => 'x', 'targetFunction' => 'show', 'target' => 'mapped_lamp' }] }]
      )
      room = game.send(:filtered_room_data, 'start')
      assert_equal({ 'plain_chair' => false, 'mapped_lamp' => true, 'front_desk' => false, 'nested_note' => true }, flags(room))
      assert_not room['objects'].first.key?('referenced'), 'an unreferenced object carries no key'
      assert_equal({ 'panel' => false }, flags(game.send(:filtered_room_data, 'next_room')))
    end

    test 'an object without an id is never marked, and no ids of other rooms leak into the room payload' do
      game = referenced_game({ start: [{ 'type' => 'chair' }], next: [{ 'type' => 'lamp', 'id' => 'hidden_lamp' }] })
      room = game.send(:filtered_room_data, 'start')
      assert_not room['objects'].first.key?('referenced')
      assert_no_match(/hidden_lamp/, room.to_json)
    end

    test 'a stripped container does not carry marks for its hidden contents' do
      game = referenced_game({ start: [
        { 'type' => 'safe', 'id' => 'wall_safe', 'locked' => true, 'lockType' => 'key', 'requires' => 'k1',
          'contents' => [{ 'type' => 'note', 'id' => 'secret_note' }] }
      ] })
      room = game.send(:filtered_room_data, 'start')
      assert_no_match(/secret_note/, room.to_json)
    end

    test 'a reference held as a hash key counts' do
      game = referenced_game({ start: [{ 'type' => 'chair', 'id' => 'keyed_chair' }, { 'type' => 'chair', 'id' => 'other_chair' }] },
                             extra: { 'objectStates' => { 'keyed_chair' => { 'on' => true } } })
      assert_equal({ 'keyed_chair' => true, 'other_chair' => false }, flags(game.send(:filtered_room_data, 'start')))
    end

    test 'references in conditions, give_item, locks and an ink-less NPC are found' do
      game = referenced_game(
        { start: [
          { 'type' => 'chair', 'id' => 'cond_chair' }, { 'type' => 'chair', 'id' => 'give_chair' },
          { 'type' => 'chair', 'id' => 'lock_chair' }, { 'type' => 'chair', 'id' => 'free_chair' }
        ],
          next: [{ 'type' => 'safe', 'id' => 'a_safe', 'locked' => true, 'lockType' => 'key', 'requires' => 'lock_chair' }] },
        npcs: [{ 'id' => 'npc1', 'textVariants' => [{ 'condition' => "has_item:cond_chair && true", 'value' => 'hi' }],
                 'eventMappings' => [{ 'eventPattern' => 'x', 'actions' => [{ 'type' => 'give_item', 'item' => 'give_chair' }] }] }]
      )
      assert_equal({ 'cond_chair' => true, 'give_chair' => true, 'lock_chair' => true, 'free_chair' => false },
                   flags(game.send(:filtered_room_data, 'start')))
    end

    test 'an id named only by character-use data is not marked; the same id in a player reference is' do
      objs = %w[home_sofa tag_cooler use_copier preset_kettle lit_lamp icon_desk route_plant habit_printer chat_fridge
                npc_event_bin player_bin breakable_tray].map { |i| { 'type' => 'generic', 'id' => i } }
      objs[1]['needsTag'] = 'tag_cooler'
      objs[3]['affordance'] = { 'satisfies' => 'preset_kettle', 'queue' => { 'cells' => [] } }
      objs[3]['officeType'] = 'kettle'
      objs[11]['affordance'] = { 'breakable' => { 'spoil' => { 'label' => 'Jam it', 'needsItem' => 'breakable_tray' } } }
      game = referenced_game(
        { start: objs },
        npcs: [{ 'id' => 'n1', 'needsHome' => 'home_sofa', 'interests' => { 'tag_cooler' => 2 },
                 'onUse' => { 'use_copier' => { 'revealOutput' => 'use_copier' } }, 'habits' => { 'print' => 'habit_printer' },
                 'seated' => { 'chair' => 'home_sofa' }, 'chatter' => { 'chat_fridge' => ['x'] },
                 'behavior' => { 'patrol' => { 'route' => [{ 'room' => 'start', 'waypoints' => [{ 'x' => 1, 'y' => 1, 'action' => { 'target' => 'route_plant' } }] }] } },
                 'eventMappings' => [{ 'eventPattern' => 'npc_used:npc_event_bin', 'targetKnot' => 'k' },
                                     { 'eventPattern' => 'object_interacted:player_bin', 'targetKnot' => 'k' }] }],
        extra: { 'actionIcons' => { 'icon_desk' => 'x' }, 'chatter' => { 'chat_fridge' => ['y'] } }
      )
      @scenario_data['rooms']['start']['lighting'] = { 'emitters' => { 'lit_lamp' => [{ 'color' => '#fff' }] } }
      game.scenario_data = @scenario_data
      game.save(validate: false)
      expected = { 'home_sofa' => false, 'tag_cooler' => false, 'use_copier' => false, 'preset_kettle' => false, 'lit_lamp' => false,
                   'icon_desk' => false, 'route_plant' => false, 'habit_printer' => false, 'chat_fridge' => false,
                   'npc_event_bin' => false, 'player_bin' => true, 'breakable_tray' => true }
      assert_equal expected, flags(game.send(:filtered_room_data, 'start'))
    end

    test 'the validator reads references by the same rule as the server' do
      data = { 'rooms' => { 'r' => { 'objects' => [{ 'id' => 'sofa1' }, { 'id' => 'desk1' }],
                                     'npcs' => [{ 'id' => 'n', 'needsHome' => 'sofa1', 'textVariants' => [{ 'condition' => 'has_item:desk1' }] }] } } }
      tokens = ObjectReferenceTokens.player_tokens(data)
      assert_not tokens.include?('sofa1')
      assert_includes tokens, 'desk1'
      assert_equal Set['desk1'], ReferencedObjects.ids(data)
    end

    test 'an id named in an NPC ink story counts: compiled JSON only, the .ink source, and an included file' do
      Dir.mktmpdir('refobj') do |dir|
        File.write(File.join(dir, 'json_only.json'), '{"inkVersion":21,"root":[["^say jsonlamp now","\\n",null]]}')
        File.write(File.join(dir, 'src.ink'), "INCLUDE inc.ink\nHello\n-> END\n")
        File.write(File.join(dir, 'inc.ink'), "=== extra ===\nUse the inclamp here.\n-> END\n")
        File.write(File.join(dir, 'plain.ink'), "Use the srclamp here.\n-> END\n")
        objs = %w[jsonlamp inclamp srclamp unusedlamp].map { |i| { 'type' => 'lamp', 'id' => i } }
        game = referenced_game({ start: objs },
                               npcs: [{ 'id' => 'a', 'storyPath' => File.join(dir, 'json_only.json') },
                                      { 'id' => 'b', 'storyPath' => File.join(dir, 'src.json') },
                                      { 'id' => 'c', 'storyPath' => File.join(dir, 'plain.json') }])
        assert_equal({ 'jsonlamp' => true, 'inclamp' => true, 'srclamp' => true, 'unusedlamp' => false },
                     flags(game.send(:filtered_room_data, 'start')))
      end
    end

    test 'an edited ink file is read again, not served from the cache' do
      Dir.mktmpdir('refobj') do |dir|
        File.write(File.join(dir, 's.ink'), "Nothing here.\n-> END\n")
        game = referenced_game({ start: [{ 'type' => 'lamp', 'id' => 'latelamp' }] },
                               npcs: [{ 'id' => 'a', 'storyPath' => File.join(dir, 's.json') }])
        assert_equal({ 'latelamp' => false }, flags(game.send(:filtered_room_data, 'start')))
        File.write(File.join(dir, 's.ink'), "Now the latelamp.\n-> END\n")
        File.utime(Time.now + 5, Time.now + 5, File.join(dir, 's.ink'))
        assert_equal({ 'latelamp' => true }, flags(game.send(:filtered_room_data, 'start')))
      end
    end

    test 'the reference set is computed once per scenario content and the cache stays bounded' do
      ReferencedObjects.clear_cache!
      data = { 'rooms' => { 'r' => { 'objects' => [{ 'id' => 'x1' }] } }, 'n' => 'x1' }
      first = ReferencedObjects.ids(data)
      assert_same first, ReferencedObjects.ids(data.deep_dup), 'same content: the memoised set is returned'
      (ReferencedObjects::CACHE_LIMIT + 5).times { |i| ReferencedObjects.ids({ 'rooms' => { 'r' => { 'objects' => [{ 'id' => "o#{i}" }] } }, 'i' => i }) }
      assert_operator ReferencedObjects::CACHE.size, :<=, ReferencedObjects::CACHE_LIMIT
    end

    test 'no objects in the scenario gives an empty set' do
      assert_equal Set.new, ReferencedObjects.ids({ 'startRoom' => 'start', 'rooms' => { 'start' => { 'type' => 'room_office' } } })
    end

    test 'characterSprites is empty without sprite NPCs or a player sheet' do
      game = Game.new(mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user),
                      scenario_data: @scenario_data)
      game.save(validate: false)

      # The setup's only NPC has no npcType, so it gets no world sprite.
      assert_equal [], game.filtered_scenario_for_bootstrap['characterSprites']
    end

    test 'NPC-held flag devices are filtered too' do
      game = game_with_flag_scenario
      room = game.send(:filtered_room_data, 'next_room')

      held = room['npcs'].first['itemsHeld'].first
      assert_nil held['flags'], 'NPC-held device leaked flag values'
      assert_equal 1, held['flagCount']
    end

    test 'password room keeps its pad options but loses the answer' do
      scenario = @scenario_data.deep_dup
      scenario['rooms']['next_room'].merge!(
        'locked' => true, 'lockType' => 'password', 'requires' => 'hunter2',
        'maxAttempts' => 6, 'passwordHint' => 'A pet', 'showHint' => true,
        'postitNote' => 'Pet name', 'showPostit' => true, 'showKeyboard' => true
      )
      game = Game.new(mission: break_escape_missions(:ceo_exfil),
                      player: break_escape_demo_users(:test_user),
                      scenario_data: scenario)
      game.save(validate: false)

      room = game.send(:filtered_room_data, 'next_room')
      assert_nil room['requires'], 'the answer must not reach the client'
      assert_equal 6, room['maxAttempts']
      assert_equal 'A pet', room['passwordHint']
      assert_equal true, room['showHint']
      assert_equal 'Pet name', room['postitNote']
      assert_equal true, room['showPostit']
      assert_equal true, room['showKeyboard']
    end

    test 'bootstrap keeps door pad options for locked rooms and drops the answer' do
      scenario = @scenario_data.deep_dup
      scenario['rooms']['next_room'].merge!(
        'locked' => true, 'lockType' => 'password', 'requires' => 'hunter2',
        'maxAttempts' => 6, 'passwordHint' => 'A pet', 'showHint' => true, 'showKeyboard' => true
      )
      game = Game.new(mission: break_escape_missions(:ceo_exfil),
                      player: break_escape_demo_users(:test_user),
                      scenario_data: scenario)
      game.save(validate: false)

      room = game.filtered_scenario_for_bootstrap['rooms']['next_room']
      assert_equal 6, room['maxAttempts']
      assert_equal 'A pet', room['passwordHint']
      assert_equal true, room['showHint']
      assert_equal true, room['showKeyboard']
      # `requires` stays in this layer; the controller strips it before sending
      assert_nil room['objects'], 'contents are still lazy-loaded'
    end

    test 'bootstrap keeps a password room lockoutSeconds while the answer and other secrets are stripped' do
      scenario = @scenario_data.deep_dup
      scenario['rooms']['next_room'].merge!(
        'locked' => true, 'lockType' => 'password', 'requires' => 'hunter2',
        'maxAttempts' => 3, 'lockoutSeconds' => 45, 'passwordHint' => 'A pet',
        'combination' => '1234', 'objects' => [{ 'type' => 'safe', 'name' => 'Safe' }]
      )
      game = Game.new(mission: break_escape_missions(:ceo_exfil),
                      player: break_escape_demo_users(:test_user),
                      scenario_data: scenario)
      game.save(validate: false)

      room = game.filtered_scenario_for_bootstrap['rooms']['next_room']
      assert_equal 45, room['lockoutSeconds']
      assert_equal 3, room['maxAttempts']
      assert_nil room['requires'], 'the password never ships'
      assert_nil room['combination'], 'a combination answer is not in the allowlist'
      assert_nil room['objects'], 'contents are still lazy-loaded'
    end

    # Review R2 m1: the model's bootstrap strips a declared grant's contents itself, not
    # only the controller, so every caller of the model method is safe.
    test 'filtered_scenario_for_bootstrap strips a timer grant contents' do
      scenario = @scenario_data.deep_dup
      scenario['timers'] = [
        { 'id' => 'drop', 'delay' => 1000, 'actions' => [
          { 'type' => 'give_item', 'item' => {
            'type' => 'text_file', 'id' => 'secret_file', 'name' => 'Session',
            'contents' => [{ 'type' => 'notes', 'name' => 'share.txt', 'text' => 'SECRET-HOST-01' }]
          } }
        ] }
      ]
      game = Game.new(mission: break_escape_missions(:ceo_exfil),
                      player: break_escape_demo_users(:test_user),
                      scenario_data: scenario)
      game.save(validate: false)

      item = game.filtered_scenario_for_bootstrap['timers'][0]['actions'][0]['item']
      assert_equal true, item['hasContents']
      assert_nil item['contents']
      refute_includes game.filtered_scenario_for_bootstrap.to_json, 'SECRET-HOST-01'
      assert game.scenario_data['timers'][0]['actions'][0]['item'].key?('contents'),
             'the stored scenario keeps the contents'
    end

    # ─── lock-answer strip parity (6a-2 deferred minors) ─────────────────────
    # The requires-strip rule lives in three places folded onto
    # Game::CARD_REFERENCE_LOCK_TYPES: Game#filter_inventory_for_client!,
    # Game#filter_requires_and_contents_recursive and
    # GamesController#filter_requires_recursive. These prove a nil lockType, the
    # filters' idempotency, and that the model filter and the controller filter
    # agree on `requires` for every lock kind.

    LOCK_KIND_REQUIRES = {
      'pin' => '48213', 'password' => 'hunter2', 'key' => 'brass_key',
      'rfid' => ['staff_badge'], 'biometric' => 'Mrs Moo', 'bluetooth' => '00:11:22:33:44:55'
    }.freeze
    REQUIRES_KEPT_KINDS = BreakEscape::Game::CARD_REFERENCE_LOCK_TYPES # rfid, biometric, bluetooth

    def filter_game
      Game.new(mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user))
    end

    def controller_filter(obj)
      copy = obj.deep_dup
      BreakEscape::GamesController.new.send(:filter_requires_recursive, copy)
      copy
    end

    def model_filter(obj)
      copy = obj.deep_dup
      filter_game.send(:filter_requires_and_contents_recursive, copy)
      copy
    end

    test 'a nil lockType keeps requires in both the model filter and the controller filter' do
      obj = { 'id' => 'legacy_pc', 'type' => 'pc', 'locked' => true, 'requires' => 'password' }
      assert_equal 'password', model_filter(obj)['requires'],
                   'no lockType: the model filter leaves the inert requires in place'
      assert_equal 'password', controller_filter(obj)['requires'],
                   'no lockType: the controller filter leaves the inert requires in place'
    end

    test 'the model filter and the controller filter agree on requires for every lock kind' do
      LOCK_KIND_REQUIRES.each do |kind, value|
        obj = { 'id' => "lock_#{kind}", 'locked' => true, 'lockType' => kind, 'requires' => value }
        model_req = model_filter(obj)['requires']
        ctrl_req  = controller_filter(obj)['requires']
        assert_equal model_req, ctrl_req, "model and controller disagree on requires for #{kind}"
        if REQUIRES_KEPT_KINDS.include?(kind)
          assert_equal value, model_req, "#{kind} is a card-reference kind: requires is kept"
        else
          assert_nil model_req, "#{kind} is an answer kind: requires is stripped"
        end
      end
    end

    test 'the controller requires filter is idempotent' do
      LOCK_KIND_REQUIRES.each do |kind, value|
        obj = { 'id' => "lock_#{kind}", 'locked' => true, 'lockType' => kind, 'requires' => value }
        once = controller_filter(obj)
        twice = controller_filter(once)
        assert_equal once, twice, "controller filter is not idempotent for #{kind}"
      end
    end

    test 'filtered_scenario_for_bootstrap is idempotent over its own room payload' do
      data = @scenario_data.deep_dup
      data['rooms']['next_room'].merge!('lockType' => 'pin', 'requires' => '48213')
      game = Game.new(mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user),
                      scenario_data: data)
      game.save(validate: false)

      once = game.filtered_scenario_for_bootstrap
      twice = game.filtered_scenario_for_bootstrap
      assert_equal once, twice, 'two bootstrap filters of the same game give the same output'
      # Feeding the bootstrap room payload back through the controller filter changes nothing.
      room = once['rooms']['next_room']
      assert_equal room, controller_filter(room),
                   'the controller filter is a no-op on an already-filtered bootstrap room'
    end
  end
end
