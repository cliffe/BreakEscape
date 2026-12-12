require "break_escape/version"
require "break_escape/engine"

module BreakEscape
  class << self
    attr_accessor :configuration
  end

  def self.configure
    self.configuration ||= Configuration.new
    yield(configuration) if block_given?
  end

  def self.standalone_mode?
    configuration&.standalone_mode || false
  end

  class Configuration
    attr_accessor :standalone_mode, :demo_user_handle, :on_game_complete, :on_flag_submit, :on_task_complete,
                  :can_continue_in_slot, :can_create_game, :can_play_game, :shell_links, :shell_picker, :awareness_settings, :game_page_path

    def initialize
      @standalone_mode      = false
      @demo_user_handle     = 'demo_player'
      @on_game_complete     = nil  # callable: ->(game) { ... }, or nil
      @on_flag_submit       = nil  # callable: ->(game, flag_key, vm_id) { ... }, or nil
      @on_task_complete     = nil  # callable: ->(game) { ... }, or nil — fires after any task is successfully completed
      @can_continue_in_slot = nil  # callable: ->(user, game_slot) -> bool, or nil
      @can_create_game      = nil  # callable: ->(user, mission) -> bool, or nil. Gates creating a game directly (games#new/create); nil = any user who can see the mission
      # callable: ->(user, game) -> bool, or nil. Whether this user may still play (open, sync, act in,
      # or start a new session of) this existing game. Asked by GamePolicy#show? and #new_session?, so
      # every game route, after the engine's own rule (owner, admin or managing account manager) has
      # passed: it can only narrow access, and it decides for admins and managers too. false refuses
      # as any Pundit refusal does (HTML redirect, JSON 403). A hook that raises refuses (logged).
      # nil = the engine's own rule alone.
      @can_play_game        = nil
      # callable: ->(game) -> Hash or nil. A host that wraps missions in its own game
      # shell returns where the in-game links go: { menu_url:, return_url:,
      # return_label:, walkthrough_url:, icon_url: } (any may be nil; icon_url is a PNG for the
      # play page's tab icon). nil keeps the defaults.
      @shell_links          = nil
      # callable: ->(return_to) or ->(return_to, player) -> Hash or nil. The character picker opened from a host game
      # shell without a game (configuration?return_to=<a host path>): the host says whether
      # return_to is one of its shell pages and, if so, how the picker should look and where
      # Back goes: { back_url:, back_label:, heading:, ui_theme:, backdrop_style: } (the last
      # four optional). The engine never follows return_to itself. nil keeps the plain page.
      @shell_picker         = nil
      # callable: ->(game) -> Hash or nil. The host's awareness-game settings for this game
      # (resolved live on each play page load): { report_heading:, report_text:, rule_of_thumb:,
      # team_size: } (any may be nil or blank). The engine whitelists the keys, cleans the text and
      # bounds the number (see break_escape_awareness_config). nil, or a hook that raises, leaves
      # the scenario's own social.awareness settings in force.
      @awareness_settings   = nil
      # callable: ->(game) -> String or nil. Where this game's page lives when the host serves it at an
      # address of its own (Hacktivity: /hacktivities/<event>/play/mission/<game>, inside a Game event's
      # web app scope). A path on this site (one leading slash). nil, anything else, or a hook that
      # raises keeps the engine's own game_path. Every engine redirect and link to a game page asks it.
      @game_page_path       = nil
    end
  end
end

# Initialize with defaults
BreakEscape.configure { }
