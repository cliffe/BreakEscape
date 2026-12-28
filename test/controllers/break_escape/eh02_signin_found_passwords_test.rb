# frozen_string_literal: true

require 'test_helper'

# Innsmouth's two keyboard sign-ins (FX1): Samira's guest PC and Grace's lounge laptop. Each owner's password is written
# on a note in their room (the luggage tag, the sample-case label). The Captured passwords button should list that
# password at the sign-in once the note is read, and not before. Failures name objects only, never a value.
#
# Listing after reading awaits a shared-code fix: FoundCodes reads codeFoundIn only on pin and password locks, and
# these are login locks whose password is the owner's account password. Until then that half is skipped.
module BreakEscape
  class Eh02SigninFoundPasswordsTest < ActiveSupport::TestCase
    SCENARIO_PATH = File.expand_path('../../../scenarios/eh02_low_season/scenario.json.erb', __dir__)

    # [sign-in PC id, room of the note, note id]
    SIGNINS = [
      %w[samira_mail room_15 luggage_tag],
      %w[grace_laptop room_17 case_label]
    ].freeze

    setup do
      @game = Game.create!(
        mission: break_escape_missions(:ceo_exfil),
        player: break_escape_demo_users(:test_user),
        scenario_data: JSON.parse(ScenarioBinding.render(File.read(SCENARIO_PATH)))
      )
      rooms = @game.scenario_data['rooms'].keys
      @game.update!(player_state: @game.player_state.merge('currentRoom' => 'lounge', 'unlockedRooms' => rooms,
                                                           'visitedRooms' => rooms))
    end

    def owner_password(pc_id)
      pc = @game.scenario_data.dig('rooms', 'lounge', 'objects').find { |o| o['id'] == pc_id }
      owner_id = pc.dig('access', 'people').sole
      npc = @game.scenario_data['rooms'].values.flat_map { |r| r['npcs'] || [] }.find { |n| n['id'] == owner_id }
      npc.dig('creds', 'password')
    end

    def note(room, note_id)
      @game.scenario_data.dig('rooms', room, 'objects').find { |o| o['id'] == note_id }
    end

    def listed_at?(pc_id, value)
      rows = @game.captured_passwords_for_client(screen: 'signin', target: pc_id)[:rows]
      rows.any? { |r| r[:value] == value }
    end

    def read_note!(obj)
      notes = Array(@game.player_state['notes']) + [{ 'title' => obj['name'], 'text' => obj['text'] }]
      @game.update!(player_state: @game.player_state.merge('notes' => notes))
    end

    SIGNINS.each do |pc_id, room, note_id|
      test "#{note_id} states the #{pc_id} password, which is not listed before it is read" do
        value = owner_password(pc_id)
        assert value.is_a?(String) && value.length >= 4, "#{pc_id} has no owner password to look for"
        obj = note(room, note_id)
        assert obj, "#{note_id} is not in #{room}"
        assert obj['text'].include?(value), "#{note_id} does not state the #{pc_id} password"
        refute listed_at?(pc_id, value), "the #{pc_id} password is listed before #{note_id} is read"
      end

      test "reading #{note_id} lists its password at #{pc_id}" do
        skip 'awaits the shared FoundCodes fix for login locks (FX1)'
        value = owner_password(pc_id)
        read_note!(note(room, note_id))
        assert listed_at?(pc_id, value), "the #{pc_id} password is not listed after #{note_id} is read"
      end
    end
  end
end
