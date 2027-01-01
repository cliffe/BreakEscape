# frozen_string_literal: true

module BreakEscape
  # End-of-case scoring and the early catch for a topic-clue case with personal quests (RULES_V63_SPEC.md sections 4
  # and 5, with BE0's calls). Both opt-in, server-only, under `social.deduction.topicClues`:
  #
  #   "score": {
  #     "verdicts":    { "<suspect>": "<taskId>", ... },   one task per suspect, each scored (70 / 5 = 14 points)
  #     "allCultists": "<taskId>",                          the one task of a scored aim (15 points)
  #     "ending":      "<taskId>",                          the one task of a scored aim (15 points)
  #     "wonGrades":   ["<grade id>", ...]                  optional: the accusation.grades ids that count as won
  #     "lostIfNoneStopped": true                            optional: with no cultist beaten the ending is a lost one
  #   }
  #   "earlyCatch": { "doomSource": "<doom.sources id>" }   a negative source, applied once per suspect
  #
  # No points field: the standard score (70 x tasks / scored tasks + 30 x aims / scored aims) gives 14 a verdict and
  # 15 an aim when the mission scores exactly these five tasks and two aims and marks everything else "scored": false
  # (validator TC25).
  #
  # Scoring runs once, at the end of the mission (check_mission_conclusion and the credits' /conclude, after the
  # searchBody settle), never before, so nothing earlier shows which call was right. The tasks are server-completed
  # only: a client's complete_task or skip_task on them is refused.
  #
  # The calls, from the player's own acts:
  #   a cultist is called right when beaten in an accusation fight and their errand was never handed in (a hand-in for
  #     a cultist makes the call wrong for good);
  #   an innocent is called right when not knocked out in a fight (an errand for an innocent changes nothing).
  # A verdict pays only when at least one cultist was beaten. "allCultists": every cultist beaten, none helped, no
  # innocent knocked out. "ending": the finale was stamped and not fed (and, with wonGrades, its grade is listed).
  # After a lost ending neither aim task ticks and at most LOST_VERDICT_CAP verdicts do, in suspect order (42 of 100).
  # A mission that ends without going below (no finale record) is a lost ending.
  #
  # The early catch (section 4): when an accusation opens, the server checks whether the cells the player has FOUND
  # (earned cells whose first-found record is not talk, hearsay or mail) already meet one of the suspect's profile
  # lines with counting off (the casebook's Sherlock click). Hearsay is never a held cell. The result is kept on the
  # server-only accusation record and nothing in the accuse answer changes. When that fight settles with the cultist
  # beaten, the doom source applies once for that suspect and the settle answer carries the line.
  module TopicCaseScore
    extend ActiveSupport::Concern

    LOST_VERDICT_CAP = 3
    EARLY_CATCH_LINE = 'Proved and stopped: %<threat>s falls back.'

    # The `score` block, or nil.
    def topic_score_config
      cfg = BreakEscape::TopicClues.config(scenario_data)&.dig('score')
      cfg.is_a?(Hash) ? cfg : nil
    end

    # Every task id the block names (verdicts, allCultists, ending).
    def topic_score_task_ids
      self.class.topic_score_task_ids_in(topic_score_config)
    end

    def topic_score_task?(task_id)
      return false unless has_attribute?(:scenario_data) && scenario_data.is_a?(Hash)

      topic_score_task_ids.include?(task_id.to_s)
    end

    class_methods do
      def topic_score_task_ids_in(cfg)
        return [] unless cfg.is_a?(Hash)

        verdicts = cfg['verdicts'].is_a?(Hash) ? cfg['verdicts'].values : []
        (verdicts + [cfg['allCultists'], cfg['ending']]).grep(String).reject(&:empty?).uniq
      end
    end

    # True while score_topic_case! runs: check_mission_conclusion waits for the outer call.
    def topic_case_scoring?
      @topic_case_scoring == true
    end

    # Once a run, at the mission's end. Returns the task ids ticked ([] when nothing ran).
    def score_topic_case!
      cfg = topic_score_config
      return [] unless cfg && deduction_quests_case? && !topic_case_scoring?

      rec = deduction_record!
      return [] if rec['scored'] == true

      ids = topic_score_ticks(cfg)
      rec['scored'] = true
      @topic_case_scoring = true
      begin
        ids.each { |id| complete_task!(id, {}, trusted: true) }
      ensure
        @topic_case_scoring = false
      end
      ids
    end

    # The ids the finish would tick now. Pure read.
    def topic_score_ticks(cfg = topic_score_config)
      return [] unless cfg

      suspects = deduction_suspects
      cultists = suspects.select { |s| deduction_guilty?(s) }
      handed = deduction_quests_handed
      beaten = ->(s) { deduction_accusations.dig(s, 'result') == 'beaten' }
      right = suspects.select { |s| topic_score_right_call?(s) }
      won = topic_case_won?(cfg)
      # With one cultist in the deal, missing them means nobody was stopped, so no verdict pays: 15 for a good ending
      # (0 if their errand was handed in). Intended: it is not the "one wrong call" total of a bigger deal.
      right = [] unless cultists.any? { |s| beaten.call(s) }
      right = right.first(LOST_VERDICT_CAP) unless won
      verdicts = cfg['verdicts'].is_a?(Hash) ? cfg['verdicts'] : {}
      ids = right.filter_map { |s| verdicts[s] if verdicts[s].is_a?(String) }
      return ids unless won

      all = cultists.any? && cultists.all? { |s| beaten.call(s) && !handed.include?(s) } &&
            (suspects - cultists).none? { |s| topic_score_wronged?(s) }
      ids << cfg['allCultists'] if all && cfg['allCultists'].is_a?(String)
      ids << cfg['ending'] if cfg['ending'].is_a?(String)
      ids
    end

    # The player's call on one suspect, from their own acts: a cultist beaten in a fight and never handed their errand,
    # or an innocent never knocked out. Whether it pays is topic_score_ticks' business (and the caps there).
    def topic_score_right_call?(suspect)
      if deduction_guilty?(suspect)
        deduction_accusations.dig(suspect, 'result') == 'beaten' && !deduction_quests_handed.include?(suspect)
      else
        !topic_score_wronged?(suspect)
      end
    end

    # The verdict noun as the name of the whole group, for "In the <noun>.": "Cultist" gives "Cultists". A noun that
    # already names a group or ends in s stays. deduction-strings.js groupNoun is the same rule.
    GROUP_WORDS = /\b(order|circle|cult|lodge|coven|society|brotherhood|sisterhood|family|crew|cell|ring|group|court|guilty)\z/i

    def self.group_noun(noun)
      return noun if noun.match?(GROUP_WORDS)
      return "#{noun}es" if noun.match?(/(ch|sh|x|ss)\z/i)
      return noun if noun.match?(/s\z/i)

      noun.match?(/[^aeiou]y\z/i) ? "#{noun[0...-1]}ies" : "#{noun}s"
    end

    # --- the end-of-case list -----------------------------------------------------------------------------------------

    # %<noun>s is the case's verdictNoun.guilty ("Order"), default OUTCOME_NOUN.
    OUTCOME_NOUN = 'Order'
    OUTCOME_REASONS = {
      member_errand: 'In the %<noun>s. You ran their errand, so this one doesn\'t count.',
      member_proved: 'In the %<noun>s. Stopped, on proof.',
      member_stopped: 'In the %<noun>s. Stopped.',
      member_away: 'In the %<noun>s. Got away.',
      clear_knocked: 'Not in the %<noun>s. You knocked them out.',
      clear_errand: 'Not in the %<noun>s. You ran their errand.',
      clear_left: 'Not in the %<noun>s. Left alone.'
    }.freeze
    OUTCOME_UNPAID = {
      nobody_stopped: 'Nobody in the %<noun>s was stopped.',
      lost_cap: 'A lost ending pays for three right calls at most.'
    }.freeze
    # Each OUTCOME_REASONS line opens with one of these; verdictNoun.outcome's `member` and `clear` replace the opening.
    OUTCOME_OPENINGS = {
      member: 'In the %<noun>s.',
      clear: 'Not in the %<noun>s.'
    }.freeze

    # The end-of-case list: one row per suspect in suspect order, { id, inOrder, mark, reason }, where mark is "right"
    # (the verdict task ticked), "unpaid" (a right call the finish did not pay), "missed" (a wrong call on a member) or
    # "wrong" (an innocent knocked out). It names who was in the
    # Order, so it exists only for a concluded run that the finish has scored: nil before that, whatever asks.
    def topic_case_outcome_for_client
      cfg = topic_score_config
      return nil unless cfg && deduction_quests_case? && run_concluded? && deduction_record&.dig('scored') == true

      verdicts = cfg['verdicts'].is_a?(Hash) ? cfg['verdicts'] : {}
      noun = topic_outcome_noun
      suspects = deduction_suspects
      any_beaten = topic_any_member_stopped?
      suspects.map do |s|
        member = deduction_guilty?(s)
        right = topic_score_right_call?(s)
        task = verdicts[s]
        paid = task.is_a?(String) && player_state.dig('objectivesState', 'tasks', task, 'status') == 'completed'
        reason = topic_outcome_reason(topic_outcome_reason_key(s, member), member, noun)
        reason = "#{reason} #{any_beaten ? OUTCOME_UNPAID[:lost_cap] : topic_outcome_nobody_line(noun)}" if right && !paid
        mark = if paid then 'right' elsif right then 'unpaid' else member ? 'missed' : 'wrong' end
        row = { 'id' => s, 'inOrder' => member, 'mark' => mark, 'reason' => reason }
        row['points'] = topic_outcome_points(1, 0) if paid && topic_outcome_points?
        row
      end
    end

    # Why `allCultists` can be Not done, first that applies (the row's `reason`).
    OUTCOME_ALL_REASONS = {
      got_away: 'Not everyone in the %<noun>s was stopped.',
      knocked_out: 'You knocked out someone outside the %<noun>s.',
      errand: 'You ran an errand for the %<noun>s.'
    }.freeze

    # The list's rows for the two scored aims (`allCultists`, `ending`): { id, title, mark, reason?, points? }, title
    # the aim's own.
    # Same guard as the suspects' rows, which the controller asks first.
    def topic_case_outcome_aims
      return [] unless topic_case_outcome_for_client

      cfg = topic_score_config
      aims = Array(scenario_data['objectives']).grep(Hash)
      [cfg['allCultists'], cfg['ending']].filter_map do |task_id|
        aim = aims.find { |a| Array(a['tasks']).any? { |t| t.is_a?(Hash) && t['taskId'] == task_id } }
        next unless aim

        done = player_state.dig('objectivesState', 'tasks', task_id, 'status') == 'completed'
        row = { 'id' => aim['aimId'].to_s, 'title' => aim['title'].to_s, 'mark' => done ? 'right' : 'missed' }
        row['points'] = topic_outcome_points(0, 1) if done && topic_outcome_points?
        key = topic_outcome_all_reason_key if !done && task_id == cfg['allCultists']
        row['reason'] = topic_outcome_all_reason(key) if key
        # The ending aim says why only when nobody was stopped: a mission's other endings explain themselves
        row['reason'] ||= topic_outcome_nobody_line(topic_outcome_noun) if !done && task_id == cfg['ending'] && !topic_any_member_stopped?
        row
      end
    end

    # A row's points are shown only when the shown score really is the counts' sum (nil counts: a host owns scoring,
    # or the stored score is not the task formula's).
    def topic_outcome_points?
      !score_counts_for_client.nil?
    end

    # What `tasks` scored tasks and `aims` scored aims are worth in this run, from the score formula itself.
    def topic_outcome_points(tasks, aims)
      self.class.raw_score(tasks, total_tasks, aims, total_aims).round
    end

    def topic_any_member_stopped?
      deduction_suspects.any? { |s| deduction_guilty?(s) && deduction_accusations.dig(s, 'result') == 'beaten' }
    end

    def topic_outcome_noun
      noun = deduction_config&.dig('verdictNoun', 'guilty')
      noun.is_a?(String) && !noun.strip.empty? ? TopicCaseScore.group_noun(noun.strip) : OUTCOME_NOUN
    end

    # verdictNoun.outcome's text by name: a non-empty string, stripped, else nil (today's wording). Authored text is
    # joined in as it is and never used as a format string, so a % in it can't break the list.
    def topic_outcome_text(name)
      verdict_noun = deduction_config&.dig('verdictNoun')
      words = verdict_noun.is_a?(Hash) ? verdict_noun['outcome'] : nil
      text = words.is_a?(Hash) ? words[name] : nil
      text.is_a?(String) && !text.strip.empty? ? text.strip : nil
    end

    # One suspect's reason: the opening (authored `member` / `clear`, or today's) and the key's own ending.
    def topic_outcome_reason(key, member, noun)
      side = member ? :member : :clear
      template = OUTCOME_OPENINGS.fetch(side)
      ending = OUTCOME_REASONS.fetch(key).delete_prefix("#{template} ")
      opening = topic_outcome_text(side.to_s) || format(template, noun: noun)
      "#{opening} #{ending}"
    end

    def topic_outcome_nobody_line(noun)
      topic_outcome_text('nobody') || format(OUTCOME_UNPAID[:nobody_stopped], noun: noun)
    end

    # verdictNoun.outcome's name for each OUTCOME_ALL_REASONS line.
    OUTCOME_ALL_TEXTS = { got_away: 'gotAway', knocked_out: 'outsider', errand: 'errand' }.freeze

    def topic_outcome_all_reason(key)
      topic_outcome_text(OUTCOME_ALL_TEXTS.fetch(key)) || format(OUTCOME_ALL_REASONS.fetch(key), noun: topic_outcome_noun)
    end

    # nil when nothing about the player's calls stops the aim (a lost ending alone).
    def topic_outcome_all_reason_key
      suspects = deduction_suspects
      cultists = suspects.select { |s| deduction_guilty?(s) }
      # A helped member can't be accused, so theirs is the errand's reason, as on their own row.
      handed = deduction_quests_handed
      return :got_away if (cultists - handed).any? { |s| deduction_accusations.dig(s, 'result') != 'beaten' }
      return :knocked_out if (suspects - cultists).any? { |s| topic_score_wronged?(s) }

      :errand if (cultists & handed).any?
    end

    def topic_outcome_reason_key(suspect, member)
      handed = deduction_quests_handed.include?(suspect)
      return :clear_knocked if !member && topic_score_wronged?(suspect)
      return (handed ? :clear_errand : :clear_left) unless member
      return :member_errand if handed
      return :member_away unless deduction_accusations.dig(suspect, 'result') == 'beaten'

      topic_early_caught?(suspect) ? :member_proved : :member_stopped
    end

    # An innocent knocked out in a fight: settled as wronged, or down with the record not yet settled.
    def topic_score_wronged?(suspect)
      a = deduction_accusations[suspect]
      return false unless a.is_a?(Hash)

      a['result'] == 'wronged' ||
        (BreakEscape::DeductionAccusation::SETTLEABLE_STATES.include?(a['state']) && npc_defeated?(suspect))
    end

    # The good ending: a stamped finale that was not fed, with wonGrades one of those grades, and with
    # lostIfNoneStopped at least one cultist beaten.
    def topic_case_won?(cfg = topic_score_config)
      finale = deduction_record&.dig('finale')
      finale.is_a?(Hash) && topic_finale_won?(finale, cfg)
    end

    def topic_none_stopped?
      deduction_suspects.none? { |s| deduction_guilty?(s) && deduction_accusations.dig(s, 'result') == 'beaten' }
    end

    # Whether a finale record is a won one, by the score block's own rule (also the finaleGlobals kind `rite_stopped`).
    def topic_finale_won?(finale, cfg = topic_score_config)
      return false if finale['fed'] == true
      return false if cfg.is_a?(Hash) && cfg['lostIfNoneStopped'] == true && topic_none_stopped?

      grades = cfg.is_a?(Hash) ? cfg['wonGrades'] : nil
      !grades.is_a?(Array) || grades.include?(deduction_mistakes_grade(finale))
    end

    # --- the early catch ----------------------------------------------------------------------------------------------

    def topic_early_catch_source
      src = BreakEscape::TopicClues.config(scenario_data)&.dig('earlyCatch', 'doomSource')
      src.is_a?(String) && !src.empty? ? src : nil
    end

    # Whether the player's found cells already meet one of the suspect's lines, counting off. Server-only.
    def topic_early_catch_proved?(suspect)
      return false unless topic_early_catch_source && deduction_quests_case?

      config = deduction_config
      ctx = BreakEscape::DeductionEval.build_context(topic_found_cells, config,
                                                     BreakEscape::DeductionRoutes.intel_facts(scenario_data))
      Array(config['profiles']).any? do |p|
        p.is_a?(Hash) && BreakEscape::DeductionEval.eval_rule(p['rule'], suspect, ctx, counting: false) == 'T'
      end
    rescue StandardError => e
      Rails.logger.warn "[deduction] early catch check skipped: #{e.class}: #{e.message}"
      false
    end

    # Earned cells the player found: a first-found record of talk, hearsay or mail does not count.
    def topic_found_cells
      origins = deduction_origins
      deduction_earned_cells.reject { |id| BreakEscape::DeductionOrigins::TOLD_HOWS.include?(origins.dig(id, 'how')) }
    end

    # At a settle that beat a cultist: the fall, once per suspect, when the accusation opened on proof. Does not save.
    def apply_topic_early_catch!(suspect)
      source = topic_early_catch_source
      return false unless source && deduction_accusations.dig(suspect, 'proved') == true && deduction_guilty?(suspect)

      rec = deduction_record!
      caught = (rec['earlyCatches'] ||= [])
      return false if caught.include?(suspect)

      caught << suspect
      apply_doom_source!(source, server: true)
      true
    end

    def topic_early_caught?(suspect)
      Array(deduction_record&.dig('earlyCatches')).include?(suspect)
    end

    # "Proved and stopped: the tide falls back.", with the threat's own name (doom.label) for the tide.
    def topic_early_catch_line
      format(EARLY_CATCH_LINE, threat: topic_threat_words)
    end

    def topic_threat_words
      label = scenario_data.is_a?(Hash) ? scenario_data.dig('doom', 'label') : nil
      words = label.is_a?(String) ? label.strip.sub(/\Athe\s+/i, '') : ''
      words = 'threat' if words.empty?
      "the #{words[0].downcase}#{words[1..]}"
    end
  end
end
