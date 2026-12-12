Rails.application.routes.draw do
  mount BreakEscape::Engine => "/break_escape"

  # A host's own address for the game page, as Hacktivity routes it (config/routes.rb, play_event_mission):
  # GamesController#require_game_in_host_event reads :event_id. host_event_404_test drives it.
  get "hacktivities/:event_id/play/mission/:id", to: "break_escape/games#show", as: :play_event_mission,
      constraints: { event_id: /\d+(-[a-z0-9-]+)?/, id: /\d+/ }

  # Redirect root to missions list
  root to: redirect('/break_escape/missions')
end
