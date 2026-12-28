module BreakEscape
  # POST deduction/log_pick (RULES_V63_SPEC.md section 1, the owner's "maybe they can choose to see one character's
  # location?"): a log that shows locations (a reader whose topic is `location`) shows one person's row, chosen once by
  # the player. The pick earns that person's true location as certain, origin { how: 'hack', place }, and is stored for
  # good in the record's `logPicks` map, keyed by the log source, so two terminals of one log share one pick.
  #
  # Record key (player_state['deduction'], server-written only): logPicks { source id => suspect }.
  #
  # GET log_rows for a pick reader (OpsLog#log_rows_for_client) sends the picked row only. Every other dealt row goes as
  # { id: "sealed_<n>", suspect, name, sealed: true } (plus known: true when that location is already FOUND): no time,
  # door, words or note. A location held only from talk, hearsay or mail (DeductionOrigins::TOLD_HOWS) is not found:
  # its row is the same plain sealed row as for a false or absent tale, and it can still be picked; the pick turns the
  # told record into a find with the log as its source (earn_cells! replaces it), and the heard list is left alone.
  # A refusal is 200 { found: false, reason } and spends nothing; 422 is for malformed input.
  module TopicLogPick
    extend ActiveSupport::Concern

    LOG_PICK_PARAM_MAX = 64

    # POST deduction/log_pick { reader, suspect }. `served_source` is the log source of the reader the controller found
    # reached and served (nil when it was not). Returns { status:, body: }; saves on a new pick.
    def do_topic_log_pick!(params, served_source:)
      return deduction_no_case unless deduction_case? && TopicClues.on?(scenario_data)

      suspect = params['suspect']
      unless suspect.is_a?(String) && !suspect.empty? && suspect.length <= LOG_PICK_PARAM_MAX && deduction_suspects.include?(suspect)
        return { status: :unprocessable_entity, body: { error: 'bad request' } }
      end
      return { status: :conflict, body: { error: 'not_dealt' } } unless TopicClues.dealt(scenario_data)
      return { status: :ok, body: { found: false, reason: 'not_served' } } unless served_source
      return { status: :unprocessable_entity, body: { error: 'bad request' } } unless TopicClues.pick_reader?(scenario_data, served_source)

      stored = topic_log_picks[served_source]
      if stored
        cells = TopicClues.reader_earns(scenario_data, served_source, picked: stored)
        return { status: :ok, body: { found: true, repeat: true, facts: deduction_cell_entries(cells),
                                      log: log_rows_for_client(served_source) } }
      end

      cell = TopicClues.reader_earns(scenario_data, served_source, picked: suspect).first
      reason = topic_log_pick_refusal(cell)
      return { status: :ok, body: { found: false, reason: reason } } if reason

      rec = deduction_record!
      rec['logPicks'] = topic_log_picks.merge(served_source => suspect)
      earn_cells!([cell], fade_check: false, origin: topic_log_pick_origin(served_source))
      save!
      { status: :ok, body: { found: true, facts: deduction_cell_entries([cell]), case: deduction_client_case,
                             log: log_rows_for_client(served_source) } }
    end

    # The picks made so far ({} without any): source id => suspect.
    def topic_log_picks
      rec = deduction_record
      rec.is_a?(Hash) && rec['logPicks'].is_a?(Hash) ? rec['logPicks'] : {}
    end

    # For a pick reader of a dealt case: { dealt seed row id => [suspect, n] } (n counts from 1 in suspect order), the
    # rows log_rows_for_client seals or opens. nil for any other source.
    def topic_log_pick_rows(source_id)
      data = scenario_data
      return nil unless data.is_a?(Hash) && TopicClues.on?(data) && TopicClues.pick_reader?(data, source_id.to_s)

      deal = TopicClues.dealt(data)
      ids = deal.is_a?(Hash) ? Array(deal.dig('rows', source_id.to_s)) : []
      Array(data.dig('social', 'deduction', 'suspects')).each_with_index.each_with_object({}) do |(s, i), out|
        out[ids[i]] = [s, i + 1] if ids[i].is_a?(String)
      end
    end

    # One dealt row of a pick reader, for the browser. The picked row is the full seed row plus the person and the
    # place in words (`found`); every other row is sealed and carries nothing of the row itself.
    def topic_log_pick_client_row(source_id, row, suspect, n)
      name = topic_clue_npc_names(scenario_data)[suspect] || suspect
      if topic_log_picks[source_id.to_s] == suspect
        return ops_log_client_seed_row(row).merge(suspect: suspect, name: name, opened: true,
                                                  found: topic_log_pick_words(source_id.to_s, suspect))
      end

      sealed = { id: "sealed_#{n}", suspect: suspect, name: name, sealed: true }
      cell = TopicClues.reader_earns(scenario_data, source_id.to_s, picked: suspect).first
      # Found only: a told location must look the same as a false or absent one (no truth leak through `known`)
      sealed[:known] = true if cell && topic_found_cells.include?(cell)
      sealed
    end

    private

    # The first check a new pick fails, or nil: closed case, no cell to earn, location already found (told is not found).
    def topic_log_pick_refusal(cell)
      rec = deduction_record || {}
      return 'closed' if rec['closed'] == true || deduction_finale?
      return 'nothing_new' unless cell
      return 'known' if topic_found_cells.include?(cell)

      nil
    end

    def topic_log_pick_origin(source_id)
      place = TopicClues.config(scenario_data).dig('readers', source_id, 'place')
      origin = { 'how' => 'hack' }
      origin['place'] = place if place.is_a?(String)
      origin
    end

    # The picked person's place in words (the clue's `x`, else its casebook text), cut to 60 characters.
    def topic_log_pick_words(source_id, suspect)
      tc = TopicClues.config(scenario_data)
      index = tc.dig('readers', source_id, 'index').to_i
      clue = Array(TopicClues.dealt(scenario_data)&.dig('tiles', suspect, 'location'))[index]
      entry = tc['clues'].is_a?(Hash) ? tc['clues'][clue] : nil
      words = [entry.is_a?(Hash) ? entry['x'] : nil, entry.is_a?(Hash) ? entry['text'] : nil].find { |w| w.is_a?(String) && !w.strip.empty? }
      words.to_s[0, 60]
    end
  end
end
