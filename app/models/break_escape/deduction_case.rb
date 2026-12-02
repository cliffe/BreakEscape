module BreakEscape
  # The deduction case's server half, P10-S1 part (plan §5.14, §4.1 "What the browser receives" and
  # "Room and NPC data in a case"): the public view, the withholding of every tie between an item,
  # object or hook and a cell, the case record's `earned` list and the `deduction/fact` claim.
  #
  # Every method returns at once (or answers 404) when `scenario_data.dig('social', 'deduction')` is not
  # a Hash, so a scenario without a case is untouched (§4.10 invariant 6). Nothing here runs on the sync
  # row (it reads `scenario_data`); `earned_fact_ids`' union reads `player_state` only.
  #
  # player_state['deduction'] (the case record) is created on the first earn or deduction request,
  # server-written only. This packet writes `v` and `earned`; P10-S2/S3 add the verdict, close and
  # consequence fields of §5.14 "The case record".
  module DeductionCase
    extend ActiveSupport::Concern

    CELL_GLOBAL_PREFIX = 'se_intel_'.freeze
    FADE_PREFIX = 'deduction_faded_'.freeze
    CLAIM_VIAS = %w[npc object trigger timer osint mail].freeze
    ROUTE_CLAIM_VIAS = %w[object trigger timer].freeze

    # §4.1 "Kept as authored"; everything else in social.deduction stays on the server.
    PUBLIC_KEYS = %w[title verdictNoun suspects slots clues profiles guiltyCount brief verdicts closeHint closeRoute
                     tamperText nudge strings markedLabel earlyCollapse].freeze
    PUBLIC_STAKES_KEYS = %w[rigidity disclosure briefText scoreLine retry solvedTask].freeze
    PUBLIC_FAVOUR_KEYS = %w[unlockFact room item].freeze
    PUBLIC_DEBRIEF_KEYS = %w[heading].freeze

    # The authored case, or nil (no case, or scenario_data not loaded on this row).
    def deduction_config
      return nil unless has_attribute?(:scenario_data) && scenario_data.is_a?(Hash)

      d = scenario_data.dig('social', 'deduction')
      d.is_a?(Hash) ? d : nil
    end

    def deduction_case?
      !deduction_config.nil?
    end

    # The cell ids (intel facts with a `deduction` hash), in fact order.
    def deduction_cell_ids
      return [] unless deduction_case?

      BreakEscape::DeductionRoutes.cell_ids(scenario_data)
    end

    # The earned cells, from the case record only (player_state; safe on the sync row).
    def deduction_earned_cells
      rec = player_state.is_a?(Hash) ? player_state['deduction'] : nil
      rec.is_a?(Hash) ? Array(rec['earned']).grep(String) : []
    end

    def deduction_cell_faded?(id)
      globals = player_state.is_a?(Hash) ? player_state['globalVariables'] : nil
      globals.is_a?(Hash) && globals["#{FADE_PREFIX}#{id}"] == true
    end

    # The one earn point (§5.14 "Earning a cell"). Adds each cell id not already earned to the record's
    # `earned`, skipping a faded one when `fade_check` (every server-earned route; the claim judges its
    # route's `closedBy` instead). Does not save: every caller saves. Returns the ids newly earned.
    # P10-S2 adds `onEarn` here.
    def earn_cells!(ids, fade_check: true)
      return [] unless deduction_case?

      cells = deduction_cell_ids
      record = deduction_record!
      added = []
      Array(ids).grep(String).uniq.each do |id|
        next unless cells.include?(id)
        next if record['earned'].include?(id)
        next if fade_check && deduction_cell_faded?(id)

        record['earned'] << id
        added << id
      end
      added
    end

    # The client view of the case record (§5.14): `case` in route answers, `deductionCase` in the bootstrap.
    def deduction_client_case
      rec = deduction_record || {}
      verdicts = rec['verdicts'].is_a?(Hash) ? rec['verdicts'] : {}
      disclosed = rec['disclosed'] == true
      now = deduction_config&.dig('verdicts', 'reveal') == 'now'
      outcomes = verdicts.each_with_object({}) do |(s, v), out|
        next unless v.is_a?(Hash) && v['outcome'] && (disclosed || now)

        out[s] = v['outcome']
      end
      { 'verdicts' => verdicts.transform_values { |v| v.is_a?(Hash) ? v.slice('value', 'kind') : {} },
        'closed' => rec['closed'] == true, 'retry' => rec['retry'] || 'none', 'disclosed' => disclosed,
        'finished' => rec['finished'] == true, 'favours' => Array(rec['favours']), 'outcomes' => outcomes }
    end

    # Issued client effects whose `ded_ran:<token>` mark is not stored (§5.14 "Reload"): the payload only.
    def deduction_pending_effects
      rec = deduction_record || {}
      globals = player_state['globalVariables'].is_a?(Hash) ? player_state['globalVariables'] : {}
      Array(rec['effects']).select { |e| e.is_a?(Hash) && globals["ded_ran:#{e['token']}"] != true }.map(&:deep_dup)
    end

    # The reveal (§5.14 "The reveal's key layout"), once disclosed; nil before.
    def deduction_reveal
      rec = deduction_record
      return nil unless deduction_case? && rec.is_a?(Hash) && rec['disclosed'] == true

      config = deduction_config
      globals = player_state['globalVariables'].is_a?(Hash) ? player_state['globalVariables'] : {}
      suspects = (rec['verdicts'].is_a?(Hash) ? rec['verdicts'] : {}).transform_values do |v|
        v.slice('outcome', 'decided', 'deciders', 'settling', 'byCount')
      end
      notes = Array(config.dig('debrief', 'notes')).select do |n|
        n.is_a?(Hash) && (n['condition'].nil? || BreakEscape::ActionCondition.evaluate(n['condition'], globals))
      end
      favours = (config['favours'].is_a?(Hash) ? config['favours'] : {}).each_with_object({}) do |(s, f), out|
        out[s] = { 'debriefLine' => f['debriefLine'] } if f.is_a?(Hash) && f['debriefLine']
      end
      { 'suspects' => suspects, 'notes' => notes.map(&:deep_dup), 'favours' => favours,
        'closingLine' => config.dig('debrief', 'closingLine'), 'facts' => deduction_cell_entries(deduction_cell_ids) }
    end

    # The bootstrap's deduction keys, or {} without a case.
    def deduction_bootstrap_keys
      return {} unless deduction_case?

      out = { 'deductionCase' => deduction_client_case, 'deductionEffects' => deduction_pending_effects }
      reveal = deduction_reveal
      out['deductionReveal'] = reveal if reveal
      out
    end

    # The public-view step of filtered_scenario_for_bootstrap (§4.1): social.deduction becomes its public
    # view with the skeleton, unearned cells leave intelFacts, and every case tie leaves the payload.
    def apply_deduction_public_view!(filtered)
      config = deduction_config
      return filtered unless config && filtered.is_a?(Hash) && filtered['social'].is_a?(Hash)

      social = filtered['social']
      social['deduction'] = deduction_public_view(config)
      facts = social['intelFacts']
      if facts.is_a?(Hash)
        earned = deduction_earned_cells
        (deduction_cell_ids - earned).each { |id| facts.delete(id) }
      end
      withhold_case_ties!(filtered)
      filtered
    end

    def deduction_public_view(config)
      view = config.slice(*PUBLIC_KEYS).deep_dup
      if config['stakes'].is_a?(Hash)
        view['stakes'] = config['stakes'].slice(*PUBLIC_STAKES_KEYS).deep_dup
      end
      if config['debrief'].is_a?(Hash)
        view['debrief'] = config['debrief'].slice(*PUBLIC_DEBRIEF_KEYS).deep_dup
      end
      if config['favours'].is_a?(Hash)
        view['favours'] = config['favours'].transform_values { |f| f.is_a?(Hash) ? f.slice(*PUBLIC_FAVOUR_KEYS).deep_dup : {} }
      end
      view['skeleton'] = deduction_skeleton
      view
    end

    # { fact => { suspect, slot } }, one entry per cell in fact order, nothing else.
    def deduction_skeleton
      facts = BreakEscape::DeductionRoutes.intel_facts(scenario_data)
      deduction_cell_ids.each_with_object({}) do |id, out|
        d = facts[id]['deduction']
        out[id] = { 'suspect' => d['suspect'], 'slot' => d['slot'] }
      end
    end

    # §4.1 "Room and NPC data in a case": removes from a payload (a room, a container's contents, an
    # item, the bootstrap) what ties an item, object or hook to a cell. In place; returns the payload.
    def withhold_case_ties!(payload)
      return payload unless deduction_case?

      cells = deduction_cell_ids
      return payload if cells.empty?

      unearned = cells - deduction_earned_cells
      hook_re = cell_global_re(cells)
      unearned_re = unearned.empty? ? nil : cell_global_re(unearned)
      if payload.is_a?(Hash)
        %w[triggers timers].each do |key|
          payload[key] = payload[key].reject { |h| case_hook?(h, hook_re) } if payload[key].is_a?(Array)
        end
      end
      withhold_ties_walk(payload, nil, cells, unearned, hook_re, unearned_re)
      payload
    end

    # POST deduction/fact (§5.14 "Earning a cell"). Returns { status:, body: }; saves on an earn.
    def claim_deduction_fact!(params)
      return { status: :not_found, body: { error: 'no case' } } unless deduction_case?

      via = params['via'].to_s
      id = params['id'].to_s
      fact = params['fact'].is_a?(String) && !params['fact'].empty? ? params['fact'] : nil
      ids = fact ? [fact] : route_claim_ids(via, id, params['n'])
      refused = { status: :ok, body: { granted: false, facts: {} } }
      return refused if ids.empty?

      earned = deduction_earned_cells
      # A repeat (an earned cell) replays its entry; a route claim earns only the cells that pass
      passing = ids.select { |f| earned.include?(f) || deduction_claim_ok?(f, via, id) }
      return refused if passing.empty?

      added = earn_cells!(passing - earned, fade_check: false)
      save! if added.any?
      { status: :ok, body: { granted: true, facts: deduction_cell_entries(passing) } }
    end

    # The author-note-free entries of the given cells the player has earned.
    def deduction_cell_entries(ids)
      facts = BreakEscape::DeductionRoutes.intel_facts(scenario_data)
      held = deduction_earned_cells
      Array(ids).each_with_object({}) do |id, out|
        next unless held.include?(id) && facts[id].is_a?(Hash)

        entry = facts[id].deep_dup
        BreakEscape::AuthorNotes.strip_notes!(entry, BreakEscape::ScenarioSchema.at('#/definitions/socialIntelFact'))
        out[id] = entry
      end
    end

    private

    def deduction_record
      rec = player_state.is_a?(Hash) ? player_state['deduction'] : nil
      rec.is_a?(Hash) ? rec : nil
    end

    def deduction_record!
      rec = deduction_record
      return rec if rec && rec['earned'].is_a?(Array)

      rec ||= { 'v' => 1 }
      rec['earned'] = Array(rec['earned']).grep(String)
      player_state['deduction'] = rec
    end

    def route_claim_ids(via, id, n)
      return [] unless ROUTE_CLAIM_VIAS.include?(via)

      n = Integer(n, exception: false) if n.is_a?(String)
      return [] unless n.is_a?(Integer)

      grant = BreakEscape::DeductionRoutes.cell_grants(scenario_data, via, id).find { |g| g['n'] == n }
      grant ? grant['facts'].dup : []
    end

    # The claim checks: a cell, a declared and open route, then per via (§5.14).
    def deduction_claim_ok?(fact, via, id)
      return false unless CLAIM_VIAS.include?(via)

      entry = BreakEscape::DeductionRoutes.intel_facts(scenario_data)[fact]
      return false unless entry.is_a?(Hash) && entry['deduction'].is_a?(Hash)

      route = Array(entry['deduction']['routes']).find do |r|
        r.is_a?(Hash) && r['via'] == via && (%w[osint mail].include?(via) || r['id'] == id)
      end
      return false unless route
      return false if route['closedBy'].is_a?(String) && global_true?(route['closedBy'])

      case via
      when 'npc' then npc_encountered?(id)
      when 'object', 'trigger'
        room = BreakEscape::DeductionRoutes.room_of(scenario_data, route, story_texts: deduction_story_texts)
        room.is_a?(String) && player_reached_room?(room)
      else true
      end
    end

    def global_true?(name)
      globals = player_state['globalVariables']
      globals.is_a?(Hash) && globals[name] == true
    end

    def deduction_story_texts
      lambda do |npc|
        BreakEscape::AccessWork.offer_texts(npc) do |story_path|
          BreakEscape::InkStoryFile.find(story_path, compile: false) ||
            BreakEscape::InkStoryFile.ink_source(BreakEscape::Engine.root.join(story_path))
        end
      end
    end

    # Matches `se_intel_<cell>` for any of the cells, as a whole global name.
    def cell_global_re(cells)
      /#{Regexp.escape(CELL_GLOBAL_PREFIX)}(?:#{cells.map { |c| Regexp.escape(c) }.join('|')})(?![A-Za-z0-9_])/
    end

    def case_hook?(hook, hook_re)
      return false unless hook.is_a?(Hash)

      %w[eventPattern event on condition].any? do |k|
        v = hook[k]
        v = JSON.generate(v) unless v.nil? || v.is_a?(String)
        v.is_a?(String) && hook_re.match?(v)
      end
    end

    def condition_reads?(condition, re)
      return false if re.nil? || condition.nil?

      re.match?(condition.is_a?(String) ? condition : JSON.generate(condition))
    end

    # Top-down: an action list is rewritten before its nested lists are visited, so a confirm_action's
    # onConfirm grants are numbered in place with their parent list (DeductionRoutes.number_grants, the
    # same numbering as cell_grants and the claim).
    def withhold_ties_walk(node, key, cells, unearned, hook_re, unearned_re)
      case node
      when Hash
        if node['revealsFacts'].is_a?(Array)
          kept = node['revealsFacts'].reject { |f| unearned.include?(f) }
          kept.empty? && node['revealsFacts'].any? ? node.delete('revealsFacts') : node['revealsFacts'] = kept
        end
        node['eventMappings'] = node['eventMappings'].reject { |m| case_hook?(m, hook_re) } if node['eventMappings'].is_a?(Array)
        withhold_flag_rewards!(node, cells) if node.key?('flagRewards')
        withhold_board_lines!(node['commandBoard'], unearned_re) if node['commandBoard'].is_a?(Hash)
        node.each { |k, v| withhold_ties_walk(v, k, cells, unearned, hook_re, unearned_re) }
      when Array
        rewrite_cell_grants!(node, cells) if key != 'flagRewards' && node.any? { |a| cell_grant?(a, cells) }
        node.each { |v| withhold_ties_walk(v, key, cells, unearned, hook_re, unearned_re) }
      end
    end

    def cell_grant?(action, cells)
      return false unless action.is_a?(Hash)

      case action['type']
      when 'grant_fact' then cells.include?(action['fact'])
      when 'grant_facts' then action['facts'].is_a?(Array) && action['facts'].any? { |f| cells.include?(f) }
      when 'confirm_action' then Array(action['onConfirm']).any? { |a| cell_grant?(a, cells) }
      else false
      end
    end

    # The route form (§4.1): { type: grant_fact, route: n } (other keys such as `condition` kept);
    # grant_facts keeps `place` and its non-cell ids and gains `route`. Acts on the shipped copy.
    def rewrite_cell_grants!(actions, cells)
      grants = []
      BreakEscape::DeductionRoutes.number_grants(actions, cells, grants)
      grants.each do |g|
        action = g['action']
        if action['type'] == 'grant_fact'
          action.delete('fact')
          action.delete('entry')
        else
          action['facts'] = action['facts'].reject { |f| cells.include?(f) }
          action.delete('entries')
        end
        action['route'] = g['n']
      end
    end

    # A flag station's flagRewards: a cell grant_fact is removed, a grant_facts loses its cell ids.
    def withhold_flag_rewards!(node, cells)
      rewards = node['flagRewards']
      strip = lambda do |r|
        next r unless r.is_a?(Hash)
        next nil if r['type'] == 'grant_fact' && cells.include?(r['fact'])
        next r unless r['type'] == 'grant_facts' && r['facts'].is_a?(Array)

        kept = r['facts'].reject { |f| cells.include?(f) }
        kept.empty? ? nil : r.merge('facts' => kept)
      end
      case rewards
      when Array then node['flagRewards'] = rewards.map { |r| strip.call(r) }.compact
      when Hash then node['flagRewards'] = rewards.transform_values { |r| strip.call(r) }.compact
      end
    end

    # Text-form timeline entries and status-row states whose condition reads an unearned cell.
    def withhold_board_lines!(board, unearned_re)
      return if unearned_re.nil?

      if board['timeline'].is_a?(Array)
        board['timeline'] = board['timeline'].reject do |e|
          e.is_a?(Hash) && !e.key?('fact') && condition_reads?(e['condition'], unearned_re)
        end
      end
      Array(board['statusRows']).each do |row|
        next unless row.is_a?(Hash) && row['states'].is_a?(Array)

        row['states'] = row['states'].reject { |s| s.is_a?(Hash) && condition_reads?(s['condition'], unearned_re) }
      end
    end
  end
end
