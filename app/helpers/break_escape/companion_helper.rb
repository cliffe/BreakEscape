module BreakEscape
  # Play companion (lib/break_escape/companion.rb): whether this page gets the panel's
  # script tag. The same gates as the routes, plus the per-game rule (review G6): an
  # owner who can open someone else's game (an admin) never gets it there.
  module CompanionHelper
    def companion_for?(game)
      return false unless game

      player = current_player
      BreakEscape::Companion.allowed?(player, request, cookies) && game.player == player
    rescue StandardError
      false
    end
  end
end
