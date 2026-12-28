# frozen_string_literal: true

require 'test_helper'
require_relative '../../scripts/validate_log_rows'

module BreakEscape
  # Clue engine extras 6 (ENGINE_HELD_CHANGES.md H5): a `camera` event, label SEEN, for a camera still. It has no place
  # (the log source names the camera); what the still shows is the row's note.
  class CameraLogEventTest < ActiveSupport::TestCase
    def scenario(row)
      {
        'startRoom' => 'lobby', 'gameClock' => { 'start' => 'Tue 07:30' },
        'logSources' => { 'camera_stills' => { 'title' => 'Quay camera stills', 'events' => ['camera'],
                                               'noteLabel' => 'Seen', 'seedRows' => [row] } },
        'rooms' => { 'lobby' => { 'type' => 'room_office', 'objects' => [],
                                  'npcs' => [{ 'id' => 'ash', 'displayName' => 'Ash', 'npcType' => 'person' }] } }
      }
    end

    def row(extra = {})
      { 'id' => 's1', 'at' => 'Mon 21:00', 'event' => 'camera', 'as' => 'ash', 'result' => 'ok',
        'note' => 'Holding a medal' }.merge(extra)
    end

    def errors(data)
      check_log_rows(data).grep(/ERROR/)
    end

    test 'camera is registered with label SEEN, no place and result ok' do
      assert_equal({ label: 'SEEN', places: [], results: %w[ok] }, OpsLogEvents::EVENTS['camera'])
    end

    test 'a camera seed row with a note and no where passes; with a where it errors' do
      assert_equal [], errors(scenario(row))
      bad = errors(scenario(row('where' => { 'kind' => 'door', 'id' => 'lobby' })))
      assert(bad.any? { |e| e.include?('where.kind') }, bad.inspect)
    end

    test 'the client answer shows a camera still as SEEN with its note' do
      game = Game.new(scenario_data: scenario(row), player_state: {})
      answer = game.log_rows_for_client('camera_stills')
      seen = answer[:rows].first
      assert_equal 'SEEN', seen[:event]
      assert_equal 'Holding a medal', seen[:note]
      assert_equal 'Seen', answer[:noteLabel]
    end
  end
end
