module BreakEscape
  # Blank cards (EH1, LAPTOP_PLAN.md 15 "QR codes" and 16.5-16.6). A scenario may carry
  # `writableCards`: a blank item's id, authored cards that are placed in no room (each for one
  # NPC), the page versions, and the network host whose technique success allows printing.
  # A scenario without the block behaves as before: nothing here runs for it.
  #
  # The block never reaches the browser (filtered_scenario_for_bootstrap). The browser learns a
  # member's id and label only once the player has met them or found their name.
  #
  # A block may also name a `giver` ({ npcId, requires }), a person who hands cards out one at a
  # time: `requires` is 'met' or a global that must also be true. The giver must always be met.
  #
  # player_state keys, both server-written, never sent, wiped by Start over:
  #   writableCardsMade   { cardItemId => { 'version' => id, 'flaw' => line or nil, 'scanned' => true } },
  #                       the page each card was last made with, and whether a capture has named it.
  #   writableCardsGiven  [cardItemId], the cards the giver has handed over.
  #   writableCardsExtraBlanks  { extraBlankId => 'taken' | 'used' }, only once an extra blank
  #                       (extraBlanks) has been taken: each comes once, and a used one never again.
  module WritableCards
    extend ActiveSupport::Concern

    CARDS_MADE_KEY = 'writableCardsMade'.freeze
    CARD_MEMBER_ID_MAX = 64
    CARDS_GIVEN_KEY = 'writableCardsGiven'.freeze
    CARD_MODES = %w[write print give].freeze
    EXTRA_BLANKS_KEY = 'writableCardsExtraBlanks'.freeze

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

    def writable_blank_id
      id = writable_cards_config && writable_cards_config['blankItem']
      id.is_a?(String) && !id.empty? ? id : nil
    end

    # `extraBlanks`: more blank items, each with its own id, that an NPC holds (itemsHeld with a
    # giveRequires) and hands over as a reward. They write like the main blank. The main blank's
    # own id is never an extra.
    def writable_extra_blank_ids
      ids = writable_cards_config && writable_cards_config['extraBlanks']
      return [] unless ids.is_a?(Array)

      (ids.select { |id| id.is_a?(String) && !id.empty? } - [writable_blank_id]).uniq
    end

    def writable_blank_ids
      [writable_blank_id, *writable_extra_blank_ids].compact
    end

    # POST inventory add (the caller holds the game lock), asked once the item has been found in
    # the scenario: nil when the item is not an extra blank, :already for a repeat of a gift the
    # player still holds, :refused, or :ok (the take is recorded here; the add that follows saves).
    # An extra blank comes once: from its holder (the give names it as its source) once its
    # giveRequires is met, or off the floor once its holder has dropped it, under the same
    # giveRequires (a koDrop card may lie there unmet, and is refused until it is). A blank the
    # player dropped may be picked up again; one used to write a card never comes back.
    def extra_blank_claim!(found_item, location, source_npc_id)
      id = found_item.is_a?(Hash) ? found_item['id'] : nil
      return nil unless id.is_a?(String) && writable_extra_blank_ids.include?(id)

      taken = player_state[EXTRA_BLANKS_KEY].is_a?(Hash) ? player_state[EXTRA_BLANKS_KEY][id] : nil
      return :already if taken == 'taken' && card_held?(id)

      from_floor = location.is_a?(Hash) && location[:type] == 'room' && location[:added] == true
      ok = taken.nil? ? extra_blank_first_take?(id, location, from_floor, source_npc_id) : taken == 'taken' && from_floor
      return :refused unless ok

      (player_state[EXTRA_BLANKS_KEY] ||= {})[id] = 'taken'
      :ok
    end

    # The first take: from the NPC whose itemsHeld lists it, or the drop it made when knocked
    # out, and only once that entry's giveRequires is met (koDrop does not lift it for a blank).
    def extra_blank_first_take?(id, location, from_floor, source_npc_id)
      holder, entry = extra_blank_holder(id)
      return false unless holder && entry.key?('giveRequires') && npc_give_requires_met?(entry)
      return true if from_floor

      location.is_a?(Hash) && location[:type] == 'npc' && location[:npc_id] == holder['id'] && source_npc_id == holder['id']
    end

    # The scenario's own NPC record holding this id, and its itemsHeld entry.
    def extra_blank_holder(id)
      scenario_npc_records.each do |npc|
        entry = Array(npc['itemsHeld']).find { |i| i.is_a?(Hash) && i['id'] == id }
        return [npc, entry] if entry
      end
      nil
    end
    private :extra_blank_first_take?, :extra_blank_holder

    # The name the scenario gives the blank item (its own wording for it), or nil.
    def writable_blank_name
      id = writable_blank_id
      id && find_blank_name(scenario_data, id)
    end

    def find_blank_name(node, id)
      case node
      when Hash
        return node['name'] if node['id'] == id && node['type'] == 'blank_card' && node['name'].is_a?(String)

        node.each_value { |v| found = find_blank_name(v, id) and return found }
      when Array
        node.each { |v| found = find_blank_name(v, id) and return found }
      end
      nil
    end
    private :find_blank_name

    # A capture for `target_id` has arrived: a card among its proofs that is lying dropped has now
    # been looked at.
    def mark_cards_scanned!(target_id, scenario:)
      made = player_state[CARDS_MADE_KEY]
      return unless made.is_a?(Hash) && target_id.is_a?(String)

      entry = player_state.dig('seCaptures', target_id)
      CaptureModel.target_capture_proofs(scenario, target_id).each do |proof|
        id = proof['dropped']
        next unless made[id].is_a?(Hash) && Array(player_state['droppedItems']).include?(id)

        made[id]['scanned'] = true
        # Kept on the entry, so the row stays out after the card is replaced (captures_for_client)
        entry['flawed'] = true if made[id]['flaw'].present? && entry.is_a?(Hash) && entry['proven'] != true
      end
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
      more = writable_cards_config['noBlankLine']
      { status: :ok,
        body: { success: true, noBlankLine: (more if more.is_a?(String)), blankName: writable_blank_name, blankHeld: held_blank_count, canPrint: can_print_cards?, canGive: can_give_cards?,
                versions: writable_card_versions.map { |v| card_version_row(v) },
                members: members }.merge(writable_extra_blank_ids.any? ? { blankCounts: held_blank_counts } : {}) }
    end

    # POST: make `member`'s card, from a held blank (write), on the printer (print) or from the
    # giver (give, always the good page). The caller holds the game lock. A refusal changes nothing.
    def make_writable_card!(mode:, member:, version: nil)
      return card_refusal(:not_found, 'not_available', 'There is nothing to write on here.') unless writable_cards_config
      return card_refusal(:unprocessable_entity, 'bad_mode', 'That cannot be done.') unless CARD_MODES.include?(mode)

      return give_refusal if mode == 'give' && give_refusal

      card = card_for_member(member)
      # One answer for "no such member" and "not met yet", so a guess learns no name
      return card_refusal(:unprocessable_entity, 'unknown_member', 'You do not know anyone by that name.') unless card

      page = card_page_version(mode == 'give' ? nil : version)
      return card_refusal(:unprocessable_entity, 'bad_version', 'There is no such page.') unless page

      refusal = card_copy_refusal(card['item']['id']) || card_means_refusal(mode)
      return refusal if refusal

      give_written_card!(card, page, mode)
    end

    private

    def card_refusal(status, reason, error)
      { status: status, body: { success: false, reason: reason, error: error } }
    end

    # A card that has been looked at and found flawed is finished with, wherever it now is.
    def card_copy_refusal(card_id)
      return nil if card_spoilt?(card_id)
      return card_refusal(:unprocessable_entity, 'card_held', 'You already have that card.') if card_held?(card_id)
      return card_refusal(:unprocessable_entity, 'card_used', 'That card has already been used.') if card_scanned?(card_id)
      return nil unless card_waiting?(card_id)

      card_refusal(:unprocessable_entity, 'card_out', 'That card is still out, waiting to be found.')
    end

    def card_means_refusal(mode)
      if mode == 'write' && held_blank_count.zero?
        card_refusal(:unprocessable_entity, 'no_blank', no_blank_line)
      elsif mode == 'print' && !can_print_cards?
        card_refusal(:unprocessable_entity, 'cannot_print', 'Your laptop has no printer it can use.')
      end
    end

    # The blank item's own name when the scenario gives it one, worded as the card window does.
    def no_blank_line
      own = writable_blank_name.to_s.strip
      return 'You have no blank card.' if own.empty? || own.match?(/\Ablank cards?\z/i)

      own = own[0].downcase + own[1..] if own.match?(/\A[A-Z][a-z]/)
      "You have no #{own.pluralize} left."
    end

    def card_giver
      giver = writable_cards_config && writable_cards_config['giver']
      giver.is_a?(Hash) && giver['npcId'].is_a?(String) ? giver : nil
    end

    # Met, from the server's own record, and past the authored condition when there is one.
    def giver_ready?
      return false unless card_giver && Array(player_state['encounteredNPCs']).include?(card_giver['npcId'])

      need = card_giver['requires']
      return true if need.nil? || need == '' || need == 'met'

      player_state['globalVariables'].is_a?(Hash) && player_state['globalVariables'][need] == true
    end

    def holds_given_card?
      Array(player_state[CARDS_GIVEN_KEY]).any? { |id| card_held?(id) }
    end

    def can_give_cards?
      giver_ready? && !holds_given_card?
    end

    def give_refusal
      unless giver_ready?
        return card_refusal(:unprocessable_entity, 'giver_not_ready', 'Nobody is handing you cards yet.')
      end
      return nil unless holds_given_card?

      card_refusal(:unprocessable_entity, 'holds_given',
                   'You still have a card you were given. Put that one to use before asking for another.')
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

    # What the player reads before choosing. Never the flaw.
    def card_version_row(version)
      row = { id: version['id'], label: version['label'].to_s }
      row[:address] = version['address'] if version['address'].is_a?(String)
      lines = Array(version['lines']).grep(String)
      row[:lines] = lines if lines.any?
      row
    end

    def card_member_row(card)
      card_id = card['item']['id']
      state = card_state(card_id)
      row = { id: card['member'], name: card['name'].to_s, state: state }
      row[:flaw] = card_flaw(card_id) if card_spoilt?(card_id)
      row
    end

    # flawed and spent: looked at, to no effect or to good effect. held: made and in the bag.
    # waiting: out, not yet looked at. ready: none in play.
    def card_state(card_id)
      return 'flawed' if card_spoilt?(card_id)
      return 'held' if card_held?(card_id)
      return 'spent' if card_scanned?(card_id)

      card_waiting?(card_id) ? 'waiting' : 'ready'
    end

    # The page asked for; with none asked for, the good one. nil when it is not a listed version.
    def card_page_version(version)
      return writable_card_versions.find { |v| v['flaw'].blank? } if version.nil? || version == ''
      return nil unless version.is_a?(String)

      writable_card_versions.find { |v| v['id'] == version }
    end

    # The main blank and every extra blank held.
    def held_blank_count
      ids = writable_blank_ids
      return 0 if ids.empty?

      Array(player_state['inventory']).count { |i| ids.include?(inventory_item_id(i)) }
    end

    # Held blanks by id, for the tray's count on each blank; only for a mission with extraBlanks.
    def held_blank_counts
      ids = writable_blank_ids
      Array(player_state['inventory']).each_with_object({}) do |i, counts|
        id = inventory_item_id(i)
        counts[id] = counts.fetch(id, 0) + 1 if ids.include?(id)
      end
    end

    def inventory_item_id(item)
      return nil unless item.is_a?(Hash)

      item['id'] || (item['scenarioData'].is_a?(Hash) ? item['scenarioData']['id'] : nil)
    end

    def card_held?(card_id)
      Array(player_state['inventory']).any? { |i| inventory_item_id(i) == card_id }
    end

    # A capture has named this copy of the card (mark_cards_scanned!).
    def card_scanned?(card_id)
      made = player_state[CARDS_MADE_KEY]
      made.is_a?(Hash) && made[card_id].is_a?(Hash) && made[card_id]['scanned'] == true
    end

    def card_spoilt?(card_id)
      card_scanned?(card_id) && !card_flaw(card_id).nil?
    end

    # Out in the world (on a floor, or in an NPC's hand) and not yet looked at. A flawed card that
    # has been looked at is spent, so a new one may be made.
    def card_waiting?(card_id)
      return false if card_held?(card_id) || card_spoilt?(card_id)

      lying = (player_state['room_states'] || {}).values.any? do |rs|
        rs.is_a?(Hash) && Array(rs['objects_added']).any? { |o| o.is_a?(Hash) && o['id'] == card_id }
      end
      carried = (player_state['npcCarry'] || {}).values.any? { |e| e.is_a?(Hash) && e['itemId'] == card_id }
      lying || carried
    end

    # The technique's server record (opsUsed): finding ids start with their host's id. A settings-file
    # read on the host's own screen is recorded there too, but it only shows a password, so it gives no print.
    def can_print_cards?
      host = writable_cards_config['printHost']
      return false unless host.is_a?(String) && !host.empty?

      record = ops_local_record(host)
      read = record ? NetworkModel.local_findings_of(host, record).select { |f| ops_look_shape(f[:entry]) == 'settings' } : []
      (Array(player_state['opsUsed']) - read.map { |f| f[:finding_id] }).any? { |f| f.is_a?(String) && f.start_with?("#{host}.") }
    end

    def give_written_card!(card, page, mode)
      card_id = card['item']['id']
      # A capture the old card's drop already proved is kept before the drop is forgotten
      stamp_proven_captures!(scenario: scenario_data)
      forget_card_copies!(card_id)
      removed = mode == 'write' ? use_up_blank! : []
      record_card_made!(card_id, page, mode)
      item = card['item'].deep_dup
      item['writtenFor'] = card['name'].to_s # display only: the bag's mark and the line said on dropping it
      filter_requires_and_contents_recursive(item)
      add_inventory_item!(item, fact_source: true) # saves

      body = { success: true, added: [item_for_answer(item)], removed: removed, blanksLeft: held_blank_count }
      body[:blankCounts] = held_blank_counts if writable_extra_blank_ids.any?
      { status: :ok, body: body }
    end

    # One blank only: two blanks may share an id. The first held, main or extra; an extra used
    # up is marked so it is never taken again. Returns the id removed.
    def use_up_blank!
      held = player_state['inventory']
      ids = writable_blank_ids
      index = held.index { |i| ids.include?(inventory_item_id(i)) }
      id = inventory_item_id(held[index])
      record_collected_item!(held[index], create_state: true)
      held.delete_at(index)
      (player_state[EXTRA_BLANKS_KEY] ||= {})[id] = 'used' if writable_extra_blank_ids.include?(id)
      [id]
    end

    def record_card_made!(card_id, page, mode)
      (player_state[CARDS_MADE_KEY] ||= {})[card_id] = { 'version' => page['id'], 'flaw' => page['flaw'].presence }
      given = Array(player_state[CARDS_GIVEN_KEY]) - [card_id]
      given << card_id if mode == 'give'
      player_state[CARDS_GIVEN_KEY] = given if given.any? || player_state.key?(CARDS_GIVEN_KEY)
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
      Array(player_state['inventory']).reject! { |i| inventory_item_id(i) == card_id }
    end
  end
end
