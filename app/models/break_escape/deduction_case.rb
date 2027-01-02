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

    # Raised when the case cannot be graded (an invalid profile rule); the routes answer 422.
    class InvalidCase < StandardError; end

    CELL_GLOBAL_PREFIX = 'se_intel_'.freeze
    FADE_PREFIX = 'deduction_faded_'.freeze
    CLAIM_VIAS = %w[npc object trigger timer osint mail ops].freeze
    ROUTE_CLAIM_VIAS = %w[object trigger timer].freeze

    # §4.1 "Kept as authored"; everything else in social.deduction stays on the server.
    PUBLIC_KEYS = %w[title verdictNoun suspects slots clues profiles guiltyCount brief verdicts closeHint closeRoute
                     tamperText nudge strings showMarked markedLabel earlyCollapse countsView verdictBeat boardView countTip witnesses cluePopup skin casebook
                     cultists gate gates tiers holdDebriefUntil shot].freeze
    PUBLIC_STAKES_KEYS = %w[rigidity disclosure briefText scoreLine retry solvedTask].freeze
    PUBLIC_FAVOUR_KEYS = %w[unlockFact room item].freeze
    PUBLIC_QUEST_KEYS = %w[kind title want unlockFact room item stepLabels closedBy closedText handOver relic].freeze # personal quests (S4): the rest stays on the server
    PUBLIC_DEBRIEF_KEYS = %w[heading finishGoesOnLine finishEndsLine].freeze

    # The authored case, or nil (no case, or scenario_data not loaded on this row).
    def deduction_config
      return nil unless has_attribute?(:scenario_data) && scenario_data.is_a?(Hash)

      d = scenario_data.dig('social', 'deduction')
      d.is_a?(Hash) ? d : nil
    end

    # The case's `stakes` block, or {} when it is absent or not a Hash (a malformed scenario must not raise here).
    def deduction_stakes
      st = deduction_config.is_a?(Hash) ? deduction_config['stakes'] : nil
      st.is_a?(Hash) ? st : {}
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

    # The fade globals of the earned cells (both spellings), read-only to a client sync: a tamper the
    # client ran without knowing the server had earned the cell never fades it, so faded-and-held only
    # means a cell recovered after its fade (earned by a route that skips the fade check).
    # From player_state alone (the sync row has no scenario_data); `earned` holds cells only.
    def deduction_earned_fade_global_names
      deduction_earned_cells.flat_map { |id| ["#{FADE_PREFIX}#{id}", "ded_faded:#{id}"] }
    end

    def deduction_cell_faded?(id)
      globals = player_state.is_a?(Hash) ? player_state['globalVariables'] : nil
      globals.is_a?(Hash) && globals["#{FADE_PREFIX}#{id}"] == true
    end

    # The one earn point (§5.14 "Earning a cell"). Adds each cell id not already earned to the record's
    # `earned`, skipping a faded one when `fade_check` (every server-earned route; the claim judges its
    # route's `closedBy` instead). Does not save: every caller saves. Returns the ids newly earned.
    # Runs each new cell's `onEarn` (P10-S2). `origin` (clue rules 4.1): a Hash, or a callable taking the id,
    # stored for each newly earned cell as its first-found record (DeductionOrigins). `upgraded` (optional Array):
    # earned ids whose origin record this call replaced (a find over a told record) are pushed onto it; the return
    # value is still the newly earned ids only.
    def earn_cells!(ids, fade_check: true, origin: nil, upgraded: nil)
      return [] unless deduction_case?

      cells = deduction_cell_ids
      record = deduction_record!
      added = []
      Array(ids).grep(String).uniq.each do |id|
        next unless cells.include?(id)
        if record['earned'].include?(id)
          # extras 8: a find replaces a talk, heard or mail record; `upgraded` (an Array) learns which, so the caller saves
          upgraded&.push(id) if origin && record_deduction_origin!(id, origin)
          next
        end
        next if fade_check && deduction_cell_faded?(id)

        record['earned'] << id
        added << id
        record_deduction_origin!(id, origin) if origin
      end
      added.each { |id| run_on_earn!(id) }
      refresh_topic_clue_globals! if added.any? # clue rules 5.7: the engine-set ink values (no-op without topicClues)
      added
    end

    # §5.14 "Earning a cell": onEarn.<cell> once (token g:<cell>), set_global actions only, through the
    # split. A cell whose suspect is knocked out on the server records the token and runs nothing.
    # Milestone R1 EQ1: once the case is disclosed a cell earned later records the token and runs nothing;
    # while it is closed with a retry due the list is held (no token), and the retry's reopen runs it.
    def run_on_earn!(cell)
      list = deduction_config.dig('onEarn', cell)
      return unless list.is_a?(Array) && !list.empty?

      token = "g:#{cell}"
      return if deduction_ran?(token)

      rec = deduction_record || {}
      return if rec['closed'] == true && rec['disclosed'] != true

      deduction_mark_ran!(token)
      return if rec['disclosed'] == true

      suspect = BreakEscape::DeductionRoutes.intel_facts(scenario_data).dig(cell, 'deduction', 'suspect')
      return if suspect.is_a?(String) && deduction_knockouts != 'fight' && npc_defeated?(suspect)

      run_deduction_actions!(list.select { |a| a.is_a?(Hash) && a['type'] == 'set_global' }, token)
    end

    # The client view of the case record (§5.14): `case` in route answers, `deductionCase` in the bootstrap.
    # `earned` lists the earned cells only (never an unearned one, T10), so the runtime can make a
    # server-earned cell held when the answer that earned it never reached the browser (EQ13 R1 minor 3).
    def deduction_client_case
      rec = deduction_record || {}
      verdicts = rec['verdicts'].is_a?(Hash) ? rec['verdicts'] : {}
      disclosed = rec['disclosed'] == true
      now = deduction_config&.dig('verdicts', 'reveal') == 'now'
      outcomes = verdicts.each_with_object({}) do |(s, v), out|
        next unless v.is_a?(Hash) && v['outcome'] && (disclosed || now)

        out[s] = v['outcome']
      end
      # The "Deduced" stamp (plan 11.8): the profile a count-settled right call is stamped with, under the same gate
      deduced = verdicts.each_with_object({}) do |(s, v), out|
        next unless v.is_a?(Hash) && v['outcome'] && (disclosed || now) && v['deduced'].is_a?(Hash)

        out[s] = v['deduced']['profile']
      end
      earned = deduction_earned_cells & deduction_cell_ids
      # EQ19 R2-1: earned cells whose fade the server kept (recovered after a fade). Earned cells are already
      # held by the player, so this gives nothing away; the client clears only a local tamper not listed here.
      { 'verdicts' => verdicts.transform_values { |v| v.is_a?(Hash) ? v.slice('value', 'kind') : {} },
        'closed' => rec['closed'] == true, 'retry' => rec['retry'] || 'none', 'disclosed' => disclosed,
        'finished' => rec['finished'] == true, 'favours' => Array(rec['favours']), 'outcomes' => outcomes, 'deduced' => deduced,
        'earned' => earned, 'fadedEarned' => earned.select { |id| deduction_cell_faded?(id) } }.tap do |view|
        known = TopicClues.on?(scenario_data) ? topic_known_keys : []
        view['known'] = known if known.any? # topics with nothing left to ask about (topic_ask.rb)
        influence = influence_public_view
        view['influence'] = influence if influence
        picks = TopicClues.on?(scenario_data) ? topic_records_picks.select { |_pc, cell| earned.include?(cell) } : {}
        view['recordsPicks'] = picks if picks.any? # H7b R1: staff desks already copied from (held cells only)
        # EH1 "gone quiet": cell ids only, left out when empty so a case with nothing closed carries no new key
        reach = deduction_reach_cells
        view['quiet'] = reach[:quiet] if reach[:quiet].any?
        # Beside it: cell id => the authored closedText of the routes closed now, for a quiet cell that still has an open
        # route. Never an open route's text, a route id, global or NPC id. Left out when empty.
        view['quietText'] = reach[:text] if reach[:text].any?
        # `closed` is already the case-closed flag, so the cell list is `closedCells`: every route closed, shown as "Out of reach"
        view['closedCells'] = reach[:closed] if reach[:closed].any?
        # Clues by topic (plan B 3.1): the osint page holding the opening clue, where the browser first opens
        opening_page = topic_opening_page
        view['openingPage'] = opening_page if opening_page
        if deduction_config&.dig('quests').is_a?(Hash) # personal quests (S4): handed ids; S5: accused members and the finale stamp (no role, no state)
          view['quests'] = Array(rec['quests'])
          view['accused'] = deduction_accused_members
          # topicClues.earlyCatch: members stopped early on proof (each already beaten, so public)
          caught = Array(rec['earlyCatches']).grep(String)
          view['earlyCaught'] = caught.sort if caught.any?
          view['finale'] = deduction_finale?
          # lost fights that raised the tide, for the "Harder because" line (the key is left out at 0)
          lost = deduction_lost_fight_tide_count
          view['lostFights'] = lost if lost.positive?
          # PQ S7a: the open accusations (a reload mid-fight settles after the KO) and, once stamped, the credits
          view['fighting'] = deduction_fighting_members
          view['credits'] = deduction_served_credits if deduction_finale?
          # KO rule: the browser lays a search spot on a knocked-out member (the same for either role)
          view['searchBody'] = true if deduction_search_body?
        end
        # Clues by topic (4.3): everything the player has been told, in order. Never says whether an entry is true.
        view['heard'] = topic_heard.deep_dup if BreakEscape::TopicClues.on?(scenario_data)
      end
    end

    # The osint page key ("site.page", "site.person" for a social profile, or the site id for a page-less site) whose
    # blocks or posts carry `fact` equal to topicClues.opening.cell; nil without topicClues, an opening cell or such a
    # page. The opening cell is the clue every player holds from the start, so the key gives nothing away.
    def topic_opening_page
      cell = BreakEscape::TopicClues.config(scenario_data)&.dig('opening', 'cell')
      return nil unless cell.is_a?(String) && !cell.empty?

      holds = lambda do |node|
        case node
        when Hash then node['fact'] == cell || node.any? { |k, v| k != 'pages' && holds.call(v) }
        when Array then node.any? { |v| holds.call(v) }
        else false
        end
      end
      Array(scenario_data.dig('social', 'osint', 'sites')).each do |site|
        next unless site.is_a?(Hash) && site['id'].is_a?(String)

        page = Array(site['pages']).find { |pg| pg.is_a?(Hash) && pg['id'].is_a?(String) && holds.call(pg) }
        return "#{site['id']}.#{page['id']}" if page

        # A social site's profile page: the browser keys it by the profile's `person` (osint-model.js visiblePages)
        profile = Array(site['profiles']).find do |pr|
          pr.is_a?(Hash) && pr['person'].is_a?(String) && !pr['person'].empty? && holds.call(pr)
        end
        return "#{site['id']}.#{profile['person']}" if profile
        return site['id'] if holds.call(site)
      end
      nil
    end

    # How many lost fights raised the tide: the doom record's apply count of each source the lost-fight list
    # (`accusation.onLost`) names with a rise. A lost fight past the source's repeat cost nothing and is not counted.
    def deduction_lost_fight_tide_count
      applied = doom_record && doom_record['applied']
      sources = doom_model_config && doom_model_config['sources']
      return 0 unless applied.is_a?(Hash) && sources.is_a?(Hash)

      actions = Array(deduction_config.dig('accusation', 'onLost'))
      ids = actions.filter_map { |a| a['source'].to_s if a.is_a?(Hash) && a['type'] == 'doom_add' }.uniq
      ids.sum { |id| sources.dig(id, 'amount').to_i.positive? ? applied[id].to_i : 0 }
    end

    # Issued client effects whose `ded_ran:<token>` mark is not stored (§5.14 "Reload"): the payload only.
    def deduction_pending_effects
      rec = deduction_record || {}
      globals = player_state['globalVariables'].is_a?(Hash) ? player_state['globalVariables'] : {}
      Array(rec['effects']).select { |e| e.is_a?(Hash) && !deduction_effect_ran?(e['token'], globals) }.map(&:deep_dup)
    end

    # The reveal (§5.14 "The reveal's key layout"), once disclosed; nil before.
    def deduction_reveal
      rec = deduction_record
      return nil unless deduction_case? && rec.is_a?(Hash) && rec['disclosed'] == true

      config = deduction_config
      globals = player_state['globalVariables'].is_a?(Hash) ? player_state['globalVariables'] : {}
      suspects = (rec['verdicts'].is_a?(Hash) ? rec['verdicts'] : {}).transform_values do |v|
        v.slice('outcome', 'decided', 'deciders', 'settling', 'outOfReach', 'byCount', 'profiles', 'deduced')
      end
      notes = Array(config.dig('debrief', 'notes')).select do |n|
        n.is_a?(Hash) && (n['condition'].nil? || BreakEscape::ActionCondition.evaluate(n['condition'], globals))
      end
      favours = (config['favours'].is_a?(Hash) ? config['favours'] : {}).each_with_object({}) do |(s, f), out|
        out[s] = { 'debriefLine' => f['debriefLine'] } if f.is_a?(Hash) && f['debriefLine']
      end
      { 'suspects' => suspects, 'notes' => notes.map(&:deep_dup), 'favours' => favours,
        'closingLine' => config.dig('debrief', 'closingLine'),
        # MCI B R2 (M1): the past-tense line of a hearsay item that proved false travels only here
        # Mythos clues: "Mythos was wrong about {name}: {slot}." for each wrong pick (MythosClues), reveal only
        'hearsayLines' => BreakEscape::DeductionRoutes.hearsay_debrief_lines(scenario_data).merge(mythos_reveal_lines),
        # EQ19: every cell, missed ones included, so the debrief names the clues the player missed
        'facts' => deduction_cell_entries(deduction_cell_ids, all: true) }
    end

    # The bootstrap's deduction keys, or {} without a case.
    def deduction_bootstrap_keys
      return {} unless deduction_case?

      out = { 'deductionCase' => deduction_client_case, 'deductionEffects' => deduction_pending_effects }
      reveal = deduction_reveal
      if reveal
        out['deductionReveal'] = reveal
        out['deductionFinishEnds'] = deduction_finish_ends? # only once disclosed (m5)
      end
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
      facts.each_value { |e| BreakEscape::DeductionRoutes.strip_debrief_text!(e) } if facts.is_a?(Hash)
      if facts.is_a?(Hash)
        earned = deduction_earned_cells
        (deduction_cell_ids - earned).each { |id| facts.delete(id) }
        add_deduction_origins!(facts) # clue rules 4.3: each held fact carries its first-found record
      end
      withhold_case_ties!(filtered)
      filtered
    end

    # roleSets.rules.questConfirm, or topicClues.questConfirm in a topic-clue case (which may not declare roleSets):
    # "vouch", or { body, confirm, cancel } strings with an optional heading. Anything else is nil (no popup, as before). Only these keys reach the browser.
    def self.quest_confirm_setting(config)
      path = config.is_a?(Hash) && config['topicClues'].is_a?(Hash) ? %w[topicClues] : %w[roleSets rules]
      qc = config.is_a?(Hash) ? config.dig(*path, 'questConfirm') : nil
      return 'vouch' if qc == 'vouch'
      return nil unless qc.is_a?(Hash) && %w[body confirm cancel].all? { |k| qc[k].is_a?(String) && qc[k].strip != '' }
      return nil if qc.key?('heading') && !qc['heading'].is_a?(String)

      qc.slice('heading', 'body', 'confirm', 'cancel')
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
        view['favours'] = config['favours'].transform_values do |f|
          next {} unless f.is_a?(Hash)
          next f.slice(*PUBLIC_FAVOUR_KEYS).deep_dup unless f['kind'] == 'favour'

          pub = f.slice(*PUBLIC_FAVOUR_KEYS, 'kind', 'title', 'want', 'room').deep_dup
          labels = Array(f['steps']).first(2).map { |st| st.is_a?(Hash) && st['label'].is_a?(String) ? st['label'] : '' }
          pub['stepLabels'] = labels if labels.any?(&:present?)
          pub
        end
      end
      if config['quests'].is_a?(Hash)
        view['quests'] = config['quests'].transform_values do |q|
          next {} unless q.is_a?(Hash)

          pub = q.slice(*PUBLIC_QUEST_KEYS).deep_dup
          # an optional plain-words label per step; the step's kind and id stay on the server
          labels = Array(q['steps']).first(2).map { |st| st.is_a?(Hash) && st['label'].is_a?(String) ? st['label'] : '' }
          pub['stepLabels'] = labels if labels.any?(&:present?)
          pub
        end
      end
      # B2: the hand-over warning. The scenario's own setting, the same for every suspect, so it names no role.
      qc = DeductionCase.quest_confirm_setting(config)
      view['questConfirm'] = qc unless qc.nil?
      view['skeleton'] = deduction_skeleton
      # A constant flag, never an id, because an id names the deal: each game holds only its own deal's hearsay card.
      # It follows roleSets being declared, so it reads the same in every deal of a scenario. With it, #grant_fact on a
      # fact the browser does not hold is claimed from the talking NPC and the server decides (claim_hearsay_fact!).
      # A topic case listing a plain fact as an opener or story mark sets it too (authored, so the same in every deal).
      view['hearsayClaims'] = true if config['roleSets'].is_a?(Hash) || topic_talk_fact_ids.any?
      tc_view = topic_clues_public_view
      view['topicClues'] = tc_view if tc_view
      view
    end

    # Clues by topic, the browser's slice (ENGINE_PLAN_A.md 1.4, BE0's additions of 27 Dec), built fresh, never a slice of
    # the stored Hash. nil without topicClues, and nil when the case was not dealt (plan A 6.3: not_dealt).
    # Never here: clue texts or said lines, readers, dealt, undealt, the seed, opener fact ids, which clues are hidden,
    # chat frames, or any answer (contacts carry contact ids only; the record's `asked` and `breakIns` maps hold answers; only their keys come out).
    def topic_clues_public_view
      data = scenario_data
      return nil unless BreakEscape::TopicClues.dealt(data)

      tc = BreakEscape::TopicClues.config(data)
      suspects = deduction_suspects
      rec = deduction_record || {}
      asked = rec['asked'].is_a?(Hash) ? rec['asked'].keys.grep(String) : []
      used = rec['breakIns'].is_a?(Hash) ? rec['breakIns'].keys : []
      held = Set.new(earned_fact_ids)
      out = { 'tiles' => tc['tiles'].is_a?(Hash) ? tc['tiles'].deep_dup : {},
              'openers' => suspects.to_h { |s| [s, topic_opener_held?(s, held)] },
              'asked' => asked }
      if tc['breakIns'].is_a?(Hash)
        out['breakIns'] = tc['breakIns'].each_with_object({}) do |(s, b), acc|
          next unless suspects.include?(s) && b.is_a?(Hash)

          acc[s] = { 'object' => b['object'], 'name' => b['name'], 'used' => used.include?(s) }
        end
      end
      contacts = topic_view_contacts(tc, suspects)
      out['contacts'] = contacts unless contacts.empty?
      if tc['storyMarks'].is_a?(Hash)
        out['storyMarks'] = tc['storyMarks'].select { |s, id| suspects.include?(s) && id.is_a?(String) }
      end
      cap = tc.dig('askCap', 'perSpeaker')
      influence = influence_public_view
      if influence
        out['influence'] = influence # replaces the cap and the ask cost
      else
        if cap.is_a?(Integer)
          out['askCap'] = cap
          out['askCount'] = topic_ask_counts
        end
        out['askCost'] = true if tc['askCost'].is_a?(Hash)
      end
      out['chat'] = tc['chat'].except('frames').deep_dup if tc['chat'].is_a?(Hash)
      out
    end

    # { suspect => { 'phone' => npc id, 'email' => correspondent id } }: which contact is which suspect, so the menu can
    # ask by phone or email. Contact ids only (the page already has those NPCs), rebuilt key by key.
    def topic_view_contacts(tc, suspects)
      return {} unless tc['contacts'].is_a?(Hash)

      tc['contacts'].each_with_object({}) do |(s, c), acc|
        next unless suspects.include?(s) && c.is_a?(Hash)

        entry = %w[phone email].each_with_object({}) { |k, e| e[k] = c[k] if c[k].is_a?(String) && !c[k].empty? }
        acc[s] = entry unless entry.empty?
      end
    end

    # { fact => { suspect, slot } }, one entry per cell in fact order, nothing else (§4.1). A fact's
    # `deduction` names its clue, never a slot: the slot comes from `clues[<clue>].slot`, and the clue
    # id itself stays on the server.
    def deduction_skeleton
      return {} unless deduction_case?

      facts = BreakEscape::DeductionRoutes.intel_facts(scenario_data)
      clues = deduction_config['clues']
      clues = {} unless clues.is_a?(Hash)
      deduction_cell_ids.each_with_object({}) do |id, out|
        d = facts[id]['deduction']
        clue = clues[d['clue']]
        out[id] = { 'suspect' => d['suspect'], 'slot' => clue.is_a?(Hash) ? clue['slot'] : nil }
        gates = skeleton_gates(d)
        out[id]['gates'] = gates if gates
      end
    end

    # The closedBy names of a cell's routes, one list per route, only when EVERY route has one: the browser can then
    # tell from live globals that the cell is out of reach (the casebook's "out of reach" tile) without being told
    # where any route is. A cell with an always-open route, or none, carries nothing.
    def skeleton_gates(deduction)
      routes = deduction['routes']
      return nil unless routes.is_a?(Array) && routes.any?

      lists = routes.map { |r| r.is_a?(Hash) ? Array(r['closedBy']).select { |g| g.is_a?(String) } : [] }
      # Sent only when every route of an unheld cell is closable. Each list is deduplicated and sorted, and so is the set of
      # lists, so the gate names do not show how many routes the cell has or which route each global belongs to.
      lists.all?(&:any?) ? lists.map { |l| l.uniq.sort }.uniq.sort : nil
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
      # One cell list and one fact map for the whole payload walk (J3 R2 m2): withhold_route_facts! asks
      # route_object_faded? for every route object, which would otherwise rebuild both per missing fact.
      with_route_walk(cells) { withhold_ties_walk(payload, nil, cells, unearned, hook_re, unearned_re) }
      payload
    end

    # Runs the block with one memoised cell list and fact map, and puts back whatever memo was there before (J3 R1 m3), so
    # a walk nested in another leaves the outer walk's memo alone.
    def with_route_walk(cell_ids)
      previous = @route_walk
      @route_walk = { cell_ids: cell_ids, facts: BreakEscape::DeductionRoutes.intel_facts(scenario_data) }
      yield
    ensure
      @route_walk = previous
    end

    # POST deduction/fact (§5.14 "Earning a cell"). Returns { status:, body: }; saves on an earn.
    def claim_deduction_fact!(params)
      return { status: :not_found, body: { error: 'no case' } } unless deduction_case?

      via = params['via'].to_s
      id = params['id'].to_s
      fact = params['fact'].is_a?(String) && !params['fact'].empty? ? params['fact'] : nil
      refused = { status: :ok, body: { granted: false, facts: {} } }
      return claim_hearsay_fact!(fact, via, id, refused) if fact && dealt_hearsay_intel_ids.include?(fact)
      return claim_topic_talk_fact!(fact, via, id, refused) if fact && topic_talk_fact_ids.include?(fact)

      ids = fact ? [fact] : route_claim_ids(via, id, params['n'])
      return refused if ids.empty?

      earned = deduction_earned_cells
      # A repeat (an earned cell) replays its entry; a route claim earns only the cells that pass
      passing = ids.select { |f| earned.include?(f) || deduction_claim_ok?(f, via, id) }
      return refused if passing.empty?

      held_before = route_held_object_ids
      added = earn_cells!(passing - earned, fade_check: false, origin: ->(f) { claim_origin(f, via, id) })
      # extras 8: a held cell claimed again along one of its own open routes may turn a told record into a find. A replay
      # (an earned id passes without a route check) never does: claim_origin answers 'found' for any object id.
      upgraded = (passing & earned).select do |f|
        deduction_claim_ok?(f, via, id) && record_deduction_origin!(f, claim_origin(f, via, id))
      end
      save! if added.any? || upgraded.any?
      body = { granted: true, facts: deduction_cell_entries(passing) }
      object_text = object_text_answer(via, id, passing)
      body[:objectText] = object_text if object_text
      # MCI J (M1): the route objects this grant just made fully held, in this answer only (never stored, never re-sent)
      became_held = route_held_object_ids - held_before
      body[:routeHeld] = became_held.sort if became_held.any?
      { status: :ok, body: body }
    end

    # A dealt hearsay claim (roleSets): the NPC who says it earns it onto earnedFacts, never the record's `earned`, so it
    # is never a cell (no count, verdict, favour, quiet/closed list or onEarn sees it). A repeat replays the entry.
    def claim_hearsay_fact!(fact, via, npc_id, refused)
      held = Array(player_state['earnedFacts']).include?(fact)
      return refused unless held || hearsay_claim_ok?(fact, via, npc_id)

      save! if !held && stamp_earned_facts!([fact], origin: talk_origin(npc_id, how: 'heard')).any?
      { status: :ok, body: { granted: true, facts: { fact => public_intel_entry(fact) } } }
    end

    # Clues by topic: a plain fact the case lists as an opener or story mark ("she trusts you"), told by the NPC whose own
    # story grants it. Earned onto earnedFacts with a talk origin, never a cell; the answer has a hearsay claim's shape,
    # and the refusal is the same as any other. A repeat replays. The tc_ globals it changes ride the answer.
    def claim_topic_talk_fact!(fact, via, npc_id, refused)
      held = Array(player_state['earnedFacts']).include?(fact)
      return refused unless held || topic_talk_claim_ok?(fact, via, npc_id)

      save! if !held && stamp_earned_facts!([fact], origin: talk_origin(npc_id)).any?
      { status: :ok, body: { granted: true, facts: { fact => public_intel_entry(fact) } } }
    end

    # MCI J (M1): the ids of the scenario's route objects (and takeable route items) whose every `routeFacts` entry
    # the player holds, minus those marked `routeKeepsText`, in rooms the player has reached. Computed from the stored
    # scenario, never sent whole.
    def route_held_object_ids
      route_object_ids { |node| route_object_held?(node) }
    end

    # MCI J2 (J R1 m4): the ids of the route objects whose preview is dead: not held, and every fact still missing is a
    # cell a tamper destroyed (deduction_faded_*), so nothing is left to learn there. Same scope as route_held_object_ids.
    def route_faded_object_ids
      route_object_ids { |node| route_object_faded?(node) }
    end

    def route_object_ids
      return [] unless deduction_case?

      # One cell list and one fact map for the whole walk (J2 R1 m3), not one rebuild per fact per object.
      with_route_walk(deduction_cell_ids) do
        out = []
        (scenario_data['rooms'] || {}).each do |room_id, room|
          # Only rooms the player has reached (as the room fetch reads it): an unreached room's objects pick up their flag
          # from the bootstrap or the room fetch when it loads, and a claim answer must not name them (m1)
          next unless player_reached_room?(room_id)

          Array(room.is_a?(Hash) ? room['objects'] : nil).each do |obj|
            next unless obj.is_a?(Hash)

            out << obj['id'] if obj['id'].is_a?(String) && yield(obj)
            next if route_container_closed?(obj) # naming an item inside would say what the box holds

            Array(obj['contents']).each { |c| out << c['id'] if c.is_a?(Hash) && c['id'].is_a?(String) && yield(c) }
          end
        end
        out.uniq
      end
    end

    def route_cell_ids
      @route_walk ? @route_walk[:cell_ids] : deduction_cell_ids
    end

    def route_intel_facts
      @route_walk ? @route_walk[:facts] : BreakEscape::DeductionRoutes.intel_facts(scenario_data)
    end

    # An intel fact the player holds: an earned cell, or a non-cell fact whose se_intel_ global is true or that sits on
    # the earned list.
    def route_fact_held?(id)
      return deduction_earned_cells.include?(id) if route_cell_ids.include?(id)

      global_true?("#{CELL_GLOBAL_PREFIX}#{id}") || Array(player_state['earnedFacts']).include?(id)
    end

    # True when the node lists at least one routeFacts entry, all held, and does not keep its own text.
    def route_object_held?(node)
      facts = node['routeFacts']
      return false unless facts.is_a?(Array) && facts.any? && facts.all? { |f| f.is_a?(String) && !f.empty? }
      return false if node['routeKeepsText'] == true
      # An unopened box never gets the line: either answer would tell whether there is something inside. A sign-in PC
      # never gets it at all: its profiles and shares hold files the untaken check does not read.
      return false if BreakEscape::Game.login_pc?(node) || route_container_closed?(node)
      # T4 1a: "nothing here you don't already have" is false while a takeable item is still inside
      return false if route_untaken_item?(node)

      facts.all? { |f| route_fact_held?(f) }
    end

    # A container the player cannot see into: a sign-in PC with no live session, a closed second step, or locked and
    # not opened. Nothing sent to the client may depend on what is inside one.
    def route_container_closed?(node)
      id = (node['id'] || node['name']).to_s
      return session_access(id).nil? if BreakEscape::Game.login_pc?(node)

      step_closed_gated?(node) || (node['locked'] == true && !object_unlocked?(id))
    end

    # True when the object (or a container inside it) may still hold a takeable item the player does not hold. A shipped
    # copy may have lost its contents (a locked container's are stripped), so the stored object is read by id then, and
    # contents that cannot be read count as maybe. A container inside that is closed (or a sign-in PC) counts too,
    # empty or not. An item that was taken and has since left the inventory (handed in) reads as untaken again, which
    # only shows the object's own text, never a false line.
    def route_untaken_item?(node)
      contents = node['contents'].is_a?(Array) && node['contents'].any? ? node['contents'] : route_stored_contents(node['id'])
      return true if contents.nil? && node['hasContents'] == true

      Array(contents).any? do |item|
        next false unless item.is_a?(Hash)
        # A takeable item (box or not) counts until it is held; one in hand, opened or not, leaves nothing behind
        next !route_item_held?(item) if item['takeable'] == true

        box = item.key?('contents') || item['hasContents'] == true
        next true if box && (BreakEscape::Game.login_pc?(item) || route_container_closed?(item))

        route_untaken_item?(item)
      end
    end

    # An item with no id is matched by type and name, as the inventory matches it
    def route_item_held?(item)
      return deduction_holds_item?(item['id']) if item['id'].is_a?(String) && !item['id'].empty?

      rows = Array(player_state['inventory']).map { |r| r.is_a?(Hash) && r['scenarioData'].is_a?(Hash) ? r['scenarioData'] : r }
      BreakEscape::ItemIdentity.held_in?(item, rows)
    end

    # The authored contents of the room object (or nested item) with this id, or nil.
    def route_stored_contents(id)
      return nil unless id.is_a?(String) && !id.empty?

      find = lambda do |list|
        Array(list).each do |obj|
          next unless obj.is_a?(Hash)
          return obj['contents'] if obj['id'] == id

          found = obj['contents'].is_a?(Array) ? find.call(obj['contents']) : nil
          return found if found
        end
        nil
      end
      (scenario_data['rooms'] || {}).each_value do |room|
        found = room.is_a?(Hash) ? find.call(room['objects']) : nil
        return found if found
      end
      nil
    end

    # True when the node lists routeFacts, does not keep its own text, is not held, and every fact it still lacks is a
    # cell that a tamper destroyed: every one of its routes is closed, and every global closing them is a fade global
    # (J2 R1 B1). A fade that leaves a route open (a second object, a person) does not destroy the cell, so the object
    # keeps its normal preview. A held object reads as held first; one fact still open keeps the "may show" preview.
    def route_object_faded?(node)
      facts = node['routeFacts']
      return false unless facts.is_a?(Array) && facts.any? && facts.all? { |f| f.is_a?(String) && !f.empty? }
      return false if node['routeKeepsText'] == true

      missing = facts.reject { |f| route_fact_held?(f) }
      missing.any? && missing.all? { |f| route_cell_ids.include?(f) && deduction_cell_destroyed?(f, route_intel_facts) }
    end

    FADE_GLOBAL_PREFIXES = [FADE_PREFIX, 'ded_faded:'].freeze

    # Every route of the cell is closed by a true global (the route test of deduction_cell_out_of_reach?, without its
    # fade shortcut), and the globals doing the closing are all fade globals. A cell with no routes is never gone.
    def deduction_cell_destroyed?(fact, facts)
      routes = facts.dig(fact, 'deduction', 'routes')
      return false unless routes.is_a?(Array) && routes.any?

      closing = routes.map do |r|
        r.is_a?(Hash) ? Array(r['closedBy']).select { |g| g.is_a?(String) && global_true?(g) } : []
      end
      return false if closing.any?(&:empty?)

      closing.flatten.all? { |g| FADE_GLOBAL_PREFIXES.any? { |pre| g.start_with?(pre) } }
    end

    # Joined server review, major 1: an objectTexts object (a room object, a container's item, a carried or dropped
    # copy) carries its dealt text only once its cell is earned, or when its entry is inSight and the object is open,
    # reachable and in a room the player has reached (as the claim reads it; a preview never counts). Otherwise the
    # field holds the author's words, and the claim that earns the cell sends the dealt text (object_text_answer). The
    # node gains no key either way, so a withheld text looks the same as a shown one.
    def withhold_object_text!(node)
      entries = object_text_entries
      entry = entries.empty? ? nil : entries[node['id']]
      return unless entry
      # An earned clue says so, so its reader opens with no wait. Only earned ones: it marks no hidden clue.
      node['clueEarned'] = true if deduction_earned_cells.include?(entry['cell'])

      field = entry['field'].is_a?(String) ? entry['field'] : BreakEscape::TopicObjectTexts::DEFAULT_FIELD
      return unless node.key?(field) && !object_text_shown?(node['id'], entry)

      authored = BreakEscape::TopicObjectTexts.authored_text(scenario_data, node['id'])
      authored ? node[field] = authored : node.delete(field)
    end

    def object_text_entries
      return BreakEscape::TopicObjectTexts.entries(scenario_data) unless @route_walk

      @route_walk[:object_texts] ||= BreakEscape::TopicObjectTexts.entries(scenario_data)
    end

    def object_text_shown?(obj_id, entry)
      return true if deduction_earned_cells.include?(entry['cell'])
      return false unless entry['inSight'] == true

      room = BreakEscape::DeductionRoutes.object_room(scenario_data, obj_id)
      room.is_a?(String) && player_reached_room?(room) && !route_box_shut?(obj_id) && route_item_reachable?(obj_id)
    end

    # The dealt text of an objectTexts object whose cell this claim granted, for the page's reader: { id, field, text },
    # sent for every such object (open or shut before, in sight or not), so the answer marks no hidden clue. nil otherwise.
    def object_text_answer(via, id, granted)
      return nil unless via == 'object'

      entry = BreakEscape::TopicObjectTexts.entries(scenario_data)[id]
      return nil unless entry && granted.include?(entry['cell'])

      field = entry['field'].is_a?(String) ? entry['field'] : BreakEscape::TopicObjectTexts::DEFAULT_FIELD
      text = BreakEscape::DeductionRoutes.find_object(scenario_data, id)&.dig(field)
      text.is_a?(String) ? { id: id, field: field, text: text } : nil
    end

    # §4.1 for the route list: the ids of the cells an object offers never ship. The shipped copy carries only
    # `routeHeld: true` once every one is held, and nothing otherwise.
    def withhold_route_facts!(node)
      held = route_object_held?(node)
      faded = !held && route_object_faded?(node)
      node.delete('routeFacts')
      node.delete('routeKeepsText')
      # A bare marker (MCI J, finding A): a terminal that opens straight into a minigame shows the object's preview or held
      # line there. It says an object is a route object, not what it offers.
      node['routeObject'] = true
      node['routeHeld'] = true if held
      node['routeFaded'] = true if faded
    end

    # The author-note-free entries of the given cells the player has earned; with `all`, of every given
    # cell (the reveal only, sent once the case is disclosed, EQ19).
    def deduction_cell_entries(ids, all: false)
      facts = BreakEscape::DeductionRoutes.intel_facts(scenario_data)
      held = deduction_earned_cells
      Array(ids).each_with_object({}) do |id, out|
        next unless (all || held.include?(id)) && facts[id].is_a?(Hash)

        entry = facts[id].deep_dup
        BreakEscape::AuthorNotes.strip_notes!(entry, BreakEscape::ScenarioSchema.at('#/definitions/socialIntelFact'))
        BreakEscape::DeductionRoutes.strip_debrief_text!(entry)
        origin = deduction_origin(id)
        entry['origin'] = origin.deep_dup if origin
        out[id] = entry
      end
    end

    # ------------------------------------------------------------------ P10-S2: verdicts and consequences

    OUTCOME_LISTS = { 'right_guilty' => 'onRightGuilty', 'wrong_guilty' => 'onWrongGuilty',
                      'missed_guilty' => 'onMissedGuilty', 'right_clear' => 'onRightClear' }.freeze
    WRONG_OUTCOMES = %w[wrong_guilty missed_guilty].freeze
    VERDICT_KINDS = %w[accuse report ko act trust final].freeze
    # PQ S7a: the finale's fixed server-written globals (the stamp's display values and the opt-in latch)
    FINALE_SERVER_GLOBALS = %w[pq_all_revealed pq_finale_tier pq_altar_waves pq_wrong_kos].freeze
    FIXED_SERVER_GLOBALS = %w[deduction_closed deduction_wrong_calls deduction_missed deduction_right
                              deduction_solved].freeze
    # Keys a server-run action loses before it goes to the browser as an effect (already read here).
    EFFECT_DROP_KEYS = %w[at cost condition].freeze
    # The tokens of Finish's client effects (P10-S3): the collected lists, the escalation close halves, onClose.
    FINISH_TOKEN_RE = /\A(?:c:.+|e:\d+:c|close)\z/

    class_methods do
      # Every deduction action list of a case (§4.1): the outcome lists, each suspect's own lists, the
      # escalation steps, onClose, onEarn and the favours' reward and onBackfire.
      def deduction_action_lists_in(config)
        return [] unless config.is_a?(Hash)

        stakes = config['stakes'].is_a?(Hash) ? config['stakes'] : {}
        lists = OUTCOME_LISTS.values.map { |k| stakes[k] }
        (stakes['suspects'].is_a?(Hash) ? stakes['suspects'] : {}).each_value do |own|
          lists.concat(OUTCOME_LISTS.values.map { |k| own[k] }) if own.is_a?(Hash)
        end
        Array(stakes['escalation']).each { |step| lists << step['actions'] if step.is_a?(Hash) }
        lists << stakes['onClose']
        (config['onEarn'].is_a?(Hash) ? config['onEarn'] : {}).each_value { |l| lists << l }
        (config['favours'].is_a?(Hash) ? config['favours'] : {}).each_value do |f|
          lists.push(f['reward'], f['onBackfire']) if f.is_a?(Hash)
        end
        (config['quests'].is_a?(Hash) ? config['quests'] : {}).each_value do |q|
          lists.push(q['reward'], q['onReveal'], q['onBeaten'], q['onWronged']) if q.is_a?(Hash)
        end
        if config['accusation'].is_a?(Hash)
          acc = config['accusation']
          lists << acc['onLost']
          # PQ S7a: the go-below lists run on the server too (their set_global keys become server-owned)
          og = acc['onGoBelow'].is_a?(Hash) ? acc['onGoBelow'] : {}
          lists.push(og['always'], og['perStanding'], og['perAltar'])
          (og['byTier'].is_a?(Hash) ? og['byTier'] : {}).each_value { |l| lists << l }
        end
        lists.select { |l| l.is_a?(Array) }
      end

      def deduction_actions_of_type(config, type)
        deduction_action_lists_in(config).flatten.select { |a| a.is_a?(Hash) && a['type'] == type }
      end

      # §4.4: every global the server writes for the case. [] without social.deduction.
      def deduction_global_names_in(data)
        config = data.is_a?(Hash) ? data.dig('social', 'deduction') : nil
        return [] unless config.is_a?(Hash)

        names = FIXED_SERVER_GLOBALS.dup
        Array(config['suspects']).grep(String).each do |s|
          names.push("deduction_verdict_#{s}", "deduction_outcome_#{s}", "deduction_favour_#{s}")
        end
        # Personal quests (S4): role-neutral, the same list for every deal
        if config['quests'].is_a?(Hash) && config['quests'].any?
          config['quests'].each_key { |s| names.push("pq_#{s}_handed", "pq_#{s}_revealed") }
          names.push('pq_gate_count', 'pq_seal', 'pq_finale', 'pq_wrong_ko_finale', *FINALE_SERVER_GLOBALS)
          fg = config.dig('accusation', 'finaleGlobals')
          fg.each_key { |k| names << k.to_s } if fg.is_a?(Hash)
          config['quests'].each_key { |s| names.push("pq_#{s}_beaten", "pq_#{s}_wronged") }
          # B2: a cultist's hand-in (deduction_complete_quest!) and a lost fight (apply_lost_fight!)
          config['quests'].each_key { |s| names.push("pq_#{s}_helped", "pq_#{s}_lost") }
        end
        deduction_actions_of_type(config, 'set_global').each { |a| names << a['key'].to_s if a['key'].present? }
        # EH1 revolver: the rounds count, written only by the shot route and the run's seed
        rounds = BreakEscape::DeductionAccusation.shot_rounds_global(config['shot'])
        names << rounds if rounds
        # Clues by topic (plan B 5.7): the engine-set ink values, written only by the server
        names.concat(BreakEscape::TopicClues.ink_var_names(data))
        # Relic quests: pq_<s>_wants (the wanted clue id), written only by POST deduction/quest_ask, and pq_<s>_ready
        # (the asked-for relic is held), written only from the server's inventory. pq_<s>_taken is set with _wants
        names.concat(BreakEscape::RelicQuests.wants_global_names_in(data))
        # Influence and favours: inf_<s> and fav_<s>_*, written only by the server
        names.concat(BreakEscape::TopicInfluence.global_names_in(data))
        names.uniq.sort
      end

      # §5.14 "Server-completed-only tasks": the solved task and every deduction complete_task target.
      def deduction_task_ids_in(data)
        config = data.is_a?(Hash) ? data.dig('social', 'deduction') : nil
        return [] unless config.is_a?(Hash)

        ids = deduction_actions_of_type(config, 'complete_task').map { |a| a['taskId'].to_s }
        solved = config['stakes'].is_a?(Hash) ? config['stakes']['solvedTask'] : nil
        ids << solved.to_s if solved.present?
        ids.reject(&:empty?).uniq.sort
      end
    end

    # The memo, read like server_credit_global_names (safe on the sync row: never reads scenario_data
    # unless it is loaded, and writes the memo only for a case).
    def server_deduction_global_names
      return [] unless player_state.is_a?(Hash)

      names = player_state['serverDeductionGlobals']
      # A game made before the finale engine holds an older memo: once it is stamped, the fixed finale names are owned too
      return (names.grep(String) | FINALE_SERVER_GLOBALS) if names.is_a?(Array) && names.include?('pq_finale')
      return names.grep(String) if names.is_a?(Array)
      return [] unless deduction_case?

      player_state['serverDeductionGlobals'] = self.class.deduction_global_names_in(scenario_data)
    end

    # POST deduction/verdict { suspect, value, kind, source } (§5.14 "Verdicts").
    def record_deduction_verdict!(params)
      return deduction_no_case unless deduction_case?
      return { status: :conflict, body: { error: 'not_dealt' } } if deduction_topic_undealt? # a failed topic deal
      return deduction_not_available if deduction_quests_case? # personal quests S5: the fight settles, not a verdict

      prune_deduction_effects!
      s = params['suspect'].to_s
      value = params['value'].to_s
      kind = params['kind'].to_s
      rec = deduction_record!
      rec['verdicts'] ||= {}
      stored = rec['verdicts'][s]
      return deduction_verdict_repeat(s, stored) if stored.is_a?(Hash) && stored['value'] == value && stored['kind'] == kind

      reason = deduction_verdict_refusal(s, value, kind, stored)
      return { status: :ok, body: { recorded: false, reason: reason, case: deduction_client_case } } if reason

      outcome = store_deduction_verdict!(s, value, kind, params['profile'])
      body = { recorded: true }
      effects = []
      config = deduction_config
      if deduction_when == 'anytime'
        token = deduction_verdict_token(s)
        deduction_mark_ran!(token)
        effects.concat(run_deduction_actions!(outcome_actions(s, outcome, 'verdict'), token))
        # the record afresh: a verdict-timed complete_task saves, which can replace player_state's hashes (P10-S3)
        deduction_record!['wrongCount'] = deduction_record!['wrongCount'].to_i + 1 if outcome == 'wrong_guilty'
        effects.concat(run_escalation!('verdict'))
        if reveal_now?
          write_server_globals!("deduction_outcome_#{s}" => outcome)
          write_server_globals!(deduction_count_globals(judged_outcomes))
          body[:outcome] = outcome
          t = deduction_truth[s] || {}
          body[:truth] = { status: t['status'], profile: t['matched'] }
          skipped = deduction_skip_solved_task_at_verdict!(outcome)
          body[:skippedTasks] = skipped if skipped.any?
        end
      end
      save!
      body.merge(case: deduction_client_case, effects: effects).then { |b| { status: :ok, body: b } }
    end

    # stakes.solvedTaskLost "verdict" (opt-in): a wrong or missed call skips the solved task at once, not only at Finish.
    # Only with reveal "now" (the answer already names the outcome). Finish's later skip answers "Already skipped".
    def deduction_skip_solved_task_at_verdict!(outcome)
      stakes = deduction_config['stakes'].is_a?(Hash) ? deduction_config['stakes'] : {}
      return [] unless stakes['solvedTaskLost'] == 'verdict' && WRONG_OUTCOMES.include?(outcome)

      id = stakes['solvedTask'].to_s
      return [] if id.empty?

      skip_task!(id, trusted: true)[:success] ? [id] : []
    end

    # POST deduction/close { verdicts?: [{ suspect, value }], ko?: [suspect] } (§5.14 "Close").
    def close_deduction_case!(params)
      return deduction_not_available if deduction_quests_case? # personal quests S5: shut for a quests case
      return deduction_no_case unless deduction_case?
      return { status: :conflict, body: { error: 'not_dealt' } } if deduction_topic_undealt? # a failed topic deal

      prune_deduction_effects!
      rec = deduction_record!
      return { status: :ok, body: deduction_closed_answer } if rec['closed'] == true

      rec['verdicts'] ||= {}
      Array(params['verdicts']).each do |v|
        v = v.to_unsafe_h if v.respond_to?(:to_unsafe_h)
        next unless v.is_a?(Hash)

        s = v['suspect'].to_s
        next unless deduction_suspects.include?(s) && !rec['verdicts'].key?(s)

        store_deduction_verdict!(s, v['value'] == 'guilty' ? 'guilty' : 'clear', 'final', v['profile'])
      end
      if ko_verdicts?
        Array(params['ko']).grep(String).each do |s|
          # F8: only a knockout the server has recorded (npc_defeated?); an honest browser's ko verdict
          # reaches /verdict first through its ordered queue, so an unknown claim here is ignored
          next unless deduction_suspects.include?(s) && !rec['verdicts'].key?(s) && npc_defeated?(s)

          store_deduction_verdict!(s, 'guilty', 'ko')
        end
      end
      deduction_suspects.each { |s| store_deduction_verdict!(s, 'clear', 'none') unless rec['verdicts'].key?(s) }
      rec['wrongCount'] = judged_outcomes.values.count('wrong_guilty') if deduction_when == 'final'
      rec['closed'] = true
      if deduction_retry_due?
        rec['retry'] = 'due'
      else
        disclose_deduction_case!
      end
      save!
      { status: :ok, body: deduction_closed_answer }
    end

    # POST deduction/retry { choice: "retry" | "decline" } (§5.14 "Retry").
    def retry_deduction_case!(params)
      return deduction_not_available if deduction_quests_case? # personal quests S5: shut for a quests case
      return deduction_no_case unless deduction_case?
      return { status: :conflict, body: { error: 'not_dealt' } } if deduction_topic_undealt? # a failed topic deal

      prune_deduction_effects!
      rec = deduction_record!
      return { status: :ok, body: deduction_closed_answer.except(:retry) } if rec['retry'] == 'used'
      return { status: :unprocessable_entity, body: { error: 'no retry due', case: deduction_client_case } } unless rec['retry'] == 'due'

      if params['choice'] == 'decline'
        rec['retry'] = 'used'
        disclose_deduction_case!
      elsif params['choice'] == 'retry'
        cleared = rec['verdicts'].select { |_, v| v.is_a?(Hash) && %w[final none].include?(v['kind']) }.keys
        cleared.each do |s|
          old = rec['verdicts'].delete(s)
          kind = old['kind']
          # The stamp at the first call (or nil), kept so a retry under reveal now cannot turn a corrected call into one
          (rec['deducedFirst'] ||= {})[s] = old['deduced'].is_a?(Hash) ? old['deduced'] : nil
          rec['ran'].delete(deduction_verdict_token(s)) if rec['ran'].is_a?(Array)
          # m3: the browser keeps its ded_ran mark for the old token, so a new verdict gets a new one
          (rec['vgen'] ||= {})[s] = rec['vgen'][s].to_i + 1
          write_server_globals!("deduction_verdict_#{s}" => '') if kind == 'final'
        end
        rec['closed'] = false
        rec['retry'] = 'used'
        # EQ1: the onEarn lists held while the case was closed run now (each once, in earn order)
        deduction_earned_cells.each { |cell| run_on_earn!(cell) }
      else
        return { status: :unprocessable_entity, body: { error: 'bad choice', case: deduction_client_case } }
      end
      save!
      { status: :ok, body: deduction_closed_answer.except(:retry) }
    end

    # POST deduction/favour { suspect } (§5.14 "Favours").
    def do_deduction_favour!(params)
      # A `kind: 'favour'` favour (influence) is open in a quests case too
      return do_topic_favour!(params) if favour_of(params['suspect'].to_s)

      return deduction_not_available if deduction_quests_case? # personal quests S5: shut for a quests case
      return deduction_no_case unless deduction_case?

      prune_deduction_effects!
      s = params['suspect'].to_s
      favour = deduction_config.dig('favours', s)
      return { status: :unprocessable_entity, body: { error: 'no favour', case: deduction_client_case } } unless favour.is_a?(Hash)

      rec = deduction_record!
      rec['favours'] ||= []
      token = "f:#{s}"
      # `favourGrants: "reward"` (opt-in): a favour pays only its own reward and backfire, never the suspect's cells
      cells = deduction_favour_cells(s)
      if rec['favours'].include?(s)
        return { status: :ok, body: { case: deduction_client_case, facts: deduction_cell_entries(cells),
                                      effects: deduction_effects_for(token) } }
      end
      return { status: :unprocessable_entity, body: { error: 'case closed', case: deduction_client_case } } if rec['closed'] == true

      # R1-S1: the favour must have been offered. Its unlockFact (a cell of this suspect) is earned, or, with
      # no unlockFact, the suspect has been met. Otherwise a forged request would earn the suspect's cells and,
      # for a guilty one, return the onBackfire effects, which tell the client the suspect is guilty.
      unless deduction_favour_offered?(s, favour)
        return { status: :unprocessable_entity, body: { error: 'not offered', case: deduction_client_case } }
      end

      item = favour['item']
      if item.is_a?(String) && !item.empty? && !deduction_holds_item?(item)
        return { status: :unprocessable_entity, body: { error: 'item not held', case: deduction_client_case } }
      end

      earn_cells!(cells, fade_check: false, origin: { 'how' => 'favour', 'from' => s })
      rec['favours'] << s
      write_server_globals!("deduction_favour_#{s}" => true)
      deduction_mark_ran!(token)
      actions = []
      actions << { 'type' => 'remove_item', 'item' => item } if item.is_a?(String) && !item.empty?
      actions.concat(Array(favour['reward']))
      actions.concat(Array(favour['onBackfire'])) if deduction_truth.dig(s, 'status') == BreakEscape::DeductionEval::GUILTY
      effects = run_deduction_actions!(actions, token)
      save!
      { status: :ok, body: { case: deduction_client_case, facts: deduction_cell_entries(cells), effects: effects } }
    end

    # The cells a favour (errand) or quest hand-in pays. With topicClues, only the cells that declare the errand as a
    # route ({ via: 'favour', id: suspect }), so an errand earns its one clue and not the suspect's whole row (plan B 3.1).
    def deduction_favour_cells(suspect)
      return [] if deduction_config['favourGrants'] == 'reward'
      return deduction_suspect_cells(suspect) unless BreakEscape::TopicClues.on?(scenario_data)

      facts = BreakEscape::DeductionRoutes.intel_facts(scenario_data)
      deduction_suspect_cells(suspect).select do |c|
        Array(facts.dig(c, 'deduction', 'routes')).any? { |r| r.is_a?(Hash) && r['via'] == 'favour' && r['id'] == suspect }
      end
    end

    # What a quest hand-in pays: with influence, every clue about that suspect, whatever their routes or role.
    def deduction_quest_cells(suspect)
      influence_on? ? deduction_suspect_cells(suspect) : deduction_favour_cells(suspect)
    end

    # Every cell about one suspect (a knocked-out suspect's search earns them all, BE0's ruling).
    def deduction_suspect_cells(suspect)
      facts = BreakEscape::DeductionRoutes.intel_facts(scenario_data)
      deduction_cell_ids.select { |c| facts.dig(c, 'deduction', 'suspect') == suspect }
    end

    # Clues by topic (plan A 1.3): a served read of a reader log earns that reader's shown cells, as certain, origin
    # { how: 'hack', place }. nil when the source is not a reader of a dealt case; otherwise { facts:, place: }, where
    # facts holds the reader's held cells (a repeat read earns nothing new and answers the same). Saves when it earns.
    def earn_topic_reader!(source_id)
      reader = BreakEscape::TopicClues.config(scenario_data)&.dig('readers', source_id)
      return nil unless reader.is_a?(Hash) && BreakEscape::TopicClues.dealt(scenario_data) && deduction_case?

      # A pick reader (RULES_V63_SPEC.md section 1) earns nothing on a read: the pick earns. Its facts are the picked
      # cell once held.
      pick = BreakEscape::TopicClues.pick_reader?(scenario_data, source_id)
      cells = BreakEscape::TopicClues.reader_earns(scenario_data, source_id, picked: topic_log_picks[source_id])
      cells &= deduction_earned_cells if pick
      place = reader['place'].is_a?(String) ? reader['place'] : nil
      origin = { 'how' => 'hack' }
      origin['place'] = place if place
      upgraded = []
      added = pick ? [] : earn_cells!(cells, fade_check: false, origin: origin, upgraded: upgraded)
      save! if added.any? || upgraded.any?
      out = { facts: deduction_cell_entries(cells) }
      out[:place] = place if place
      out
    end

    def deduction_favour_offered?(suspect, favour)
      fact = favour['unlockFact']
      return deduction_earned_cells.include?(fact) if fact.is_a?(String) && !fact.empty?

      npc_encountered?(suspect)
    end

    # POST deduction/finish { endingConfirmed } (P10-S3, §5.14 "Finish", §5.5 "Endings"). Refuses unless
    # disclosed and not finished. Runs the collected non-task actions (tokens c:<s>, e:<n>:c), then the tasks
    # one at a time (the solved task, the collected complete_tasks, onClose's), the conclusion aim's last with
    # onClose's gate set_globals just before them, then always rechecks a pending conclusion, then (settled
    # only) onClose's other actions (token close). `endingConfirmed` is read by nothing here.
    def finish_deduction_case!(_params = {})
      return deduction_not_available if deduction_quests_case? # personal quests S5: shut for a quests case
      return deduction_no_case unless deduction_case?

      adopt_legacy_restart! # a row reset before the restart key existed: Finish can conclude with no task step
      prune_deduction_effects!
      rec = deduction_record!
      return { status: :ok, body: deduction_finish_replay } if rec['finished'] == true
      return { status: :unprocessable_entity, body: { error: 'not disclosed', case: deduction_client_case } } unless rec['disclosed'] == true

      plan = deduction_finish_plan
      column_was_nil = mission_concluded_at.nil?
      was_restarted = run_restarted?
      effects = []
      plan[:collected].each do |token, actions|
        next if deduction_ran?(token)

        deduction_mark_ran!(token)
        effects.concat(run_deduction_actions!(actions, token))
      end
      settled = run_deduction_finish_tasks!(plan)
      # A sync never rechecks a pending conclusion (P10-F3), so Finish always does, even with no task step left
      recheck_pending_mission_conclusions!
      just_concluded = (column_was_nil && mission_concluded_at.present?) || (was_restarted && !run_restarted?)
      record_server_mission_concluded(deduction_concluding_task(plan)) if just_concluded
      settled &&= !deduction_conclusion_gate_unmet?(plan)
      if settled
        unless deduction_ran?('close')
          deduction_mark_ran!('close')
          effects.concat(run_deduction_actions!(plan[:on_close], 'close'))
        end
        deduction_record!['finished'] = true # the task steps' saves can replace player_state's hashes
      end
      save!
      { status: :ok, body: deduction_finish_body(settled, effects, plan) }
    end

    # The server's half of a deduction action list (§5.14 "Running the consequences"): set_global,
    # complete_task, fail_mission, unlock_door, unlock_object and cell grants run here; unlock_door,
    # unlock_object, cell grants (with their entries) and every other action come back as one client
    # effect under the token, also kept in the record's `effects` until the browser marks it run.
    def run_deduction_actions!(actions, token)
      run_server_actions!(actions, token, owner: :deduction, record: -> { deduction_record! })
    end

    # The shared server runner (doom design section 3.4, M4). `owner` is :deduction or :doom; `record` is a
    # getter (a complete_task save can replace player_state's hashes mid-list), called only by the branches
    # that store, so a doom-only mission never creates a deduction record. `extra` keys ride on the effect
    # entry (a threshold's toast); an entry is issued for them even when no client action remains.
    def run_server_actions!(actions, token, owner:, record:, extra: {})
      client = []
      Array(actions).each do |action|
        next unless action.is_a?(Hash)

        # Read afresh each time: a complete_task save above replaces player_state's hashes.
        globals = player_state['globalVariables'].is_a?(Hash) ? player_state['globalVariables'] : {}
        next if action['condition'] && !BreakEscape::ActionCondition.evaluate(action['condition'], globals)

        effect = action.except(*EFFECT_DROP_KEYS)
        case action['type']
        when 'set_global'
          write_server_globals!(action['key'].to_s => action['value']) if action['key'].present?
          next
        when 'complete_task'
          complete_task!(action['taskId'].to_s, {}, trusted: true) if action['taskId'].present?
          next
        when 'fail_mission'
          write_server_globals!('mission_failed' => action['reason'].to_s)
          record.call['missionFailed'] = true
          next
        when 'doom_add'
          # A server-run list's rise (no client effect). No chains: the bar's own list refuses it.
          if owner == :deduction
            apply_doom_source!(action['source'].to_s, server: true)
          else
            Rails.logger.warn "[doom] doom_add refused in a #{owner} list (#{token})"
          end
          next
        when 'unlock_door'
          unlock_room!(action['room_id'].to_s) if action['room_id'].present?
        when 'unlock_object'
          unlock_object!(action['objectId'].to_s) if action['objectId'].present?
        when 'grant_fact'
          if deduction_cell_ids.include?(action['fact'])
            earn_cells!([action['fact']], fade_check: false, origin: { 'how' => 'story' })
            entry = deduction_cell_entries([action['fact']])[action['fact']]
            effect['entry'] = entry if entry
          elsif (talk = server_grant_talk_facts!([action['fact']])).any?
            effect['entry'] = talk[action['fact']]
          end
        when 'grant_facts'
          cells = BreakEscape::DeductionRoutes.fact_ids(action['facts']) & deduction_cell_ids
          if cells.any?
            earn_cells!(cells, fade_check: false, origin: { 'how' => 'story' })
            effect['entries'] = deduction_cell_entries(cells)
          end
          talk = server_grant_talk_facts!(BreakEscape::DeductionRoutes.fact_ids(action['facts']))
          effect['entries'] = (effect['entries'] || {}).merge(talk) if talk.any?
        end
        client << effect
      end
      return [] if client.empty? && extra.empty?

      entry = { 'token' => token, 'actions' => client }.merge(extra)
      (record.call['effects'] ||= []) << entry
      [entry.deep_dup]
    end

    # A server-run grant of a topic case's listed plain facts (openers, story marks): the scenario's own list is the
    # route, so each is stamped with a story origin. { id => public entry } for the ids held after it; {} for any other id.
    def server_grant_talk_facts!(ids)
      listed = Array(ids).grep(String) & topic_talk_fact_ids
      return {} if listed.empty?

      stamp_earned_facts!(listed, origin: { 'how' => 'story' })
      held = Array(player_state['earnedFacts'])
      listed.select { |f| held.include?(f) }.to_h { |f| [f, public_intel_entry(f)] }
    end

    def deduction_ran?(token)
      Array(deduction_record&.dig('ran')).include?(token)
    end

    def deduction_mark_ran!(token)
      ran = (deduction_record!['ran'] ||= [])
      ran << token unless ran.include?(token)
    end

    private

    def deduction_no_case
      { status: :not_found, body: { error: 'no case' } }
    end

    def deduction_suspects
      Array(deduction_config['suspects']).grep(String)
    end

    # The case's `verdicts.when` (§5.5), with the runtime's default (deduction-runtime.js `when`): anything
    # but 'final', a missing value included, is 'anytime'. The schema and DL1 require it; this stays defensive.
    def deduction_when
      deduction_config.dig('verdicts', 'when') == 'final' ? 'final' : 'anytime'
    end

    def reveal_now?
      deduction_config.dig('verdicts', 'reveal') == 'now'
    end

    def attacks_on?
      scenario_data['disableAttacks'] != true
    end

    # The case's `verdicts.knockouts`, with the runtime's default (deduction-runtime.js `knockouts`): only 'fight'
    # opts out; anything else, a missing value included, is 'verdict' (a suspect's KO is a verdict).
    # A quests case ignores the key (its KO is a fight's end, never a verdict), as the client does.
    def deduction_knockouts
      return 'verdict' if deduction_config&.dig('quests').is_a?(Hash)

      deduction_config.dig('verdicts', 'knockouts') == 'fight' ? 'fight' : 'verdict'
    end

    # Whether a suspect's KO can be a verdict: attacks on and the case has not opted out (knockouts "fight").
    def ko_verdicts?
      attacks_on? && deduction_knockouts != 'fight'
    end

    def deduction_truth
      @deduction_truth ||= BreakEscape::DeductionEval.truth(deduction_config, BreakEscape::DeductionRoutes.intel_facts(scenario_data)) ||
                           raise(InvalidCase, 'a profile rule is invalid, so the case cannot be graded')
    end

    # §5.5 the refusal rules; nil when the verdict may be recorded.
    def deduction_verdict_refusal(suspect, value, kind, stored)
      config = deduction_config
      allowed = Array(config.dig('verdicts', 'allowed'))
      return 'unknown suspect' unless deduction_suspects.include?(suspect)
      return 'case closed' if deduction_record['closed'] == true
      return 'verdict already given' if stored
      return 'unknown kind' unless VERDICT_KINDS.include?(kind)
      return 'kind not allowed' unless kind == 'ko' ? ko_verdicts? : allowed.include?(kind)
      return 'not before the final call' if deduction_when == 'final' && %w[accuse act trust].include?(kind)
      return 'value does not fit the kind' unless %w[guilty clear].include?(value)
      return 'value does not fit the kind' if value == 'clear' && !%w[trust final].include?(kind)
      return 'value does not fit the kind' if value == 'guilty' && kind == 'trust'

      nil
    end

    # Stores one verdict with the debrief data computed on `earned` now (§4.5), and its outcome. `pick` is the
    # profile the player named with a guilty call (the stamp's pick, plan 11.8); it is frozen with this first verdict.
    def store_deduction_verdict!(suspect, value, kind, pick = nil)
      config = deduction_config
      facts = BreakEscape::DeductionRoutes.intel_facts(scenario_data)
      held = deduction_earned_cells
      e = BreakEscape::DeductionEval.evaluate_suspect(suspect, held, config, facts) || {}
      decided = e['status'].present? && e['status'] != BreakEscape::DeductionEval::OPEN
      outcome = BreakEscape::DeductionEval.grade_verdict(value, deduction_truth.dig(suspect, 'status'))
      at = started_at ? ((Time.current - started_at) * 1000).to_i : 0
      deduction_record!['verdicts'][suspect] = {
        'value' => value, 'kind' => kind, 'at' => at, 'outcome' => outcome, 'decided' => decided,
        'deciders' => decided ? Array(BreakEscape::DeductionEval.held_deciders(suspect, held, config, facts)) : [],
        'settling' => decided ? [] : Array(BreakEscape::DeductionEval.settling_facts(suspect, held, config, facts)),
        'byCount' => Array(e['byCount'])
      }
      # P10: the profiles the player's own held set satisfies, for a rightly named cultist (a count-only call: none).
      # A verdict stored before this has no key, and the debrief falls back to the full truth's profile.
      if outcome == 'right_guilty'
        deduction_record!['verdicts'][suspect]['profiles'] = (e['profiles'] || {}).select { |_, v| v == 'T' }.keys
        deduced = deduction_deduced_stamp(suspect, e, value, kind, pick)
        deduction_record!['verdicts'][suspect]['deduced'] = deduced if deduced
      end
      # Slice I: a real call made while a clue that would have settled it was out of reach. One fact id, written once with
      # the verdict (a scalar, never a list), read before this call's own consequences fade anything.
      unless kind == 'none'
        out = Array(deduction_record!['verdicts'][suspect]['settling']).find { |f| deduction_cell_out_of_reach?(f, facts) }
        deduction_record!['verdicts'][suspect]['outOfReach'] = out if out
      end
      write_server_globals!("deduction_verdict_#{suspect}" => value) unless kind == 'none'
      outcome
    end

    # The server's reading of the casebook's "out of reach": the cell is faded, or it has routes and every one is closed by
    # a true global (the browser's cellOutOfReach, pinned by test/fixtures/files/reach_parity.json).
    def deduction_cell_out_of_reach?(fact, facts)
      return true if deduction_cell_faded?(fact)

      routes = facts.dig(fact, 'deduction', 'routes')
      return false unless routes.is_a?(Array) && routes.any?

      routes.all? { |r| r.is_a?(Hash) && Array(r['closedBy']).any? { |g| g.is_a?(String) && global_true?(g) } }
    end

    # EH1 "gone quiet": the ids of the unheld, unfaded cells that have lost at least one route, sorted. A route is closed by
    # the same tests the claim check uses: a `closedBy` global that is strictly true, or an npc route the server's own
    # verdict record closed (wrongNameClosesTalk). A superset of "out of reach" on purpose: the browser shows the
    # stronger state. Ids only: no route, NPC or global name leaves the server. Malformed data never raises.
    def deduction_quiet_cells
      deduction_reach_cells[:quiet]
    end

    # EH1: the unheld, unfaded cells where EVERY route is closed by the same test (including the NPC claim closure the
    # browser cannot see). The casebook shows these as "Out of reach", never as quiet. Sorted ids.
    def deduction_closed_cells
      deduction_reach_cells[:closed]
    end

    # { quiet:, closed:, text: } in one pass over the cells, so a caller that needs both walks the routes once. `text` holds,
    # for a quiet cell that is not fully closed, the closed routes' authored closedText (deduped, in route
    # order, joined by deduction_join_closed_texts). A route still open never contributes its text.
    def deduction_reach_cells
      return { quiet: [], closed: [], text: {} } unless deduction_case?

      facts = BreakEscape::DeductionRoutes.intel_facts(scenario_data)
      held = deduction_earned_cells
      quiet = []
      closed = []
      text = {}
      deduction_cell_ids.each do |id|
        next if held.include?(id) || deduction_cell_faded?(id) || deduction_cell_faded_alt?(id)

        routes = facts.dig(id, 'deduction', 'routes')
        next unless routes.is_a?(Array) && routes.any?

        shut = routes.map { |r| deduction_route_closed?(r) }
        quiet << id if shut.any?
        closed << id if shut.all? && !deduction_quest_still_pays?(facts.dig(id, 'deduction', 'suspect'))
        next if shut.all? || shut.none?

        lines = routes.each_with_index.filter_map { |r, i| deduction_route_closed_text(r) if shut[i] }.uniq
        text[id] = deduction_join_closed_texts(lines) if lines.any?
      end
      { quiet: quiet.sort, closed: closed.sort, text: text.sort.to_h }
    end

    # With influence a quest pays every clue about its suspect, so none is gone for good while the quest can still be
    # handed in.
    def deduction_quest_still_pays?(suspect)
      return false unless influence_on?

      quest = deduction_quests[suspect]
      quest.is_a?(Hash) && !deduction_quests_handed.include?(suspect) && !deduction_accusations.key?(suspect) &&
        !deduction_quest_closed_by_story?(quest)
    end

    QUIET_TEXT_MAX_LINES = 2
    QUIET_TEXT_MAX_LENGTH = 120
    QUIET_TEXT_MAX_NAMES = 4
    QUIET_TEXT_MAX_NAME_WORDS = 4

    # The closed routes' texts as one string. Texts that differ only in one short run of words (the source's name) become
    # one sentence: "You can't get this from Oduya now." + "... from Gwen now." => "You can't get this from Oduya or Gwen now."
    # (three: "Oduya, Gwen or Kwame"); any shared follow-on sentence appears once. Other texts: at most two, space-joined.
    def deduction_join_closed_texts(lines)
      return lines.first if lines.size == 1

      (deduction_merge_closed_texts(lines) if lines.size <= QUIET_TEXT_MAX_NAMES) || lines.first(QUIET_TEXT_MAX_LINES).join(' ')
    end

    # The one-sentence form, or nil when the texts do not share a start (two words or more) and an end (one word or more)
    # around short names that each run into the shared end (no sentence break before it), or when the sentence would be
    # longer than two texts (the client does not cap a tile's caption).
    def deduction_merge_closed_texts(lines)
      words = lines.map(&:split)
      shortest = words.map(&:size).min
      pre = 0
      pre += 1 while pre < shortest - 1 && words.all? { |w| w[pre] == words[0][pre] }
      suf = 0
      suf += 1 while suf < shortest - pre - 1 && words.all? { |w| w[-1 - suf] == words[0][-1 - suf] }
      return nil if pre < 2 || suf < 1

      names = words.map { |w| w[pre...(w.size - suf)] }
      return nil if names.any? { |n| n.empty? || n.size > QUIET_TEXT_MAX_NAME_WORDS || n.last.match?(/[.!?:;]\z/) }

      names = names.map { |n| n.join(' ') }
      list = "#{names[0..-2].join(', ')} or #{names.last}"
      joined = [*words[0].first(pre), list, *words[0].last(suf)].join(' ')
      joined.length > QUIET_TEXT_MAX_LENGTH * 2 ? nil : joined
    end

    # A route's authored closedText, stripped, or nil when absent or malformed (not a string, blank, too long).
    def deduction_route_closed_text(route)
      t = route.is_a?(Hash) ? route['closedText'] : nil
      return nil unless t.is_a?(String)

      t = t.strip
      t.empty? || t.length > QUIET_TEXT_MAX_LENGTH ? nil : t
    end

    # The browser's isFaded also reads `ded_faded:<id>`; honour both spellings so the two sides agree on a faded cell.
    def deduction_cell_faded_alt?(id)
      globals = player_state.is_a?(Hash) ? player_state['globalVariables'] : nil
      globals.is_a?(Hash) && globals["ded_faded:#{id}"] == true
    end

    # Non-logging: the quiet/closed lists call this on every case view, so it must not write the claim path's log line.
    def deduction_route_closed?(route)
      return false unless route.is_a?(Hash)
      return true if Array(route['closedBy']).any? { |g| g.is_a?(String) && global_true?(g) }

      route['via'] == 'npc' && route['id'].is_a?(String) && npc_talk_closed?(route['id'])
    end

    # The "Deduced" stamp (plan 11.8): { 'profiles', 'pick', 'profile' } for a rightly named suspect whose line holds
    # only by counting (a guess is open at the call, so it never qualifies; a knockout is no deduction), else nil.
    # The stamp names the pick when it is among the count lines, the first line when there is no pick, and nothing
    # when the pick is not a count line. A retry under reveal now earns it only if the first call did.
    def deduction_deduced_stamp(suspect, evaluation, value, kind, pick)
      return nil if kind == 'ko'

      lines = BreakEscape::DeductionEval.count_lines(evaluation)
      return nil if lines.empty?

      # Under reveal now, once the retry is used a stamp needs the first call's own stamp. A missing record (a save
      # whose retry was used before deducedFirst existed) counts as "the first call did not earn it".
      if reveal_now? && deduction_record&.dig('retry') == 'used'
        first = deduction_record['deducedFirst']
        return nil unless first.is_a?(Hash) && first[suspect].is_a?(Hash)
      end

      pick = deduction_pick(pick, value, kind)
      profile = pick || lines.first
      return nil unless lines.include?(profile)

      { 'profiles' => lines, 'pick' => pick, 'profile' => profile }
    end

    # A pick is kept only if it is a String naming a profile of the case, on a guilty verdict that is not a knockout.
    def deduction_pick(pick, value, kind)
      return nil unless pick.is_a?(String) && value == 'guilty' && kind != 'ko'

      ids = Array(deduction_config['profiles']).filter_map { |p| p['id'] if p.is_a?(Hash) }
      ids.include?(pick) ? pick : nil
    end

    def judged_outcomes
      (deduction_record&.dig('verdicts') || {}).each_with_object({}) do |(s, v), out|
        out[s] = v['outcome'] if v.is_a?(Hash) && v['outcome']
      end
    end

    def deduction_count_globals(outcomes)
      list = outcomes.values
      { 'deduction_wrong_calls' => list.count('wrong_guilty'), 'deduction_missed' => list.count('missed_guilty'),
        'deduction_right' => list.count('right_guilty') + list.count('right_clear') }
    end

    # An action's effective timing (§5.5): its `at`, else verdict under reveal now and close under end.
    def deduction_timing(action)
      at = action['at']
      return at if %w[verdict close].include?(at)

      reveal_now? ? 'verdict' : 'close'
    end

    # The outcome's shared list then the suspect's own, the actions of one timing.
    def outcome_actions(suspect, outcome, timing)
      stakes = deduction_config['stakes'].is_a?(Hash) ? deduction_config['stakes'] : {}
      key = OUTCOME_LISTS[outcome]
      (Array(stakes[key]) + Array(stakes.dig('suspects', suspect, key))).select do |a|
        a.is_a?(Hash) && deduction_timing(a) == timing
      end
    end

    # Each escalation step reached by wrongCount, once per timing half (e:<n>:v / e:<n>:c).
    def run_escalation!(timing)
      rec = deduction_record!
      effects = []
      Array(deduction_stakes['escalation']).each_with_index do |step, n|
        next unless step.is_a?(Hash) && rec['wrongCount'].to_i >= step['wrongCount'].to_i

        token = "e:#{n}:#{timing == 'verdict' ? 'v' : 'c'}"
        next if deduction_ran?(token)

        deduction_mark_ran!(token)
        effects.concat(run_deduction_actions!(Array(step['actions']).select { |a| a.is_a?(Hash) && deduction_timing(a) == timing }, token))
      end
      effects
    end

    def deduction_retry_due?
      rec = deduction_record
      return false unless deduction_stakes['retry'] == 1 && (rec['retry'] || 'none') == 'none'

      wrong = rec['verdicts'].values.select { |v| v.is_a?(Hash) && WRONG_OUTCOMES.include?(v['outcome']) }
      wrong.any? && wrong.all? { |v| v['kind'] == 'final' }
    end

    # §5.14 disclosure: the outcome globals and counts, then closed and disclosed.
    def disclose_deduction_case!
      rec = deduction_record!
      outcomes = judged_outcomes
      writes = outcomes.transform_keys { |s| "deduction_outcome_#{s}" }
      writes.merge!(deduction_count_globals(outcomes))
      writes['deduction_closed'] = true
      writes['deduction_solved'] = outcomes.values.none? { |o| WRONG_OUTCOMES.include?(o) }
      write_server_globals!(writes)
      rec['closed'] = true
      rec['disclosed'] = true
    end

    def deduction_closed_answer
      rec = deduction_record || {}
      body = { case: deduction_client_case }
      if rec['disclosed'] == true
        body[:reveal] = deduction_reveal
        body[:finishEnds] = deduction_finish_ends?
      elsif rec['retry'] == 'due'
        body[:retry] = 'due'
      end
      body
    end

    # §5.14: whether Finish reaches the mission's ending: a conclusion aim whose every task Finish settles
    # (completes, or skips: a skipped solved task can complete its aim with a gap) or that is already settled,
    # so Finish itself finishes the aim (R2-3: one task among several, with another still open, does not end
    # it), or an onClose set_global that a credits or closing-card music entry keys on.
    def deduction_finish_ends?
      finish_tasks = deduction_finish_plan[:tasks]
      statuses = player_state.dig('objectivesState', 'tasks')
      statuses = {} unless statuses.is_a?(Hash)
      settled = ->(id) { finish_tasks.include?(id) || %w[completed skipped].include?(statuses.dig(id, 'status')) }
      closes_aim = deduction_conclusion_aims.any? do |aim|
        tasks = Array(aim['tasks']).select { |t| t.is_a?(Hash) }
        # Optional tasks do not hold an aim open unless every task is optional (game.rb check_aim_completion).
        tasks = tasks.reject { |t| t['optional'] == true } if tasks.any? { |t| t['optional'] != true }
        ids = tasks.map { |t| t['taskId'].to_s }
        ids.any? { |id| finish_tasks.include?(id) } && ids.all?(&settled)
      end
      return true if closes_aim

      sets = Array(deduction_stakes['onClose']).select { |a| a.is_a?(Hash) && a['type'] == 'set_global' }
      sets.any? { |a| music_ending_keys_on?(a['key'].to_s) }
    end

    # P10-S3: the real music shape (music/scenario-music-events.js): `music.events[]`, each `{ trigger,
    # condition?, credits?, closingCard? }`, an ending when `credits` is non-empty or `closingCard` is set
    # (its `hasEnding`). An entry keys on a global through its trigger `global_variable_changed:<key>`; a
    # credits line's `condition` naming the global only picks a line and does not start the ending.
    def music_ending_keys_on?(key)
      music = scenario_data['music']
      return false unless music.is_a?(Hash) && !key.empty?

      Array(music['events']).any? do |e|
        e.is_a?(Hash) && e['trigger'] == "global_variable_changed:#{key}" &&
          ((e['credits'].is_a?(Array) && e['credits'].any?) || e['closingCard'].present?)
      end
    end

    # §5.14 "Finish": what Finish collects, ignoring the ran tokens (each step checks its own).
    # collected: [[token, non-task actions]] per judged suspect (c:<s>), then per reached escalation step
    # (e:<n>:c). A suspect judged before close (v:<s> ran) collects its close-timed actions only, one judged
    # at close every action; a step likewise by e:<n>:v. Task actions are always collected. tasks: every task
    # Finish settles, in order, the conclusion aim's last; gate_sets: onClose's set_globals a conclusion
    # gate names; on_close: onClose's other non-task actions.
    def deduction_finish_plan
      stakes = deduction_config['stakes'].is_a?(Hash) ? deduction_config['stakes'] : {}
      rec = deduction_record || {}
      verdicts = rec['verdicts'].is_a?(Hash) ? rec['verdicts'] : {}
      collected = []
      tasks = []
      split = lambda do |list, all_timings, token|
        list = Array(list).select { |a| a.is_a?(Hash) }
        tasks.concat(list.select { |a| a['type'] == 'complete_task' }.map { |a| a['taskId'].to_s })
        rest = list.reject { |a| a['type'] == 'complete_task' }
        collected << [token, all_timings ? rest : rest.select { |a| deduction_timing(a) == 'close' }]
      end
      deduction_suspects.each do |s|
        key = OUTCOME_LISTS[verdicts.dig(s, 'outcome')]
        split.call(Array(stakes[key]) + Array(stakes.dig('suspects', s, key)), !deduction_ran?(deduction_verdict_token(s)), "c:#{s}") if key
      end
      Array(stakes['escalation']).each_with_index do |step, n|
        next unless step.is_a?(Hash) && rec['wrongCount'].to_i >= step['wrongCount'].to_i

        split.call(step['actions'], !deduction_ran?("e:#{n}:v"), "e:#{n}:c")
      end
      on_close = Array(stakes['onClose']).select { |a| a.is_a?(Hash) }
      tasks.concat(on_close.select { |a| a['type'] == 'complete_task' }.map { |a| a['taskId'].to_s })
      solved = stakes['solvedTask'].to_s
      tasks.unshift(solved) unless solved.empty?
      conclusion = deduction_conclusion_task_ids
      tasks = tasks.reject(&:empty?).uniq.partition { |t| !conclusion.include?(t) }.flatten
      gate_keys = deduction_conclusion_aims.flat_map { |aim| Array(aim.dig('concludeRequires', 'globals')).map(&:to_s) }
      gate_sets = on_close.select { |a| a['type'] == 'set_global' && gate_keys.include?(a['key'].to_s) }
      { collected: collected, tasks: tasks, gate_sets: gate_sets, solved: solved,
        on_close: on_close.reject { |a| a['type'] == 'complete_task' || gate_sets.include?(a) } }
    end

    def deduction_conclusion_aims
      Array(scenario_data['objectives']).select { |aim| aim.is_a?(Hash) && aim['missionConclusion'] }
    end

    def deduction_conclusion_task_ids
      deduction_conclusion_aims.flat_map { |aim| Array(aim['tasks']).map { |t| t.is_a?(Hash) ? t['taskId'].to_s : nil } }.compact
    end

    def deduction_case_won?
      judged_outcomes.values.none? { |o| WRONG_OUTCOMES.include?(o) }
    end

    # The task steps, one at a time (token t:<task>). The solved task completes when every outcome is right,
    # else it is skipped (trusted). A refused task stops here (false). A conclusion-aim completion that comes
    # back with the gate's warning keeps its token unrecorded, so the next Finish re-posts it.
    def run_deduction_finish_tasks!(plan)
      conclusion = deduction_conclusion_task_ids
      gate_done = false
      plan[:tasks].each do |id|
        if conclusion.include?(id) && !gate_done
          run_deduction_actions!(plan[:gate_sets], 'close') unless deduction_ran?('close')
          gate_done = true
        end
        token = "t:#{id}"
        next if deduction_ran?(token)

        skip = id == plan[:solved] && !deduction_case_won?
        result = skip ? skip_task!(id, trusted: true) : complete_task!(id, {}, trusted: true)
        return false unless result[:success]
        next if !skip && result[:warning] && conclusion.include?(id)

        deduction_mark_ran!(token)
      end
      run_deduction_actions!(plan[:gate_sets], 'close') unless gate_done || deduction_ran?('close')
      true
    end

    # Unsettled when a task Finish settles belongs to a conclusion aim whose gate is still unmet.
    def deduction_conclusion_gate_unmet?(plan)
      return false if run_concluded?

      deduction_conclusion_aims.any? do |aim|
        ids = Array(aim['tasks']).map { |t| t.is_a?(Hash) ? t['taskId'].to_s : nil }
        (ids & plan[:tasks]).any? && unmet_conclude_requirements(aim).any?
      end
    end

    # The task named in serverMissionConcluded: the last conclusion-aim task Finish settles, else the first
    # task of a conclusion aim.
    def deduction_concluding_task(plan)
      conclusion = deduction_conclusion_task_ids
      plan[:tasks].reverse.find { |t| conclusion.include?(t) } || conclusion.first.to_s
    end

    def deduction_finish_body(settled, effects, plan)
      body = { case: deduction_client_case, settled: settled, effects: effects }
      solved = plan[:solved]
      if !solved.empty? && !deduction_case_won? && player_state.dig('objectivesState', 'tasks', solved, 'status') == 'skipped'
        body[:skippedTasks] = [solved]
      end
      body
    end

    # §5.14 "Repeats": a Finish once finished replays `settled: true`, Finish's still-unmarked effects, the
    # globals its lists wrote (read back) and, when it settled a conclusion-aim task of a concluded mission,
    # serverMissionConcluded (a lost answer is the only way an honest browser asks again).
    def deduction_finish_replay
      plan = deduction_finish_plan
      lists = plan[:collected].flat_map(&:last) + plan[:gate_sets] + plan[:on_close]
      names = lists.select { |a| a['type'] == 'set_global' }.map { |a| a['key'].to_s }
      names << 'mission_failed' if deduction_record['missionFailed'] == true
      globals = player_state['globalVariables'].is_a?(Hash) ? player_state['globalVariables'] : {}
      record_server_global_writes(names.uniq.select { |n| globals.key?(n) })
      conclusion = deduction_conclusion_task_ids
      if run_concluded? && plan[:tasks].any? { |t| conclusion.include?(t) }
        record_server_mission_concluded(deduction_concluding_task(plan))
      end
      effects = deduction_pending_effects.select { |e| FINISH_TOKEN_RE.match?(e['token'].to_s) }
      deduction_finish_body(true, effects, plan)
    end

    # §5.14 "Repeats": a verdict repeat replays its globals and its still-unmarked effects.
    def deduction_verdict_repeat(suspect, stored)
      body = { recorded: true, case: deduction_client_case, effects: deduction_effects_for(deduction_verdict_token(suspect)) }
      server_write_record[:doom] = true if doom_record # H-m1: a repeat carries the doom view and its pending effects
      names = ["deduction_verdict_#{suspect}"]
      if reveal_now?
        body[:outcome] = stored['outcome']
        t = deduction_truth[suspect] || {}
        body[:truth] = { status: t['status'], profile: t['matched'] }
        names.concat(["deduction_outcome_#{suspect}"] + deduction_count_globals({}).keys)
      end
      names.concat(outcome_actions(suspect, stored['outcome'], 'verdict').select { |a| a['type'] == 'set_global' }.map { |a| a['key'].to_s })
      globals = player_state['globalVariables'] || {}
      record_server_global_writes(names.select { |n| globals.key?(n) })
      { status: :ok, body: body }
    end

    # The effect token of a suspect's verdict: v:<s>, and v2:<s>, v3:<s> ... for a verdict given after the
    # retry cleared the earlier one (the browser's ded_ran mark for the old token stays true).
    def deduction_verdict_token(suspect)
      gen = deduction_record&.dig('vgen', suspect).to_i
      gen.zero? ? "v:#{suspect}" : "v#{gen + 1}:#{suspect}"
    end

    # The raw `ded_ran` test is deliberate: a repeat hand-in answer must not replay a reveal that is already running
    # on screen. The bootstrap and the prune use deduction_effect_ran?, which also waits for the reveal chat to finish.
    def deduction_effects_for(token)
      g = player_state['globalVariables'].is_a?(Hash) ? player_state['globalVariables'] : {}
      Array(deduction_record&.dig('effects')).select { |e| e['token'] == token && g["ded_ran:#{token}"] != true }.map(&:deep_dup)
    end

    # Every deduction request drops the issued effects the browser has marked run (§5.14).
    def prune_deduction_effects!
      prune_doom_effects! # every deduction request also drops the doom effects the browser has marked run
      # A feed cell read whose sync never earned it (SocialFeed#earn_read_feed_cells!): earned before the
      # request is judged, so the answer's case view counts it
      save! if earn_read_feed_cells!.any?
      rec = deduction_record
      return unless rec.is_a?(Hash) && rec['effects'].is_a?(Array)

      g = player_state['globalVariables'].is_a?(Hash) ? player_state['globalVariables'] : {}
      kept = rec['effects'].reject { |e| e.is_a?(Hash) && deduction_effect_ran?(e['token'], g) }
      return if kept.length == rec['effects'].length

      rec['effects'] = kept
      save! # a repeat answer saves nothing else, and the record must shrink
    end

    # The hand-in item of a favour or quest: the same earned-item rule as a quest step's `item`
    # (QuestEvidence#quest_item_held?). An inventory item whose id is the authored id and that is not a
    # client-added object (ItemIdentity.client_forged?). A type match no longer counts: every hand-in is
    # authored by item id, and a forged room add keeps its client-chosen type under a server-made id.
    def deduction_holds_item?(item_id)
      quest_item_held?(item_id)
    end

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

      route = deduction_claim_route(fact, via, id)
      return false unless route
      return false if Array(route['closedBy']).any? { |g| g.is_a?(String) && global_true?(g) }

      case via
      when 'npc' then npc_encountered?(id) && !npc_claim_closed?(id)
      when 'object', 'trigger'
        room = BreakEscape::DeductionRoutes.room_of(scenario_data, route, story_texts: deduction_story_texts)
        return false unless room.is_a?(String) && (player_reached_room?(room) || route_pc_session?(route))

        route_source_reachable?(via, id)
      when 'mail' then found_mail_claim_ok?(fact)
      when 'ops' then deduction_ops_claim_ok?(fact, route['id'])
      else true
      end
    end

    # An ops route: the technique's finding was used. With topicClues, a route whose id is a reader (a log source) also
    # counts once that log was served, and only for a cell whose dealt clue the reader shows (a "not seen" row earns
    # nothing, whatever the evidence).
    def deduction_ops_claim_ok?(fact, id)
      readers = BreakEscape::TopicClues.config(scenario_data)&.dig('readers')
      return technique_finding_used?(id) unless readers.is_a?(Hash) && readers.key?(id)
      # A pick reader accepts only the picked cell (RULES_V63_SPEC.md section 1).
      return false unless BreakEscape::TopicClues.reader_earns(scenario_data, id, picked: topic_log_picks[id]).include?(fact)

      technique_finding_used?(id) || logs_read.include?(id)
    end

    # A route whose clue is on a PC can also be read over the network. Its `remotePc` names that PC, and a session held
    # there now stands in for having been in the room. The PC comes from the scenario, never from the claim.
    def route_pc_session?(route)
      pc_id = route['remotePc']
      pc_id.is_a?(String) && !pc_id.empty? && !session_access(pc_id).nil?
    end

    # Review routeheld major P: a reached room is not enough for an object or trigger claim, or a forged claim would earn
    # the cell and its answer would say whether an unopened box holds a route item. The item the claim names (an object
    # route's id, or a trigger's where objectId/itemId) must be reachable (route_item_reachable?). An item_unlocked
    # trigger also needs the named box itself open. A trigger on a server-owned global needs the stored value to match
    # where.value (claim-reach R1 M2): the server stores such a global before the browser hears of it, so the claim
    # always comes after. A client-written global is not checked: its sync usually lands after the claim.
    def route_source_reachable?(via, id)
      if via == 'object'
        # Extras 2 (review R2 major 3): an objectTexts object that is locked or step-gated gives nothing until it is
        # open, so a forged claim cannot take its clue first. Other route objects are unchanged.
        return false if BreakEscape::TopicObjectTexts.entries(scenario_data).key?(id) && route_box_shut?(id)

        return route_item_reachable?(id)
      end

      trigger = BreakEscape::DeductionRoutes.list(scenario_data['triggers']).find { |t| t['id'] == id }
      return true unless trigger

      where = trigger['where'].is_a?(Hash) ? trigger['where'] : {}
      event = trigger['on'].to_s
      ids = where.values_at('objectId', 'itemId').grep(String).reject(&:empty?)
      return false unless ids.all? { |item_id| route_item_reachable?(item_id) }
      return false if event.start_with?('item_unlocked') && ids.any? { |item_id| route_box_shut?(item_id) }

      route_global_reached?(event, where)
    end

    # The item in hand or given by an NPC (npc_given_items, so a retry after a hand-in still counts), or every container
    # it sits in open to the player (route_container_closed?, the route-held notion), stopping at a carried or given
    # container. A room's top level is open; an NPC's hand is not. An id that is no item passes (the room check stands).
    def route_item_reachable?(item_id)
      chain = route_object_chain(item_id)
      return route_chain_reachable?(chain, nil) if chain

      npc_id, chain = route_npc_chain(item_id)
      chain ? route_chain_reachable?(chain, npc_id) : true
    end

    def route_chain_reachable?(chain, npc_id)
      return true if route_item_held?(chain.last) || route_npc_given?(npc_id, chain.last)

      chain[0...-1].reverse_each do |box|
        return false if route_container_closed?(box)
        return true if (npc_id || box['takeable'] == true) && route_item_held?(box)
        return true if route_npc_given?(npc_id, box)
      end
      npc_id.nil?
    end

    def route_npc_given?(npc_id, node)
      return false unless npc_id

      given = player_state.dig('npc_given_items', npc_id)
      Array(given).any? do |g|
        g.is_a?(Hash) && BreakEscape::ItemIdentity.addressed_by?(node, g['type'], g['id'], g['name'])
      end
    end

    def route_box_shut?(item_id)
      node = route_object_chain(item_id)&.last || route_npc_chain(item_id).last&.last
      node.is_a?(Hash) && route_container_closed?(node)
    end

    # A global_variable_changed:<g> trigger with where.value, on a server-owned global: the stored value matches, as the
    # browser's matchesWhere reads it (scenario-triggers.js: ===, or a { prefix } / { present } matcher).
    def route_global_reached?(event, where)
      name = event[/\Aglobal_variable_changed:(.+)\z/, 1]
      return true unless name && where.key?('value') && server_owned_global_name?(name)

      want = where['value']
      got = (player_state['globalVariables'] || {})[name]
      return got == want unless want.is_a?(Hash)
      return got.is_a?(String) && got.start_with?(want['prefix']) if want['prefix'].is_a?(String)
      return (!got.nil? && got != '') == want['present'] if [true, false].include?(want['present'])

      false
    end

    # The room object with this id and the containers it sits in, outermost first, or nil when no room holds it. The
    # first match in document order, as DeductionRoutes.find_object (and so cell_grants) reads it.
    def route_object_chain(object_id)
      walk = lambda do |objects, parents|
        BreakEscape::DeductionRoutes.list(objects).each do |obj|
          return parents + [obj] if obj['id'] == object_id

          found = walk.call(obj['contents'], parents + [obj])
          return found if found
        end
        nil
      end
      BreakEscape::DeductionRoutes.rooms(scenario_data).each_value do |room|
        found = walk.call(room['objects'], [])
        return found if found
      end
      nil
    end

    # [npc id, chain] for an item an NPC holds (its itemsHeld, nested itemsHeld and contents, as
    # DeductionRoutes.walk_held reads them), the chain outermost first and ending at the item; [nil, nil] if none.
    def route_npc_chain(item_id)
      walk = lambda do |items, parents|
        items.each do |item|
          return parents + [item] if item['id'] == item_id

          inner = BreakEscape::DeductionRoutes.list(item['itemsHeld']) + BreakEscape::DeductionRoutes.list(item['contents'])
          found = walk.call(inner, parents + [item])
          return found if found
        end
        nil
      end
      BreakEscape::DeductionRoutes.rooms(scenario_data).each_value do |room|
        BreakEscape::DeductionRoutes.room_npcs(room).each do |npc|
          found = walk.call(BreakEscape::DeductionRoutes.list(npc['itemsHeld']), [])
          return [npc['id'].to_s, found] if found
        end
      end
      [nil, nil]
    end

    # MCI slice K: with stakes.wrongNameClosesTalk (opt-in per case), an NPC the player accused and was wrong
    # about (a guilty-valued verdict graded wrong_guilty) gives no more cells by talk. It closes only once the
    # player has been told the grade (reveal "now", or the case disclosed), so a hidden grade is not an oracle.
    # Read from the server's own verdict record, never a client flag. A suspect id is its NPC's id. Physical
    # routes are unaffected.
    def npc_claim_closed?(npc_id)
      return false unless npc_talk_closed?(npc_id)

      Rails.logger.info("[deduction] refused via npc claim: #{npc_id} was wrongly named (game #{id})")
      true
    end

    # The same test without the log line (the claim path logs; the read-only quiet/closed lists must not).
    def npc_talk_closed?(npc_id)
      wrong_name_closes_talk? && npc_wrongly_named?(npc_id)
    end

    def wrong_name_closes_talk?
      deduction_stakes['wrongNameClosesTalk'] == true
    end

    def npc_wrongly_named?(npc_id)
      return false unless reveal_now? || deduction_record&.dig('disclosed') == true

      verdict = deduction_record&.dig('verdicts', npc_id)
      verdict.is_a?(Hash) && verdict['outcome'] == 'wrong_guilty'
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
        withhold_route_facts!(node) if node.key?('routeFacts') || node.key?('routeKeepsText')
        withhold_object_text!(node) if node['id'].is_a?(String)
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
      when 'grant_facts' then BreakEscape::DeductionRoutes.fact_ids(action['facts']).any? { |f| cells.include?(f) }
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
          action['facts'] = BreakEscape::DeductionRoutes.fact_ids(action['facts']).reject { |f| cells.include?(f) }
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
        next r unless r['type'] == 'grant_facts'

        # A non-array facts (a string) is coerced, as the earning side does, so it is withheld too.
        kept = BreakEscape::DeductionRoutes.fact_ids(r['facts']).reject { |f| cells.include?(f) }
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
