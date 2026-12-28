# frozen_string_literal: true

require 'test_helper'

# EH1 opening lesson, DL32 redesign (tmp/handover/eh/release/OPENING_LESSON_BUILD.md): earning a lodge cell runs the
# case's onEarn.<cell>, which writes lodge_lesson_who (the member's display name) and lodge_lesson_what (the casebook
# column) together, on the server, once per cell. Both keys are server-owned; the client keeps lodge_lesson_waiting.
module BreakEscape
  class LodgeLessonOnEarnTest < ActiveSupport::TestCase
    PATH = Engine.root.join('scenarios/eh_lodge/scenario.json.erb')
    SLOTS = { 'location_0' => 'Where', 'interests_0' => 'Online', 'belongings_1' => 'Bag' }.freeze
    MEMBERS = %w[quayle menon oduya wrona hargreaves].freeze

    def build
      data = JSON.parse(ScenarioBinding.render(File.read(PATH)))
      game = create_access_game(mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user),
                                scenario: data, player_state: { 'currentRoom' => 'lodge_library' })
      [game, data]
    end

    def display_name(data, member)
      npc = data['rooms'].values.flat_map { |r| r['npcs'] || [] }.find { |n| n['id'] == "ded_l_#{member}" }
      npc['displayName']
    end

    def globals(game)
      game.player_state['globalVariables']
    end

    test 'every lodge cell writes who and what from that same cell' do
      game, data = build
      MEMBERS.product(SLOTS.keys).each do |member, slot|
        cell = "tc_ded_l_#{member}_#{slot}"
        assert_equal [cell], game.earn_cells!([cell]), cell
        assert_equal display_name(data, member), globals(game)['lodge_lesson_who'], "#{cell} who"
        assert_equal SLOTS[slot], globals(game)['lodge_lesson_what'], "#{cell} what"
      end
    end

    test 'a location clue opens no mailbox' do
      game, = build
      game.earn_cells!(%w[tc_ded_l_menon_location_0 tc_ded_l_oduya_location_0])
      assert_not_equal true, globals(game)['acct_lodge_menon']
      assert_not_equal true, globals(game)['acct_lodge_oduya']
      assert_equal 'Where', globals(game)['lodge_lesson_what']
    end

    test 'a cell runs its onEarn once: earning it again writes nothing' do
      game, = build
      game.earn_cells!(['tc_ded_l_quayle_belongings_1'])
      game.earn_cells!(['tc_ded_l_wrona_interests_0'])
      game.earn_cells!(['tc_ded_l_quayle_belongings_1'])
      assert_equal 'Online', globals(game)['lodge_lesson_what']
    end

    test 'who and what are server-owned; waiting, n, on and off stay client-writable' do
      game, = build
      owned = game.client_unwritable_global_names
      assert_includes owned, 'lodge_lesson_who'
      assert_includes owned, 'lodge_lesson_what'
      %w[lodge_lesson_waiting lodge_lesson_n lodge_lesson_on lodge_lesson_off lodge_lesson_quiet].each do |g|
        assert_not_includes owned, g
      end
    end

    test 'no onEarn list sets the waiting flag (the ink clears it; a server write would block the client)' do
      _, data = build
      keys = data.dig('social', 'deduction', 'onEarn').values.flatten.map { |a| a['key'] }
      assert_not_includes keys, 'lodge_lesson_waiting'
      assert_equal(15, data.dig('social', 'deduction', 'onEarn').values.count { |l| l.any? { |a| a['key'].start_with?('lodge_lesson_') } })
    end
  end
end
