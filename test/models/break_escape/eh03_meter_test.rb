require 'test_helper'

module BreakEscape
  # The ship's threat meter, "Off Course" (METER_PLAN_eh03_V3 section 7): thresholds hold only the allowed actions, each
  # s_sea_* mark is declared and read by a room lighting variant, variants run lost, fog, haze, no mapping or ink sends a
  # server-only source, and the quay close starts the evening. Drives the real eh03_dead_reckoning scenario. Failures
  # print ids only, never mission text.
  class Eh03MeterTest < ActiveSupport::TestCase
    DIR = File.expand_path('../../../scenarios/eh03_dead_reckoning', __dir__)
    SCENARIO_PATH = File.join(DIR, 'scenario.json.erb')
    MARKS = %w[lost fog haze].freeze # the order variants must follow (first match wins)
    SEA_ROOMS = %w[open_deck bridge mess crew_corridor cabin_dev cabin_joan cabin_conor cabin_luis cabin_beatrix].freeze
    SERVER_ONLY = %w[ask_noticed break_in shot_noise lost_fight early_catch].freeze

    def data
      @data ||= JSON.parse(ScenarioBinding.render(File.read(SCENARIO_PATH)))
    end

    def doom
      data['doom'] || flunk('no doom block')
    end

    def npcs
      data['rooms'].values.flat_map { |room| room['npcs'] || [] }
    end

    def npc(id)
      npcs.find { |n| n['id'] == id } || flunk("no npc #{id}")
    end

    def variants(room_id)
      (data.dig('rooms', room_id, 'lighting') || {})['variants'] || []
    end

    def sea_mark(condition)
      MARKS.find { |m| condition.to_s.include?("s_sea_#{m}") }
    end

    def stern_lamp?(variant)
      variant['condition'].to_s.include?('s_fav_luis_done')
    end

    test 'thresholds sit where the plan puts them and hold only the allowed actions' do
      by_id = doom['thresholds'].to_h { |t| [t['id'], t] }
      assert_equal({ 'haze' => 35, 'fog' => 55, 'lost' => 80, 'rite' => 100 }, by_id.transform_values { |t| t['at'] })
      %w[haze fog lost].each do |id|
        actions = by_id[id]['actions']
        assert_equal %w[set_global lighting_dip], actions.map { |a| a['type'] }, "threshold #{id} actions"
        assert_equal ["s_sea_#{id}", true], [actions[0]['key'], actions[0]['value']], "threshold #{id} sets its own mark"
      end
      assert_equal [{ 'type' => 'open_rite' }], by_id['rite']['actions']
      assert_equal doom['max'], by_id['rite']['at'], 'the rite sits at max'
    end

    test 'each sea mark is declared false and read by a lighting variant' do
      MARKS.each do |m|
        assert_equal false, data['globalVariables']["s_sea_#{m}"], "s_sea_#{m} declared false"
        readers = data['rooms'].keys.select { |r| variants(r).any? { |v| sea_mark(v['condition']) == m } }
        assert readers.any?, "no lighting variant reads s_sea_#{m}"
      end
    end

    test 'sea variants run lost, fog, haze in every room that has them' do
      SEA_ROOMS.each do |r|
        marks = variants(r).reject { |v| stern_lamp?(v) }.map { |v| sea_mark(v['condition']) }.compact
        assert marks.any?, "room #{r} has no sea variant"
        assert_equal marks.sort_by { |m| MARKS.index(m) }, marks, "room #{r} variant order"
        assert_equal marks.uniq, marks, "room #{r} repeats a mark"
      end
    end

    # A favour puts the stern lamp out. First match wins, so its variants come before the plain sea ones, and there is one
    # for each sea mark and one for a calm sea, each with the same fog as the deck has with the lamp lit.
    test 'the open deck with the stern lamp out keeps the sea order and the same fog' do
      with_lamp = data['rooms'].keys.select { |r| variants(r).any? { |v| stern_lamp?(v) } }
      assert_equal %w[open_deck], with_lamp, 'rooms with a stern lamp variant'
      out, plain = variants('open_deck').partition { |v| stern_lamp?(v) }
      assert_equal out, variants('open_deck').first(out.size), 'the stern lamp variants come first'
      assert_equal MARKS + [nil], out.map { |v| sea_mark(v['condition']) }, 'one per sea mark, then the calm sea'
      base = data.dig('rooms', 'open_deck', 'lighting')
      fogs = plain.to_h { |v| [sea_mark(v['condition']), v['fog']] }.merge(nil => base['fog'])
      out.each do |v|
        assert_equal fogs[sea_mark(v['condition'])], v['fog'], "fog with the lamp out, sea #{sea_mark(v['condition'])}"
        assert_equal 1, (base['lights'] - v['lights']).size, 'one lamp is out'
        assert_empty v['lights'] - base['lights'], 'no lamp is added'
      end
    end

    # The foredeck's lamps go out in steps in the ending, so it changes lights too: only as part of that sequence
    # (s_fore_dark), and there lamps may be dropped. The bridge keeps every light. The open deck's are the stern lamp's.
    test 'variants leave atmosphere alone, and only the bridge and the foredeck change lights' do
      data['rooms'].each do |r, room|
        variants(r).each do |v|
          refute v.key?('atmosphere'), "room #{r} variant sets atmosphere"
          refute v.key?('emitters'), "room #{r} variant sets emitters"
          next if !v.key?('lights') || stern_lamp?(v)

          assert_includes %w[bridge foredeck], r, "room #{r} variant sets lights"
          if r == 'foredeck'
            assert_includes v['condition'].to_s, 's_fore_dark', 'foredeck lights change outside the ending'
          else
            assert_equal room['lighting']['lights'].size, v['lights'].size, 'bridge variant keeps every light'
          end
        end
      end
    end

    test 'no event mapping or ink sends a server-only source' do
      mappings = npcs.flat_map { |n| (n['eventMappings'] || []).map { |m| [n['id'], m] } }
      mappings.each do |id, m|
        SERVER_ONLY.each { |s| refute m.to_json.include?(%("#{s}")), "a mapping on #{id} names #{s}" }
      end
      Dir[File.join(DIR, 'ink', '*.ink')].each do |path|
        src = File.read(path)
        SERVER_ONLY.each { |s| refute src.match?(/#\s*doom\w*:\s*#{s}\b/), "#{File.basename(path)} sends #{s}" }
      end
    end

    # The row was the handler's last only because it was the newest when this test was written; later rows are appended
    # after it (CS19A). Position does not reach saved games (each game keeps the scenario it was created with;
    # tools/check_mapping_index_drift.rb watches for shifted rows). The other quay-close row is the conditional water text.
    test 'the quay close starts the evening, one unconditional row on the handler' do
      assert_equal 's_evening_started', doom['showWhen']
      assert_equal false, data['globalVariables']['s_evening_started']
      rows = npc('handler')['eventMappings'].select do |m|
        m['eventPattern'] == 'conversation_closed:handler_quay' && m['setGlobal']&.key?('s_evening_started')
      end
      assert_equal 1, rows.size, 'handler rows that start the evening on the quay close'
      last = rows.first
      assert last['onceOnly'], 'the start mapping is once only'
      assert_nil last['condition'], 'the start mapping fires on any close, the X included'
      assert_equal({ 's_evening_started' => true }, last['setGlobal'])
    end

    test 'the handler announces the bar and each mark once, with the klaxon at lost' do
      maps = npc('handler')['eventMappings']
      shown = maps.select { |m| m['eventPattern'] == 'doom_shown' }
      assert_equal 3, shown.size, 'first-appearance texts'
      assert shown.all? { |m| m['onceOnly'] && m['sendTimedMessage'] }, 'first-appearance texts are once-only texts'
      %w[haze fog lost].each do |id|
        rows = maps.select { |m| m['eventPattern'] == "doom_threshold:#{id}" }
        assert_equal 1, rows.size, "handler rows for #{id}"
        assert rows.first['onceOnly'] && rows.first['sendTimedMessage'], "handler text for #{id}"
      end
      sound = maps.find { |m| m['eventPattern'] == 'doom_threshold:lost' }['actions'].find { |a| a['type'] == 'play_sound' }
      assert_equal 'klaxon', sound['sound']
      assert_equal %w[bridge captain_cabin radio_room mess].sort, sound['inRooms'].sort
    end

    test 'Kit remarks on the haze only in the mess' do
      # Found by its event, not its place: later rows are appended after it.
      rows = npc('kit')['eventMappings'].select { |m| m['eventPattern'].to_s.start_with?('doom_') }
      assert_equal %w[doom_threshold:haze], rows.map { |m| m['eventPattern'] }, "Kit's meter rows"
      row = rows.first
      assert row['bark'].present?, 'the row says nothing'
      assert row['barkInRoomOnly'], 'the bark is dropped outside the mess'
      assert row['onceOnly'], 'the bark comes once'
    end

    test 'player words about the meter carry no numbers' do
      texts = doom['strings'].values + doom['riteStrings'].values + doom['thresholds'].map { |t| t['toast'] } +
              npc('handler')['eventMappings'].select { |m| m['eventPattern'].to_s.start_with?('doom_') }
                                               .map { |m| m.dig('sendTimedMessage', 'message') }
      texts.compact.each { |t| refute t.match?(/\d/), 'a meter line prints a number' }
    end
  end
end
