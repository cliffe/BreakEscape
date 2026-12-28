# A wrong six-digit code for a second step. The server takes the current and previous window's
# code and calls the two before those stale, so "not the current code" can still fail by chance.
module MfaWrongCode
  def wrong_mfa_code(game, device_id)
    fresh = BreakEscape::Game.find(game.id)
    window = fresh.send(:mfa_window)
    taken = (window - 3..window).map { |w| fresh.code_device_code(device_id, w) }
    %w[000000 000001 000002 000003 000004].find { |code| taken.exclude?(code) }
  end
end
