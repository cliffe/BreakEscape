require 'test_helper'

module BreakEscape
  # R'lyeh's threat meter, "The Door" (METER_PLAN_eh04_V3 section 7: B1 to B7):
  # thresholds hold only set_global and open_rite, each s_door_* mark is declared and the lighting marks are read by
  # room variants in gaping, opening, ajar order, no mapping or ink sends a server-only source, and the bands fit.
  # Part 2: each mark dips, only the top mark speaks, the stamp holds fights, and the closing card stays at five lines.
  # Drives the real eh04_rlyeh scenario. Failures print ids only, never mission text.
  class Eh04MeterTest < ActiveSupport::TestCase
    DIR = File.expand_path('../../../scenarios/eh04_rlyeh', __dir__)
    SCENARIO_PATH = File.join(DIR, 'scenario.json.erb')
    MARKS = %w[gaping opening ajar].freeze # the order variants must follow (first match wins)
    OUTDOOR = %w[open_deck basin square door_steps].freeze
    SERVER_ONLY = %w[ask_noticed break_in shot_noise lost_fight early_catch].freeze
    DOOR_GLOBALS = %w[s_door_shown s_door_ajar s_door_opening s_door_gaping s_door_full].freeze

    # The Door Steps as rendered: each variant's condition and mist, then each green light's [x, y] under its level.
    THIN_MIST = { 'color' => '#9ad8a0', 'alpha' => 0.18, 'rects' => [[3, 6, 10, 3.5]] }.freeze
    DOOR_VARIANTS = [
      ['globalVars.doom_level >= 80 && globalVars.s_door_gaping', { 'color' => '#9ad8a0', 'alpha' => 0.22, 'rects' => [[1, 6, 14, 5]] }],
      ['globalVars.doom_level >= 55 && globalVars.s_door_gaping', THIN_MIST],
      ['globalVars.doom_level >= 55 && globalVars.s_door_opening', THIN_MIST],
      ['globalVars.s_door_gaping', nil],
      ['globalVars.s_door_opening', nil],
      ['globalVars.s_door_ajar', nil]
    ].freeze
    DOOR_GREEN = '#5cff9a'
    ACROSS = [1.5, 4.5, 7.5, 10.5, 13.5].freeze
    DOOR_GLOWS = {
      35 => [[7.94, 6], [5.5, 8.6], [7.94, 8.6], [10.4, 8.6]] + ACROSS.map { |x| [x, 10.8] },
      55 => ACROSS.map { |x| [x, 12.1] },
      80 => [3.5, 6.5, 9.5, 12.5].map { |x| [x, 10.2] } + ACROSS.map { |x| [x, 13.4] }
    }.freeze

    def data
      @data ||= JSON.parse(ScenarioBinding.render(File.read(SCENARIO_PATH)))
    end

    def doom
      data['doom'] || flunk('no doom block')
    end

    def npcs
      data['rooms'].values.flat_map { |room| room['npcs'] || [] }
    end

    def variants(room_id)
      (data.dig('rooms', room_id, 'lighting') || {})['variants'] || []
    end

    def door_mark(condition)
      MARKS.find { |m| condition.to_s.include?("s_door_#{m}") }
    end

    def topic_clues
      data.dig('social', 'deduction', 'topicClues') || flunk('no topicClues')
    end

    def mark_mappings(mark)
      npcs.flat_map { |n| Array(n['eventMappings']).select { |m| m['eventPattern'] == "doom_threshold:#{mark}" }.map { |m| [n['id'], m] } }
    end

    def card_lines
      entry = data.dig('music', 'events').find { |e| e['closingCard'] } || flunk('no closing card')
      entry.dig('closingCard', 'lines')
    end

    # The card's condition grammar: || over && over `globalVars.name ===|!==|>= value`. Anything else fails the test.
    def holds?(condition, globals)
      return true if condition.nil?

      condition.split('||').any? do |all|
        all.split('&&').all? do |term|
          name, op, raw = term.strip.match(/\AglobalVars\.(\w+) (===|!==|>=) ('\w+'|\d+|true|false)\z/)&.captures
          flunk('a card condition this test cannot read') unless name
          want = raw.start_with?("'") ? raw[1..-2] : JSON.parse(raw)
          have = globals.fetch(name)
          case op
          when '===' then have == want
          when '!==' then have != want
          else have >= want
          end
        end
      end
    end

    test 'the full Door global is read by the closing card' do
      reads = card_lines.select { |l| l['condition'] == 'globalVars.s_door_full === true' }
      assert_equal 1, reads.size
    end

    test 'the closing card never holds more than five lines' do
      grades = data.dig('social', 'deduction', 'accusation', 'grades').to_h { |g| [g['id'], g['max']] }
      grades['fed'] = 99 # past the altar's limit: no cap on the counts
      assert_equal %w[best fed full middle], grades.keys.sort
      grades.each do |grade, max|
        [0, 1, 2, 3].product([0, 1, 2], [0, 1, 2, 3, 4, 5], [false, true], [false, true]).each do |wronged, standing, altar, full, none|
          # the three counts are the mistakes (capped), so their sum never passes the grade's limit
          next if wronged + standing + altar > max

          g = { 'rlyeh_grade' => grade, 'r_wronged_n' => wronged, 'r_standing_n' => standing, 'r_altar_n' => altar, 's_door_full' => full, 'r_none_stopped' => none }
          shown = card_lines.count { |l| holds?(l['condition'], g) }
          assert_operator shown, :<=, 5, "grade #{grade} #{wronged}/#{standing}/#{altar} full=#{full} none=#{none}"
        end
      end
    end

    test 'each mark has its dip, delayed and unconditioned' do
      levels = MARKS.to_h do |mark|
        dips = mark_mappings(mark).map(&:last).select { |m| Array(m['actions']).any? { |a| a['type'] == 'lighting_dip' } }
        assert_equal 1, dips.size, "#{mark} has one dip mapping"
        assert_equal 600, dips.first['delayMs'], "#{mark} dip delay"
        refute dips.first.key?('condition'), "#{mark} dip has no condition"
        [mark, dips.first['actions'].find { |a| a['type'] == 'lighting_dip' }['level']]
      end
      assert levels['gaping'] < levels['opening'] && levels['opening'] < levels['ajar'], 'each mark dips deeper'
      shakes = mark_mappings('gaping').flat_map { |_, m| Array(m['actions']) }.count { |a| a['type'] == 'screen_shake' }
      assert_equal 1, shakes, 'the shake comes once, at gaping'
    end

    test 'no bark or text for a lower mark can play once a higher one is crossed' do
      { 'ajar' => 'opening', 'opening' => 'gaping' }.each do |mark, above|
        said = mark_mappings(mark).select { |_, m| m['bark'] || m['sendTimedMessage'] }
        assert said.any?, "nothing is said at #{mark}"
        said.each do |npc, m|
          assert_includes m['condition'].to_s.split('&&').map(&:strip), "!globalVars.s_door_#{above}", "#{npc} at #{mark}"
          refute m['condition'].include?('||'), "#{npc} at #{mark}"
        end
      end
      npcs.each do |n|
        Array(n['eventMappings']).select { |m| m['bark'] && m['eventPattern'].to_s.start_with?('doom_threshold:') }.each do |m|
          assert m['barkInRoomOnly'] && m['onceOnly'], "a bark on #{n['id']} is in-room and once"
        end
      end
    end

    test 'the muster stamp holds fights and no row lifts the hold after it' do
      sets = ->(list, value) { Array(list).any? { |a| a['type'] == 'set_global' && a['key'] == 'r_fight_hold' && a['value'] == value } }
      stamp = data['triggers'].find { |t| t['id'] == 't_r_muster_done' }
      assert_equal 'global_variable_changed:pq_finale', stamp['on']
      assert sets.call(stamp['actions'], true), 't_r_muster_done sets the hold'
      lifts = npcs.flat_map { |n| Array(n['eventMappings']) }.select { |m| m.dig('setGlobal', 'r_fight_hold') == false }
      lifts += data['triggers'].select { |t| sets.call(t['actions'], false) }
      assert_operator lifts.size, :>=, 4
      lifts.each do |row|
        row['condition'].to_s.split('||').each do |part|
          assert_includes part.split('&&').map(&:strip), 'globalVars.pq_finale !== true', "a lift on #{row['eventPattern'] || row['id']}"
        end
      end
    end

    test 'thresholds sit where the plan puts them and hold only set_global and open_rite' do
      by_id = doom['thresholds'].to_h { |t| [t['id'], t] }
      assert_equal({ 'ajar' => 35, 'opening' => 55, 'gaping' => 80, 'rite' => 100 }, by_id.transform_values { |t| t['at'] })
      %w[ajar opening gaping].each do |id|
        assert_equal [{ 'type' => 'set_global', 'key' => "s_door_#{id}", 'value' => true }], by_id[id]['actions'],
                     "threshold #{id} actions"
      end
      assert_equal [{ 'type' => 'set_global', 'key' => 's_door_full', 'value' => true }, { 'type' => 'open_rite' }],
                   by_id['rite']['actions']
      assert_equal doom['max'], by_id['rite']['at'], 'the rite sits at max'
      assert_equal [100, 20], [doom['max'], doom['start']]
      refute doom.key?('drift'), 'no drift'
    end

    test 'every door global and the doom globals are declared' do
      DOOR_GLOBALS.each { |g| assert_equal false, data['globalVariables'][g], "#{g} declared false" }
      assert_equal doom['start'], data['globalVariables']['doom_level'], 'doom_level declared at the start value'
      doom['thresholds'].each do |t|
        assert_equal false, data['globalVariables']["doom_threshold_#{t['id']}"], "doom_threshold_#{t['id']} declared false"
      end
      assert_equal 's_door_shown', doom['showWhen']
    end

    test 'each lighting mark is read by a variant, outdoors at every level and in the cabin from opening' do
      MARKS.each do |m|
        readers = data['rooms'].keys.select { |r| variants(r).any? { |v| door_mark(v['condition']) == m } }
        assert readers.any?, "no lighting variant reads s_door_#{m}"
      end
      (OUTDOOR - ['door_steps']).each { |r| assert_equal MARKS, variants(r).map { |v| door_mark(v['condition']) }, "room #{r} variants" }
      # The Door Steps' mist also follows doom_level, which can fall: level-and-mark pairs first, then the bare marks.
      assert_equal [[80, 'gaping'], [55, 'gaping'], [55, 'opening'], [nil, 'gaping'], [nil, 'opening'], [nil, 'ajar']],
                   variants('door_steps').map { |v| [v['condition'][/doom_level >= (\d+)/, 1]&.to_i, door_mark(v['condition'])] },
                   'room door_steps variants'
      assert_equal [true, true, true, false, false, false], variants('door_steps').map { |v| v.key?('fog') },
                   'the Door Steps mist only while the level holds'
      assert_equal %w[gaping opening], variants('captain_cabin').map { |v| door_mark(v['condition']) }
      variants('captain_cabin').each do |v|
        assert v['panels'], 'the cabin variant turns panels on'
        assert v['flicker'].is_a?(Hash), 'the cabin variant flickers'
      end
      refute variants('run_deck').any?, 'the run deck is left alone'
    end

    def door_steps_lighting
      data.dig('rooms', 'door_steps', 'lighting') || flunk('no Door Steps lighting')
    end

    # The six variants in order, condition and mist exactly: a changed operator, level, mark or mist value fails.
    def assert_door_mist(lighting)
      assert_equal DOOR_VARIANTS, lighting['variants'].map { |v| [v['condition'], v['fog']] }, 'Door Steps variants and mist'
    end

    # Every green light, by place, with the level that lights it. Order does not matter.
    def assert_door_glows(lighting)
      want = DOOR_GLOWS.flat_map do |level, places|
        places.map { |x, y| [y, x, "globalVars.doom_level >= #{level}", DOOR_GREEN] }
      end
      have = lighting['glow'].map { |g| g.values_at('y', 'x', 'condition', 'color') }
      assert_equal want.sort_by(&:to_s), have.sort_by(&:to_s), 'Door Steps green lights'
    end

    # Changes a copy of the rendered lighting (never the mission) and expects the check to fail on it.
    def refute_passes(check, what)
      copy = door_steps_lighting.deep_dup
      yield copy
      refute_equal door_steps_lighting, copy, "#{what}: the copy was not changed"
      assert_raises(Minitest::Assertion, "#{what} passes") { send(check, copy) }
    end

    test 'the Door Steps variants keep their operators and mist values' do
      assert_door_mist(door_steps_lighting)
      DOOR_VARIANTS.each_with_index do |(condition, fog), i|
        if condition.include?('&&')
          refute_passes(:assert_door_mist, "|| in variant #{i}") { |l| l['variants'][i]['condition'] = condition.sub('&&', '||') }
          refute_passes(:assert_door_mist, "another level in variant #{i}") do |l|
            l['variants'][i]['condition'] = condition.sub(/\d+/) { |n| (n.to_i - 1).to_s }
          end
        end
        if fog
          refute_passes(:assert_door_mist, "colour of mist #{i}") { |l| l['variants'][i]['fog']['color'] = '#ffffff' }
          refute_passes(:assert_door_mist, "strength of mist #{i}") { |l| l['variants'][i]['fog']['alpha'] += 0.01 }
          4.times do |side|
            refute_passes(:assert_door_mist, "rect of mist #{i}, value #{side}") { |l| l['variants'][i]['fog']['rects'][0][side] += 1 }
          end
          refute_passes(:assert_door_mist, "no mist in variant #{i}") { |l| l['variants'][i].delete('fog') }
        else
          refute_passes(:assert_door_mist, "mist added to variant #{i}") { |l| l['variants'][i]['fog'] = DOOR_VARIANTS[0][1].deep_dup }
        end
      end
    end

    test 'every green light on the Door Steps comes on at its own level' do
      assert_door_glows(door_steps_lighting)
      assert_equal 23, door_steps_lighting['glow'].size, 'the number of green lights'
      door_steps_lighting['glow'].each_with_index do |glow, i|
        condition = glow['condition']
        refute_passes(:assert_door_glows, "another level on light #{i}") do |l|
          l['glow'][i]['condition'] = condition.sub(/\d+/) { |n| (n.to_i + 1).to_s }
        end
        refute_passes(:assert_door_glows, "another operator on light #{i}") { |l| l['glow'][i]['condition'] = condition.sub('>=', '===') }
        refute_passes(:assert_door_glows, "no condition on light #{i}") { |l| l['glow'][i].delete('condition') }
        refute_passes(:assert_door_glows, "light #{i} moved") { |l| l['glow'][i]['y'] += 1 }
        refute_passes(:assert_door_glows, "light #{i} missing") { |l| l['glow'].delete_at(i) }
      end
      refute_passes(:assert_door_glows, 'an extra light') { |l| l['glow'] << l['glow'].first.dup }
    end

    test 'variants keep to ambient, fog, panels and flicker' do
      data['rooms'].each_key do |r|
        variants(r).each do |v|
          extra = v.keys - %w[condition ambient darkAmbient fog panels flicker]
          assert_empty extra, "room #{r} variant sets other keys"
        end
      end
    end

    test 'the costs are server-run and no event mapping or ink sends a server-only source' do
      assert_equal 'ask_noticed', topic_clues.dig('askCost', 'doomSource')
      assert_equal 'break_in', topic_clues.dig('breakInCost', 'doomSource')
      assert_equal 'early_catch', topic_clues.dig('earlyCatch', 'doomSource')
      assert_equal 3, topic_clues.dig('askCap', 'perSpeaker')
      refute topic_clues.key?('contacts'), 'no contacts'
      assert_equal 'shot_noise', data.dig('social', 'deduction', 'shot', 'noiseSource')
      on_lost = data.dig('social', 'deduction', 'accusation', 'onLost')
      assert_equal [{ 'type' => 'doom_add', 'source' => 'lost_fight' }], on_lost
      assert_equal 'seen_fight', doom.dig('witness', 'source')
      npcs.each do |n|
        (n['eventMappings'] || []).each do |m|
          SERVER_ONLY.each { |s| refute m.to_json.include?(%("#{s}")), "a mapping on #{n['id']} names #{s}" }
        end
      end
      Dir[File.join(DIR, 'ink', '*.ink')].each do |path|
        src = File.read(path)
        SERVER_ONLY.each { |s| refute src.match?(/#\s*doom\w*:\s*#{s}\b/), "#{File.basename(path)} sends #{s}" }
      end
    end

    test 'source repeats cover every charge' do
      src = doom['sources']
      suspects = data.dig('social', 'deduction', 'suspects').size
      assert_operator src.dig('ask_noticed', 'repeat'), :>=, suspects * topic_clues.dig('askCap', 'perSpeaker')
      assert_operator src.dig('break_in', 'repeat'), :>=, topic_clues['breakIns'].size
      assert_operator src.dig('shot_noise', 'repeat'), :>=, data.dig('social', 'deduction', 'shot', 'rounds')
    end

    test 'bands fit the readout and player words about the meter carry no numbers' do
      bands = doom.dig('display', 'bands')
      assert_equal [0, 35, 55, 80, 100], bands.map { |b| b['from'] }
      bands.each { |b| assert_operator b['label'].length, :<=, 8, 'a band label is too long' }
      assert_equal %w[below early go noCauses start tide title why].sort, doom['riteStrings'].keys.sort
      texts = doom['strings'].values + doom['riteStrings'].values + doom['thresholds'].map { |t| t['toast'] } +
              doom['sources'].values.map { |s| s['reason'] } + [doom.dig('witness', 'line')]
      texts.compact.each { |t| refute t.match?(/\d/), 'a meter line prints a number' }
    end
  end
end
