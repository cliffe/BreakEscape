# frozen_string_literal: true

require 'test_helper'

# eh04_rlyeh, Ingrid's turn on deck (INGRID_WALK). Her bridge has no fresh air or rest of its own: the air is on the
# open deck next door and her seats are in the mess, and either room may still be shut, so she carries needsKnownRooms
# and opens it herself. As she goes she says so, heard on the bridge. These checks hold the record, the doors she
# opens, and the cue rows.
#
# Rule for this file: never print mission content. Failure messages are ids and field names only.
module BreakEscape
  class Eh04DeckTurnTest < ActiveSupport::TestCase
    PATH = Engine.root.join('scenarios/eh04_rlyeh/scenario.json.erb')
    # Need => the one room she goes to for it, and the side of the bridge its door is on
    KNOWN = { 'fresh_air' => 'open_deck', 'rest' => 'mess' }.freeze
    DOOR_SIDES = { 'open_deck' => %w[west east], 'mess' => %w[south north] }.freeze
    BENCHES = %w[mess_bench_a mess_bench_b mess_bench_c].freeze
    # The target ids a trip can carry: the door while the room is shut, the seat or rail once it is open
    TRIPS_OUT = ([%w[fresh_air open_room:open_deck], %w[fresh_air deck_rail], %w[rest open_room:mess]] +
                 BENCHES.map { |b| ['rest', b] }).freeze
    FIRST_TRIP_MAX_MIN = 5
    # RF3 R2's rows, appended after the cue rows
    OPEN_SCREEN_EVENTS = %w[workstation_owner_left:bridge_pc workstation_owner_returned:bridge_pc
                            workstation_auto_locked:bridge_pc game_loaded].freeze
    # Every trip target she can carry: the trips out above, the bridge's flask and PC, the kettles
    ALL_TRIPS = (TRIPS_OUT + [%w[tea bridge_flask], %w[log bridge_pc], %w[tea mess_kettle], %w[tea cabin_kettle]]).freeze
    # Her walk to her own PC is not a trip out: she is at the screen
    SILENT_TRIPS = [%w[log bridge_pc]].freeze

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

    # The condition's terms, read as the engine reads them (safeEvaluateCondition, npc-manager.js): && only
    def cue_fires?(row, need, target)
      row['condition'].split('&&').map(&:strip).all? do |term|
        if (m = term.match(/\Adata\.need === '(\w+)'\z/)) then m[1] == need
        elsif (m = term.match(/\A(!?)data\.targetId\.includes\('(\w+)'\)\z/)) then target.include?(m[2]) == m[1].empty?
        elsif (m = term.match(/\Adata\.targetId (===|!==) '(\w+)'\z/)) then (target == m[2]) == (m[1] == '===')
        else false
        end
      end
    end

    def remark_row
      (ingrid['eventMappings'] || []).find { |m| m['eventPattern'] == 'global_variable_changed:r_call_answered' && m.key?('bark') }
    end

    def objects_meeting(need)
      rooms.flat_map do |rid, r|
        (r['objects'] || []).select { |o| (o.dig('affordance', 'satisfies') || []).include?(need) }.map { |o| [rid, o['id']] }
      end
    end

    test 'Ingrid alone knows the open deck holds her air and the mess her seat' do
      assert ingrid, 'solheim missing'
      assert ingrid['needsKnownRooms'] == { 'open_deck' => ['fresh_air'], 'mess' => ['rest'] }, 'solheim needsKnownRooms'
      others = npcs.reject { |id, _| id == 'solheim' }.select { |_, n| n.key?('needsKnownRooms') }.keys
      assert others.empty?, "needsKnownRooms also on #{others.join(', ')}"
      assert ingrid['needsHome']&.dig('room') == 'bridge', 'solheim home room'
      avoided = ingrid['needsAvoidRooms'] || []
      KNOWN.each do |need, room|
        assert !avoided.include?(room), "solheim avoids #{room}"
        assert ingrid.dig('needs', need), "solheim lacks #{need}"
        usable = objects_meeting(need).reject { |rid, _| avoided.include?(rid) }
        # The captain's cabin is private to its owner, so it is not a place of hers
        usable.reject! { |rid, _| rooms[rid]['needsPrivateTo'] && !rooms[rid]['needsPrivateTo'].include?('solheim') }
        assert usable.any?, "nothing she can use meets #{need}"
        elsewhere = usable.reject { |rid, _| rid == room }.map(&:last)
        assert elsewhere.empty?, "#{need} also met outside #{room}: #{elsewhere.join(', ')}"
      end
      assert objects_meeting('fresh_air').include?(%w[open_deck deck_rail]), 'deck_rail does not meet fresh_air'
      assert objects_meeting('rest').none? { |_, id| id == 'deck_rail' }, 'deck_rail meets rest'
      BENCHES.each { |b| assert objects_meeting('rest').include?(['mess', b]), "#{b} does not meet rest" }
    end

    # knownRoomDoor (npc-needs.js) needs a door straight from her room that is not locked, gated or a second step
    test 'the bridge doors onto the deck and the mess are ones she can open' do
      DOOR_SIDES.each do |room, (side, back)|
        assert rooms.dig('bridge', 'connections', side) == room, "bridge #{side} connection"
        assert [rooms.dig(room, 'connections', back)].flatten.include?('bridge'), "#{room} #{back} connection"
        assert rooms[room]['locked'] != true, "#{room} is locked"
        assert !rooms[room].key?('secondStep'), "#{room} has a second step"
        [['bridge', room], [room, 'bridge']].each do |from, to|
          (rooms[from]['doors'] || []).select { |d| d['connectedRoom'] == to }.each do |d|
            assert d['locked'] != true, "#{from} door to #{to} locked"
            assert !d.key?('gate'), "#{from} door to #{to} gated"
            assert !d.key?('secondStep'), "#{from} door to #{to} second step"
          end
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

    # M4_PLAYA (play A): the lines were once only, so every later trip of a kind went out in silence. Every trip
    # out now says one line, every time, over a minigame too; the early remark comes once.
    test 'she says she is going out on every trip, on the bridge only' do
      rows = cue_rows
      assert rows.size == 5, "solheim cue rows: #{rows.size}"
      all = ingrid['eventMappings']
      at = all.index(rows.first)
      assert all[at, rows.size] == rows, 'cue rows are not together'
      assert all[at + rows.size] == remark_row, 'the early remark does not follow the cue rows'
      # The open screen's rows came later (RF3 R2), so they follow; every row before the cue rows is older
      # The quest reveal's reopen row is newer than both, so it is the last row of all
      assert all.last['eventPattern'] == 'quest_reveal:solheim', 'the quest reveal row is not last'
      assert all[(at + rows.size + 1)...-1].all? { |m| OPEN_SCREEN_EVENTS.any? { |e| m['eventPattern'].start_with?(e) } },
             'a row other than the open screen follows the cue rows'
      last_needs = all.rindex { |m| m.key?('needs') }
      assert at > last_needs, 'cue rows sit before a needs row'
      rows.each_with_index do |row, i|
        assert !row['onceOnly'] && !row['once'] && !row.key?('maxTriggers'), "cue row #{i + 1} is limited"
        assert row['cooldown'] == 0, "cue row #{i + 1} cooldown"
        assert row['overMinigame'] == true, "cue row #{i + 1} overMinigame"
        assert row['barkInRoomOnly'] == true, "cue row #{i + 1} barkInRoomOnly"
        assert row['bark'].to_s.split.size.between?(3, 30), "cue row #{i + 1} length"
        assert !row.key?('setGlobal') && !row.key?('knot') && !row.key?('delayMs'), "cue row #{i + 1} does more than speak"
      end
      assert rows.map { |r| r['bark'] }.uniq.size == rows.size, 'two cue lines are the same'
      TRIPS_OUT.each do |need, target|
        assert rows.count { |r| cue_fires?(r, need, target) } == 1, "#{need} to #{target}: not one cue row"
      end
      # Saved games key rows by position: air, the two rest rows, the two tea rows
      order = rows.map { |r| r['condition'][/data\.need === '(\w+)'/, 1] }
      assert order == %w[fresh_air rest rest tea tea], "cue row order: #{order.join(', ')}"
      assert cue_fires?(rows[1], 'rest', 'mess_bench_a') && !cue_fires?(rows[2], 'rest', 'mess_bench_a'), 'rest row split'
    end

    test 'one early remark that she goes out for air, once, a while after the call' do
      row = remark_row
      assert row, 'no early remark'
      assert row['condition'] == 'globalVars.r_call_answered === true', 'remark condition'
      assert row['onceOnly'] == true && row['barkInRoomOnly'] == true && row['whenPerceivable'] == true, 'remark flags'
      assert row['delayMs'].is_a?(Integer) && row['delayMs'].between?(30_000, 150_000), 'remark delay'
      assert row['bark'].to_s.split.size.between?(3, 30), 'remark length'
      assert !row.key?('setGlobal') && !row.key?('knot'), 'remark does more than speak'
      first_trip_ms = (ingrid['needs']['fresh_air']['initial'] - 40) / (4 * 1.12) * 60_000
      assert row['delayMs'] < first_trip_ms - 60_000, 'remark comes too close to her first trip'
    end

    # One trip, one going-out line: only the cue rows speak on her leave, and none speaks on the PC's own leave event
    test 'one going-out line per trip and at most one coming-back line' do
      all = ingrid['eventMappings']
      leave_barks = all.select { |m| m['eventPattern'] == 'npc_left_post:solheim' && m.key?('bark') }
      assert leave_barks == cue_rows, 'a leave row speaks outside the cue rows'
      term = /(data\.need === '\w+'|!?data\.targetId\.includes\('\w+'\)|data\.targetId (===|!==) '\w+')/
      assert leave_barks.all? { |r| r['condition'].to_s.match?(/\A#{term}( && #{term})*\z/) },
             'a cue condition this test cannot read'
      ALL_TRIPS.each do |need, target|
        fired = leave_barks.count { |r| cue_fires?(r, need, target) }
        want = SILENT_TRIPS.include?([need, target]) ? 0 : 1
        assert fired == want, "#{need} to #{target}: #{fired} going-out lines"
      end
      # Every need she has, to any other place: one line (the PC's log stop aside)
      (ingrid['needs'].keys - ['log']).each do |need|
        assert leave_barks.count { |r| cue_fires?(r, need, 'somewhere_else') } == 1, "#{need} elsewhere: not one line"
      end
      assert all.none? { |m| m['eventPattern'] == 'workstation_owner_left:bridge_pc' && m.key?('bark') },
             'the screen leave row speaks as well'
      back = all.select { |m| m['eventPattern'] == 'workstation_owner_returned:bridge_pc' && m.key?('bark') }
      assert back.size == 1, "coming-back lines: #{back.size}"
      assert back.first['barkInRoomOnly'] == true, 'coming-back line heard off the bridge'
      assert back.first['condition'].to_s.include?('r_bridge_open === true'), 'coming-back line without an open screen'
    end

    # lockChance 0: every leave, the deck trips included, leaves the screen signed in; the idle lock closes it
    test 'the bridge PC is left open when she goes and locks itself later' do
      pc = (rooms['bridge']['objects'] || []).find { |o| o['id'] == 'bridge_pc' }
      assert pc, 'bridge_pc missing'
      assert pc['workstation'] == true && pc['owner'] == 'solheim', 'bridge_pc owner'
      assert pc['lockChance'] == 0, 'bridge_pc lockChance'
      assert !pc.key?('locksScreenOnLeave'), 'bridge_pc locksScreenOnLeave'
      assert pc['autoLockSeconds'].is_a?(Numeric) && pc['autoLockSeconds'].between?(30, 300), 'bridge_pc autoLockSeconds'
      all = ingrid['eventMappings']
      opened = all.find { |m| m['eventPattern'] == 'workstation_owner_left:bridge_pc' }
      assert opened&.dig('setGlobal', 'r_bridge_open') == true, 'open flag not set on leave'
      %w[workstation_owner_returned:bridge_pc workstation_auto_locked:bridge_pc game_loaded].each do |ev|
        assert all.any? { |m| m['eventPattern'] == ev && m.dig('setGlobal', 'r_bridge_open') == false }, "#{ev} keeps the flag"
      end
      assert all.select { |m| OPEN_SCREEN_EVENTS.include?(m['eventPattern']) }.none? { |m| m['onceOnly'] },
             'an open-screen row is once only'
    end

    # Anywhere else that gives air or rest must not be named like a thing on the deck
    test 'no source of air or rest outside the deck has deck in its id' do
      stray = KNOWN.keys.flat_map { |need| objects_meeting(need) }
                   .reject { |rid, _| rid == 'open_deck' }.map { |_, id| id.to_s }.select { |id| id.include?('deck') }.uniq
      assert stray.empty?, "deck-named sources elsewhere: #{stray.join(', ')}"
    end
  end
end
