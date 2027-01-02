module BreakEscape
  # A technique worked out from evidence (EH1, LAPTOP_PLAN.md item 28). A scenario may carry
  # `techniqueDeductions`: a question, the evidence that opens it, the options, the answer and the
  # technique card the right answer gives. Nothing here runs for a scenario without the block.
  #
  # The block never reaches the browser (filtered_scenario_for_bootstrap). A question is listed
  # only once every piece of its evidence is met (quest_evidence_met?), and the answer and the item
  # are never listed. Separate from the case board. Every evidence kind is read from server records
  # and is hard, except `talked` (an ink-set global, best-effort) and the read half of `feed_fact`.
  #
  # An option may carry a `reply`, one or two sentences on why it fits or does not. It goes to the
  # browser only in the answer to a pick of that option. A question may carry `lookAgain`, where to
  # look next; it goes to the browser only with the refusal of a wrong pick.
  #
  # A wrong pick costs nothing and is not recorded: with three to six options a player can always
  # guess through. Accepted (LAPTOP_PLAN 28/29: a wrong pick shows the finding's kind). The card
  # proves the evidence was read, not that the deduction was made.
  #
  # player_state key:
  #   techniqueDeductionsSolved  [deductionId]. Server-written only; Start over wipes it.
  module TechniqueDeductions
    extend ActiveSupport::Concern

    SOLVED_KEY = 'techniqueDeductionsSolved'.freeze
    PARAM_MAX = 64
    LOOK_AGAIN_MAX = 239
    WRONG_PICK = "That doesn't fit what you've read.".freeze
    NOT_YET = 'You have not read enough to answer that yet.'.freeze
    KNOWN = 'You knew this one'.freeze

    def technique_deduction_entries
      list = scenario_data.is_a?(Hash) ? scenario_data['techniqueDeductions'] : nil
      Array(list.is_a?(Array) ? list : nil).select do |d|
        d.is_a?(Hash) && d['id'].is_a?(String) && d['answer'].is_a?(String) &&
          d['evidence'].is_a?(Array) && d['evidence'].any? && d['options'].is_a?(Array) &&
          d['item'].is_a?(Hash) && d['item']['id'].is_a?(String)
      end
    end

    # GET: the questions whose evidence is met, and those already answered.
    def technique_deductions_view
      # Not a 404: every game asks, and a 404 shows as a red line in the browser console
      return { status: :ok, body: { success: true, available: false, deductions: [] } } if technique_deduction_entries.empty?

      rows = technique_deduction_entries.filter_map do |entry|
        solved = technique_deduction_solved?(entry)
        next unless solved || technique_deduction_open?(entry)

        { id: entry['id'], prompt: entry['prompt'].to_s, solved: solved,
          options: technique_deduction_options(entry) }
      end
      { status: :ok, body: { success: true, deductions: rows } }
    end

    # POST: answer one question. The caller holds the game lock. A refusal changes nothing.
    def answer_technique_deduction!(id:, pick:)
      return deduction_refusal_unavailable if technique_deduction_entries.empty?

      entry = technique_deduction_entry(id)
      if entry && technique_deduction_solved?(entry)
        return { status: :ok, body: { success: true, known: true, message: KNOWN, added: [] } }
      end
      # One answer for "no such question" and "evidence not met", so a guess learns nothing
      return deduction_refusal('not_yet', NOT_YET) unless entry && technique_deduction_open?(entry)
      reply = technique_deduction_reply(entry, pick)
      unless pick.is_a?(String) && pick == entry['answer']
        refusal = deduction_refusal('wrong_pick', WRONG_PICK)
        refusal[:body][:reply] = reply if reply
        look = technique_deduction_look_again(entry)
        refusal[:body][:lookAgain] = look if look
        return refusal
      end

      item = entry['item'].deep_dup
      filter_requires_and_contents_recursive(item)
      player_state[SOLVED_KEY] = Array(player_state[SOLVED_KEY]) | [entry['id']]
      add_inventory_item!(item, fact_source: true) # saves

      body = { success: true, known: false, added: [item_for_answer(item)] }
      body[:reply] = reply if reply
      { status: :ok, body: body }
    end

    private

    def deduction_refusal(reason, error, status = :unprocessable_entity)
      { status: status, body: { success: false, reason: reason, error: error } }
    end

    def deduction_refusal_unavailable
      deduction_refusal('not_available', 'There is nothing to work out here.', :not_found)
    end

    def technique_deduction_entry(id)
      return nil unless id.is_a?(String) && id.length <= PARAM_MAX

      technique_deduction_entries.find { |d| d['id'] == id }
    end

    def technique_deduction_open?(entry)
      entry['evidence'].all? { |e| e.is_a?(Hash) && quest_evidence_met?(e['kind'], e['id']) }
    end

    # Answered before, or the card is already held (found another way).
    def technique_deduction_solved?(entry)
      Array(player_state[SOLVED_KEY]).include?(entry['id']) || inventory_includes?(entry['item'])
    end

    def technique_deduction_reply(entry, pick)
      return nil unless pick.is_a?(String)

      option = entry['options'].grep(Hash).find { |o| o['id'] == pick }
      reply = option && option['reply']
      reply.is_a?(String) && !reply.strip.empty? ? reply : nil
    end

    def technique_deduction_look_again(entry)
      look = entry['lookAgain']
      look.is_a?(String) && !look.strip.empty? && look.length <= LOOK_AGAIN_MAX ? look : nil
    end

    def technique_deduction_options(entry)
      entry['options'].grep(Hash).map { |o| { id: o['id'].to_s, label: o['label'].to_s } }
    end
  end
end
