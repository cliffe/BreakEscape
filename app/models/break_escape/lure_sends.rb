# frozen_string_literal: true

module BreakEscape
  # Server-judged lure sends (docs: planning_notes/.../missions/LURE_JUDGE_PORT.md rev 2, packet LJ-B).
  #
  # POST se/lure_send for a phishTarget that opts in with `serverJudge: true`. The verdict comes from
  # BreakEscape::LureJudge (the narrow judge plus server_holds?); this concern is the state around it:
  #
  #   player_state['seLureSends'] = { targetId => { 'attempts' => n, 'landed' => bool, 'reason' => s, 'at' => ms } }
  #
  # Also player_state['serverLureGlobals'] (the memo of the landed globals; see server_lure_global_names).
  # Server-written only (not in ACCESS_STATE_DEFAULTS, never read from a sync body, never sent to the browser).
  # Bounded by scenario authorship (one row per serverJudge target).
  #
  # A landing writes the target's `outcome.setGlobal` (its landed global) and its `outcome.serverGrant`
  # `set_global` rows (value true, at most SERVER_GRANT_MAX) through write_server_globals!, so the answer
  # carries them as serverGlobals. It does not run through run_on_earn! (cell-keyed, owned by the deduction case).
  # The landed global joins sync_state's read-only list and server_owned_global_name? through
  # server_lure_global_names, but NOT SERVER_OWNED_GLOBAL_NAMES, so the client still reads it (LJ-02).
  # (The plan named server_owned_global_name? only; that method guards viaPass, not sync writes: the sync
  # guard is merge_global_variables!'s own list, so both get the names.)
  #
  # Replay and abuse: the first landing wins (a later send returns the stored verdict and grants nothing again);
  # at most ATTEMPT_CAP attempts per target (a request-flood limit, not a game penalty); refused once the
  # mission has concluded; no grant while the member the grant opens is knocked out.
  module LureSends
    extend ActiveSupport::Concern

    ATTEMPT_CAP = 20
    SERVER_GRANT_MAX = 4
    STORE_KEY = 'seLureSends'
    # The body fields a send may carry (the controller permits exactly these).
    SEND_KEYS = %w[targetId fromAccount to headerFrom subject link attachment linkText linkInfo attachmentKind
                   inReplyTo slots templates].freeze

    # The targets that opted in. [] without a loaded scenario (sync_state's narrow load has none).
    def server_lure_targets
      return [] unless has_attribute?(:scenario_data) && scenario_data.is_a?(Hash)

      Array(scenario_data.dig('social', 'phishTargets')).select { |t| t.is_a?(Hash) && t['serverJudge'] == true }
    end

    # The landed globals of serverJudge targets (their outcome.setGlobal names). They join the sync_state
    # read-only list (merge_global_variables!) and server_owned_global_name?, so a client write of one is
    # dropped, while they stay out of SERVER_OWNED_GLOBAL_NAMES, so the client still reads them (LJ-02).
    # sync_state's narrow load has no scenario_data, so the list is memoised into player_state at creation
    # (seed_lure_globals!) and read from there; a game stored before the memo falls back to the scenario when
    # it is loaded. Only a scenario with serverJudge targets ever stores it.
    def server_lure_global_names
      names = player_state.is_a?(Hash) ? player_state['serverLureGlobals'] : nil
      return names.grep(String) if names.is_a?(Array)
      return [] unless has_attribute?(:scenario_data) && scenario_data.is_a?(Hash) && player_state.is_a?(Hash)

      found = self.class.lure_global_names_in(scenario_data)
      player_state['serverLureGlobals'] = found unless found.empty?
      found
    end

    # L2: sync_state's narrow load has no scenario_data, so a game stored without the memo (created before
    # LJ-B, or whose memo was lost) would read [] there and leave its landed global sync-writable. Called
    # from ensure_current_format! (scenario loaded): writes the memo once, under the row lock, only when a
    # serverJudge target exists and the memo is absent. A scenario with no lures never writes anything.
    def memoise_lure_globals!
      return unless has_attribute?(:scenario_data) && scenario_data.is_a?(Hash) && player_state.is_a?(Hash)
      return if player_state['serverLureGlobals'].is_a?(Array)
      return if self.class.lure_global_names_in(scenario_data).empty?

      with_lock do
        reload
        seed_lure_globals!(scenario_data) unless player_state['serverLureGlobals'].is_a?(Array)
        save!
      end
    end

    # L2: sync_state's narrow load has no scenario_data, so a game stored without the memo (created before
    # LJ-B, or whose memo was lost) would read [] there and leave its landed global sync-writable. Called
    # from ensure_current_format! (scenario loaded): writes the memo once, under the row lock, only when a
    # serverJudge target exists and the memo is absent. A scenario with no lures never writes anything.
    def memoise_lure_globals!
      return unless has_attribute?(:scenario_data) && scenario_data.is_a?(Hash) && player_state.is_a?(Hash)
      return if player_state['serverLureGlobals'].is_a?(Array)
      return if self.class.lure_global_names_in(scenario_data).empty?

      with_lock do
        reload
        seed_lure_globals!(scenario_data) unless player_state['serverLureGlobals'].is_a?(Array)
        save!
      end
    end

    # L2: sync_state's narrow load has no scenario_data, so a game stored without the memo (created before
    # LJ-B, or whose memo was lost) would read [] there and leave its landed global sync-writable. Called
    # from ensure_current_format! (scenario loaded): writes the memo once, under the row lock, only when a
    # serverJudge target exists and the memo is absent. A scenario with no lures never writes anything.
    def memoise_lure_globals!
      return unless has_attribute?(:scenario_data) && scenario_data.is_a?(Hash) && player_state.is_a?(Hash)
      return if player_state['serverLureGlobals'].is_a?(Array)
      return if self.class.lure_global_names_in(scenario_data).empty?

      with_lock do
        reload
        seed_lure_globals!(scenario_data) unless player_state['serverLureGlobals'].is_a?(Array)
        save!
      end
    end

    def seed_lure_globals!(data)
      found = self.class.lure_global_names_in(data)
      player_state['serverLureGlobals'] = found unless found.empty?
    end

    class_methods do
      def lure_global_names_in(data)
        targets = data.is_a?(Hash) ? data.dig('social', 'phishTargets') : nil
        Array(targets).flat_map do |t|
          next [] unless t.is_a?(Hash) && t['serverJudge'] == true

          sets = t.dig('outcome', 'setGlobal')
          sets.is_a?(Hash) ? sets.keys.grep(String) : []
        end.uniq.sort
      end
    end

    # Judge, record and answer one send. `input` is the permitted body (string keys). Returns
    # { status:, body: }. Saves once on a recorded send; the controller holds the row lock.
    def send_lure!(input)
      input = input.is_a?(Hash) ? input.stringify_keys : {}
      target_id = input['targetId']
      target = target_id.is_a?(String) ? server_lure_targets.find { |t| t['id'] == target_id } : nil
      # L4: a target without serverJudge and an id the scenario does not have answer alike, so the endpoint
      # does not reveal which ids exist.
      return lure_refusal(:not_found, 'unknown_target') unless target
      return lure_refusal(:unprocessable_entity, 'case_closed') if mission_completed?

      store = (player_state[STORE_KEY] ||= {})
      entry = store[target_id].is_a?(Hash) ? store[target_id] : nil
      return lure_replay(target, entry) if entry && entry['landed'] == true

      attempts = entry ? entry['attempts'].to_i : 0
      return lure_refusal(:too_many_requests, 'attempt_cap') if attempts >= ATTEMPT_CAP

      # Every well-formed request against a known target counts, whatever the verdict.
      entry = { 'attempts' => attempts + 1, 'landed' => false, 'reason' => 'invalid', 'at' => capture_now_ms }
      store[target_id] = entry

      # L4: the KO check comes before judging, so the refusal never confirms a landing.
      if lure_member_knocked_out?(target)
        entry['reason'] = 'member_ko'
        save!
        return lure_refusal(:unprocessable_entity, 'member_ko')
      end

      unless valid_send_message?(scenario_data, input)
        save!
        return lure_refusal(:unprocessable_entity, 'invalid')
      end

      verdict = LureJudge.verdict(self, target, input.slice(*SEND_KEYS))
      entry['reason'] = verdict[:reason]
      unless verdict[:ok]
        save!
        return lure_refusal(:unprocessable_entity, verdict[:reason])
      end
      unless verdict[:landed]
        save!
        hint = Array(target['hints']).grep(String).first
        return { status: :ok, body: lure_body(target, false, 'missed').merge(hint ? { hint: hint } : {}) }
      end

      entry['landed'] = true
      grant_lure!(target)
      save!
      { status: :ok, body: add_server_writes_to_answer!(lure_body(target, true, 'landed')) }
    end

    private

    # The stored verdict again, with the same server writes named so a client that missed the first answer
    # catches up. Nothing is written twice (the values are already true).
    def lure_replay(target, _entry)
      record_server_global_writes(lure_grant_keys(target))
      { status: :ok, body: add_server_writes_to_answer!(lure_body(target, true, 'landed').merge(replay: true)) }
    end

    def lure_body(target, landed, reason)
      body = { success: true, targetId: target['id'], landed: landed, reason: reason }
      toast = target.dig('outcome', 'landedToast')
      body[:toast] = toast if landed && toast.is_a?(String) && !toast.empty?
      body
    end

    # The client's refusal codes (LJ-C contract); internal reasons map onto them. member_ko is passed through
    # (the client words it).
    REFUSAL_CODES = { 'intel_not_held' => 'intel_missing', 'invalid' => 'bad_message', 'bad_subject' => 'bad_message',
                      'unsupported_message' => 'bad_message', 'unsupported_target' => 'bad_message',
                      'bad_pretext' => 'bad_message' }.freeze

    def lure_refusal(status, reason)
      { status: status, body: { success: false, refused: true, reason: REFUSAL_CODES.fetch(reason, reason) } }
    end

    # The landed global(s) plus the authored grant rows: set_global, value true, at most SERVER_GRANT_MAX, and
    # only a server-owned deduction global (the validator's set: server_owned_names, plus the target's own
    # landed global above). Worn, imported, credit and doom globals and other targets' landed globals are
    # skipped. The validator enforces the same; this is the runtime backstop.
    def lure_grant_keys(target)
      sets = target.dig('outcome', 'setGlobal')
      own = sets.is_a?(Hash) ? sets.keys.grep(String) : []
      rows = Array(target.dig('outcome', 'serverGrant')).first(SERVER_GRANT_MAX)
      granted = rows.filter_map do |r|
        next unless r.is_a?(Hash) && r['type'] == 'set_global' && r['value'] == true && r['key'].is_a?(String) && !r['key'].empty?
        next unless server_deduction_global_names.include?(r['key']) # L3: the validator's set only

        r['key']
      end
      (own + granted).uniq
    end

    def grant_lure!(target)
      write_server_globals!(lure_grant_keys(target).to_h { |k| [k, true] })
    end

    # The suspects whose cells' onEarn lists set a key this target grants: the grant opens that member's
    # mailbox, so a knocked-out member gets nothing (mirrors run_on_earn!'s guard).
    def lure_member_knocked_out?(target)
      return false unless deduction_case?

      keys = Array(target.dig('outcome', 'serverGrant')).filter_map { |r| r['key'] if r.is_a?(Hash) }
      return false if keys.empty?

      facts = BreakEscape::DeductionRoutes.intel_facts(scenario_data)
      (deduction_config['onEarn'] || {}).any? do |cell, list|
        next false unless Array(list).any? { |a| a.is_a?(Hash) && a['type'] == 'set_global' && keys.include?(a['key']) }

        suspect = facts.dig(cell, 'deduction', 'suspect')
        suspect.is_a?(String) && npc_defeated?(suspect)
      end
    end
  end
end
