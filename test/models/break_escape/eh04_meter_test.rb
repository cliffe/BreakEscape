require 'test_helper'

module BreakEscape
  # R'lyeh's threat meter, "The Door" (METER_PLAN_eh04_V3 section 7, part 1: B1, B2, B3 and the rite strings of B6):
  # thresholds hold only set_global and open_rite, each s_door_* mark is declared and the lighting marks are read by
  # room variants in gaping, opening, ajar order, no mapping or ink sends a server-only source, and the bands fit.
  # Drives the real eh04_rlyeh scenario. Failures print ids only, never mission text.
  class Eh04MeterTest < ActiveSupport::TestCase
    DIR = File.expand_path('../../../scenarios/eh04_rlyeh', __dir__)
    SCENARIO_PATH = File.join(DIR, 'scenario.json.erb')
    MARKS = %w[gaping opening ajar].freeze # the order variants must follow (first match wins)
    OUTDOOR = %w[open_deck basin square door_steps].freeze
    SERVER_ONLY = %w[ask_noticed break_in shot_noise lost_fight early_catch].freeze
    DOOR_GLOBALS = %w[s_door_shown s_door_ajar s_door_opening s_door_gaping s_door_full].freeze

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
      OUTDOOR.each { |r| assert_equal MARKS, variants(r).map { |v| door_mark(v['condition']) }, "room #{r} variants" }
      assert_equal %w[gaping opening], variants('captain_cabin').map { |v| door_mark(v['condition']) }
      variants('captain_cabin').each do |v|
        assert v['panels'], 'the cabin variant turns panels on'
        assert v['flicker'].is_a?(Hash), 'the cabin variant flickers'
      end
      refute variants('run_deck').any?, 'the run deck is left alone'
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
