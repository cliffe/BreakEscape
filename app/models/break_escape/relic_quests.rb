module BreakEscape
  # Relic quests (RELIC_PLAN.md with BE0's rulings of 27 Dec): a suspect whose quest carries `"relic": true` in a
  # topic-clue case wants the relic of the interest dealt to them at `topicClues.relicIndex`. The config's shape is in
  # the comment at the top of lib/break_escape/topic_clues.rb.
  #
  # POST deduction/quest_ask { suspect } (the ink tag #quest_ask): the suspect names the relic they want. One save
  # writes `requests` (the record's list of suspects who asked), the server globals pq_<s>_wants (the clue id, which the
  # ink branches on) and pq_<s>_taken (the errand is on), and a `heard` entry (how "request"), and a repeat replays that entry. Requests are always true,
  # for every role, so nothing here depends on the deal's guilt. No opener, cap or cost: quests open from the start.
  #
  # The hand-in stays POST deduction/quest (DeductionQuests#do_deduction_quest!), which calls relic_hand_in_item here:
  # refused `not asked` before a request, else the first held id of the wanted relic's items.
  #
  # Refusals are 200 { asked: false, reason }; 422 is malformed input only, as deduction/ask.
  module RelicQuests
    extend ActiveSupport::Concern

    RELIC_PARAM_MAX = 64

    # The suspects who have asked (the record's own list, at most one entry each).
    def relic_requests
      rec = deduction_record
      rec.is_a?(Hash) ? Array(rec['requests']).grep(String) : []
    end

    # Whether `suspect`'s quest is a relic quest of a dealt topic-clue case.
    def relic_quest_case?(suspect)
      deduction_case? && TopicClues.on?(scenario_data) && TopicClues.relic_owner(scenario_data, suspect) == 'quest'
    end

    # Who asked for a keepsake: the quest's `requests`, or `favour_requests` where the keepsake is a favour's.
    def relic_asked_list
      return [] unless deduction_record

      relic_requests.select { |s| TopicClues.relic_owner(scenario_data, s) == 'quest' } |
        favour_requests.select { |s| TopicClues.relic_owner(scenario_data, s) == 'favour' }
    end

    def favour_requests
      Array(deduction_record&.dig('favour_requests')).grep(String)
    end

    # POST deduction/quest_ask { suspect }. Returns { status:, body: }; saves on a new request.
    def do_relic_quest_ask!(params)
      return deduction_no_case unless deduction_case? && TopicClues.on?(scenario_data)
      return { status: :conflict, body: { error: 'not_dealt' } } unless TopicClues.dealt(scenario_data)

      s = params['suspect']
      return { status: :unprocessable_entity, body: { error: 'bad request' } } unless relic_ask_param_ok?(s)

      replay = relic_request_replay(s)
      return replay if replay

      reason = relic_ask_refusal(s)
      return { status: :ok, body: { asked: false, reason: reason } } if reason

      clue = TopicClues.wanted_relic(scenario_data, s)
      relic = clue && TopicClues.relic_for(scenario_data, clue)
      return { status: :conflict, body: { error: 'not_dealt' } } unless relic # validator RQ1 keeps this unreachable

      entry = relic_request_entry(s, clue, relic)
      rec = deduction_record!
      rec['heard'] = topic_heard + [entry]
      rec['requests'] = relic_requests + [s]
      # _taken is what a talk quest's ask sets in ink: the errand_open credit and the accusation box read it
      write_server_globals!("pq_#{s}_wants" => clue, "pq_#{s}_taken" => true)
      sync_relic_ready_globals! # the relic may be in the bag already
      save!
      { status: :ok, body: { asked: true, heard: [entry.deep_dup] } }
    end

    # For the hand-in of a relic quest: [item id, nil] (the first held id of the wanted relic), or [nil, refusal].
    def relic_hand_in_item(suspect)
      return [nil, 'not asked'] unless relic_asked_list.include?(suspect)

      clue = TopicClues.wanted_relic(scenario_data, suspect)
      relic = clue && TopicClues.relic_for(scenario_data, clue)
      item = relic && relic['items'].find { |id| deduction_holds_item?(id) }
      item ? [item, nil] : [nil, 'item not held']
    end

    # The wanted relic's display name, once asked (nil before: nothing names it until the suspect does).
    def relic_wanted_name(suspect)
      return nil unless relic_asked_list.include?(suspect)

      clue = TopicClues.wanted_relic(scenario_data, suspect)
      clue && TopicClues.relic_for(scenario_data, clue)&.dig('name')
    end

    # The item ids of the wanted relic, once asked; [] before.
    def relic_wanted_items(suspect)
      return [] unless relic_asked_list.include?(suspect)

      clue = TopicClues.wanted_relic(scenario_data, suspect)
      (clue && TopicClues.relic_for(scenario_data, clue)&.dig('items')) || []
    end

    # pq_<s>_ready: true while the player holds the relic `s` asked for and has not yet handed it in, false once they
    # no longer do, so the ink can hide the hand-in choice until then. Before the request nothing is written (an unset
    # global reads as false), so the flag says nothing the request has not said. Writes only a changed value and does
    # not save: the caller does. Runs on every inventory change (sync_held_item_globals!), the request and the hand-in.
    def sync_relic_ready_globals!
      return unless has_attribute?(:scenario_data) && scenario_data.is_a?(Hash) && player_state.is_a?(Hash)

      suspects = TopicClues.relic_suspects(scenario_data).select { |s| TopicClues.relic_owner(scenario_data, s) == 'quest' }
      return if suspects.empty?

      asked = relic_requests
      handed = deduction_quests_handed
      current = player_state['globalVariables'] || {}
      changed = suspects.each_with_object({}) do |s, out|
        value = asked.include?(s) && !handed.include?(s) && !relic_hand_in_item(s).first.nil?
        out["pq_#{s}_ready"] = value unless (current["pq_#{s}_ready"] == true) == value
      end
      write_server_globals!(changed) if changed.any?
    end

    # The pq_<s>_wants, pq_<s>_taken and pq_<s>_ready names of a scenario's relic quests, for the server-global memo (a client sync
    # never writes one).
    def self.wants_global_names_in(data)
      TopicClues.relic_suspects(data).select { |s| TopicClues.relic_owner(data, s) == 'quest' }.flat_map { |s| ["pq_#{s}_wants", "pq_#{s}_taken", "pq_#{s}_ready"] }
    end

    private

    def relic_ask_param_ok?(suspect)
      suspect.is_a?(String) && !suspect.empty? && suspect.length <= RELIC_PARAM_MAX &&
        deduction_suspects.include?(suspect) && TopicClues.relic_owner(scenario_data, suspect) == 'quest'
    end

    def relic_request_replay(suspect)
      return nil unless relic_requests.include?(suspect)

      entry = topic_heard.find { |e| e['how'] == 'request' && e['from'] == suspect }
      entry ? { status: :ok, body: { asked: true, repeat: true, heard: [entry.deep_dup] } } : nil
    end

    # Plan B 3.2's checks 1, 2, 4, 6 and 7 for an in-person request, or nil.
    def relic_ask_refusal(suspect)
      rec = deduction_record || {}
      return 'closed' if rec['closed'] == true || deduction_finale?
      return 'out_of_reach' if topic_speaker_gone?(suspect) || !topic_ask_reachable?(suspect, 'person')
      return 'talk_closed' if npc_talk_closed?(suspect) || topic_talk_closed_by_scene?(suspect, 'person')

      nil
    end

    def relic_request_entry(suspect, clue, relic)
      origin = talk_origin(suspect, how: 'heard', channel: 'person')
      entry = { 'n' => topic_heard.size + 1, 'about' => suspect, 'topic' => TopicClues::RELIC_TOPIC, 'clue' => clue,
                'text' => TopicClues.config(scenario_data).dig('clues', clue, 'text').to_s,
                'how' => 'request', 'from' => suspect, 'channel' => 'person', 'item' => relic['name'] }
      entry['place'] = origin['place'] if origin['place']
      entry
    end
  end
end
