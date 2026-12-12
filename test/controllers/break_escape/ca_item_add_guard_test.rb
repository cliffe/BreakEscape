require 'test_helper'

module BreakEscape
  # Every item a player can gain in a Cyber Aware (scenarios/ca*) scenario needs a server copy,
  # because the inventory add action refuses an item the scenario does not hold
  # (validate_item_collectible answers "Item not found in scenario: <type>" and
  # canonical_inventory_item raises NoServerCopy).
  #
  # What this proves: for the four scenarios in GAIN_SCENARIOS, every takeable object, NPC
  # itemsHeld entry, startItemsInInventory entry, executed declared give_item and ink #give_item
  # tag, plus the decor cups, passes the two guard methods. The sixteen gains named in EXPECTED
  # must also be found by the discovery walk, so a walk bug cannot hide one. Those four are
  # rendered through Mission#generate_scenario_data into an unsaved Game (no rows written).
  # Rendering is slow, so every other scenarios/ca* folder gets a text check only: its
  # scenario.json.erb and ink files must contain no gain marker.
  #
  # What it does NOT prove: the state is forced permissive (every room unlocked, every object
  # unlocked, every NPC met), so state gating such as locked rooms, unmet NPCs or giveRequires
  # is not covered (npc_give_requires_test and lock_step_carried_test own that). It calls the
  # private guard methods with `send`; it does not exercise the HTTP action.
  #
  # Rule: a new CA scenario that gives the player anything must be added to GAIN_SCENARIOS (and
  # its gains to EXPECTED). The text check fails, naming the scenario, until it is.
  class CaItemAddGuardTest < ActiveSupport::TestCase
    # The gains named by hand. The discovery walk below must find every one of these, so a
    # discovery bug cannot pass silently. [scenario, type, id, source_npc_id or nil]
    EXPECTED = [
      ['ca12_visitor_tailgater', 'notes', 'ca12_auth_letter', nil],
      ['ca12_visitor_tailgater', 'aes_hivis_hook1', 'ca12_hivis', nil],
      ['ca15_shadow_it', 'usb_storage_swivel', 'ca15_red_stick', 'nilesh_solanki'],
      ['ca15_shadow_it', nil, 'ca15_session_note_quiet', nil],
      ['ca15_shadow_it', nil, 'ca15_session_note_found', nil],
      ['ca15_shadow_it', nil, 'ca15_session_note', nil],
      ['ca16_insider_risk', nil, 'ca16_ross_mug', nil],
      ['ca16_insider_risk', nil, 'ca16_ross_photo', nil],
      ['ca16_insider_risk', nil, 'ca16_ross_usb', nil],
      ['ca16_insider_risk', nil, 'ca16_ross_pass', nil],
      ['ca16_insider_risk', nil, 'ca16_ross_notes', nil],
      ['ca16_insider_risk', nil, 'ca16_client_list', nil],
      ['ca20_remote_and_mobile_working', 'rogue_ap', 'ca20_kit_rogue_ap', 'zainab_hussain'],
      ['ca20_remote_and_mobile_working', 'coffee', 'ca20_flat_white', 'cafe_barista'],
      ['ca20_remote_and_mobile_working', 'laptop', 'player_laptop', nil],
      ['ca20_remote_and_mobile_working', 'phone', nil, nil]
    ].freeze

    # The CA scenarios with gains: the only ones rendered. Add a new CA scenario here if it gains any.
    GAIN_SCENARIOS = %w[ca12_visitor_tailgater ca15_shadow_it ca16_insider_risk ca20_remote_and_mobile_working].freeze

    # Gain markers found by reading text, no rendering. Each mirrors something gains_for counts:
    # a give_item node or ink tag, a takeable object, a non-empty itemsHeld or
    # startItemsInInventory (anything but [] or null, so an ERB-built list counts too).
    # \s* covers "takeable":true and "takeable": true alike.
    JSON_GAIN_MARKERS = {
      'give_item' => /give_item/,
      '"takeable": true' => /"takeable"\s*:\s*true\b/,
      'non-empty itemsHeld' => /"itemsHeld"\s*:\s*(?!\[\s*\]|null\b)\S/,
      'non-empty startItemsInInventory' => /"startItemsInInventory"\s*:\s*(?!\[\s*\]|null\b)\S/
    }.freeze
    INK_GAIN_MARKERS = { '#give_item tag' => DeductionRoutes::GIVE_ITEM_RE }.freeze

    # The two map cups in ca20's cafe, picked up as decor
    EXPECTED_DECOR = { 'ca20_remote_and_mobile_working' => 2 }.freeze

    # Gain markers in a scenario folder's text: ["scenario.json.erb: give_item", ...]
    def self.gain_markers_in(name)
      dir = Engine.root.join('scenarios', name)
      hits = []
      erb = dir.join('scenario.json.erb')
      if erb.exist?
        text = erb.read
        JSON_GAIN_MARKERS.each { |label, re| hits << "scenario.json.erb: #{label}" if text.match?(re) }
      end
      Dir[dir.join('ink', '*.ink').to_s].sort.each do |path|
        text = File.read(path)
        INK_GAIN_MARKERS.each { |label, re| hits << "ink/#{File.basename(path)}: #{label}" if text.match?(re) }
      end
      hits
    end

    def self.ca_scenarios
      Dir[Engine.root.join('scenarios', 'ca*').to_s].select { |p| File.directory?(p) }.map { |p| File.basename(p) }.sort
    end

    # The rendered game for a scenario, built once. The state is deliberately permissive (every
    # room reached and unlocked, every object unlocked, every NPC met) so that only "does the
    # scenario hold a copy of this item" decides the result. Accepting a gain does legitimately
    # depend on that state in play (a locked room, an NPC not yet met); this test is about the
    # copy, and the gating has its own tests (npc_give_requires_test, lock_step_carried_test).
    def self.game_for(name)
      @games ||= {}
      @games[name] ||= begin
        data = Mission.new(name: name).generate_scenario_data({})
        game = Game.new(mission: Mission.new(name: name), scenario_data: data, player_state: {})
        game.send(:prepare_scenario_data!)
        game.send(:initialize_player_state)
        sd = game.scenario_data
        ps = game.player_state
        ps['unlockedRooms'] = sd['rooms'].keys
        ps['unlockedObjects'] = DeductionRoutes.rooms(sd).values.flat_map do |room|
          ids = []
          DeductionRoutes.each_room_object(room) { |o| ids << o['id'] << o['name'] }
          ids
        end.compact
        ps['encounteredNPCs'] = DeductionRoutes.rooms(sd).values.flat_map { |r| DeductionRoutes.room_npcs(r).map { |n| n['id'] } }
        # Start items are not held, so an add is not short-circuited as already held
        ps['inventory'] = []
        game
      end
    end

    # Every gain in one scenario: { source:, item:, npc: } with item the scenario's own hash
    def self.gains_for(name)
      sd = game_for(name).scenario_data
      gains = []
      rooms = DeductionRoutes.rooms(sd)
      rooms.each do |rid, room|
        DeductionRoutes.each_room_object(room) do |obj|
          gains << { source: "takeable object in #{rid}", item: obj, npc: nil } if obj['takeable'] == true
        end
        DeductionRoutes.room_npcs(room).each do |npc|
          DeductionRoutes.list(npc['itemsHeld']).each do |held|
            gains << { source: "itemsHeld of #{npc['id']}", item: held, npc: npc['id'] }
          end
        end
      end
      DeductionRoutes.list(sd['startItemsInInventory']).each { |s| gains << { source: 'startItemsInInventory', item: s, npc: nil } }
      # give_item nodes the engine runs (timers, interactions), not ones excluded or never run
      DeclaredGrants.collect(sd).select { |e| e[:executed] }.each do |e|
        gains << { source: "declared grant #{e[:path]}", item: e[:item], npc: nil }
      end
      # Ink `#give_item:<type>:<id>` tags: the item is handed over by the NPC, so it must be in
      # that NPC's itemsHeld; the add is sent with the holder as source_npc_id.
      holders = gains.select { |g| g[:npc] }
      ink_give_tags(name).each do |file, type, id|
        holder = holders.find { |g| g[:item]['type'] == type && g[:item]['id'] == id }
        gains << if holder
                   { source: "ink give_item #{type}:#{id} (#{file})", item: holder[:item], npc: holder[:npc] }
        else
                   { source: "ink give_item #{type}:#{id} (#{file}), held by no NPC", item: { 'type' => type, 'id' => id }, npc: File.basename(file, '.ink') }
        end
      end
      gains
    end

    def self.ink_give_tags(name)
      Dir[Engine.root.join('scenarios', name, 'ink', '*.ink').to_s].sort.flat_map do |path|
        File.read(path).scan(DeductionRoutes::GIVE_ITEM_RE).filter_map do |(param)|
          type, id = param.to_s.strip.split(':', 2).map(&:strip)
          [File.basename(path), type, id] if type.present?
        end
      end
    end

    # Decor cups the client draws in a scenario's rooms: { room:, id:, image: }
    def self.decor_cups_for(name)
      sd = game_for(name).scenario_data
      return [] if sd['ambientConsumables'] == false

      sd['rooms'].flat_map do |rid, room|
        map = Dispensers.load_map(room['type'])
        spots = HidingSpots.drawn_decor(map, rid, sd, with_tables: false)
        spots.select { |s| GamesController::DECOR_CUP_TYPES.include?(s[:image]) }.map { |s| { room: rid, id: s[:id], image: s[:image] } }
      end
    end

    # What the client posts for an add: type, id, name, plus the giver for an NPC gift
    def payload(item)
      ActionController::Parameters.new(item.slice('type', 'id', 'name'))
    end

    # Runs the two guard steps the inventory add action runs. Returns nil when both pass, else a
    # message. A fresh controller per call, so no state leaks between gains.
    def refusal_for(game, params, npc, decor: false)
      controller = GamesController.new
      controller.instance_variable_set(:@game, game)
      game.player_state['encounteredNPCs'] |= [npc] if npc
      error = controller.send(:validate_item_collectible, params, npc)
      return error if error

      controller.send(:canonical_inventory_item, params.to_unsafe_h)
      if decor && !controller.instance_variable_get(:@decor_cup)
        return 'accepted, but not as a decor cup'
      end

      nil
    rescue GamesController::NoServerCopy => e
      "NoServerCopy: #{e.message}"
    end

    # ---- the named gains -------------------------------------------------------

    test 'each named CA gain is accepted by the server guard' do
      EXPECTED.each do |scenario, type, id, npc|
        gain = self.class.gains_for(scenario).find do |g|
          (id.nil? || g[:item]['id'] == id) && (type.nil? || g[:item]['type'] == type) && g[:npc] == npc
        end
        assert gain, "#{scenario}: no gain found for #{id || type} (#{npc || 'no giver'})"
        error = refusal_for(self.class.game_for(scenario), payload(gain[:item]), npc)
        assert_nil error, "#{scenario}: #{gain[:item]['id'] || gain[:item]['type']} (#{gain[:source]}) is refused: #{error}"
      end
    end

    test 'ca20 map decor cups are accepted as decor' do
      EXPECTED_DECOR.each do |scenario, count|
        cups = self.class.decor_cups_for(scenario)
        assert_equal count, cups.size, "#{scenario}: expected #{count} decor cups, found #{cups.map { |c| c[:id] }}"
        cups.each do |cup|
          params = ActionController::Parameters.new('type' => cup[:image], 'id' => cup[:id], 'name' => 'Cup', 'decor' => true)
          error = refusal_for(self.class.game_for(scenario), params, nil, decor: true)
          assert_nil error, "#{scenario}: decor cup #{cup[:id]} in #{cup[:room]} is refused: #{error}"
        end
      end
    end

    # ---- completeness ----------------------------------------------------------

    test 'discovery finds every named gain, so a walk bug cannot hide one' do
      EXPECTED.each do |scenario, type, id, npc|
        found = self.class.gains_for(scenario).any? do |g|
          (id.nil? || g[:item]['id'] == id) && (type.nil? || g[:item]['type'] == type) && g[:npc] == npc
        end
        assert found, "discovery missed #{scenario} #{id || type}"
      end
      assert_operator self.class.ca_scenarios.size, :>=, 20, 'discovery found too few scenarios/ca* folders'
    end

    test 'every gain in the rendered CA scenarios has a server copy' do
      refused = []
      GAIN_SCENARIOS.each do |scenario|
        game = self.class.game_for(scenario)
        self.class.gains_for(scenario).each do |g|
          error = refusal_for(game, payload(g[:item]), g[:npc])
          refused << "#{scenario}: #{g[:item]['id'] || g[:item]['type']} (#{g[:source]}): #{error}" if error
        end
        self.class.decor_cups_for(scenario).each do |cup|
          params = ActionController::Parameters.new('type' => cup[:image], 'id' => cup[:id], 'name' => 'Cup', 'decor' => true)
          error = refusal_for(game, params, nil, decor: true)
          refused << "#{scenario}: decor cup #{cup[:id]} in #{cup[:room]}: #{error}" if error
        end
      end
      assert_empty refused, "CA gains with no server copy (the inventory add would be refused):\n#{refused.join("\n")}"
    end

    test 'no other scenarios/ca* scenario has a gain marker' do
      flagged = (self.class.ca_scenarios - GAIN_SCENARIOS).filter_map do |scenario|
        hits = self.class.gain_markers_in(scenario)
        "#{scenario}: #{hits.join(', ')}" if hits.any?
      end
      assert_empty flagged, "These CA scenarios now give the player items, so add them to GAIN_SCENARIOS " \
                            "(and their gains to EXPECTED) so they are rendered and checked:\n#{flagged.join("\n")}"
    end

    test 'the text check detects the markers in each listed gain scenario' do
      GAIN_SCENARIOS.each do |scenario|
        assert_predicate self.class.gain_markers_in(scenario), :any?,
                         "#{scenario}: the text check found no gain marker, so it cannot guard its siblings"
      end
      # Each marker kind is detected, and empty lists and whitespace variants behave
      assert JSON_GAIN_MARKERS['"takeable": true'].match?('"takeable":true')
      assert JSON_GAIN_MARKERS['"takeable": true'].match?("\"takeable\" :  true")
      refute JSON_GAIN_MARKERS['"takeable": true'].match?('"takeable": false')
      assert JSON_GAIN_MARKERS['non-empty itemsHeld'].match?("\"itemsHeld\": [\n { \"type\": \"x\" }")
      refute JSON_GAIN_MARKERS['non-empty itemsHeld'].match?('"itemsHeld": [ ]')
      refute JSON_GAIN_MARKERS['non-empty startItemsInInventory'].match?("\"startItemsInInventory\": [\n]")
      assert JSON_GAIN_MARKERS['non-empty startItemsInInventory'].match?('"startItemsInInventory": [{"type":"x"}]')
      assert INK_GAIN_MARKERS['#give_item tag'].match?('# give_item:notes:x')
    end

    # ---- negative --------------------------------------------------------------

    test 'an item with no server copy gets the 422 text and NoServerCopy' do
      game = self.class.game_for('ca20_remote_and_mobile_working')
      params = ActionController::Parameters.new('type' => 'ca_made_up_item', 'id' => 'ca_made_up_item', 'name' => 'Made up')
      controller = GamesController.new
      controller.instance_variable_set(:@game, game)
      assert_equal 'Item not found in scenario: ca_made_up_item', controller.send(:validate_item_collectible, params, nil)
      assert_raises(GamesController::NoServerCopy) { controller.send(:canonical_inventory_item, params.to_unsafe_h) }
    end
  end
end
