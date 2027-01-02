# frozen_string_literal: true

module BreakEscape
  # The doom bar's server half (DOOM_BAR_DESIGN.md section 3, doom/CONTRACT.md sections 4 to 6). The server
  # owns the level: the browser sends only `{ source, n }` and a tick, and every number comes from the
  # memo `player_state['serverDoom']` (or, where the scenario is loaded, from the scenario itself).
  # Pure arithmetic is BreakEscape::DoomModel; this module is the record, the crossings and the answers.
  #
  # Opt-in: every method returns at once, and nothing is written, unless `scenario_data['doom']` is a Hash
  # with a positive integer `max` (seeding) or `player_state['doom']` is a Hash (everything else). A game
  # without it is byte-identical (design section 5, D5 to D7).
  module Doom
    extend ActiveSupport::Concern

    LEVEL_GLOBAL = 'doom_level'
    THRESHOLD_PREFIX = 'doom_threshold_'
    RAN_PREFIX = 'doom_ran:'
    # The one bound a threshold's list is held to (design section 2.1 "Threshold actions"): checked by the
    # validator (DB9), and here only for the effect tokens.
    TOKEN_PREFIX = 'doom:'
    MAX_SOURCE_N = 1000

    class_methods do
      # The authored `doom` block when it switches the feature on, else nil.
      def doom_config_in(data)
        cfg = data.is_a?(Hash) ? data['doom'] : nil
        return nil unless cfg.is_a?(Hash)

        max = cfg['max']
        max.is_a?(Integer) && max.positive? ? cfg : nil
      end

      def doom_thresholds_in(cfg)
        list = cfg['thresholds'].is_a?(Array) ? cfg['thresholds'].grep(Hash) : []
        list.select { |t| t['id'].is_a?(String) && t['at'].is_a?(Integer) }.sort_by { |t| t['at'] }
      end

      # Every source id that any deduction list names (design section 3.5 n3).
      def doom_server_only_sources_in(data)
        config = data.dig('social', 'deduction')
        return [] unless config.is_a?(Hash)

        names = deduction_actions_of_type(config, 'doom_add').map { |a| a['source'].to_s }
        # EH1 revolver: the shot's noise, applied only by the shot route
        noise = config['shot'].is_a?(Hash) ? config['shot']['noiseSource'] : nil
        names << noise if noise.is_a?(String)
        # Topic clues: a question's or break-in's cost and the early catch's fall, each applied only by its own route
        topic = config['topicClues'].is_a?(Hash) ? config['topicClues'] : {}
        %w[askCost breakInCost earlyCatch].each do |key|
          id = topic[key].is_a?(Hash) ? topic[key]['doomSource'] : nil
          names << id if id.is_a?(String)
        end
        # H7b R1: a staff desk's records pick cost, applied only by the records_pick route
        Array(topic['staffRecords']).each { |e| names << e['doomSource'] if e.is_a?(Hash) && e['doomSource'].is_a?(String) }
        names.reject(&:empty?).uniq.sort
      end

      # `player_state['serverDoom']`: start, max, drift config, thresholds, serverOnly ids and each
      # source's [amount, repeat, reason, quiet?]. nil without the block.
      def doom_memo_in(data)
        cfg = doom_config_in(data)
        return nil unless cfg

        { 'start' => cfg['start'].is_a?(Integer) ? cfg['start'] : 0, 'max' => cfg['max'],
          'drift' => doom_drift_memo(cfg, data),
          'thresholds' => doom_thresholds_in(cfg).map { |t| [t['id'], t['at']] },
          'serverOnly' => doom_server_only_sources_in(data),
          'sources' => doom_sources_in(cfg).transform_values { |s| doom_source_tuple(s) } }.tap do |memo|
          witness = doom_witness_source_in(cfg)
          memo['witness'] = witness if witness
        end
      end

      # The `doom.witness` source id (a fight or shot a bystander saw), or nil. Only a declared source counts.
      def doom_witness_source_in(cfg)
        w = cfg['witness']
        src = w.is_a?(Hash) ? w['source'] : nil
        src.is_a?(String) && doom_sources_in(cfg).key?(src) ? src : nil
      end

      # [amount, repeat, reason, quiet?]: the reason is copied into `recent` at apply; `quiet` (a source with
      # `toast: false`) is carried on the entry so the browser skips the toast (review R1 A-M1).
      def doom_source_tuple(src)
        tuple = [src['amount'], src['repeat'].is_a?(Integer) ? src['repeat'] : 1, src['reason'].to_s]
        tuple << true if src['toast'] == false
        tuple
      end

      def doom_sources_in(cfg)
        sources = cfg['sources'].is_a?(Hash) ? cfg['sources'] : {}
        sources.select { |id, s| !id.to_s.start_with?('_') && s.is_a?(Hash) && s['amount'].is_a?(Integer) }
      end

      def doom_drift_memo(cfg, data)
        drift = cfg['drift']
        return nil unless drift.is_a?(Hash) && drift['perMinute'].is_a?(Numeric)

        from = drift['from'].is_a?(String) && !drift['from'].empty? ? drift['from'] : nil
        defaults = data['globalVariables'].is_a?(Hash) ? data['globalVariables'] : {}
        { 'perMinute' => drift['perMinute'], 'until' => drift['until'], 'from' => from,
          'fromDefault' => from ? defaults[from] : nil }
      end

      # Every global the server writes for the bar (design section 3.5): the level, each threshold's
      # `doom_threshold_<id>` and every top-level `set_global` key of a threshold's actions.
      def doom_global_names_in(data)
        cfg = doom_config_in(data)
        return [] unless cfg

        names = [LEVEL_GLOBAL]
        doom_thresholds_in(cfg).each do |t|
          names << "#{THRESHOLD_PREFIX}#{t['id']}"
          Array(t['actions']).grep(Hash).each { |a| names << a['key'].to_s if a['type'] == 'set_global' && a['key'].present? }
        end
        names.uniq.sort
      end

      # The keys a seed writes at their declared default: a threshold's set_global keys whose default is not
      # falsy (contract section 9, m9), so the first sync does not log a read-only write for them.
      def doom_seed_defaults_in(data)
        cfg = doom_config_in(data)
        defaults = data['globalVariables'].is_a?(Hash) ? data['globalVariables'] : {}
        return {} unless cfg

        keys = doom_global_names_in(data) - [LEVEL_GLOBAL]
        keys.each_with_object({}) do |key, out|
          next unless defaults.key?(key)

          value = defaults[key]
          out[key] = value unless [nil, false, ''].include?(value)
        end
      end

      # Top-level `complete_task` targets of the thresholds (design section 3.5 "serverCompletedOnly").
      def doom_task_ids_in(data)
        cfg = doom_config_in(data)
        return [] unless cfg

        ids = doom_thresholds_in(cfg).flat_map do |t|
          Array(t['actions']).grep(Hash).select { |a| a['type'] == 'complete_task' }.map { |a| a['taskId'].to_s }
        end
        ids.reject(&:empty?).uniq.sort
      end

      # The scenario's doom block, public view (design section 3.7): never sources, a threshold's
      # actions or toast, or any drift number.
      def doom_public_view(cfg)
        view = cfg.slice('label', 'description', 'style', 'icon', 'max', 'start', 'showWhen', 'hideWhen', 'hideLabelsUntilNear',
                         'display', 'strings', 'riteStrings').deep_dup
        drift = cfg['drift']
        if drift.is_a?(Hash)
          pause = drift['pauseIn'].is_a?(Array) ? drift['pauseIn'].grep(String) : ['vm']
          view['drift'] = { 'on' => true, 'pauseIn' => pause }
        end
        view['thresholds'] = doom_thresholds_in(cfg).map { |t| t.slice('id', 'at', 'label', 'icon') }
        witness = doom_witness_source_in(cfg)
        line = cfg.dig('witness', 'line')
        view['witness'] = { 'source' => witness, 'line' => line.is_a?(String) ? line : '' } if witness
        view
      end

      def doom_fresh_record
        DoomModel.fresh_state.merge('effects' => [], 'missionFailed' => false)
      end
    end

    # --- state -----------------------------------------------------------------------------------

    def doom_record
      rec = player_state.is_a?(Hash) ? player_state['doom'] : nil
      rec.is_a?(Hash) ? rec : nil
    end

    def doom_memo
      memo = player_state.is_a?(Hash) ? player_state['serverDoom'] : nil
      memo.is_a?(Hash) ? memo : nil
    end

    # The read-only names (memo only: safe on the sync row). [] without the bar.
    def server_doom_global_names
      names = player_state.is_a?(Hash) ? player_state['serverDoomGlobals'] : nil
      names.is_a?(Array) ? names.grep(String) : []
    end

    def doom_on?
      !doom_record.nil? && !doom_memo.nil?
    end

    # Seeds the record and memos for a doom scenario (initialize_player_state); nothing otherwise.
    def seed_doom_state!(data)
      memo = self.class.doom_memo_in(data)
      return unless memo

      player_state['serverDoom'] = memo
      player_state['serverDoomGlobals'] = self.class.doom_global_names_in(data)
      player_state['doom'] ||= self.class.doom_fresh_record
      globals = (player_state['globalVariables'] ||= {})
      globals[LEVEL_GLOBAL] = memo['start'] unless globals.key?(LEVEL_GLOBAL)
      self.class.doom_seed_defaults_in(data).each { |key, value| globals[key] = value unless globals.key?(key) }
    end

    # DoomModel's config: the memo's source tuples (amount, repeat, reason, quiet?) as the model's source hashes.
    def doom_model_config
      memo = doom_memo
      return nil unless memo

      sources = (memo['sources'] || {}).to_h do |id, (amount, repeat, reason, quiet)|
        [id, { 'amount' => amount, 'repeat' => repeat, 'reason' => reason, 'quiet' => quiet == true }]
      end
      memo.merge('sources' => sources)
    end

    def doom_level
      config = doom_model_config
      rec = doom_record
      config && rec ? DoomModel.level_of(config, rec) : nil
    end

    # The rite screen's data (personal quests S6c), read-only: { level, max, drift, causes } from `DoomModel.rite_view`.
    # nil without a doom record.
    def doom_rite_view
      rec = doom_record
      config = doom_model_config
      return nil unless rec && config

      DoomModel.rite_view(config, rec)
    end

    # --- the settled meter (ENG3) ----------------------------------------------------------------

    # True once the deduction finale is stamped (go below): the level is settled, so the ending matches what the player
    # did. False while the go-below request itself runs its lists (they apply as before, in their order), and in every
    # game without a stamped finale (no deduction case, or nobody has gone below).
    def doom_settled?
      return false if @doom_going_below

      respond_to?(:deduction_finale?) && deduction_finale?
    end

    # The go-below request's own work after the stamp: its doom sources still apply.
    def doom_going_below
      @doom_going_below = true
      yield
    ensure
      @doom_going_below = false
    end

    # The one way into a change of the level: [record, config], or :settled once the finale has begun, or nil without
    # the bar. Browser sends and server-run sources (apply_doom_source!) and drift (doom_tick!) all come through here.
    def doom_movable
      rec = doom_record
      config = doom_model_config
      return nil unless rec && config
      return :settled if doom_settled?

      [rec, config]
    end

    # --- the apply -------------------------------------------------------------------------------

    # A rise or fall by a named source. server: true is a server-run list (no `n`); otherwise `n` is the
    # browser's send count. Does not save: every caller saves. Returns { applied:, reason: }.
    # In the finale nothing is applied, counted or recorded: the browser gets the usual view with the level unchanged.
    def apply_doom_source!(source, n: nil, server: false)
      movable = doom_movable
      unless movable
        Rails.logger.info '[doom] doom_add ignored: this game has no doom record' if server
        return { applied: false, reason: 'no_doom' }
      end
      if movable == :settled
        Rails.logger.info "[doom] doom_add #{source}: settled (the finale has begun)"
        return { applied: false, reason: 'settled' }
      end

      rec, config = movable

      before = DoomModel.level_of(config, rec)
      res = DoomModel.apply_source(config, rec, source.to_s, server ? nil : n)
      unless res[:applied]
        Rails.logger.info "[doom] doom_add #{source}: #{res[:reason]}" if server
        return { applied: false, reason: res[:reason] }
      end

      rec['rev'] = rec['rev'].to_i + 1 # D-m3: the browser orders answers by this, not by when it sent them
      doom_after_change!(config, rec, before, res[:newly_crossed])
      tide_events_step! # T5: after every doom change (reads player_state afresh after any crossing)
      server_write_record[:doom] = true # an applied entry always reaches the browser, even at the wall (level unchanged)
      { applied: true, reason: nil }
    end

    # After an apply or a tick: the level global, the crossings, and the flag that adds the doom view to
    # this request's answer. Returns true when the level or a crossing changed (an apply flags the answer itself).
    def doom_after_change!(config, rec, level_before, newly_crossed)
      level = DoomModel.level_of(config, rec)
      changed = level != level_before || newly_crossed.any?
      return false unless changed

      write_server_globals!(LEVEL_GLOBAL => level)
      server_write_record[:doom] = true
      newly_crossed.each { |id| run_doom_threshold!(id) }
      true
    end

    # One crossing, once (the id is already in `crossed`, the issued-once guard): the threshold's global,
    # then its list through the shared runner under the token `doom:<id>`.
    def run_doom_threshold!(id)
      write_server_globals!("#{THRESHOLD_PREFIX}#{id}" => true)
      ensure_scenario_data_loaded! # the narrow tick row lacks scenario_data (and every other missing column loads too; only on a crossing)
      threshold = self.class.doom_thresholds_in(self.class.doom_config_in(scenario_data) || {}).find { |t| t['id'] == id }
      return unless threshold

      toast = threshold['toast'].is_a?(String) && !threshold['toast'].empty? ? threshold['toast'] : nil
      extra = toast ? { 'toast' => toast } : {}
      effects = run_server_actions!(Array(threshold['actions']), "#{TOKEN_PREFIX}#{id}", owner: :doom,
                                                                                         record: -> { doom_record! }, extra: extra)
      (server_write_record[:doom_effects] ||= []).concat(effects)
    end

    def doom_record!
      rec = doom_record
      return rec if rec

      player_state['doom'] = self.class.doom_fresh_record
    end

    # --- the tick --------------------------------------------------------------------------------

    # One drift tick at server time now (ms), on the narrow row. Saves nothing itself.
    # Returns true when the level or a crossing changed (the answer then carries the doom view).
    # In the finale the drift clock stands still (no activeMs, no crossing); the tide events step still runs.
    def doom_tick!(now, resume: false, chat: nil)
      movable = doom_movable
      return false unless movable

      prune_doom_effects!
      return tide_events_step!(chat: chat) if movable == :settled

      rec, config = movable
      before = DoomModel.level_of(config, rec)
      elapsed = player_state.dig('scenarioClock', 'elapsedMs')
      globals = player_state['globalVariables'].is_a?(Hash) ? player_state['globalVariables'] : {}
      res = DoomModel.tick(config, rec, now, elapsed_ms: elapsed.nil? ? nil : elapsed.to_i, globals: globals, resume: resume)
      rec['activeMs'] = [rec['activeMs'], BreakEscape::Game::MAX_SCENARIO_CLOCK_ELAPSED_MS].min
      # D-m3 (an apply bumps it itself, once). Bump before the crossings run: a complete_task threshold save!s and
      # replaces player_state's hashes, which would leave a later bump on the detached record.
      rev_before = rec['rev']
      rec['rev'] = rev_before.to_i + 1
      changed = doom_after_change!(config, rec, before, res[:newly_crossed])
      rec['rev'] = rev_before unless changed # nothing ran, so rec is still the live record
      # T5: every tick, even with the level still (drift at its cap). A tide write alone answers 200 with its
      # serverGlobals and no doom view, so the browser's rev order (which gates only the doom view) is not involved.
      tide = tide_events_step!(chat: chat)
      changed || tide
    end

    # --- routes ----------------------------------------------------------------------------------

    # POST doom/add { source, n }
    def doom_add!(params)
      return doom_no_record unless doom_on?

      prune_doom_effects!
      source = params['source']
      n = params['n']
      unless source.is_a?(String) && source.match?(/\A[a-z][a-z0-9_]{0,31}\z/) && n.is_a?(Integer) && n.between?(1, MAX_SOURCE_N)
        return { status: :unprocessable_entity, body: { applied: false, reason: 'bad_request' } }
      end

      witness = source == doom_memo['witness']
      # Seen-fight: once the finale record exists a late report does nothing (the caller holds the game lock, so two
      # reports at once are applied one after the other and `repeat` caps them).
      finale = witness && respond_to?(:deduction_finale?) && deduction_finale?
      result = finale ? { applied: false, reason: 'finale' } : apply_doom_source!(source, n: n)
      server_write_record[:doom] = true # every 200 carries the view: a "done" retry whose first attempt committed gets its toast data
      save!
      body = { applied: result[:applied] }
      body[:reason] = result[:reason] if result[:reason]
      { status: :ok, body: body }
    end

    def doom_no_record
      { status: :not_found, body: { error: 'no doom' } }
    end

    # --- views -----------------------------------------------------------------------------------

    # `doom` in an answer: { level, crossed, recent }.
    def doom_client_view
      rec = doom_record
      config = doom_model_config
      return nil unless rec && config

      { 'level' => DoomModel.level_of(config, rec), 'crossed' => rec['crossed'].dup, 'recent' => doom_client_recent(rec),
        'rev' => rec['rev'].to_i }
    end

    # The recent entries for the browser. A server-only source id (one a deduction list names, such as a per-member
    # `revealed_<s>`) is config the browser must not read, so its entry loses `source`; the browser tells entries
    # apart by amount and level as well, and reads only amount and reason to draw them.
    def doom_client_recent(rec)
      server_only = Array(doom_memo&.dig('serverOnly'))
      rec['recent'].deep_dup.each { |e| e.delete('source') if e.is_a?(Hash) && server_only.include?(e['source']) }
    end

    # Client-run sources' apply counts (a server-run source is never re-sent by the browser).
    def doom_client_applied
      rec = doom_record
      memo = doom_memo
      return {} unless rec && memo

      server_only = Array(memo['serverOnly'])
      (rec['applied'] || {}).reject { |id, _| server_only.include?(id) }
    end

    # Issued client effects whose `doom_ran:<token>` mark is not stored.
    def doom_pending_effects
      rec = doom_record || {}
      globals = player_state['globalVariables'].is_a?(Hash) ? player_state['globalVariables'] : {}
      Array(rec['effects']).select { |e| e.is_a?(Hash) && globals["#{RAN_PREFIX}#{e['token']}"] != true }.map(&:deep_dup)
    end

    # The bootstrap key: only for a game that has the record.
    def doom_bootstrap_keys
      view = doom_client_view
      return {} unless view

      { 'savedDoom' => view.merge('effects' => doom_pending_effects, 'applied' => doom_client_applied) }
    end

    # The strip step of filtered_scenario_for_bootstrap.
    def apply_doom_public_view!(filtered)
      filtered['doom'] = self.class.doom_public_view(filtered['doom']) if filtered.is_a?(Hash) && filtered['doom'].is_a?(Hash)
      # A pool event with graceNpc (B2): the ticker then says which chat is open. One flag per scenario, not per deal.
      filtered['doom']['chatTicks'] = true if filtered.is_a?(Hash) && filtered['doom'].is_a?(Hash) && TideEvents.tide_grace_in?(scenario_data)
      filtered
    end

    # Drops the issued effects the browser has marked run, so the record shrinks (design section 3.4).
    def prune_doom_effects!
      rec = doom_record
      return unless rec && rec['effects'].is_a?(Array)

      globals = player_state['globalVariables'].is_a?(Hash) ? player_state['globalVariables'] : {}
      kept = rec['effects'].reject { |e| e.is_a?(Hash) && globals["#{RAN_PREFIX}#{e['token']}"] == true }
      return if kept.length == rec['effects'].length

      rec['effects'] = kept
      save! if has_attribute?(:scenario_data) # a repeat answer saves nothing else; the narrow tick saves itself
    end

    def doom_mission_failed?
      player_state.is_a?(Hash) && player_state.dig('doom', 'missionFailed') == true
    end

    # The doom view and this request's effects, added to an answer by add_server_writes_to_answer!.
    def add_doom_to_answer!(body)
      return body unless server_write_record[:doom]

      view = doom_client_view
      return body unless view

      body[:doom] = view
      # H-m1: every issued effect the browser has not marked run, not only this request's: a crossing whose answer was lost
      # reaches the browser on the next answer. The browser's doom_ran: marks dedupe, and this request's effects are in the record.
      body[:doomEffects] = doom_pending_effects
      body
    end
  end
end
