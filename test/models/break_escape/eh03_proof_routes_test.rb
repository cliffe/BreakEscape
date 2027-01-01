# frozen_string_literal: true

require 'test_helper'
require_relative '../../support/break_escape/proof_routes'

module BreakEscape
  # AX1 for the ship: in every deal, every cultist can be proved from clues the player finds, with any one way in shut,
  # and with the door-log pick spent on someone else. The mission-independent part is
  # test/support/break_escape/proof_routes.rb, held to the same careful, unlucky player as eh02 (ProofRoutes::STRICT),
  # who on the ship can also use card doors and a keylogger (ProofRoutes::SHIP).
  # SA1, 28 Dec: the ship fails these today; the counts and the fix plan are in SA1_SHIP_FIX.md. Nothing is skipped.
  # Failures print seeds, closure numbers, suspect slots and route counts only.
  class Eh03ProofRoutesTest < ActiveSupport::TestCase
    MISSION = 'eh03_dead_reckoning'
    SEEDS = (1..240).freeze

    def data
      @data ||= ProofRoutes.render(MISSION)
    end

    def deals(scenario)
      SEEDS.map { |seed| TopicClues.deal(scenario, seed: seed) }
    end

    def failing(scenario)
      worlds = ProofRoutes.worlds(scenario, ProofRoutes::SHIP)
      deals(scenario).to_h { |d| [d['seed'], ProofRoutes.deal_failures(scenario, d, worlds)] }.reject { |_, v| v.empty? }
    end

    test 'every suspect id is an NPC id, so their held items are known' do
      npcs = data['rooms'].values.flat_map { |r| Array(r['npcs']).map { |n| n['id'] } }
      suspects = Array(data.dig('social', 'deduction', 'suspects'))
      assert_not_empty suspects
      assert_empty suspects - npcs, 'a suspect id is not an NPC id'
    end

    test 'the seeds cover every cultist count and every rule' do
      ks = Set.new
      matched = Set.new
      deals(data).each do |d|
        ks << d['k']
        TopicClues.solution_for(data, d).each_value { |p| matched << p if p }
      end
      range = TopicClues.config(data)['cultists']
      assert_equal (range['min']..range['max']).to_a, ks.to_a.sort, 'some cultist count is never dealt'
      profiles = data.dig('social', 'deduction', 'profiles').map { |p| p['id'] }
      assert_empty profiles - matched.to_a, 'some rule never matches a cultist in these seeds'
    end

    test 'every cultist can be proved from found clues under every closure' do
      bad = failing(data)
      lines = bad.values.flatten
      assert lines.empty?, "#{bad.size} of #{SEEDS.size} deals fail; first lines:\n#{lines.first(12).join("\n")}"
    end

    test 'every innocent can be cleared from found clues under every closure' do
      worlds = ProofRoutes.worlds(data, ProofRoutes::SHIP)
      lines = deals(data).flat_map { |d| ProofRoutes.innocent_failures(data, d, worlds, ProofRoutes::SHIP) }
      assert lines.empty?, "#{lines.size} innocents short; first lines:\n#{lines.first(12).join("\n")}"
    end

    test 'no single new clue object settles anyone alone' do
      lines = deals(data).flat_map { |d| ProofRoutes.single_object_failures(data, d) }
      assert lines.empty?, lines.first(12).join("\n")
    end

    test 'self-check: each machine with a laptop trick opens by it, and it is shut in its own closure' do
      tricks = ProofRoutes.closures(data, ProofRoutes::SHIP).select { |c| c.kind == 'laptop trick used up' }
      assert_not_empty tricks
      no_notes = JSON.parse(JSON.generate(data))
      logins = ProofRoutes.things(no_notes).map { |t| t['obj'] }.select { |o| o['lockType'] == 'login' }
      logins.each { |o| o.delete('codeFoundIn') }
      tricks.each do |c|
        assert_includes ProofRoutes.reach(no_notes, ProofRoutes::NONE, ProofRoutes::SHIP)[:open], c.id
        refute_includes ProofRoutes.reach(no_notes, c, ProofRoutes::SHIP)[:open], c.id
      end
    end

    test 'self-check: without the clue objects the proof test fails' do
      stripped = JSON.parse(JSON.generate(data))
      TopicClues.config(stripped).delete('objectTexts')
      refute_empty failing(stripped), 'the proof test passes with no clue objects, so it proves nothing'
    end

    # Made-up cases for the two opt-in routes.
    def made_up(hall_objects, npcs: [], vault: {})
      { 'startRoom' => 'hall',
        'social' => { 'deduction' => { 'suspects' => ['sus'], 'topicClues' => {} } },
        'rooms' => {
          'hall' => { 'connections' => { 'north' => 'vault' }, 'objects' => hall_objects, 'npcs' => npcs },
          'vault' => { 'connections' => { 'south' => 'hall' }, 'objects' => [] }.merge(vault)
        } }
    end

    def shut(kind, id)
      ProofRoutes::Closure.new(kind, id)
    end

    def assert_route(scenario, closures, target, key = :open)
      ship = ProofRoutes::SHIP
      assert_includes ProofRoutes.reach(scenario, ProofRoutes::NONE, ship)[key], target
      listed = ProofRoutes.closures(scenario, ship)
      closures.each do |c|
        assert_includes listed, c
        refute_includes ProofRoutes.reach(scenario, c, ship)[key], target
      end
      refute_includes ProofRoutes.reach(scenario, ProofRoutes::NONE)[key], target
    end

    CARD_DOOR = { 'locked' => true, 'lockType' => 'rfid', 'requires' => ['made_up_card'] }.freeze

    def keycard
      { 'id' => 'card_a', 'type' => 'keycard', 'takeable' => true, 'card_id' => 'made_up_card' }
    end

    def holder(id)
      { 'id' => id, 'creds' => { 'card' => { 'card_id' => 'made_up_card' } } }
    end

    def cloner
      { 'id' => 'cloner_a', 'type' => 'rfid_cloner', 'takeable' => true }
    end

    test 'self-check: a found keycard opens a card door' do
      assert_route(made_up([keycard], vault: CARD_DOOR), [shut('key card', 'card_a')], 'vault', :rooms)
      refute_includes ProofRoutes.reach(made_up([], vault: CARD_DOOR), ProofRoutes::NONE, ProofRoutes::SHIP)[:rooms],
                      'vault'
    end

    test 'self-check: a found cloner copies a helper card, never a suspect card' do
      assert_route(made_up([cloner], npcs: [holder('mate')], vault: CARD_DOOR), [shut('help', 'mate')], 'vault',
                   :rooms)
      [made_up([cloner], npcs: [holder('sus')], vault: CARD_DOOR),
       made_up([], npcs: [holder('mate')], vault: CARD_DOOR)].each do |scenario|
        refute_includes ProofRoutes.reach(scenario, ProofRoutes::NONE, ProofRoutes::SHIP)[:rooms], 'vault'
      end
    end

    def capture_room(logger: true, lead: true)
      note = { 'type' => 'notes', 'text' => 'caught: made-up-word' }
      objects = [{ 'id' => 'pc', 'type' => 'pc', 'locked' => true, 'lockType' => 'password',
                   'requires' => 'made-up-word' }]
      objects << { 'id' => 'logger', 'type' => 'keylogger', 'takeable' => true } if logger
      if lead
        objects << { 'id' => 'port', 'requiresItem' => 'keylogger',
                     'triggerOnInteract' => [{ 'type' => 'give_item', 'item' => note }] }
      end
      made_up(objects)
    end

    test 'self-check: a found keylogger and the lead open a password machine' do
      assert_route(capture_room, [shut('keylogger used up', 'pc')], 'pc')
      [capture_room(logger: false), capture_room(lead: false)].each do |scenario|
        refute_includes ProofRoutes.reach(scenario, ProofRoutes::NONE, ProofRoutes::SHIP)[:open], 'pc'
      end
    end
  end
end
