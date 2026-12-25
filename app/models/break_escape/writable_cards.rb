module BreakEscape
  # Blank cards (EH1, LAPTOP_PLAN.md 15 "QR codes" and 16.5-16.6). A scenario may carry
  # `writableCards`: a blank item's id, authored cards that are placed in no room (each for one
  # NPC), the page versions, and the network host whose technique success allows printing.
  # A scenario without the block behaves as before: nothing here runs for it.
  #
  # The block never reaches the browser (filtered_scenario_for_bootstrap). The browser learns a
  # member's id and label only once the player has met them or found their name.
  #
  # player_state key:
  #   writableCardsMade  { cardItemId => { 'version' => id, 'flaw' => line or nil } }, the page each
  #                      card was last made with. Server-written only, never sent; Start over wipes it.
  module WritableCards
    extend ActiveSupport::Concern

    CARDS_MADE_KEY = 'writableCardsMade'.freeze
    CARD_MEMBER_ID_MAX = 64
    CARD_MODES = %w[write print].freeze

    def writable_cards_config
      config = scenario_data.is_a?(Hash) ? scenario_data['writableCards'] : nil
      config.is_a?(Hash) ? config : nil
    end

    # The authored entries that are usable: a member id and a card item with an id.
    def writable_card_entries
      Array(writable_cards_config && writable_cards_config['cards']).select do |c|
        c.is_a?(Hash) && c['member'].is_a?(String) && c['item'].is_a?(Hash) && c['item']['id'].is_a?(String)
      end
    end

    def writable_card_versions
      Array(writable_cards_config && writable_cards_config['pageVersions']).select do |v|
        v.is_a?(Hash) && v['id'].is_a?(String)
      end
    end

    # The flaw line of the page this card was made with, or nil. Reads player_state only, so it
    # works on the narrow sync_state load (no scenario_data).
    def card_flaw(card_id)
      made = player_state.is_a?(Hash) ? player_state[CARDS_MADE_KEY] : nil
      record = made.is_a?(Hash) ? made[card_id] : nil
      record.is_a?(Hash) ? record['flaw'].presence : nil
    end

    # The flaw line that is stopping a recorded capture, or nil: the target's proof is a dropped
    # card that was made with a flawed page and is lying dropped now.
    def capture_flaw_line(target_id, scenario:)
      entry = player_state['seCaptures'].is_a?(Hash) ? player_state['seCaptures'][target_id] : nil
      return nil unless entry.is_a?(Hash) && entry['proven'] != true

      proofs = CaptureModel.target_capture_proofs(scenario, target_id)
      return nil if proofs.any? { |proof| capture_proof_holds?(proof) }

      proofs.filter_map do |proof|
        id = proof['dropped']
        card_flaw(id) if id && Array(player_state['droppedItems']).include?(id)
      end.first
    end

    # GET: what the player may see. Members neither met nor found are left out altogether.
    def writable_cards_view
      return card_refusal(:not_found, 'not_available', 'There is nothing to write on here.') unless writable_cards_config

      members = writable_card_entries.select { |c| card_member_known?(c) }.map { |c| card_member_row(c) }
      { status: :ok,
        body: { success: true, blankHeld: held_blank_count, canPrint: can_print_cards?,
                versions: writable_card_versions.map { |v| { id: v['id'], label: v['label'].to_s } },
                members: members } }
    end

    # POST: make `member`'s card, from a held blank (write) or on the printer (print). The caller
    # holds the game lock. A refusal changes nothing.
    def make_writable_card!(mode:, member:, version: nil)
      return card_refusal(:not_found, 'not_available', 'There is nothing to write on here.') unless writable_cards_config
      return card_refusal(:unprocessable_entity, 'bad_mode', 'That cannot be done.') unless CARD_MODES.include?(mode)

      card = card_for_member(member)
      # One answer for "no such member" and "not met yet", so a guess learns no name
      return card_refusal(:unprocessable_entity, 'unknown_member', 'You do not know anyone by that name.') unless card

      page = card_page_version(version)
      return card_refusal(:unprocessable_entity, 'bad_version', 'There is no such page.') unless page

      card_id = card['item']['id']
      return card_refusal(:unprocessable_entity, 'card_held', 'You already have that card.') if card_held?(card_id)
      if card_waiting?(card_id)
        return card_refusal(:unprocessable_entity, 'card_out', 'That card is still out, waiting to be found.')
      end

      blank_id = writable_cards_config['blankItem'].to_s
      if mode == 'write' && held_blank_count.zero?
        return card_refusal(:unprocessable_entity, 'no_blank', 'You have no blank card.')
      end
      if mode == 'print' && !can_print_cards?
        return card_refusal(:unprocessable_entity, 'cannot_print', 'You cannot print cards yet.')
      end

      give_written_card!(card, page, mode == 'write' ? blank_id : nil)
    end

    private

    def card_refusal(status, reason, error)
      { status: status, body: { success: false, reason: reason, error: error } }
    end

    def card_for_member(member)
      return nil unless member.is_a?(String) && member.length <= CARD_MEMBER_ID_MAX

      writable_card_entries.find { |c| c['member'] == member && card_member_known?(c) }
    end

    # Met (talked to or seen in a served room) or their name found, from server records only.
    def card_member_known?(card)
      return true if Array(player_state['encounteredNPCs']).include?(card['member'])

      facts = Array(card['knownFromFacts']).grep(String)
      facts.any? && (facts & earned_fact_ids).any?
    end

    def card_member_row(card)
      card_id = card['item']['id']
      state = card_state(card_id)
      row = { id: card['member'], name: card['name'].to_s, state: state }
      flaw = card_scanned?(card_id) && card_flaw(card_id)
      row[:flaw] = flaw if flaw
      row
    end

    def card_state(card_id)
      return 'held' if card_held?(card_id)
      return 'waiting' if card_waiting?(card_id)

      card_flaw(card_id) && card_scanned?(card_id) ? 'flawed' : 'ready'
    end

    # The page asked for; with none asked for, the good one. nil when it is not a listed version.
    def card_page_version(version)
      return writable_card_versions.find { |v| v['flaw'].blank? } if version.nil? || version == ''
      return nil unless version.is_a?(String)

      writable_card_versions.find { |v| v['id'] == version }
    end

    def held_blank_count
      blank_id = writable_cards_config['blankItem']
      return 0 unless blank_id.is_a?(String) && !blank_id.empty?

      Array(player_state['inventory']).count { |i| inventory_item_id(i) == blank_id }
    end

    def inventory_item_id(item)
      return nil unless item.is_a?(Hash)

      item['id'] || (item['scenarioData'].is_a?(Hash) ? item['scenarioData']['id'] : nil)
    end

    def card_held?(card_id)
      Array(player_state['inventory']).any? { |i| inventory_item_id(i) == card_id }
    end

    # A member's capture record names this card as its proof: the card has been looked at.
    def card_scanned?(card_id)
      record = player_state['seCaptures']
      return false unless record.is_a?(Hash)

      record.keys.any? do |target_id|
        CaptureModel.target_capture_proofs(scenario_data, target_id).any? { |p| p['dropped'] == card_id }
      end
    end

    # Out in the world (on a floor, or in an NPC's hand) and not yet looked at. A flawed card that
    # has been looked at is spent, so a new one may be made.
    def card_waiting?(card_id)
      return false if card_held?(card_id)
      return false if card_flaw(card_id) && card_scanned?(card_id)

      lying = (player_state['room_states'] || {}).values.any? do |rs|
        rs.is_a?(Hash) && Array(rs['objects_added']).any? { |o| o.is_a?(Hash) && o['id'] == card_id }
      end
      carried = (player_state['npcCarry'] || {}).values.any? { |e| e.is_a?(Hash) && e['itemId'] == card_id }
      lying || carried
    end

    # The technique's server record (opsUsed, written by a technique grant): finding ids start
    # with their host's id.
    def can_print_cards?
      host = writable_cards_config['printHost']
      return false unless host.is_a?(String) && !host.empty?

      Array(player_state['opsUsed']).any? { |f| f.is_a?(String) && f.start_with?("#{host}.") }
    end

    def give_written_card!(card, page, blank_id)
      card_id = card['item']['id']
      # A capture the old card's drop already proved is kept before the drop is forgotten
      stamp_proven_captures!(scenario: scenario_data)
      forget_card_copies!(card_id)

      removed = []
      if blank_id
        held = player_state['inventory']
        index = held.index { |i| inventory_item_id(i) == blank_id }
        record_collected_item!(held[index], create_state: true)
        held.delete_at(index) # one blank only: two blanks may share an id
        removed << blank_id
      end

      (player_state[CARDS_MADE_KEY] ||= {})[card_id] = { 'version' => page['id'], 'flaw' => page['flaw'].presence }
      item = card['item'].deep_dup
      filter_requires_and_contents_recursive(item)
      add_inventory_item!(item, fact_source: true) # saves

      { status: :ok, body: { success: true, added: [item_for_answer(item)], removed: removed } }
    end

    # The old copy of a card (spent, or used by its member) must not stay in the world beside the
    # new one, and its drop must not count for the new one.
    def forget_card_copies!(card_id)
      (player_state['room_states'] || {}).each_value do |rs|
        next unless rs.is_a?(Hash) && rs['objects_added'].is_a?(Array)

        rs['objects_added'].reject! { |o| o.is_a?(Hash) && o['id'] == card_id }
      end
      player_state['npcCarry']&.reject! { |_npc, e| e.is_a?(Hash) && e['itemId'] == card_id }
      Array(player_state['droppedItems']).delete(card_id)
    end
  end
end
