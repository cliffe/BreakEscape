# Test only: age a doom-bar game's counted play time, so a bridge can reach drift levels without waiting
# (DOOM_BAR_DESIGN.md section 7, "Time in the bridge", n10). The server counts real OpsLog.clock gaps between
# ticks, so instant fake ticks add nothing, and the app has no clock seam. This edits one game row instead:
# it adds minutes x 60000 to the doom record's activeMs and the same to the saved scenarioClock.elapsedMs (so
# the tick's sanity cap, elapsedMs + 5 minutes, still holds). The next real tick (window.__test.doom.tick())
# then computes the level and any crossing through the normal path.
#
#   BREAK_ESCAPE_STANDALONE=true bin/rails runner tools/playtest/doom-age-game.rb --game <id> --minutes <m>
#
# Guards (design rev 4 n1; SC7 R1 m5): dev and test only; doom games only, with a saved scenarioClock; a positive
# --minutes; under the row lock in a transaction; only the two keys change (after the save the row is reloaded and
# the rest of player_state compared with the copy taken under the lock, so a callback or serialiser that rewrote
# the hash rolls the edit back); no Mission row is created (asserted inside the transaction, before the commit; the
# Game count is not asserted, because other sessions create games on the shared dev database). Runs no db: task.
require 'json'

def usage!
  abort 'usage: doom-age-game.rb --game <id> --minutes <m>'
end

args = ARGV.dup
opts = {}
while (flag = args.shift)
  case flag
  when '--game' then opts[:game] = args.shift
  when '--minutes' then opts[:minutes] = args.shift
  else usage!
  end
end
usage! unless opts[:game] && opts[:minutes]

abort "refused: Rails.env is #{Rails.env}; this script runs in development or test only" unless Rails.env.development? || Rails.env.test?

game_id = Integer(opts[:game], exception: false) or abort "refused: --game must be an integer id, got #{opts[:game].inspect}"
minutes = Float(opts[:minutes], exception: false)
abort "refused: --minutes must be a positive number, got #{opts[:minutes].inspect}" unless minutes&.positive? && minutes.finite?
add_ms = (minutes * 60_000).round

# The two keys this script may change; everything else in player_state must survive the save unchanged.
def without_aged_keys(state)
  copy = state.deep_dup
  copy['doom']&.delete('activeMs')
  copy['scenarioClock']&.delete('elapsedMs')
  JSON.generate(copy)
end

failure = nil
BreakEscape::Game.transaction do
  missions_before = BreakEscape::Mission.count
  g = BreakEscape::Game.lock.find(game_id)
  ps = g.player_state || {}
  doom = ps['doom']
  abort "refused: game #{game_id} has no doom record (player_state['doom']); not a doom-bar game" unless doom.is_a?(Hash)
  # Without a saved clock the tick's cap (elapsedMs + 5 minutes) could fall below the aged activeMs and lose later
  # real gaps; a synced game always has one, so refuse instead of inventing it (SC7 R1 m5 nit).
  unless ps['scenarioClock'].is_a?(Hash) && ps['scenarioClock']['elapsedMs'].is_a?(Numeric)
    abort "refused: game #{game_id} has no saved scenarioClock.elapsedMs; load the game once in a browser first"
  end

  before = ps.deep_dup
  active_before = doom['activeMs'].to_i
  elapsed_before = ps['scenarioClock']['elapsedMs']

  doom['activeMs'] = active_before + add_ms
  ps['scenarioClock']['elapsedMs'] = elapsed_before + add_ms

  g.player_state = ps
  g.save!
  saved = g.reload.player_state
  if without_aged_keys(saved) != without_aged_keys(before)
    failure = 'aborted: player_state changed outside doom.activeMs and scenarioClock.elapsedMs'
  elsif saved.dig('doom', 'activeMs') != active_before + add_ms || saved.dig('scenarioClock', 'elapsedMs') != elapsed_before + add_ms
    failure = 'aborted: the saved activeMs or elapsedMs is not the aged value'
  elsif BreakEscape::Mission.count != missions_before
    failure = 'aborted: the Mission count changed; this script must not create missions'
  end
  raise ActiveRecord::Rollback if failure

  puts "doom-age game #{g.id}: +#{minutes} min (#{add_ms} ms)"
  puts "  doom.activeMs:             #{active_before} -> #{saved.dig('doom', 'activeMs')}"
  puts "  scenarioClock.elapsedMs:   #{elapsed_before} -> #{saved.dig('scenarioClock', 'elapsedMs')}"
end
abort failure if failure

puts "GAME_ID=#{game_id}"
