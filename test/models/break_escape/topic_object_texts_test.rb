# frozen_string_literal: true

require 'test_helper'
require 'minitest/mock'
require_relative '../../lib/break_escape/topic_clues_test'

# topicClues.objectTexts (ENGINE_SPLIT.md, builder 1D): an object in the world shows a dealt clue. The deal writes the
# text for the cell's dealt clue; looking at the object earns the cell (origin found, with its place) once the room is
# reached; the page gets nothing before the look beyond what roleSets.texts ships (the object's own text field).
# Unsaved games, save! stubbed: no database rows.
module BreakEscape
  class TopicObjectTextsTest < ActiveSupport::TestCase
    OT = TopicObjectTexts
    LOCATIONS = %w[key_place loc_a loc_b loc_c loc_d loc_e].freeze
    CELL = 'tc_s2_location_0'

    def base
      d = TopicCluesTest.new('ot').data
      d['rooms'] = {
        'hall' => { 'type' => 'room_office', 'objects' => [] },
        'cloakroom' => { 'type' => 'room_office', 'objects' => [
          { 'id' => 'rail_coat', 'type' => 'notes', 'name' => 'Coat on a rail', 'text' => 'A coat hangs on the rail.' }
        ] }
      }
      d['startRoom'] = 'hall'
      d['social']['intelFacts'][CELL]['deduction']['routes'] = []
      d['social']['deduction']['topicClues']['objectTexts'] = {
        'rail_coat' => { 'cell' => CELL, 'place' => 'The coat rail',
                         'texts' => LOCATIONS.to_h { |c| [c, "Mud on the hem: #{c.tr('_', ' ')} mud."] } }
      }
      d
    end

    def game(data = base, seed: 7, room: 'hall')
      g = Game.new(scenario_data: data, player_state: { 'currentRoom' => room })
      assert g.deal_topic_clues!(seed: seed), 'dealt'
      g
    end

    def coat(game)
      DeductionRoutes.find_object(game.scenario_data, 'rail_coat')
    end

    test 'every clue of the topic is shown with its own text, over 300 seeds' do
      seen = Hash.new(0)
      (1..300).each do |seed|
        g = game(base, seed: seed)
        clue = g.scenario_data.dig('social', 'deduction', 'topicClues', 'dealt', 'tiles', 's2', 'location', 0)
        assert_equal "Mud on the hem: #{clue.tr('_', ' ')} mud.", coat(g)['text'], "seed #{seed}"
        seen[clue] += 1
      end
      dealt_kinds = seen.keys
      assert_operator dealt_kinds.size, :>=, 5, "most location clues come up: #{seen}"
      assert_includes dealt_kinds, 'key_place'
    end

    test 'the deal wires the look once, and a re-deal rewrites only the text' do
      g = game
      g.deal_topic_clues!(seed: 8)
      obj = coat(g)
      assert_equal [{ 'type' => 'grant_fact', 'fact' => CELL }], obj['triggerOnInteract']
      assert_equal [CELL], obj['routeFacts']
      routes = g.scenario_data.dig('social', 'intelFacts', CELL, 'deduction', 'routes')
      assert_equal [{ 'via' => 'object', 'id' => 'rail_coat', 'place' => 'The coat rail' }], routes
    end

    test 'earned only on looking, and only once the room is reached' do
      g = game
      refute_includes g.deduction_earned_cells, CELL, 'not held at the start'
      g.stub(:save!, true) do
        away = g.claim_deduction_fact!('via' => 'object', 'id' => 'rail_coat', 'n' => 0)
        refute away[:body][:granted], 'the room is not reached: refused'
        refute_includes g.deduction_earned_cells, CELL

        g.player_state['currentRoom'] = 'cloakroom'
        wrong = g.claim_deduction_fact!('via' => 'object', 'id' => 'other', 'n' => 0)
        refute wrong[:body][:granted], 'another object earns nothing'

        look = g.claim_deduction_fact!('via' => 'object', 'id' => 'rail_coat', 'n' => 0)
        assert look[:body][:granted]
        assert_equal [CELL], look[:body][:facts].keys
      end
      assert_includes g.deduction_earned_cells, CELL
      assert_equal({ 'how' => 'found', 'place' => 'The coat rail' }, g.deduction_origin(CELL))
    end

    test 'what the page receives before the look: the author words in the field, nothing of the deal' do
      g = game(base, room: 'cloakroom')
      clue = g.scenario_data.dig('social', 'deduction', 'topicClues', 'dealt', 'tiles', 's2', 'location', 0)
      room = g.filtered_room_data('cloakroom')
      obj = room['objects'].find { |o| o['id'] == 'rail_coat' }
      json = JSON.generate(room)
      # Joined review major 1: out of sight and unearned, the field keeps the author's words; the claim sends the dealt ones.
      assert_equal 'A coat hangs on the rail.', obj['text']
      refute_includes json, "Mud on the hem: #{clue.tr('_', ' ')} mud.", 'the dealt words never ship before the look'
      assert obj['routeObject'], 'the bare route marker'
      assert_equal true, obj['clueText'], 'the clue mark the page gates lock-first and read-after on (review R2, major 2)'
      assert_equal [{ 'type' => 'grant_fact', 'route' => 0 }], obj['triggerOnInteract']
      refute_includes json, CELL, 'the cell id never ships'
      refute_includes json, 'tc_s2', 'nor any cell of the suspect'
      LOCATIONS.each { |c| refute_includes json, c, 'no clue id ships' }
      (LOCATIONS - [clue]).each { |c| refute_includes json, c.tr('_', ' '), 'no other text ships' }
      %w[objectTexts routeFacts texts].each { |k| refute_includes json, "\"#{k}\"" }
      boot = JSON.generate(g.filtered_scenario_for_bootstrap)
      refute_includes boot, 'objectTexts'
      refute_includes boot, 'Mud on the hem', 'the bootstrap carries no room objects'
    end

    test 'a bad entry falls back to not dealt with nothing written' do
      data = base
      data['social']['deduction']['topicClues']['objectTexts']['rail_coat']['texts'].delete('loc_c')
      data['social']['deduction']['topicClues']['objectTexts']['rail_coat']['texts'].delete('key_place')
      %w[loc_a loc_b loc_d loc_e].each { |c| data['social']['deduction']['topicClues']['objectTexts']['rail_coat']['texts'].delete(c) }
      g = Game.new(scenario_data: data, player_state: {})
      assert_nil g.deal_topic_clues!(seed: 7)
      assert_equal 'A coat hangs on the rail.', coat(g)['text']
      assert_nil coat(g)['triggerOnInteract']
    end

    test 'validator rules TO1 to TO6' do
      assert_empty OT.static_issues(base)
      d = base
      e = d['social']['deduction']['topicClues']['objectTexts']['rail_coat']
      e['texts'].delete('loc_e')
      e['texts']['int_a'] = 'Mud.'
      e['texts']['loc_a'] = 'Mud on the hem: a very much longer text than any of the others by far, plainly.'
      e['texts']['loc_b'] = 'Mud on the hem, s3 was here'
      issues = OT.static_issues(d).join("\n")
      assert_match(/TO4 .*no text for loc_e/, issues)
      assert_match(/TO4 .*outside location: int_a/, issues)
      assert_match(/TO5 .*differ in form/, issues)
      assert_match(/TO5 .*differ in length/, issues)
      assert_match(/TO6 .*names a suspect \(s3\)/, issues)

      d = base
      d['social']['deduction']['topicClues']['objectTexts'] = {
        'loc_a_box' => { 'cell' => 'tc_s9_location_0', 'texts' => {} },
        'rail_coat' => { 'cell' => 'tc_s2_location_4', 'texts' => {}, 'colour' => 1 }
      }
      issues = OT.static_issues(d).join("\n")
      assert_match(/TO2 .*s9, who is not a suspect/, issues)
      assert_match(/TO2 .*index 4 is past tiles.location/, issues)
      assert_match(/TO3 .*loc_a_box.* names no object/, issues)
      assert_match(/TO1 .*unknown keys: colour/, issues)

      d = base
      DeductionRoutes.find_object(d, 'rail_coat')['name'] = 'Coat from Place b'
      assert_match(/TO6 .*name names a clue of the topic \(Place b\)/, OT.static_issues(d).join("\n"))
    end

    test 'TO7: an object a tap cannot open or that keeps the tap for itself' do
      to7 = lambda do |extra|
        d = base
        d['rooms']['cloakroom']['objects'][0].merge!(extra)
        OT.static_issues(d).grep(/TO7/)
      end
      [{ 'locked' => true, 'lockType' => 'flag' }, { 'lockType' => 'login' }, { 'panelPorts' => [] }].each do |extra|
        assert_match(/put the objectTexts on a note/, to7.call(extra).join, extra.to_s)
      end
      [{ 'locked' => true }, { 'locked' => true, 'lockType' => 'pin' }, { 'lockType' => 'flag' }].each do |extra|
        assert_empty to7.call(extra), extra.to_s
      end
      # Review R2, minor 4: the clue's tap returns before the container screen, so the contents would never open
      boxed = to7.call('contents' => [{ 'type' => 'notes', 'name' => 'Slip' }]).join
      assert_match(/TO7 .*has contents, which a tap on a clue object never opens: put the objectTexts on a note inside/, boxed)
      # Review R3, minor 2: an empty list sends unlockTarget down its container branch too, past the same-tap grant
      assert_match(/TO7 .*has contents/, to7.call('contents' => []).join, 'contents: [] is refused')
    end

    test 'validator output names no dealt content (it never sees a deal)' do
      g = game
      issues = OT.static_issues(g.scenario_data)
      assert_empty issues
    end
  end
end
