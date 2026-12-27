# frozen_string_literal: true

module BreakEscape
  # Tide events' server half (T5_TIDE_EVENTS.md section 7): the deal, the run state and the step that releases,
  # closes and drops events. The arithmetic is BreakEscape::TideEventModel; every name and number is the
  # scenario's `tideEvents` block.
  #
  # Opt-in: nothing happens unless scenario_data has a `tideEvents` block with marks (the deal), and the run state
  # `player_state['tideEvents']` exists (everything else), which needs the deal and the doom bar. A game without
  # them, or started before this, is unchanged. The browser never sees the deal: the bootstrap strips the whole
  # block, and no route serves player_state['tideEvents'].
  module TideEvents
    extend ActiveSupport::Concern

    STATE_KEY = 'tideEvents'
    GLOBALS_KEY = 'serverTideGlobals'

    # In generate_scenario_data, straight after the case deal, with its own seed (the case seed is drawn first, so
    # case deals are unchanged). Writes scenario_data['tideEvents']['dealt'] = { 'seed', 'slots' => { slot => id } }.
    def deal_tide_events!(seed:)
      cfg = TideEventModel.config_in(scenario_data)
      return unless cfg

      scenario_data['tideEvents']['dealt'] = { 'seed' => seed, 'slots' => TideEventModel.deal(cfg, seed) }
    end

    # In initialize_player_state after seed_doom_state!: a fresh run state from the saved deal. Start over (same
    # mystery) keeps the deal and resets the run; a new mystery deals again in generate_scenario_data.
    def seed_tide_events_state!(data)
      cfg = TideEventModel.config_in(data)
      return unless cfg && doom_on?

      # The server-only names, dealt or not (a game created before the deal still refuses them)
      player_state[GLOBALS_KEY] = TideEventModel.server_only_names(cfg)
      slots = data.dig('tideEvents', 'dealt', 'slots')
      player_state[STATE_KEY] = TideEventModel.fresh_state(cfg, slots.dup) if slots.is_a?(Hash)
    end

    def tide_events_state
      st = player_state.is_a?(Hash) ? player_state[STATE_KEY] : nil
      st.is_a?(Hash) && st['cfg'].is_a?(Hash) ? st : nil
    end

    # Every pool due/cost and fixed due, dealt or not (memo only: safe on the narrow sync row). [] without events.
    def server_tide_global_names
      names = player_state.is_a?(Hash) ? player_state[GLOBALS_KEY] : nil
      names.is_a?(Array) ? names.grep(String) : []
    end

    # After every doom change and every tick. Reads player_state afresh (a crossing's complete_task save!s and
    # replaces its hashes). Returns true when it wrote a global (the tick then answers 200 with serverGlobals).
    def tide_events_step!
      st = tide_events_state
      return false unless st

      rec = doom_record
      config = doom_model_config
      return false unless rec && config
      # Nothing is queued or released before the evening; the peak is read once it starts, so an early rise counts
      return false if tide_evening_pending?(config, rec)

      globals = player_state['globalVariables'].is_a?(Hash) ? player_state['globalVariables'] : {}
      writes = TideEventModel.step(st, peak_rise: DoomModel.level_of(config, rec) - config['start'].to_i,
                                       active_ms: tide_active_ms(config, rec), globals: globals,
                                       tasks_done: tide_tasks_done)
      return false if writes.empty?

      write_server_globals!(writes)
      true
    end

    private

    def tide_drift_from?(config)
      drift = config['drift']
      drift.is_a?(Hash) && drift['from'].is_a?(String) && !drift['from'].empty?
    end

    # The drift waits for a `from` global that has not latched yet.
    def tide_evening_pending?(config, rec)
      tide_drift_from?(config) && rec['driftFromMs'].nil?
    end

    # Active ms since the evening started: the doom drift's own clock (from its `from` global, else the run start).
    def tide_active_ms(config, rec)
      return rec['activeMs'].to_i unless tide_drift_from?(config)

      [0, rec['activeMs'].to_i - rec['driftFromMs'].to_i].max
    end

    def tide_tasks_done
      tasks = player_state.dig('objectivesState', 'tasks')
      return [] unless tasks.is_a?(Hash)

      tasks.select { |_, t| t.is_a?(Hash) && t['status'] == 'completed' }.keys
    end
  end
end
