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

    # The Door Steps: the mist its variants lay by level and mark, and the levels at which the light at the Door grows.
    THIN_MIST = { 'color' => '#9ad8a0', 'alpha' => 0.18, 'rects' => [[3, 6, 10, 3.5]] }.freeze
    THICK_MIST = { 'color' => '#9ad8a0', 'alpha' => 0.22, 'rects' => [[1, 6, 14, 5]] }.freeze
    LIGHT_BANDS = [35, 55, 80, 100].freeze
    MARK_SETS = (0..MARKS.size).flat_map { |n| MARKS.combination(n).to_a }.freeze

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
      # The cabin's first variant is the captain asleep with her lamp out (Ingrid's favour), not a Door mark.
      asleep, *marked = variants('captain_cabin')
      assert sleep_variant?(asleep), 'the captain asleep comes first in her cabin'
      assert_equal %w[gaping opening], marked.map { |v| door_mark(v['condition']) }
      marked.each do |v|
        assert v['panels'], 'the cabin variant turns panels on'
        assert v['flicker'].is_a?(Hash), 'the cabin variant flickers'
      end
      refute variants('run_deck').any?, 'the run deck is left alone'
    end

    def sleep_variant?(variant)
      variant['condition'].to_s.include?('globalVars.solheim_doing_done === true')
    end

    def door_steps_lighting
      data.dig('rooms', 'door_steps', 'lighting') || flunk('no Door Steps lighting')
    end

    # The Door Steps' own condition grammar: `globalVars.s_door_x` and `globalVars.doom_level >= N`, joined by && or ||.
    def door_holds?(condition, globals)
      condition.split('||').any? do |all|
        all.split('&&').all? do |term|
          name, level = term.strip.match(/\AglobalVars\.(\w+)(?: >= (\d+))?\z/)&.captures
          flunk('a Door Steps condition this test cannot read') unless name
          level ? globals.fetch(name) >= level.to_i : globals.fetch(name)
        end
      end
    end

    # The first variant that matches (nil when none does), as the engine picks it.
    def door_variant(lighting, marks, level)
      globals = MARKS.to_h { |m| ["s_door_#{m}", marks.include?(m)] }.merge('doom_level' => level)
      lighting['variants'].find { |v| door_holds?(v['condition'], globals) }
    end

    # What the player sees: the room's lighting with that variant's keys over it.
    def door_state(lighting, marks, level)
      lighting.except('variants').merge((door_variant(lighting, marks, level) || {}).except('condition'))
    end

    # The tint is the top mark's, as on its glow-less copy; the mist needs both the mark and the level to hold.
    def assert_door_mist(lighting)
      tints = MARKS.to_h do |mark|
        copies = lighting['variants'].select { |v| v['condition'] == "globalVars.s_door_#{mark}" && !v.key?('glow') }
        assert_equal 1, copies.size, "one glow-less copy for #{mark}"
        [mark, copies.first.values_at('ambient', 'darkAmbient')]
      end
      assert_equal MARKS.size, tints.values.uniq.size, 'each mark has its own tint'
      assert tints.values.flatten.all?, 'each mark sets both ambients'
      MARK_SETS.product((0..100).to_a).each do |marks, level|
        top = MARKS.find { |m| marks.include?(m) }
        mist = THIN_MIST if %w[gaping opening].include?(top) && level >= 55
        mist = THICK_MIST if top == 'gaping' && level >= 80
        want = (top ? tints[top] : lighting.values_at('ambient', 'darkAmbient')) + [mist || lighting['fog']]
        assert_equal want, door_state(lighting, marks, level).values_at('ambient', 'darkAmbient', 'fog'),
                     "tint and mist at #{level} with #{marks.join('+')}"
      end
    end

    # No light below 35; above it the light follows the level alone, and each band reaches further and shines more.
    def assert_door_light(lighting)
      MARK_SETS.product((0...LIGHT_BANDS.first).to_a).each do |marks, level|
        assert_empty door_state(lighting, marks, level)['glow'], "light at #{level} with #{marks.join('+')}"
      end
      reach = power = 0
      LIGHT_BANDS.each_with_index do |from, i|
        lit = door_state(lighting, [], from)['glow']
        refute_empty lit, "no light at #{from}"
        to = (LIGHT_BANDS[i + 1] || 101) - 1
        MARK_SETS.product((from..to).to_a).each do |marks, level|
          assert_equal lit, door_state(lighting, marks, level)['glow'], "light at #{level} with #{marks.join('+')}"
        end
        assert lit.any? { |g| g['y'] <= 1 }, "nothing lit at the Door itself at #{from}"
        lit.each do |g|
          next unless g['color'] # left out: the engine's default green

          red, green, blue = g['color'].delete('#').scan(/../).map(&:hex)
          assert green > red && green > blue, "a light at #{from} is not green"
        end
        row = lit.map { |g| g['y'] }.max
        total = lit.sum { |g| g['radius'] * g['intensity'] }
        assert_operator row, :>, reach, "the light at #{from} reaches no further"
        assert_operator total, :>, power, "the light at #{from} is no stronger"
        reach = row
        power = total
      end
    end

    # The variants some level and set of marks really picks.
    def reachable_variants(lighting)
      MARK_SETS.product((0..100).to_a).filter_map { |marks, level| door_variant(lighting, marks, level) }.uniq
               .map { |v| lighting['variants'].index(v) }
    end

    # Changes a copy of the rendered lighting (never the mission) and expects the check to fail on it.
    def refute_passes(check, what)
      copy = door_steps_lighting.deep_dup
      yield copy
      refute_equal door_steps_lighting, copy, "#{what}: the copy was not changed"
      assert_raises(Minitest::Assertion, "#{what} passes") { send(check, copy) }
    end

    test 'the Door Steps tint and mist follow the top mark and the level' do
      assert_door_mist(door_steps_lighting)
      reachable_variants(door_steps_lighting).each do |i|
        variant = door_steps_lighting['variants'][i]
        refute_passes(:assert_door_mist, "mist changed in variant #{i}") do |l|
          l['variants'][i]['fog'] = (variant['fog'] || THIN_MIST).deep_dup.tap { |f| f['alpha'] += 0.01 }
        end
        next unless variant['fog']

        refute_passes(:assert_door_mist, "no mist in variant #{i}") { |l| l['variants'][i].delete('fog') }
        refute_passes(:assert_door_mist, "|| in variant #{i}") { |l| l['variants'][i]['condition'] = variant['condition'].sub('&&', '||') }
      end
    end

    test 'the great Door shows no light below 35, then more at each band' do
      lighting = door_steps_lighting
      assert_equal [], lighting['glow'], "the room's own glow list"
      assert_door_light(lighting)
      lit = reachable_variants(lighting).select { |i| lighting['variants'][i]['glow'] }
      lit.each do |i|
        refute_passes(:assert_door_light, "a light missing from variant #{i}") { |l| l['variants'][i]['glow'] = l['variants'][i]['glow'].drop(1) }
        refute_passes(:assert_door_light, "no light in variant #{i}") { |l| l['variants'][i].delete('glow') }
      end
      LIGHT_BANDS.each do |from|
        i = lighting['variants'].index { |v| v['condition'] == "globalVars.doom_level >= #{from}" } || flunk("no plain #{from} variant")
        refute_passes(:assert_door_light, "band #{from} a level early") { |l| l['variants'][i]['condition'] = "globalVars.doom_level >= #{from - 1}" }
      end
      refute_passes(:assert_door_light, 'a light while the Door is shut') { |l| l['glow'] = [lighting['variants'][lit.first]['glow'].first] }
    end

    test 'variants keep to ambient, fog, panels, flicker and the Door light' do
      data['rooms'].each_key do |r|
        variants(r).each do |v|
          allowed = %w[condition ambient darkAmbient fog panels flicker glow]
          # Only the captain asleep puts a room's own lamp out.
          allowed += %w[lights emitters] if r == 'captain_cabin' && sleep_variant?(v)
          extra = v.keys - allowed
          assert_empty extra, "room #{r} variant sets other keys"
          assert r == 'door_steps' || !v.key?('glow'), "room #{r} variant sets glows"
          assert_operator Array(v['glow']).size, :<=, 32, "room #{r} variant has too many glows"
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
