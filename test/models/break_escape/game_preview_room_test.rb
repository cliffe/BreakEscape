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
  end
end
