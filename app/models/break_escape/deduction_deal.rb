# frozen_string_literal: true

module BreakEscape
  # The deal at game creation (personal-quests plan 3.4, slice 3): a case with `social.deduction.roleSets` has its
  # cultists drawn once, on the server, and the scenario's role-bearing parts rewritten from the deal.
  #
  # Returns at once for a scenario without `roleSets`, so no other scenario changes. Everything written here lives in
  # `scenario_data` (withheld where it bears a role), never on the sync row:
  #   - each cell's intelFact `deduction.clue`, `text` and `label` (unearned cells never ship: deduction_case.rb strips them);
  #   - each `roleSets.texts` entry's target field (a forum byline, a directory lookup, a portal profile line);
  #   - each hearsay intelFact's `text` (and `debriefText` for a false card);
  #   - each `roleSets.documents` entry's rows, appended to the log source of the same id as `seedRows` (log sources are
  #     withheld and served only to a reached reader);
  #   - `deduction.solution` (server-only);
  #   - `roleSets.dealt`: the seed, the draw and the dealt row ids (withheld with its parent);
  #   - `deduction.cultists` and `deduction.gate`: the range actually used and its gate (public by design, never the draw).
  #
  # Re-dealing is safe: every field is rewritten from the authored templates, and the rows of an earlier deal are removed
  # by the ids that deal recorded.
  module DeductionDeal
    extend ActiveSupport::Concern

    # A seed from SecureRandom for a new game; the stored seed reproduces the deal.
    def self.new_seed
      SecureRandom.random_number(2**62)
    end

    # Draws tried by deal_new_mystery! before it settles for the last one.
    MYSTERY_DRAWS = 20

    # Who did it, how, and where the clues are, compared together: two equal values are the same mystery. Wording,
    # seeds and row ids are left out. nil for data with no deal. Server-only: never logged or sent.
    def self.mystery_signature(data)
      ded = data.is_a?(Hash) ? data.dig('social', 'deduction') : nil
      return nil unless ded.is_a?(Hash)

      roles = ded.dig('roleSets', 'dealt')
      topics = ded.dig('topicClues', 'dealt')
      return nil unless roles.is_a?(Hash) || topics.is_a?(Hash)

      [roles&.slice('guilty', 'marks', 'hearsay', 'clean'), topics&.slice('guilty', 'tiles'), ded['solution']].as_json
    end

    # The case and topic-clue deals of a new game. `avoid` (mystery_signature of the last game): draws again, each on
    # the undealt data, up to MYSTERY_DRAWS times until the mystery as a whole differs, else keeps the last draw. The
    # same culprit may come up again when anything else differs: ruling them out alone would give a clue away.
    def deal_new_mystery!(avoid: nil, strict: false)
      undealt = avoid && scenario_data.deep_dup
      (avoid ? MYSTERY_DRAWS : 1).times do |draw|
        self.scenario_data = undealt.deep_dup if draw.positive?
        deal_deduction_case!(seed: DeductionDeal.new_seed)
        # Clues by topic: its own seed, drawn after the case's, so role-set deals are unchanged.
        deal_topic_clues!(seed: DeductionDeal.new_seed, strict: strict)
        break if avoid.nil? || DeductionDeal.mystery_signature(scenario_data) != avoid
      end
    end

    # Deal the case. `fixture` (an authored fixture id) wins over `seed`; `range` ({ min, max }) must lie inside
    # maxRangeProven. Raises DeductionDealer::RangeRefused or BadRoleSets on data the validator would refuse.
    # Returns the dealt record, or nil without roleSets.
    def deal_deduction_case!(seed:, fixture: nil, range: nil)
      data = scenario_data
      return nil unless data.is_a?(Hash) && BreakEscape::DeductionDealer.role_sets?(data)

      dealer = BreakEscape::DeductionDealer
      model = dealer.model(data)
      used = dealer.resolve_range(model, range)
      deal = fixture ? dealer.fixture_deal(data, fixture) : dealer.deal(data, seed: seed, range: range)

      rewrite_dealt_cells!(data, dealer.render_notes(data, deal, model: model))
      rewrite_dealt_hearsay!(data, dealer.render_hearsay(data, deal))
      rewrite_dealt_texts!(data, dealer.render_texts(data, deal))
      rows = write_dealt_documents!(data, deal)

      ded = data['social']['deduction']
      ded['solution'] = dealer.solution_for(data, deal)
      ded['cultists'] = { 'min' => used[0], 'max' => used[1] }
      ded['gate'] = dealer.gate_for(model, used[1])
      ded['roleSets']['dealt'] = deal.merge('fixture' => fixture, 'range' => used, 'rows' => rows)

      self.scenario_data = data
      ded['roleSets']['dealt']
    end

    # Clues by topic (ENGINE_PLAN_A.md 2.5): a case with `social.deduction.topicClues` has every suspect's location,
    # interests and belongings dealt now. Writes the cells (clue, text, label), one row per suspect for each reader's
    # log source, `deduction.solution` and `topicClues.dealt`, all server-only. Returns the stored deal, or nil without
    # topicClues.
    #
    # A deal that cannot be made (DealFailed after maxShuffles, or data the validator refuses) leaves the game without
    # `dealt` (plan A 6.3: the new-mode endpoints answer not_dealt and the public view omits topicClues); the log names
    # only the error class, never the draw. Everything is computed before anything is written. strict: true (a new case
    # on Start over) re-raises instead, so rerender_for_new_case! keeps the old game.
    def deal_topic_clues!(seed:, strict: false)
      data = scenario_data
      return nil unless data.is_a?(Hash) && BreakEscape::TopicClues.on?(data)

      tc_mod = BreakEscape::TopicClues
      tc = tc_mod.config(data)
      ded = data['social']['deduction']
      previous = tc['dealt'].is_a?(Hash) && tc['dealt']['rows'].is_a?(Hash) ? tc['dealt']['rows'] : {}
      begin
        deal = tc_mod.deal(data, seed: seed)
        solution = tc_mod.solution_for(data, deal)
        notes = topic_clue_notes(data, deal)
        rows = topic_clue_reader_rows(data, deal)
        BreakEscape::TopicPostTexts.render(data, deal) # postTexts: a check only (served by GET osint_texts), so a bad entry falls back
        BreakEscape::TopicObjectTexts.apply!(data, deal) # objectTexts (1D): checks all, then writes; last, so a refusal falls back
      rescue tc_mod::DealFailed, tc_mod::BadConfig, BreakEscape::DeductionDealer::BadRoleSets => e
        Rails.logger.error("[topic clues] not dealt (#{e.class.name.demodulize}); the case's topic endpoints answer not_dealt")
        raise if strict

        drop_topic_clue_deal!(data, previous)
        self.scenario_data = data
        return nil
      end

      rewrite_dealt_cells!(data, notes)
      sources = data['logSources']
      written = rows.to_h do |reader, list|
        [reader, append_dealt_rows!(sources[reader], list, Array(previous[reader]))]
      end
      ded['solution'] = solution
      tc['dealt'] = deal.merge('rows' => written)
      self.scenario_data = data
      tc['dealt']
    end

    # The free first clue (plan A 2.4): `topicClues.opening.cell`, earned at game creation; its origin is the briefing,
    # since nothing has been opened yet. Called from initialize_player_state; nothing without topicClues or without a deal.
    def seed_topic_opening!
      data = scenario_data
      return unless data.is_a?(Hash) && BreakEscape::TopicClues.dealt(data)

      opening = BreakEscape::TopicClues.config(data)['opening']
      return unless opening.is_a?(Hash) && opening['cell'].is_a?(String)

      earn_cells!([opening['cell']], fade_check: false, origin: { 'how' => 'brief' })
    end

    private

    # { cell => { clue, lines } } for rewrite_dealt_cells!: the casebook sentence of each dealt clue. Checks here what
    # rewrite_dealt_cells! would refuse, so a bad config falls back before anything is written.
    def topic_clue_notes(data, deal)
      texts = BreakEscape::TopicClues.config(data)['clues']
      texts = {} unless texts.is_a?(Hash)
      deal['tiles'].each_with_object({}) do |(s, by_topic), out|
        by_topic.each do |t, list|
          list.each_with_index do |clue, i|
            text = texts[clue].is_a?(Hash) ? texts[clue]['text'] : nil
            label = data.dig('social', 'deduction', 'clues', clue)
            label = label['label'] if label.is_a?(Hash)
            raise BreakEscape::TopicClues::BadConfig, "clue '#{clue}' has no text or label" unless text.is_a?(String) && label.is_a?(String)
            out[BreakEscape::TopicClues.cell_id(s, t, i)] = { 'clue' => clue, 'lines' => [text] }
          end
        end
      end
    end

    # { reader id => [rows] }, one row per suspect in suspect order. Raises BadConfig when a reader's log source is missing.
    def topic_clue_reader_rows(data, deal)
      readers = BreakEscape::TopicClues.config(data)['readers']
      return {} unless readers.is_a?(Hash)

      names = topic_clue_npc_names(data)
      readers.keys.to_h do |id|
        raise BreakEscape::TopicClues::BadConfig, "reader '#{id}' has no log source" unless data.dig('logSources', id).is_a?(Hash)

        [id, BreakEscape::TopicClues.reader_rows(data, id, deal, names)]
      end
    end

    # { npc id => display name } for every room NPC (displayName, else name).
    def topic_clue_npc_names(data)
      BreakEscape::AccessIdentities.room_npcs(data).each_with_object({}) do |h, out|
        n = h[:npc]
        next unless n['id'].is_a?(String)

        name = [n['displayName'], n['name']].find { |w| w.is_a?(String) && !w.strip.empty? }
        out[n['id']] ||= name if name
      end
    end

    # A failed re-deal leaves no trace of the previous one: its rows, its `dealt` and the solution go.
    def drop_topic_clue_deal!(data, previous)
      sources = data['logSources']
      previous.each do |reader, ids|
        source = sources.is_a?(Hash) ? sources[reader] : nil
        next unless source.is_a?(Hash)

        source['seedRows'] = Array(source['seedRows']).reject { |r| r.is_a?(Hash) && Array(ids).include?(r['id']) }
      end
      BreakEscape::TopicClues.config(data).delete('dealt')
      data['social']['deduction'].delete('solution')
    end

    # Appends `rows` to a log source's seedRows, numbered after the authored rows (s<n>), first removing the rows of an
    # earlier deal (`previous_ids`). Authored rows stay. Returns the new rows' ids. Shared by both deals.
    def append_dealt_rows!(source, rows, previous_ids)
      authored = Array(source['seedRows']).reject { |r| r.is_a?(Hash) && previous_ids.include?(r['id']) }
      next_n = authored.filter_map { |r| r.is_a?(Hash) && r['id'].to_s[/\As(\d+)\z/, 1]&.to_i }.max.to_i
      dealt = rows.map do |row|
        next_n += 1
        row.merge('id' => "s#{next_n}")
      end
      source['seedRows'] = authored + dealt
      dealt.map { |r| r['id'] }
    end

    # A forum byline, directory lookup or portal profile whose words state a member's dealt value (roleSets.texts).
    # Fails closed: a target that is gone or a missing variant raises rather than ship the neutral authored text as if
    # it were the dealt one.
    def rewrite_dealt_texts!(data, texts)
      texts.each do |t|
        node = BreakEscape::DeductionDealer.find_by_id(data, t['id'], skip: data.dig('social', 'deduction', 'roleSets', 'texts'))
        raise BreakEscape::DeductionDealer::BadRoleSets, "dealt text target '#{t['id']}' is missing or has no #{t['field']}" unless node.is_a?(Hash) && node[t['field']].is_a?(String)
        raise BreakEscape::DeductionDealer::BadRoleSets, "dealt text '#{t['id']}' has no variant for this deal" unless t['text'].is_a?(String)

        node[t['field']] = t['text']
      end
    end

    # Each cell's clue, note text and label from the deal. The label keeps the authored prefix ("Vale: ") and takes the
    # dealt clue's label, so an earned cell never shows another deal's wording (S1 review m9).
    def rewrite_dealt_cells!(data, notes)
      facts = data.dig('social', 'intelFacts')
      clues = data.dig('social', 'deduction', 'clues')
      clues = {} unless clues.is_a?(Hash)
      return unless facts.is_a?(Hash)

      notes.each do |cell, note|
        entry = facts[cell]
        raise BreakEscape::DeductionDealer::BadRoleSets, "cell '#{cell}' has no intel fact with a deduction block" unless entry.is_a?(Hash) && entry['deduction'].is_a?(Hash)

        lines = Array(note['lines'])
        raise BreakEscape::DeductionDealer::BadRoleSets, "cell '#{cell}' has no dealt clue or a note line that did not fill" if !note['clue'].is_a?(String) || lines.empty? || lines.any?(&:nil?)

        entry['deduction']['clue'] = note['clue']
        entry['text'] = lines.join("\n")
        clue_label = clues[note['clue']].is_a?(Hash) ? clues[note['clue']]['label'] : nil
        raise BreakEscape::DeductionDealer::BadRoleSets, "clue '#{note['clue']}' has no label" unless clue_label.is_a?(String)

        prefix = entry['label'].is_a?(String) && entry['label'].include?(': ') ? entry['label'].split(': ', 2).first : nil
        entry['label'] = prefix ? "#{prefix}: #{clue_label}" : clue_label
      end
    end

    # A hearsay card's dealt side where the card is also an intel fact (the lodge's `lodge_hs_*`): `text`, `debriefText`,
    # and the `label`, `hearsay.said` and `hearsay.clue` too, so the board pencils what the card says and the label never carries the
    # authored side. Fails closed: a card with no text for its dealt side, or no clue, raises rather than ship the
    # authored side. The facts themselves are withheld until earned (earned_facts.rb `withhold_unearned_facts!`).
    # `hearsay.says` (the stance) and `hearsay.markClue` (the slot's mark clue, the same in every deal) let the board settle
    # a card only once the player holds a tile for that slot. The stance is never written to a scenario global: it would
    # ship in the bootstrap for cards not yet heard. GET /ink sends it, recomputed from the stored deal, to the card's own
    # NPC once met (EarnedFacts#hearsay_stances_for). The stance is the lead's content, not its truth.
    def rewrite_dealt_hearsay!(data, cards)
      facts = data.dig('social', 'intelFacts')
      return unless facts.is_a?(Hash)

      clues = data.dig('social', 'deduction', 'clues')
      clues = {} unless clues.is_a?(Hash)
      cards.each do |id, card|
        entry = facts[id]
        next unless entry.is_a?(Hash)
        raise BreakEscape::DeductionDealer::BadRoleSets, "hearsay card '#{id}' has no text for its dealt side" unless card['text'].is_a?(String)
        raise BreakEscape::DeductionDealer::BadRoleSets, "hearsay card '#{id}' has no clue for its dealt side" unless card['clue'].is_a?(String)

        entry['text'] = card['text']
        if card['debriefText'].is_a?(String)
          entry['debriefText'] = card['debriefText']
        else
          entry.delete('debriefText')
        end
        entry['hearsay'] = {} unless entry['hearsay'].is_a?(Hash)
        entry['hearsay']['clue'] = card['clue']
        entry['hearsay']['says'] = card['says']
        said = card['said'].is_a?(String) && !card['said'].strip.empty? ? card['said'] : nil
        if said
          entry['hearsay']['said'] = said
        else
          entry['hearsay'].delete('said')
        end
        if card['markClue'].is_a?(String)
          entry['hearsay']['markClue'] = card['markClue']
        else
          entry['hearsay'].delete('markClue')
        end
        clue_label = clues[card['clue']].is_a?(Hash) ? clues[card['clue']]['label'] : nil
        raise BreakEscape::DeductionDealer::BadRoleSets, "clue '#{card['clue']}' has no label" unless clue_label.is_a?(String)

        # a clean claim names no clean value (the card's clue is only the slot's first one): label it with the slot
        clue_label = hearsay_slot_label(data, clues[card['clue']]['slot']) || clue_label if card['says'] == 'clean'
        # with a `said`, the label repeats what was said and names no evidence
        clue_label = said || clue_label

        prefix = entry['label'].is_a?(String) && entry['label'].include?(': ') ? entry['label'].split(': ', 2).first : nil
        entry['label'] = prefix ? "#{prefix}: #{clue_label}" : clue_label
      end
    end

    # The label of a deduction slot, or nil.
    def hearsay_slot_label(data, slot)
      slots = data.dig('social', 'deduction', 'slots')
      found = slots.is_a?(Array) ? slots.find { |y| y.is_a?(Hash) && y['id'] == slot } : nil
      found && found['label'].is_a?(String) && !found['label'].empty? ? found['label'] : nil
    end

    # Appends each document's dealt rows to the log source of the same id. A template variant gives a row through its
    # `row` (a seed-row shape whose strings take `{member}` and the dealVars); a variant without one gives no row (the
    # member was not at that reader). Authored seed rows stay; an earlier deal's rows go. Returns { source => [ids] }.
    def write_dealt_documents!(data, deal)
      sources = data['logSources']
      docs = BreakEscape::DeductionDealer.role_sets_hash(data)['documents']
      return {} unless sources.is_a?(Hash) && docs.is_a?(Hash)

      previous = data.dig('social', 'deduction', 'roleSets', 'dealt', 'rows')
      previous = {} unless previous.is_a?(Hash)
      docs.keys.each_with_object({}) do |doc_id, out|
        source = sources[doc_id]
        next unless source.is_a?(Hash)

        rows = BreakEscape::DeductionDealer.render_document(data, deal, doc_id).filter_map { |r| r['row'] if r['row'].is_a?(Hash) }
        out[doc_id] = append_dealt_rows!(source, rows, Array(previous[doc_id]))
      end
    end
  end
end
