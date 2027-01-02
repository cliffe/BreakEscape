module BreakEscape
  # Influence (quests CONTRACT.md): a small whole number per suspect, spent on clues. Opt-in: only a case with
  # `social.deduction.topicClues.influence` has it.
  #
  # Record key (player_state['deduction']['influence'], server-written only): a list in order of { s, id, d }. The
  # number is the start (by role) with the list applied in order and stopped at 0. One of each id per person: `find`,
  # `favour`, an event's kind (`moment`, `lapse`, `caught`, `con`, `rapport`), `wronged:<s2>`,
  # `ask:<speaker/about/topic>`.
  #
  # `con` and `rapport` (section 12) count only while on offer, which the server decides (influence_offered?): a con
  # from the role the server holds or an influence level ever reached, rapport from a post on their live feed (served
  # and read) or on their profile page (tapped). Their globals con_<s> and rap_<s> are true only while on offer and unused.
  #
  # Nothing here reads a suspect's guilt, except falseAccusation, which is recorded only once the player is shown that
  # the accused person was innocent.
  module TopicInfluence
    extend ActiveSupport::Concern

    EVENT_KINDS = %w[moment lapse caught con rapport].freeze
    # Kinds that are offered, each with its global's prefix.
    OFFER_GLOBALS = { 'con' => 'con', 'rapport' => 'rap' }.freeze
    CON_LEVEL = 2
    DEFAULT_COST = { 'other' => 1, 'self' => 2 }.freeze
    DEFAULTS = { 'start' => 1, 'find' => 1, 'favour' => 2, 'falseAccusation' => -1 }.freeze
    MOMENT_ID_MAX = 64
    # player_state memo: the globals whose turning true the narrow sync must act on (no scenario_data on that row).
    WATCH_KEY = 'serverInfluenceGlobals'.freeze
    # Record key: set when the end settles people by itself. Nothing but a spend moves a number after that.
    FROZEN_KEY = 'influence_frozen'.freeze

    included do
      before_save :refresh_influence_before_save
    end

    # The names the memo holds: every event's `when.global`, and every favour step's global.
    def self.watch_names_in(data)
      cfg = TopicClues.config(data)&.dig('influence')
      return [] unless cfg.is_a?(Hash)

      names = events_in(data).filter_map { |e| e['when']['global'] }
      favours = data.dig('social', 'deduction', 'favours')
      (favours.is_a?(Hash) ? favours.values : []).each do |f|
        Array(f.is_a?(Hash) ? f['steps'] : nil).each do |st|
          names << st['id'] if st.is_a?(Hash) && %w[global talked].include?(st['kind'])
        end
      end
      names.grep(String).reject(&:empty?).uniq
    end

    # Every inf_, con_, rap_ and fav_ name the server writes (for the server-global memo, so a sync never writes one).
    def self.global_names_in(data)
      ded = data.is_a?(Hash) ? data.dig('social', 'deduction') : nil
      return [] unless ded.is_a?(Hash)

      names = []
      if TopicClues.config(data)&.dig('influence').is_a?(Hash)
        prefixes = ['inf', *OFFER_GLOBALS.values]
        names += Array(ded['suspects']).grep(String).flat_map { |s| prefixes.map { |p| "#{p}_#{s}" } }
      end
      (ded['favours'].is_a?(Hash) ? ded['favours'] : {}).each do |s, f|
        names += %w[taken wants ready done].map { |k| "fav_#{s}_#{k}" } if f.is_a?(Hash) && f['kind'] == 'favour'
      end
      names
    end

    # Every well-formed event of the case, each with its suspect under 's'.
    def self.events_in(data)
      events = TopicClues.config(data)&.dig('influence', 'events')
      return [] unless events.is_a?(Hash)

      events.flat_map do |s, list|
        Array(list).filter_map do |e|
          next unless e.is_a?(Hash) && e['id'].is_a?(String) && EVENT_KINDS.include?(e['kind']) &&
                      e['by'].is_a?(Integer) && e['when'].is_a?(Hash)

          e.merge('s' => s)
        end
      end
    end

    def influence_config
      return nil unless deduction_case?

      cfg = TopicClues.config(scenario_data)&.dig('influence')
      cfg.is_a?(Hash) ? cfg : nil
    end

    def influence_on?
      !influence_config.nil?
    end

    def influence_setting(key)
      v = influence_config&.dig(key)
      v.is_a?(Integer) ? v : DEFAULTS[key]
    end

    # 'other' or 'self'.
    def influence_cost(key)
      v = influence_config&.dig('cost', key)
      v.is_a?(Integer) && v >= 0 ? v : DEFAULT_COST[key]
    end

    # The role is the server's own record (player_state['playerRole'], written once by the role pick).
    def influence_start
      by_role = influence_config&.dig('startByRole')
      v = by_role.is_a?(Hash) && player_role_id ? by_role[player_role_id] : nil
      v.is_a?(Integer) ? v : influence_setting('start')
    end

    def influence_rows
      rec = deduction_record
      rec.is_a?(Hash) && rec['influence'].is_a?(Array) ? rec['influence'].grep(Hash) : []
    end

    def influence_of(suspect)
      influence_rows.reduce([influence_start, 0].max) do |have, row|
        row['s'] == suspect && row['d'].is_a?(Integer) ? [have + row['d'], 0].max : have
      end
    end

    def influence_row?(suspect, id)
      influence_rows.any? { |r| r['s'] == suspect && r['id'] == id }
    end

    # Appends a row once per person and id. True when it did. Never saves.
    def add_influence!(suspect, id, delta)
      return false if !influence_on? || (influence_frozen? && !id.start_with?('ask:'))
      return false unless delta.is_a?(Integer) && !delta.zero? && deduction_suspects.include?(suspect)
      return false if influence_row?(suspect, id)

      rec = deduction_record!
      rec['influence'] = influence_rows + [{ 's' => suspect, 'id' => id, 'd' => delta }]
      true
    end

    def influence_frozen?
      deduction_record&.dig(FROZEN_KEY) == true
    end

    def influence_spend!(speaker, key, cost)
      add_influence!(speaker, "ask:#{key}", -cost)
    end

    # People settled automatically at the end must not change anything the player sees, or it would tell them who was
    # innocent (CONTRACT 11.2). The mark is stored, so a clue that settle earned can't fire an event on a later save.
    def freeze_influence!
      deduction_record![FROZEN_KEY] = true if influence_on?
    end

    # Called with the origin just written for `id`: the first clue about a suspect that the player found for
    # themselves. Being told does not count, nor a quest ('errand'), a favour or the opening clue.
    def note_influence_find!(id, how)
      return unless influence_on?
      return if how == 'errand' || !DeductionOrigins::FIND_HOWS.include?(how)
      return if id == TopicClues.config(scenario_data).dig('opening', 'cell')

      suspect = BreakEscape::DeductionRoutes.intel_facts(scenario_data).dig(id, 'deduction', 'suspect')
      add_influence!(suspect, 'find', influence_setting('find')) if suspect.is_a?(String)
    end

    # The accusation of an innocent person, once the player is shown it: everybody else, once each.
    def note_influence_wronged!(suspect)
      return unless influence_on?

      delta = influence_setting('falseAccusation')
      (deduction_suspects - [suspect]).each { |s| add_influence!(s, "wronged:#{suspect}", delta) }
    end

    # The events whose fact the server holds or whose variable is true. One of each kind counts per person.
    def apply_influence_events!
      return if !influence_on? || influence_frozen?

      held = nil
      TopicInfluence.events_in(scenario_data).each do |e|
        next if influence_row?(e['s'], e['kind'])

        offer = OFFER_GLOBALS.key?(e['kind'])
        next if offer && !influence_offered?(e)

        fact = e['when']['fact'] unless offer # a con or rapport is never earned by a fact
        name = e['when']['global']
        met = if fact.is_a?(String) then (held ||= topic_held_set).include?(fact)
        elsif name.is_a?(String) then global_true?(name)
        end
        add_influence!(e['s'], e['kind'], e['by']) if met
      end
    end

    # Whether any of `suspect`'s influence has ever been `level` or more: the start, then the ledger in order, so a
    # later spend doesn't take it away.
    def influence_reached?(suspect, level)
      have = [influence_start, 0].max
      return true if have >= level

      influence_rows.any? do |row|
        next false unless row['s'] == suspect && row['d'].is_a?(Integer)

        have = [have + row['d'], 0].max
        have >= level
      end
    end

    # Whether a con or rapport event is on offer now. Nothing here reads guilt. The role is the server's own record. A
    # post counts by feed_fact_read? (a live feed post, served by the server and read) or by topic_mark_noted? (a post on
    # the person's own profile page, tapped).
    def influence_offered?(event)
      s = event['s']
      return false if influence_closed? || influence_row?(s, event['kind'])

      case event['kind']
      when 'con'
        con = influence_config&.dig('con')
        con = {} unless con.is_a?(Hash)
        level = con['level'].is_a?(Integer) && con['level'] >= 1 ? con['level'] : CON_LEVEL
        (!player_role_id.nil? && Array(con['roles']).include?(player_role_id)) || influence_reached?(s, level)
      when 'rapport'
        Array(event['posts']).grep(String).any? { |fact| feed_fact_read?(fact) || topic_mark_noted?(s, fact) }
      else
        false
      end
    end

    # 'none' (nothing written for them), 'done', 'open' (on offer) or 'locked'.
    def influence_offer_state(suspect, kind, events)
      own = events.select { |e| e['s'] == suspect && e['kind'] == kind }
      return 'none' if own.empty?
      return 'done' if influence_row?(suspect, kind)

      own.any? { |e| influence_offered?(e) } ? 'open' : 'locked'
    end

    # The case is closed, at its finale, or people have been settled automatically: nothing more is counted or offered.
    def influence_closed?
      deduction_record&.dig('closed') == true || deduction_finale? || influence_frozen?
    end

    # POST deduction/moment { id }: the conversation reports a moment, lapse, con or rapport (`when.talk`). Best effort:
    # the browser says it happened, and it counts once, from the written list. A con or rapport that isn't on offer
    # answers counted: false like a repeat, with no reason.
    def do_influence_moment!(params)
      return deduction_no_case unless deduction_case? && influence_on?

      id = params['id']
      event = nil
      if id.is_a?(String) && !id.empty? && id.length <= MOMENT_ID_MAX
        event = TopicInfluence.events_in(scenario_data).find { |e| e['id'] == id && e['when']['talk'] == true }
      end
      return { status: :unprocessable_entity, body: { error: 'bad request' } } unless event

      open = OFFER_GLOBALS.key?(event['kind']) ? influence_offered?(event) : !influence_closed?
      counted = open && add_influence!(event['s'], event['kind'], event['by'])
      if counted
        refresh_topic_clue_globals!
        save!
      end
      { status: :ok, body: with_influence_case({ counted: counted }) }
    end

    # POST deduction/favour_ask { suspect } (#favour_ask): the favour is now on. Shaped as deduction/quest_ask; the
    # same answer for every role. A repeat replays.
    def do_topic_favour_ask!(params)
      return deduction_no_case unless deduction_case? && TopicClues.on?(scenario_data)

      s = params['suspect']
      return { status: :unprocessable_entity, body: { error: 'bad request' } } unless favour_param_ok?(s)

      keepsake = TopicClues.relic_owner(scenario_data, s) == 'favour'
      return { status: :conflict, body: { error: 'not_dealt' } } if keepsake && !TopicClues.dealt(scenario_data)

      if favour_requests.include?(s)
        entry = topic_heard.find { |e| e['how'] == 'request' && e['from'] == s }
        return { status: :ok, body: with_influence_case({ asked: true, repeat: true, heard: entry ? [entry.deep_dup] : [] }) }
      end
      reason = relic_ask_refusal(s)
      return { status: :ok, body: { asked: false, reason: reason } } if reason

      heard = []
      if keepsake
        clue = TopicClues.wanted_relic(scenario_data, s)
        relic = clue && TopicClues.relic_for(scenario_data, clue)
        return { status: :conflict, body: { error: 'not_dealt' } } unless relic
      end
      rec = deduction_record!
      if relic
        heard = [relic_request_entry(s, clue, relic)]
        rec['heard'] = topic_heard + heard
      end
      rec['favour_requests'] = favour_requests + [s]
      refresh_topic_clue_globals!
      save!
      { status: :ok, body: with_influence_case({ asked: true, heard: heard.map(&:deep_dup) }) }
    end

    # POST deduction/favour { suspect } for a favour of kind 'favour': influence and the reward, no clue. Nothing here
    # reads guilt, so it is the same for everybody. A repeat replays and pays nothing.
    def do_topic_favour!(params)
      return deduction_no_case unless deduction_case?

      prune_deduction_effects!
      s = params['suspect']
      return { status: :unprocessable_entity, body: { error: 'no favour' } } unless favour_param_ok?(s)

      favour = favour_of(s)
      rec = deduction_record!
      token = "f:#{s}"
      if Array(rec['favours']).include?(s)
        return { status: :ok, body: { case: deduction_client_case, facts: {}, effects: deduction_effects_for(token) } }
      end

      keepsake = favour['relic'] == true
      item, refusal = favour_hand_in(s, favour, rec)
      return { status: :unprocessable_entity, body: { error: refusal, case: deduction_client_case } } if refusal

      rec['favours'] = Array(rec['favours']) + [s]
      deduction_mark_ran!(token)
      actions = []
      if item
        remove = { 'type' => 'remove_item', 'item' => item }
        remove['name'] = relic_wanted_name(s) if keepsake
        actions << remove
      end
      actions.concat(Array(favour['reward']))
      add_influence!(s, 'favour', influence_setting('favour'))
      effects = run_deduction_actions!(actions, token)
      refresh_topic_clue_globals!
      save!
      { status: :ok, body: { case: deduction_client_case, facts: {}, effects: effects } }
    end

    # The fav_<s>_* values (part of refresh_topic_clue_globals!): only once true (or the keepsake's clue id) or when
    # a value already written has changed, so an untouched favour writes nothing.
    def favour_ink_values
      return {} unless deduction_case?

      current = player_state['globalVariables'] || {}
      done = Array(deduction_record&.dig('favours'))
      deduction_suspects.each_with_object({}) do |s, out|
        favour = favour_of(s)
        next unless favour

        asked = favour_requests.include?(s)
        values = { "fav_#{s}_taken" => asked, "fav_#{s}_done" => done.include?(s),
                   "fav_#{s}_ready" => asked && !done.include?(s) && favour_ready?(s, favour) }
        values["fav_#{s}_wants"] = TopicClues.wanted_relic(scenario_data, s) if asked && favour['relic'] == true
        values.each { |name, v| out[name] = v if v || current.key?(name) }
      end
    end

    # The inf_<s>, con_<s> and rap_<s> values (part of refresh_topic_clue_globals!). {} without influence. The offer
    # flags follow the fav_ rule: written once true, or when one already written changes (missing means false).
    def influence_ink_values
      return {} unless influence_on?

      current = player_state['globalVariables'] || {}
      events = TopicInfluence.events_in(scenario_data)
      deduction_suspects.each_with_object({}) do |s, out|
        out["inf_#{s}"] = influence_of(s)
        OFFER_GLOBALS.each do |kind, prefix|
          name = "#{prefix}_#{s}"
          open = influence_offer_state(s, kind, events) == 'open'
          out[name] = open if open || current.key?(name)
        end
      end
    end

    # An answer with the case beside it (CONTRACT 11.11), so the browser has every number. Unchanged without influence.
    def with_influence_case(body)
      body[:case] = deduction_client_case if influence_on?
      body
    end

    # The browser's slice (CONTRACT 5 and 11.3). nil without influence.
    def influence_public_view
      return nil unless influence_on?

      events = TopicInfluence.events_in(scenario_data)
      people = deduction_suspects.to_h do |s|
        rows = influence_rows.select { |r| r['s'] == s }
        has_moment = events.any? { |e| e['s'] == s && e['kind'] == 'moment' }
        raised = { 'find' => rows.any? { |r| r['id'] == 'find' },
                   'moment' => has_moment ? rows.any? { |r| r['id'] == 'moment' } : nil,
                   'favour' => influence_favour_state(s),
                   'con' => influence_offer_state(s, 'con', events),
                   'rapport' => influence_offer_state(s, 'rapport', events) }
        [s, { 'have' => influence_of(s), 'raised' => raised, 'last' => rows.last&.dig('id') }]
      end
      { 'cost' => { 'other' => influence_cost('other'), 'self' => influence_cost('self') },
        'favour' => influence_setting('favour'), 'people' => people }
    end

    # The memo the sync reads: written once, only for a scenario that watches something.
    def seed_influence_watch!(data)
      found = TopicInfluence.watch_names_in(data)
      player_state[WATCH_KEY] = found unless found.empty?
    end

    def influence_watch_names
      names = player_state.is_a?(Hash) ? player_state[WATCH_KEY] : nil
      names.is_a?(Array) ? names.grep(String) : []
    end

    # After a sync's merge: when a watched global has just turned true, load the case and refresh.
    def refresh_influence_after_sync!(waiting)
      return unless waiting.any? { |name| global_true?(name) }

      ensure_scenario_data_loaded! unless has_attribute?(:scenario_data)
      refresh_topic_clue_globals!
    end

    # A sync that changed a number or an offer (a watched global, a read post) carries the browser's block, so the page has
    # `raised` and `last` with it. Its own key: an ask answer's `influence` is a different shape. Without influence
    # nothing is added.
    def add_influence_to_sync_answer!(body)
      return unless has_attribute?(:scenario_data) && influence_on?

      prefixes = ['inf', *OFFER_GLOBALS.values]
      names = deduction_suspects.flat_map { |s| prefixes.map { |p| "#{p}_#{s}" } }
      return unless server_write_record[:globals].any? { |name| names.include?(name.to_s) }

      body[:influenceView] = influence_public_view
    end

    # The suspect's favour (kind 'favour'), or nil.
    def favour_of(suspect)
      f = deduction_config&.dig('favours', suspect)
      f.is_a?(Hash) && f['kind'] == 'favour' && deduction_suspects.include?(suspect) ? f : nil
    end

    private

    def favour_param_ok?(suspect)
      suspect.is_a?(String) && !suspect.empty? && suspect.length <= MOMENT_ID_MAX && !favour_of(suspect).nil?
    end

    def favour_steps_done?(favour)
      Array(favour['steps']).first(2).all? { |step| deduction_quest_step_ticked?(step) }
    end

    # Whether there is something to hand in or report now (the request is already checked).
    def favour_ready?(suspect, favour)
      return !relic_hand_in_item(suspect).first.nil? if favour['relic'] == true

      item = favour['item']
      favour_steps_done?(favour) && (!item.is_a?(String) || item.empty? || deduction_holds_item?(item))
    end

    # [item id to take or nil, nil], or [nil, refusal].
    def favour_hand_in(suspect, favour, rec)
      return [nil, 'finale'] if deduction_finale?
      return [nil, 'accused'] if deduction_accusations.key?(suspect)
      return [nil, 'case closed'] if rec['closed'] == true
      return [nil, 'not asked'] unless favour_requests.include?(suspect)
      return [nil, 'steps'] unless favour_steps_done?(favour)
      return relic_hand_in_item(suspect) if favour['relic'] == true

      item = favour['item']
      return [nil, nil] unless item.is_a?(String) && !item.empty?

      deduction_holds_item?(item) ? [item, nil] : [nil, 'item not held']
    end

    def influence_favour_state(suspect)
      return 'none' unless favour_of(suspect)

      Array(deduction_record&.dig('favours')).include?(suspect) ? 'done' : 'open'
    end

    # Anything saved with the case loaded (an earn, a sign-in, an unlock, the role pick) brings the server-written
    # values up to date, so no endpoint has to remember to.
    def refresh_influence_before_save
      return unless has_attribute?(:scenario_data) && scenario_data.is_a?(Hash) && player_state.is_a?(Hash)

      refresh_topic_clue_globals! if influence_on?
    end
  end
end
