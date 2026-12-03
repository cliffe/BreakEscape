# frozen_string_literal: true

require 'test_helper'

# Ruby twin of test/js/doom-model.test.mjs: every case of test/fixtures/doom/vectors.json through
# BreakEscape::DoomModel, with no node.
module BreakEscape
  class DoomModelTest < ActiveSupport::TestCase
    FILE = JSON.parse(File.read(Engine.root.join('test/fixtures/doom/vectors.json')))

    def actual(config, state, key, res)
      case key
      when 'applied' then res[:applied]
      when 'reason' then res[:reason]
      when 'level' then DoomModel.level_of(config, state)
      when 'newlyCrossed' then res[:newly_crossed]
      when 'crossed' then state['crossed']
      when 'added' then state['added']
      when 'appliedCounts' then state['applied']
      when 'recent' then state['recent']
      when 'activeMs' then state['activeMs']
      when 'lastTickAt' then state['lastTickAt']
      when 'driftFromMs' then state['driftFromMs']
      when 'drift' then DoomModel.drift_of(config, state)
      else flunk "unknown expect key #{key}"
      end
    end

    def check(config, state, expect, res, where)
      (expect || {}).each do |k, v|
        assert_equal v, actual(config, state, k, res), where + ' ' + k
      end
    end

    FILE['cases'].each do |c|
      test "vector #{c['id']}" do
        config = c['config']
        state = DoomModel.fresh_state.merge(c['init'] || {})
        globals = (c['globals'] || {}).dup
        check(config, state, c['initExpect'], {}, "#{c['id']} init")
        c['steps'].each_with_index do |s, i|
          res = {}
          case s['do']
          when 'add' then res = DoomModel.apply_source(config, state, s['source'], s['n'])
          when 'tick' then res = DoomModel.tick(config, state, s['now'], elapsed_ms: s['elapsedMs'], globals: globals)
          when 'global' then globals[s['key']] = s['value']
          else flunk "unknown step #{s['do']}"
          end
          check(config, state, s['expect'], res, "#{c['id']} step #{i}")
        end
      end
    end

    test 'the vector file is at least the frozen size' do
      assert_equal 23, FILE['cases'].length
      checks = FILE['cases'].sum do |c|
        c['steps'].sum { |s| (s['expect'] || {}).length } + (c['initExpect'] || {}).length
      end
      assert_equal 212, checks
    end

    test 'readout formats' do
      assert_equal '25%', DoomModel.readout({ 'format' => 'percent' }, 50, 200)
      assert_equal '33%', DoomModel.readout(nil, 1, 3)
      assert_equal '7', DoomModel.readout({ 'format' => 'value' }, 7, 10)
      assert_equal '2.5 ft', DoomModel.readout({ 'format' => 'unit', 'scale' => 0.5, 'unit' => 'ft', 'decimals' => 1 }, 5, 10)
      assert_equal '2 ft', DoomModel.readout({ 'format' => 'unit', 'unit' => 'ft' }, 2, 10)
      bands = [{ 'from' => 0, 'label' => 'Calm' }, { 'from' => 40, 'label' => 'Rising' }]
      assert_equal 'Calm', DoomModel.readout({ 'format' => 'band', 'bands' => bands }, 39, 100)
      assert_equal 'Rising', DoomModel.readout({ 'format' => 'band', 'bands' => bands }, 40, 100)
    end

    test 'aria value text names the next mark, and stops at the last' do
      view = { 'label' => 'Tide', 'max' => 10, 'display' => { 'format' => 'unit', 'unit' => 'ft' },
               'thresholds' => [{ 'id' => 'a', 'at' => 3, 'label' => 'the circle stirs' },
                                { 'id' => 'b', 'at' => 8, 'label' => 'the rite' }] }
      assert_equal 'Tide: 2 ft. Next: the circle stirs at 3 ft.', DoomModel.aria_value_text(view, 2)
      assert_equal 'Tide: 3 ft. Next: the rite at 8 ft.', DoomModel.aria_value_text(view, 3)
      assert_equal 'Tide: 9 ft', DoomModel.aria_value_text(view, 9)
      assert_equal 'Tide: 2 ft. Then the circle stirs (3 ft).',
                   DoomModel.aria_value_text(view, 2, { 'cardNext' => 'Then {threshold} ({at})' })
    end
  end
end
