module BreakEscape
  # POST deduction/records_pick (H7b slice R1, PRIVESC_PLAN.md "Changes for the owner's idea"; contract in
  # tmp/handover/hack2/CONTRACT_PICK.md): an admin session at a staff desk (`topicClues.staffRecords[].pc`) copies one
  # guest record. The player picks a person and a topic; the server earns the lowest cell of that person and topic that
  # is not yet certain (topic_certain_cells: a cell held only on someone's word becomes a find), origin
  # { how: 'hack', place: <entry name> }. Unlike a break-in it keeps the fade check: a destroyed clue the player does
  # not hold stays lost (owner decision 6).
  #
  # Record key (player_state['deduction'], server-written only): recordsPicks { pc id => cell }. One pick per desk for
  # good; a later call at that desk, on any person or topic, replays the stored cell. The replay check comes before the
  # admin check, so a reload or a lost admin session still reads the pick.
  #
  # A refusal is 200 { found: false, reason } and spends nothing; 422 is for malformed input only. `not_admin` comes
  # before `not_staff`, so without admin a staff desk looks like any other PC. Replies carry only the earned cell.
  module TopicRecordsPick
    extend ActiveSupport::Concern

    RECORDS_PARAM_MAX = 64
    # Only the first two `staffRecords` entries count (the validator allows no more).
    RECORDS_DESKS_MAX = 2
    RECORDS_LINE_KEYS = %w[done again empty].freeze
    RECORDS_DEFAULT_LINES = {
      'done' => 'Export logged. Duty manager notified.',
      'again' => "You've copied one record already. Another export tonight would be noticed.",
      'empty' => 'You already hold everything these records could tell you.'
    }.freeze

    # POST deduction/records_pick { pc, suspect, topic }. Returns { status:, body: }; saves on a new pick.
    def do_topic_records_pick!(params)
      return deduction_no_case unless deduction_case? && TopicClues.on?(scenario_data)

      pc_id = params['pc']
      suspect = params['suspect']
      topic = params['topic']
      unless records_param?(pc_id) && records_param?(suspect) && deduction_suspects.include?(suspect) &&
             TopicClues::TOPICS.include?(topic)
        return { status: :unprocessable_entity, body: { error: 'bad request' } }
      end
      return { status: :conflict, body: { error: 'not_dealt' } } unless TopicClues.dealt(scenario_data)

      entry = topic_records_entry(pc_id)
      stored = entry ? topic_records_picks[pc_id] : nil
      if stored.is_a?(String) && deduction_earned_cells.include?(stored)
        return { status: :ok, body: { found: true, repeat: true, facts: deduction_cell_entries([stored]),
                                      line: topic_records_lines(entry)['again'] } }
      end

      reason = topic_records_refusal(entry, pc_id, topic)
      return { status: :ok, body: { found: false, reason: reason } } if reason

      cell = topic_records_cell(suspect, topic)
      unless cell
        return { status: :ok, body: { found: false, reason: 'nothing_new', line: topic_records_lines(entry)['empty'] } }
      end

      rec = deduction_record!
      rec['recordsPicks'] = topic_records_picks.merge(pc_id => cell)
      upgraded = []
      earn_cells!([cell], fade_check: true, origin: { 'how' => 'hack', 'place' => entry['name'].to_s }, upgraded: upgraded)
      topic_records_charge!(entry)
      save!
      { status: :ok, body: { found: true, facts: deduction_cell_entries([cell]), case: deduction_client_case,
                             line: topic_records_lines(entry)['done'] } }
    end

    # The picks made so far ({} without any): pc id => cell. Only String => String pairs (a forged or odd record reads
    # as nothing; the sync route never writes the deduction record).
    def topic_records_picks
      rec = deduction_record
      map = rec.is_a?(Hash) ? rec['recordsPicks'] : nil
      map.is_a?(Hash) ? map.select { |k, v| k.is_a?(String) && v.is_a?(String) } : {}
    end

    # The `records` key of the desktop answer (CONTRACT_PICK.md section 2), or nil: only for an admin session at a staff
    # desk of a dealt case. Carries the desk's own words and whether it is spent, never a cell or a person.
    def topic_records_desktop(pc_id)
      return nil unless deduction_case? && TopicClues.on?(scenario_data) && TopicClues.dealt(scenario_data)

      entry = topic_records_entry(pc_id.to_s)
      return nil unless entry && session_admin?(pc_id.to_s)

      spent = topic_records_picks.key?(entry['pc'])
      # a closed case or the finale offers no new pick; a spent desk still shows what it said
      return nil if !spent && topic_records_closed?

      { 'pc' => entry['pc'], 'name' => entry['name'], 'topics' => topic_records_topics(entry),
        'spent' => spent, 'lines' => topic_records_lines(entry) }
    end

    # The authored staff desk for this PC id, or nil (no list, not listed, or a malformed entry).
    def topic_records_entry(pc_id)
      list = TopicClues.config(scenario_data)&.dig('staffRecords')
      return nil unless list.is_a?(Array) && pc_id.is_a?(String)

      list.first(RECORDS_DESKS_MAX).find do |e|
        e.is_a?(Hash) && e['pc'] == pc_id && e['name'].is_a?(String) && !e['name'].strip.empty? &&
          topic_records_topics(e).any?
      end
    end

    private

    def records_param?(value)
      value.is_a?(String) && !value.empty? && value.length <= RECORDS_PARAM_MAX
    end

    # The first check a new pick fails, or nil: closed, no admin at the PC, not a staff desk, topic not offered.
    def topic_records_refusal(entry, pc_id, topic)
      return 'closed' if topic_records_closed?
      return 'not_admin' unless session_admin?(pc_id)
      return 'not_staff' unless entry
      return 'not_offered' unless topic_records_topics(entry).include?(topic)

      nil
    end

    def topic_records_closed?
      (deduction_record || {})['closed'] == true || deduction_finale?
    end

    # The lowest cell of the person and topic not yet certain, skipping a faded cell the player does not hold.
    def topic_records_cell(suspect, topic)
      n = TopicClues.config(scenario_data)&.dig('tiles', topic)
      return nil unless n.is_a?(Integer)

      certain = Set.new(topic_certain_cells)
      earned = Set.new(deduction_earned_cells)
      # a cell the case does not have would never be earned, so it must not be stored or charged for
      cells = Set.new(deduction_cell_ids)
      (0...n).map { |i| TopicClues.cell_id(suspect, topic, i) }.find do |id|
        cells.include?(id) && !certain.include?(id) && (earned.include?(id) || !deduction_cell_faded?(id))
      end
    end

    def topic_records_topics(entry)
      list = entry['topics']
      return TopicClues::TOPICS.dup unless list.is_a?(Array)

      TopicClues::TOPICS.select { |t| list.include?(t) }
    end

    def topic_records_lines(entry)
      lines = entry.is_a?(Hash) && entry['lines'].is_a?(Hash) ? entry['lines'] : {}
      RECORDS_LINE_KEYS.to_h do |k|
        v = lines[k]
        [k, v.is_a?(String) && !v.strip.empty? ? v : RECORDS_DEFAULT_LINES[k]]
      end
    end

    # The desk's doomSource once, on the new pick. A game without a doom record logs it and the pick stands.
    def topic_records_charge!(entry)
      src = entry['doomSource']
      return unless src.is_a?(String) && !src.empty?

      res = apply_doom_source!(src, server: true)
      Rails.logger.info("[deduction] records pick cost #{src}: #{res[:reason]}") unless res[:applied]
    end
  end
end
