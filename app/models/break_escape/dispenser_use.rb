module BreakEscape
  # The player takes a coffee, a glass of water or something from the fridge (POST dispense).
  # BreakEscape::Dispensers (lib/) holds the rules; this is the game side: the room check, the
  # one-held-per-kind limit and the inventory add. The item is built on the server, so nothing
  # the client sends reaches the inventory. NPC needs are not touched: the player's use never
  # joins or waits on the NPC queue.
  module DispenserUse
    extend ActiveSupport::Concern

    HELD_MESSAGES = {
      'coffee' => 'You already have a coffee.',
      'water' => 'You already have a glass of water.',
      'fridge' => 'You already have something from the fridge.'
    }.freeze

    # Returns { status:, body: } for the controller. The answer carries the inventory delta
    # (added, removed) the client applies with applyInventoryDelta; no second POST follows.
    def dispense!(dispenser_id)
      return dispense_answer(:bad_request, success: false, reason: 'bad_request') unless BreakEscape::Dispensers.valid_id?(dispenser_id)

      found = BreakEscape::Dispensers.resolve(scenario_data, dispenser_id)
      return dispense_answer(:not_found, success: false, reason: 'not_a_dispenser') unless found
      return dispense_answer(:forbidden, success: false, reason: 'out_of_reach') unless player_reached_room?(found[:room_id])

      kind = found[:kind]
      held = BreakEscape::Dispensers.held_item(player_state['inventory'], kind)
      # The held item rides along so a client whose tray missed it (a retried POST whose first
      # try committed) can show it. Only the fields the server minted go back (HELD_ANSWER_KEYS).
      return dispense_answer(:ok, success: false, held: true, kind: kind, item: held.slice(*BreakEscape::Dispensers::HELD_ANSWER_KEYS).deep_dup, message: HELD_MESSAGES[kind]) if held

      item = BreakEscape::Dispensers.item_for(kind, lure: BreakEscape::Dispensers.lure_for(scenario_data, dispenser_id))
      add_inventory_item!(item)
      dispense_answer(:ok, success: true, kind: kind, added: [item], removed: [])
    end

    private

    def dispense_answer(status, body)
      { status: status, body: body }
    end
  end
end
