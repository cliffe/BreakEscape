module BreakEscape
  # POST deduction/breakin (ENGINE_PLAN_B.md 3.3, BE0's rulings of 27 Dec): the player searches one suspect's break-in
  # object (`topicClues.breakIns[s].object`: a bag, a locker, a sign-in PC) for one topic. The server picks the lowest
  # unheld cell of that suspect and topic (TopicClues.tile_for_pick), earns it as certain with origin breakin and the
  # object's place name, stores it in the record's `breakIns` map and charges `breakInCost.doomSource` once.
  #
  # Record key (player_state['deduction'], server-written only): breakIns { suspect => cell }. One break-in per suspect;
  # a second call for that suspect, on any topic, replays the stored cell and costs nothing.
  #
  # A refusal (case closed, object not open, nothing new) is 200 { found: false, reason } and spends nothing; 422 is for
  # malformed input only. Replies never carry the deal, roles, lies or any cell the player does not hold.
  module TopicBreakin
    extend ActiveSupport::Concern

    BREAKIN_PARAM_MAX = 64

    # POST deduction/breakin { suspect, topic }. Returns { status:, body: }; saves on a new find.
    def do_topic_breakin!(params)
      return deduction_no_case unless deduction_case? && TopicClues.on?(scenario_data)

      suspect = params['suspect']
      topic = params['topic']
      entry = topic_breakin_entry(suspect)
      return { status: :unprocessable_entity, body: { error: 'bad request' } } unless entry && TopicClues::TOPICS.include?(topic)
      return { status: :conflict, body: { error: 'not_dealt' } } unless TopicClues.dealt(scenario_data)

      stored = topic_breakins[suspect]
      if stored
        return { status: :ok, body: { found: true, repeat: true, facts: deduction_cell_entries([stored]) } }
      end

      reason = topic_breakin_refusal(entry, suspect, topic)
      return { status: :ok, body: { found: false, reason: reason } } if reason

      cell = TopicClues.tile_for_pick(scenario_data, Set.new(deduction_earned_cells), suspect, topic)
      rec = deduction_record!
      rec['breakIns'] = topic_breakins.merge(suspect => cell)
      earn_cells!([cell], fade_check: false, origin: { 'how' => 'breakin', 'place' => entry['name'].to_s })
      refresh_topic_clue_globals! # tc_breakins counts the map, written above
      topic_breakin_charge!
      save!
      { status: :ok, body: { found: true, facts: deduction_cell_entries([cell]), case: deduction_client_case } }
    end

    # The break-ins made so far ({} without any): suspect => cell.
    def topic_breakins
      rec = deduction_record
      rec.is_a?(Hash) && rec['breakIns'].is_a?(Hash) ? rec['breakIns'] : {}
    end

    # A suspect's break-in object (topic clues) that holds nothing. GET /container answers it with an empty list, so
    # the window can carry the "Look for:" picker; nil for anything else, which then answers "not found" as before.
    def empty_breakin_object(object_id)
      return nil unless deduction_case? && TopicClues.on?(scenario_data)

      entries = TopicClues.config(scenario_data)['breakIns']
      return nil unless entries.is_a?(Hash) && entries.values.any? { |e| e.is_a?(Hash) && e['object'] == object_id }

      target = topic_breakin_room_chain(object_id).last&.last
      target if target && !BreakEscape::Game.login_pc?(target) && target['contents'].blank?
    end

    private

    # The authored break-in of a suspect ({ object, name }), or nil for anything else (unknown, not a String, too long).
    def topic_breakin_entry(suspect)
      return nil unless suspect.is_a?(String) && !suspect.empty? && suspect.length <= BREAKIN_PARAM_MAX
      return nil unless deduction_suspects.include?(suspect)

      entry = TopicClues.config(scenario_data).dig('breakIns', suspect)
      entry.is_a?(Hash) && entry['object'].is_a?(String) && !entry['object'].empty? ? entry : nil
    end

    # The first check a new break-in fails, or nil: closed case, object not open, every cell of the topic held.
    def topic_breakin_refusal(entry, suspect, topic)
      rec = deduction_record || {}
      return 'closed' if rec['closed'] == true || deduction_finale?
      return 'not_open' unless topic_breakin_open?(entry['object'])
      return 'nothing_new' unless TopicClues.tile_for_pick(scenario_data, Set.new(deduction_earned_cells), suspect, topic)

      nil
    end

    # Open: the object was found in a room the player has reached and nothing it sits in (itself included) is closed.
    # A sign-in PC with a live session counts from anywhere (remote hacking from the attacker laptop). An object an NPC
    # holds is open once it is in the player's hand or was given (route_chain_reachable?), and not itself locked.
    def topic_breakin_open?(object_id)
      room_id, chain = topic_breakin_room_chain(object_id)
      if chain
        target = chain.last
        return true if BreakEscape::Game.login_pc?(target) && !route_container_closed?(target)
        return false unless player_reached_room?(room_id)

        return chain.none? { |node| route_container_closed?(node) }
      end

      npc_id, held = route_npc_chain(object_id)
      return false unless held

      route_chain_reachable?(held, npc_id) && !route_container_closed?(held.last)
    end

    # [room id, chain outermost first ending at the object] for a room object, or [nil, nil]. Document order, as
    # route_object_chain reads it.
    def topic_breakin_room_chain(object_id)
      walk = lambda do |objects, parents|
        BreakEscape::DeductionRoutes.list(objects).each do |obj|
          return parents + [obj] if obj['id'] == object_id

          found = walk.call(obj['contents'], parents + [obj])
          return found if found
        end
        nil
      end
      BreakEscape::DeductionRoutes.rooms(scenario_data).each do |room_id, room|
        found = walk.call(room['objects'], [])
        return [room_id, found] if found
      end
      [nil, nil]
    end

    # breakInCost.doomSource once per new find. A game without a doom record logs it and the break-in stands.
    def topic_breakin_charge!
      src = TopicClues.config(scenario_data).dig('breakInCost', 'doomSource')
      return unless src.is_a?(String) && !src.empty?

      res = apply_doom_source!(src, server: true)
      Rails.logger.info("[deduction] breakin cost #{src}: #{res[:reason]}") unless res[:applied]
    end
  end
end
