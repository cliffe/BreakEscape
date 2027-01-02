require 'test_helper'
require 'minitest/mock'
require_relative '../../support/room_preview_scenario'

module BreakEscape
  # Room preload slice S1 (ROOM_PRELOAD_PLAN 3.1, R3 M1 and m6): Game#previewable_room? is a pure
  # walk over preview edges, and false unless the scenario opted in.
  class GamePreviewRoomTest < ActiveSupport::TestCase
    def build(scenario, unlocked)
      create_access_game(
        mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user),
        scenario: scenario, player_state: { 'currentRoom' => scenario['startRoom'], 'unlockedRooms' => unlocked }
      )
    end

    def chain(unlocked = %w[office], opt_in: true)
      build(RoomPreviewScenario.chain(opt_in: opt_in), unlocked)
    end

    test 'two lockless hops from the start room are previewable, and the start room itself' do
      game = chain
      %w[office corridor annexe far].each { |id| assert game.previewable_room?(id), id }
    end

    test 'the walk stops at a locked room and at everything behind it' do
      game = chain
      refute game.previewable_room?('store')
      refute game.previewable_room?('beyond')
    end

    test 'a locked room that has been unlocked is open: it and the room behind it become previewable' do
      game = chain(%w[office corridor store])
      assert game.previewable_room?('store')
      assert game.previewable_room?('beyond')
    end

    test 'a secondStep room is never previewable, even next to a reached room' do
      game = chain(%w[office corridor])
      refute game.previewable_room?('stepper')
    end

    test 'an unknown or blank id is false' do
      game = chain
      refute game.previewable_room?('nowhere')
      refute game.previewable_room?(nil)
      refute game.previewable_room?('')
    end

    test 'a room seeded by --unlock (reached, not adjacent to anything reached) is previewable' do
      game = chain(%w[office far])
      assert game.previewable_room?('far')
      assert game.previewable_room?('annexe')
    end

    test 'default off: a scenario without roomPreload has no previewable rooms, override or not' do
      game = chain(opt_in: false)
      %w[office corridor annexe far].each do |id|
        refute game.previewable_room?(id), id
      end
      assert game.previewable_room?('corridor', override: true), 'the non-production ?preload=1 override opens the gate'
      refute chain(opt_in: false).previewable_room?('corridor', override: false)
    end

    test 'the override is ignored in production' do
      game = chain(opt_in: false)
      Rails.stub(:env, ActiveSupport::StringInquirer.new('production')) do
        refute game.previewable_room?('corridor', override: true)
      end
    end

    test 'roomPreload must be exactly true' do
      scenario = RoomPreviewScenario.chain(opt_in: false).merge('roomPreload' => 'true')
      refute build(scenario, %w[office]).previewable_room?('corridor')
    end

    test 'lodge: a gate declared only on the foyer door blocks the edge from both sides' do
      game = build(RoomPreviewScenario.lodge, %w[quay porch])
      assert game.previewable_room?('porch'), 'reached rooms are previewable'
      refute game.previewable_room?('foyer'), 'the gate sits on the foyer side only; porch -> foyer is still gated'
      refute game.previewable_room?('hall'), 'the hall is only reachable through the gated foyer'
      refute game.previewable_room?('lodge_office'), 'the locked office is not crossed'

      from_foyer = build(RoomPreviewScenario.lodge, %w[quay foyer])
      refute from_foyer.previewable_room?('porch'), 'the gate on the foyer door secures the porch'
      assert from_foyer.previewable_room?('hall')
    end

    test 'a gate on the target room side alone blocks the preview edge' do
      scenario = RoomPreviewScenario.lodge
      game = build(scenario, %w[quay porch])
      assert game.preview_edge?('foyer', 'hall'), 'an ungated edge in the same scenario stays open'
      refute game.preview_edge?('porch', 'foyer'), 'gate declared on the target (foyer) door'
      refute game.preview_edge?('foyer', 'porch'), 'gate declared on the from-room door'
    end

    test 'a gate on a door of the far side does not block a walk that never crosses it' do
      game = build(RoomPreviewScenario.lodge, %w[quay hall])
      assert game.previewable_room?('foyer')
      refute game.previewable_room?('porch'), 'foyer -> porch is gated, so a reached hall does not preview it'
    end

    test 'previewable_room? writes nothing' do
      game = chain
      before = [game.player_state.deep_dup, game.updated_at]
      game.previewable_room?('annexe')
      assert_equal before, [game.reload.player_state, game.updated_at]
    end

    def outdoor(unlocked = %w[quay], opt_in: true)
      scenario = RoomPreviewScenario.outdoor(opt_in: opt_in)
      yield scenario['rooms'] if block_given?
      build(scenario, unlocked)
    end

    test 'outdoor doorway: an unlocked outdoor room next to a reached outdoor room' do
      game = outdoor
      assert game.outdoor_doorway_previewable?('slip')
      assert game.outdoor_doorway_previewable?('yard')
      refute game.previewable_room?('slip'), 'the roomPreload walk is unchanged'
    end

    test 'outdoor doorway: off without the setting, or when it is not exactly true' do
      refute outdoor(opt_in: false).outdoor_doorway_previewable?('slip')
      scenario = RoomPreviewScenario.outdoor.merge('outdoorLoadAhead' => 'true')
      refute build(scenario, %w[quay]).outdoor_doorway_previewable?('slip')
    end

    test 'outdoor doorway: indoor, unknown, locked and two-doorways-away rooms are refused' do
      game = outdoor
      %w[store shed stairs nowhere].each { |id| refute game.outdoor_doorway_previewable?(id), id }
      refute game.outdoor_doorway_previewable?(nil)
      refute game.outdoor_doorway_previewable?('')
    end

    test 'outdoor doorway: an outdoor room entered from indoors is not asked for' do
      scenario = RoomPreviewScenario.outdoor.merge('startRoom' => 'store')
      game = build(scenario, %w[store])
      refute game.outdoor_doorway_previewable?('slip'), 'the only reached neighbour is indoors'
    end

    test 'outdoor doorway: empty or unknown open sides do not count, on either room' do
      refute outdoor { |r| r['slip']['outdoor']['openSides'] = [] }.outdoor_doorway_previewable?('slip')
      refute outdoor { |r| r['slip']['outdoor']['openSides'] = ['up'] }.outdoor_doorway_previewable?('slip')
      refute outdoor { |r| r['quay']['outdoor']['openSides'] = [] }.outdoor_doorway_previewable?('slip')
    end

    test 'outdoor doorway: a gate on either room of the edge blocks it' do
      near = outdoor { |r| r['quay']['doors'] = [{ 'connectedRoom' => 'slip', 'gate' => { 'openFor' => [] } }] }
      refute near.outdoor_doorway_previewable?('slip')
      far = outdoor { |r| r['slip']['doors'] = [{ 'connectedRoom' => 'quay', 'gate' => { 'openFor' => [] } }] }
      refute far.outdoor_doorway_previewable?('slip')
    end

    test 'outdoor doorway: a disabled or conditional gate still blocks it' do
      [{ 'enabled' => false }, { 'activeIf' => 'some_flag' }].each do |extra|
        gate = { 'openFor' => [] }.merge(extra)
        game = outdoor { |r| r['quay']['doors'] = [{ 'connectedRoom' => 'slip', 'gate' => gate }] }
        refute game.outdoor_doorway_previewable?('slip'), extra.keys.first
      end
    end

    test 'outdoor doorway: a route room counts as the near side, but opens no locked target' do
      scenario = RoomPreviewScenario.outdoor
      game = build(scenario, %w[quay])
      refute game.outdoor_doorway_previewable?('stairs')
      game.player_state['npcRouteRooms'] = %w[slip]
      assert game.outdoor_doorway_previewable?('stairs')
      game.player_state['npcRouteRooms'] = %w[shed]
      refute game.outdoor_doorway_previewable?('shed'), 'locked and only a route room'
    end

    test 'outdoor doorway: secondStep is refused, npcUnlockRequires and access until unlocked' do
      refute outdoor { |r| r['slip']['secondStep'] = { 'kind' => 'code' } }.outdoor_doorway_previewable?('slip')
      refute outdoor(%w[quay slip]) { |r| r['slip']['secondStep'] = { 'kind' => 'code' } }
        .outdoor_doorway_previewable?('slip')
      { 'npcUnlockRequires' => { 'task' => 't' }, 'access' => [] }.each do |key, value|
        refute outdoor { |r| r['slip'][key] = value }.outdoor_doorway_previewable?('slip'), key
        assert outdoor(%w[quay slip]) { |r| r['slip'][key] = value }.outdoor_doorway_previewable?('slip'), key
      end
    end

    test 'outdoor doorway: a room already reached is served, a locked one only once unlocked' do
      assert outdoor(%w[quay shed]).outdoor_doorway_previewable?('shed')
      assert outdoor(%w[quay slip]).outdoor_doorway_previewable?('stairs')
      assert outdoor.outdoor_doorway_previewable?('quay')
    end

    test 'outdoor doorway: writes nothing' do
      game = outdoor
      before = [game.player_state.deep_dup, game.updated_at]
      game.outdoor_doorway_previewable?('slip')
      assert_equal before, [game.reload.player_state, game.updated_at]
    end
  end
end
