require 'test_helper'
require File.expand_path('../../tools/playtest/lib/capture_seed', __dir__)

# tools/playtest/new-game.rb --capture: a head-start game gets one earned capture through the
# server's own record_capture!, with its proof facts, so the tablet tile and the secret appear.
class PlaytestCaptureSeedTest < ActiveSupport::TestCase
  setup do
    mission = BreakEscape::Mission.create!(name: 'lab_physical_pentest', display_name: 'Physical pentest', published: true, difficulty_level: 1)
    @game = BreakEscape::Game.create!(mission: mission, player: break_escape_demo_users(:test_user)).reload
  end

  test 'seeding hampshire records a proven capture, the keylogger proof and her secret' do
    assert_equal({}, @game.capture_secrets_for_client)
    note = CaptureSeed.apply!(@game, 'hampshire')
    @game.reload
    assert_match(/recorded/, note)
    entry = @game.player_state['seCaptures']['hampshire']
    assert_equal 'c.hampshire', entry['address']
    assert_equal true, entry['proven']
    assert_includes @game.player_state['plantedItems'], { 'item' => 'kit_deviceA', 'on' => 'staff_pc' }
    npc = BreakEscape::Game.scenario_room_npcs(@game.scenario_data).find { |n| n['id'] == 'hampshire' }
    assert_equal npc['creds']['password'], @game.capture_secrets_for_client['hampshire']
  end

  test 'seeding twice is idempotent and an unknown target is refused' do
    CaptureSeed.apply!(@game, 'hampshire')
    assert_match(/already/, CaptureSeed.apply!(@game, 'hampshire'))
    assert_equal 1, @game.reload.player_state['plantedItems'].count { |i| i['item'] == 'kit_deviceA' }
    assert_raises(ArgumentError) { CaptureSeed.apply!(@game, 'no_such_target') }
  end
end
