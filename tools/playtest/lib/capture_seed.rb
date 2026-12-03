# frozen_string_literal: true

# new-game.rb --capture TARGET_ID (test only): give a fresh game one earned capture without
# playing the route. The proof facts the server would have recorded (a planted keylogger, a
# dropped QR card, a session) are written into this game's player_state, then the capture goes
# through Game#record_capture! (by: :server), the same code the endpoints use, so the entry has
# the scenario's own fields and is stamped proven. Nothing here edits an existing game row: the
# caller passes the game it has just created.
module CaptureSeed
  module_function

  # Returns a note for the head-start log. Raises ArgumentError for an unknown target or a
  # capture the server refuses.
  def apply!(game, target_spec)
    target_id, kind = target_spec.to_s.split(':', 2)
    scenario = game.scenario_data
    npc = BreakEscape::Game.scenario_room_npcs(scenario).find { |n| n['id'] == target_id }
    proofs = npc ? BreakEscape::CaptureModel.proofs_for(npc, scenario) : []
    ps = game.player_state
    proofs.each { |proof| seed_proof!(ps, proof) }
    game.player_state = ps
    input = { 'targetId' => target_id }
    input['kind'] = kind if kind.present?
    outcome = game.record_capture!(input, scenario: scenario, by: :server)
    raise ArgumentError, "--capture #{target_spec}: the server refused it (#{outcome[:reason]})" if outcome[:result] == :refused

    game.save!
    "capture #{target_id} #{outcome[:result]} (proven=#{outcome.dig(:entry, 'proven').inspect}, proofs seeded: #{proofs.length})"
  end

  # The same shapes capture_proof_holds? reads.
  def seed_proof!(player_state, proof)
    case BreakEscape::CaptureModel.proof_kind(proof)
    when 'planted'
      entry = { 'item' => proof['planted'] }
      entry['on'] = proof['on'] if proof['on'].present?
      list = (player_state['plantedItems'] ||= [])
      list << entry unless list.include?(entry)
    when 'dropped'
      list = (player_state['droppedItems'] ||= [])
      list << proof['dropped'] unless list.include?(proof['dropped'])
    when 'session'
      list = (player_state['signedInPcs'] ||= [])
      list << proof['session'] unless list.include?(proof['session'])
    end
  end
end
