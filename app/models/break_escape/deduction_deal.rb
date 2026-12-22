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

    private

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
    # and the `label` and `hearsay.clue` too, so the board pencils what the card says and the label never carries the
    # authored side. Fails closed: a card with no text for its dealt side, or no clue, raises rather than ship the
    # authored side. The facts themselves are withheld until earned (earned_facts.rb `withhold_unearned_facts!`).
    # `hearsay.says` (the stance) and `hearsay.markClue` (the slot's mark clue, the same in every deal) let the board settle
    # a card only once the player holds a tile for that slot. The stance also goes to the card's `saysGlobal` (true when
    # the card says mark), so the ink speaks the line the card records. The stance is the lead's content, not its truth.
    def rewrite_dealt_hearsay!(data, cards)
      write_hearsay_globals!(data, cards)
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
        if card['markClue'].is_a?(String)
          entry['hearsay']['markClue'] = card['markClue']
        else
          entry['hearsay'].delete('markClue')
        end
        clue_label = clues[card['clue']].is_a?(Hash) ? clues[card['clue']]['label'] : nil
        raise BreakEscape::DeductionDealer::BadRoleSets, "clue '#{card['clue']}' has no label" unless clue_label.is_a?(String)

        # a clean claim names no clean value (the card's clue is only the slot's first one): label it with the slot
        clue_label = hearsay_slot_label(data, clues[card['clue']]['slot']) || clue_label if card['says'] == 'clean'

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

    # Each card's stance into its declared `saysGlobal` (true: says mark). An undeclared name is skipped (R10 reports it).
    def write_hearsay_globals!(data, cards)
      globals = data['globalVariables']
      return unless globals.is_a?(Hash)

      cards.each_value do |card|
        name = card['saysGlobal']
        globals[name] = (card['says'] == 'mark') if name.is_a?(String) && globals.key?(name)
      end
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

        old = Array(previous[doc_id])
        authored = Array(source['seedRows']).reject { |r| r.is_a?(Hash) && old.include?(r['id']) }
        next_n = authored.filter_map { |r| r.is_a?(Hash) && r['id'].to_s[/\As(\d+)\z/, 1]&.to_i }.max.to_i
        dealt = BreakEscape::DeductionDealer.render_document(data, deal, doc_id).filter_map do |r|
          next unless r['row'].is_a?(Hash)

          next_n += 1
          r['row'].merge('id' => "s#{next_n}")
        end
        source['seedRows'] = authored + dealt
        out[doc_id] = dealt.map { |r| r['id'] }
      end
    end
  end
end
