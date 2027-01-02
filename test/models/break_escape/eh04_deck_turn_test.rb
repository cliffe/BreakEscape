# frozen_string_literal: true

require 'test_helper'

# eh04_rlyeh, Ingrid's turn on deck (INGRID_WALK). Her bridge has no fresh air or rest of its own, and the open deck
# next door stays asleep until someone opens its door, so she carries needsKnownRooms and opens it herself. As she
# goes she says so, heard on the bridge. These checks hold the record, the door she opens, and the cue rows.
#
# Rule for this file: never print mission content. Failure messages are ids and field names only.
module BreakEscape
  class Eh04DeckTurnTest < ActiveSupport::TestCase
    PATH = Engine.root.join('scenarios/eh04_rlyeh/scenario.json.erb')
    DECK_NEEDS = %w[fresh_air rest].freeze
    # The two target ids her trip to the deck can carry: the door while the deck is shut, the rail once it is open.
    DECK_TARGETS = %w[open_room:open_deck deck_rail].freeze
    FIRST_TRIP_MAX_MIN = 5

    def self.mission
      @mission ||= begin
        JSON.parse(ScenarioBinding.render(File.read(PATH)))
      rescue StandardError, ScriptError => e
        raise "eh04 does not render (#{e.class})"
      end
    end

    def rooms
      self.class.mission['rooms']
    end

    def npcs
      rooms.values.flat_map { |r| r['npcs'] || [] }.index_by { |n| n['id'] }
    end

    def ingrid
      npcs['solheim']
    end

    def cue_rows
      (ingrid['eventMappings'] || []).select { |m| m['eventPattern'] == 'npc_left_post:solheim' }
    end

    # The condition's two terms, read as the engine reads them (safeEvaluateCondition, npc-manager.js)
    def cue_fires?(row, need, target)
      row['condition'].split('&&').map(&:strip).all? do |term|
        if (m = term.match(/\Adata\.need === '(\w+)'\z/)) then m[1] == need
        elsif (m = term.match(/\Adata\.targetId\.includes\('(\w+)'\)\z/)) then target.include?(m[1])
        else false
        end
      end
    end

    test 'Ingrid alone knows the open deck holds her air and rest' do
      assert ingrid, 'solheim missing'
      assert ingrid['needsKnownRooms'] == { 'open_deck' => DECK_NEEDS }, 'solheim needsKnownRooms'
      others = npcs.reject { |id, _| id == 'solheim' }.select { |_, n| n.key?('needsKnownRooms') }.keys
      assert others.empty?, "needsKnownRooms also on #{others.join(', ')}"
      assert ingrid['needsHome']&.dig('room') == 'bridge', 'solheim home room'
      assert !(ingrid['needsAvoidRooms'] || []).include?('open_deck'), 'solheim avoids the open deck'
      DECK_NEEDS.each do |need|
        assert ingrid.dig('needs', need), "solheim lacks #{need}"
        rail = (rooms['open_deck']['objects'] || []).find { |o| o['id'] == 'deck_rail' }
        assert (rail&.dig('affordance', 'satisfies') || []).include?(need), "deck_rail does not meet #{need}"
        on_bridge = (rooms['bridge']['objects'] || []).any? { |o| (o.dig('affordance', 'satisfies') || []).include?(need) }
        assert !on_bridge, "the bridge now meets #{need}: needsKnownRooms may be unneeded"
      end
    end

    # knownRoomDoor (npc-needs.js) skips a door that is locked, gated or a second step
    test 'the bridge door onto the deck is one she can open' do
      assert rooms.dig('bridge', 'connections', 'west') == 'open_deck', 'bridge west connection'
      assert rooms.dig('open_deck', 'connections', 'east') == 'bridge', 'open_deck east connection'
      deck = rooms['open_deck']
      assert deck['locked'] != true, 'open_deck is locked'
      assert !deck.key?('secondStep'), 'open_deck has a second step'
      [%w[bridge open_deck], %w[open_deck bridge]].each do |from, to|
        (rooms[from]['doors'] || []).select { |d| d['connectedRoom'] == to }.each do |d|
          assert d['locked'] != true, "#{from} door to #{to} locked"
          assert !d.key?('gate'), "#{from} door to #{to} gated"
          assert !d.key?('secondStep'), "#{from} door to #{to} second step"
        end
      end
    end

    test 'her first trip comes within five minutes of the opening call' do
      levels = ingrid['eventMappings'].find { |m| m['needs'].is_a?(Hash) && m['needs']['set'] }&.dig('needs', 'set')
      assert levels, 'solheim set row'
      need = ingrid['needs']['fresh_air']
      assert levels['fresh_air'] == need['initial'], 'solheim fresh_air set differs from initial'
      # The slowest draw of the jitter (12 per cent below the rate)
      minutes = (need['initial'] - need['urgentAt']) / (need['decayPerMin'] * (1 - (need['jitterPct'] || 0) / 100.0))
      assert minutes <= FIRST_TRIP_MAX_MIN + 0.75, 'solheim fresh_air first trip too late'
    end

    test 'she says she is going out, once for air and once for a rest, on the bridge only' do
      rows = cue_rows
      assert rows.size == 2, 'solheim cue rows'
      all = ingrid['eventMappings']
      assert all.last(2) == rows, 'cue rows are not last on her record'
      last_needs = all.rindex { |m| m.key?('needs') }
      assert all.index(rows.first) > last_needs, 'cue rows sit before a needs row'
      rows.each_with_index do |row, i|
        assert row['onceOnly'] == true, "cue row #{i + 1} onceOnly"
        assert row['barkInRoomOnly'] == true, "cue row #{i + 1} barkInRoomOnly"
        words = row['bark'].to_s.split
        assert words.size.between?(3, 30), "cue row #{i + 1} length"
        assert !row.key?('setGlobal') && !row.key?('knot'), "cue row #{i + 1} does more than speak"
      end
      assert rows.map { |r| r['bark'] }.uniq.size == 2, 'the two cue lines are the same'
      DECK_NEEDS.each do |need|
        DECK_TARGETS.each do |target|
          fired = rows.count { |r| cue_fires?(r, need, target) }
          assert fired == 1, "#{need} to #{target}: #{fired} cue rows fire"
        end
        assert rows.none? { |r| cue_fires?(r, need, 'bridge_flask') }, "#{need} cue fires for a bridge trip"
      end
      assert rows.none? { |r| cue_fires?(r, 'tea', 'deck_rail') }, 'a cue fires for tea'
    end

    # Her other trips (the mess benches for rest) must not set the deck line off
    test 'no source of her deck needs outside the deck has deck in its id' do
      stray = rooms.reject { |id, _| id == 'open_deck' }.flat_map do |_, r|
        (r['objects'] || []).select { |o| ((o.dig('affordance', 'satisfies') || []) & DECK_NEEDS).any? }
      end.map { |o| o['id'].to_s }.select { |id| id.include?('deck') }
      assert stray.empty?, "deck-named sources elsewhere: #{stray.join(', ')}"
    end
  end
end
