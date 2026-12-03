# Test only: age a doom-bar game's counted play time, so a bridge can reach drift levels without waiting
# (DOOM_BAR_DESIGN.md section 7, "Time in the bridge", n10). The server counts real OpsLog.clock gaps between
# ticks, so instant fake ticks add nothing, and the app has no clock seam. This edits one game row instead:
# it adds minutes x 60000 to the doom record's activeMs and the same to the saved scenarioClock.elapsedMs (so
# the tick's sanity cap, elapsedMs + 5 minutes, still holds). The next real tick (window.__test.doom.tick())
# then computes the level and any crossing through the normal path.
#
#   BREAK_ESCAPE_STANDALONE=true bin/rails runner tools/playtest/doom-age-game.rb --game <id> --minutes <m>
#
# Guards (design rev 4 n1): dev and test only; doom games only; a positive --minutes; under the row lock in a
# transaction; only the two keys change (the rest of player_state is compared and the edit aborts on any
# other difference); no Mission or Game row is created (both counts asserted). Runs no db: task.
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

missions_before = BreakEscape::Mission.count
games_before = BreakEscape::Game.count

BreakEscape::Game.transaction do
  g = BreakEscape::Game.lock.find(game_id)
  ps = g.player_state || {}
  doom = ps['doom']
  abort "refused: game #{game_id} has no doom record (player_state['doom']); not a doom-bar game" unless doom.is_a?(Hash)

  before = ps.deep_dup
  active_before = doom['activeMs'].to_i
  elapsed_before = ps.dig('scenarioClock', 'elapsedMs')

  doom['activeMs'] = active_before + add_ms
  ps['scenarioClock'] = {} unless ps['scenarioClock'].is_a?(Hash)
  ps['scenarioClock']['elapsedMs'] = elapsed_before.to_i + add_ms

  # Only the two keys may differ from the copy taken under the lock.
  expect = before.deep_dup
  expect['doom']['activeMs'] = doom['activeMs']
  expect['scenarioClock'] = {} unless expect['scenarioClock'].is_a?(Hash)
  expect['scenarioClock']['elapsedMs'] = ps['scenarioClock']['elapsedMs']
  if JSON.generate(expect) != JSON.generate(ps)
    warn 'aborted: player_state changed outside doom.activeMs and scenarioClock.elapsedMs'
    raise ActiveRecord::Rollback
  end

  g.player_state = ps
  g.save!
  puts "doom-age game #{g.id}: +#{minutes} min (#{add_ms} ms)"
  puts "  doom.activeMs:             #{active_before} -> #{doom['activeMs']}"
  puts "  scenarioClock.elapsedMs:   #{elapsed_before.inspect} -> #{ps['scenarioClock']['elapsedMs']}"
end

missions_after = BreakEscape::Mission.count
games_after = BreakEscape::Game.count
abort "Mission count changed (#{missions_before} -> #{missions_after}): this script must not create missions" if missions_after != missions_before
abort "Game count changed (#{games_before} -> #{games_after}): this script must not create games" if games_after != games_before
puts "GAME_ID=#{game_id}"
