# frozen_string_literal: true

module BreakEscape
  # Mythos reads the mail of a machine or account the player has already broken into (tmp/handover/hack1/
  # MYTHOS_ACCOUNT_CLUES.md, contract ACCOUNTS_CONTRACT.md): POST /games/:id/mythos/read { host | account, message? }.
  # Without `message` it quotes (how many unread messages, at most MAX_MESSAGES, PRICE each); with one it reads that
  # message once. A message whose highlight grants an open case cell gives a hearsay item through the MythosClues pick
  # (same store, same first-is-right rule, one pick per cell). Nothing is earned, granted or opened; the keyring and
  # FoundMail are only read. Only where MythosClues#mythos_people_enabled? (the controller answers 404 elsewhere).
  #
  # Reach: a host needs a live session on it now (session_access), and its mail devices' accountIds (or the sign-in
  # object's `mythosReads` mailbox) give the mailboxes. An account needs to be kind "found" with its unlockedBy true
  # and listed on a mail device the player can reach now. Either way each account must be usable as the page shows it.
  # Roles: host is the machines side, account the people side (playerRoles[].assistantUses; none listed: both).
  #
  # player_state['mythosReads'] = { 'read' => { message id => [cell ids noted] } } is written only here and is
  # server-only, as mythosClues is (named-key bootstrap, named-section sync).
  module MythosReads
    extend ActiveSupport::Concern

    READS_KEY = 'mythosReads'
    PRICE = 100
    MAX_MESSAGES = 8
    MAX_READS = 500
    USES = %w[machines people].freeze
    READ_REFUSED = { read: false, facts: {} }.freeze
    MAIL_FRAME = "Mythos read %<name>s's mail: %<label>s"
    MAIL_FRAME_ABOUT = "Mythos read %<name>s's mail, about %<about>s: %<label>s"

    # The controller has checked mythos_people_enabled? and the run, under the game lock. Returns { status:, body: }.
    def mythos_read!(params)
      host, account, message = params.values_at('host', 'account', 'message')
      return mythos_read_bad unless host.nil? ^ account.nil?
      return mythos_read_bad unless [host, account].compact.all? { |v| mythos_param?(v) }
      return mythos_read_bad unless message.nil? || mythos_param?(message)

      source = host ? mythos_read_host(host) : mythos_read_account(account)
      return { status: :ok, body: READ_REFUSED.deep_dup } unless source

      if message.nil?
        room = [MAX_MESSAGES, MAX_READS - mythos_reads_done.length].min.clamp(0, MAX_MESSAGES)
        ids = mythos_read_unread(source[:boxes]).first(room).map { |m| m['id'] }
        return { status: :ok, body: { count: ids.length, cost: ids.length * PRICE, messages: ids } }
      end

      mythos_read_message!(source, message)
    end

    private

    def mythos_read_bad
      { status: :bad_request, body: { error: 'bad request' } }
    end

    def mythos_reads_done
      rec = player_state.is_a?(Hash) ? player_state[READS_KEY] : nil
      read = rec.is_a?(Hash) ? rec['read'] : nil
      read.is_a?(Hash) ? read : {}
    end

    # A repeat replays the stored cells with charged false; a first read notes the open cells, picks, stores, charges.
    def mythos_read_message!(source, message)
      done = mythos_reads_done
      if done.key?(message)
        return { status: :ok, body: READ_REFUSED.deep_dup } unless source[:boxes].include?(mythos_read_box_of(message))

        return { status: :ok, body: mythos_read_answer(message, false, Array(done[message])) }
      end

      msg = mythos_read_unread(source[:boxes]).find { |m| m['id'] == message }
      return { status: :ok, body: READ_REFUSED.deep_dup } unless msg && done.length < MAX_READS

      owner = mythos_read_owner(source, msg['mailbox'])
      cells = mythos_read_cells(msg).select do |cell|
        next true if mythos_clue_picks[cell].is_a?(Hash) # one pick per cell: a feed's or an earlier read's is replayed

        mythos_read_cell_open?(cell) && mythos_pick!(cell, owner[:person], nil, owner[:pick_extra])
      end
      rec = player_state[READS_KEY].is_a?(Hash) ? player_state[READS_KEY].deep_dup : {}
      player_state[READS_KEY] = rec.merge('read' => done.merge(message => cells))
      save!
      { status: :ok, body: mythos_read_answer(message, true, cells) }
    end

    def mythos_read_answer(message, charged, cells)
      facts = {}
      cells.each do |cell|
        granted = mythos_granted(cell, mythos_clue_picks[cell])
        facts.merge!(granted[:facts]) if granted[:granted]
      end
      { read: true, message: message, charged: charged, facts: facts }
    end

    # The case cells a seeded message's highlights grant, in order, once each.
    def mythos_read_cells(msg)
      cells = deduction_cell_ids
      Array(msg['highlights']).filter_map { |h| h['grants'] if h.is_a?(Hash) && h['grants'].is_a?(String) }
                              .select { |f| cells.include?(f) }.uniq
    end

    # Unearned, not faded, and claimable by mail now (its mail route open, the FoundMail check passing).
    def mythos_read_cell_open?(cell)
      !deduction_earned_cells.include?(cell) && !deduction_cell_faded?(cell) && deduction_claim_ok?(cell, 'mail', '')
    end

    # The counted messages of these mailboxes, in scenario order: seeded, in the inbox, delivered, unread by the player
    # (saved read flag, else the authored unread: true), not read by Mythos before.
    def mythos_read_unread(boxes)
      done = mythos_reads_done
      saved = mythos_read_saved_messages
      Array(mail_client_config&.dig('seededMessages')).select do |m|
        next false unless m.is_a?(Hash) && m['id'].is_a?(String) && boxes.include?(m['mailbox'])
        next false if m['folder'] == 'sent' || done.key?(m['id'])

        stub = saved.dig(m['mailbox'], m['id'])
        next false if m['deliverAt'].is_a?(Hash) && !stub

        stub.is_a?(Hash) && [true, false].include?(stub['read']) ? stub['read'] == false : m['unread'] == true
      end
    end

    # { mailbox id => { message id => saved record } } from the page's synced mail state.
    def mythos_read_saved_messages
      state = player_state.is_a?(Hash) ? player_state['mailState'] : nil
      boxes = state.is_a?(Hash) ? state['mailboxes'] : nil
      return {} unless boxes.is_a?(Hash)

      boxes.each_with_object({}) do |(box, entry), out|
        msgs = entry.is_a?(Hash) ? entry['messages'] : nil
        out[box] = Array(msgs).each_with_object({}) { |m, h| h[m['id']] = m if m.is_a?(Hash) && m['id'].is_a?(String) }
      end
    end

    def mythos_read_box_of(message)
      found = Array(mail_client_config&.dig('seededMessages')).find { |m| m.is_a?(Hash) && m['id'] == message }
      found && found['mailbox']
    end

    # ---- sources

    # Machines side: a live session on the host now. { boxes:, person:, pick_extra: } or nil.
    def mythos_read_host(host)
      return nil unless mythos_read_side?('machines') && !session_access(host).nil?

      pc = find_login_pc(host)&.dig(:object)
      return nil unless pc.is_a?(Hash)

      accounts = mythos_read_usable_accounts
      named = pc['mythosReads']
      picked = if named.is_a?(String) && !named.empty?
                 accounts.select { |a| mythos_read_box(a) == named }
      else
                 ids = mythos_read_devices([pc]).flat_map { |d| Array(d.dig('minigameData', 'accountIds')) }
                 accounts.select { |a| ids.include?(a['id']) }
      end
      mythos_read_source(picked)
    end

    # People side: a found account the game has opened, listed on a mail device the player can reach now.
    def mythos_read_account(account)
      return nil unless mythos_read_side?('people')

      acct = mythos_read_usable_accounts.find { |a| a['id'] == account }
      return nil unless acct && acct['kind'] == 'found'
      return nil unless mythos_read_reached_devices.any? { |d| Array(d.dig('minigameData', 'accountIds')).include?(account) }

      mythos_read_source([acct])
    end

    def mythos_read_source(accounts)
      return nil if accounts.empty?

      { boxes: accounts.map { |a| mythos_read_box(a) }.uniq, accounts: accounts }
    end

    # The account whose mailbox holds the message (a machine may carry several): its person and the pick's extras.
    def mythos_read_owner(source, box)
      acct = source[:accounts].find { |a| mythos_read_box(a) == box } || source[:accounts].first
      { person: acct['person'].is_a?(String) ? acct['person'] : nil,
        pick_extra: { 'via' => 'mail', 'account' => acct['id'] } }
    end

    def mythos_read_side?(side)
      role = player_role
      listed = role.is_a?(Hash) && role['assistantUses'].is_a?(Array) ? USES & role['assistantUses'] : []
      listed.empty? || listed.include?(side)
    end

    # Accounts as the page's resolveAccounts (mail-data.js) keeps them: an unlockedBy global true; a created account
    # made, with its acct_<id>_choice global naming a createMenu entry; and an address (the chosen entry's for created).
    def mythos_read_usable_accounts
      Array(mail_client_config&.dig('accounts')).select do |a|
        next false unless a.is_a?(Hash) && a['id'].is_a?(String) && !a['id'].empty?

        gate = a['unlockedBy']
        next false if gate.is_a?(String) && !gate.empty? && global_variable_value(gate) != true

        mythos_read_address(a).is_a?(String) && !mythos_read_address(a).empty?
      end
    end

    # The address the page shows for an account, or nil while a created account is not made or has no valid choice.
    def mythos_read_address(acct)
      return acct['address'] unless acct['kind'] == 'created'
      return nil unless global_variable_value("acct_#{acct['id']}") == true

      entry = mythos_read_choice(acct)
      entry && entry['address']
    end

    # The createMenu entry named by a created account's acct_<id>_choice global, or nil.
    def mythos_read_choice(acct)
      choice = global_variable_value("acct_#{acct['id']}_choice")
      Array(acct['createMenu']).find { |m| m.is_a?(Hash) && m['id'] == choice && !choice.nil? }
    end

    def mythos_read_box(acct)
      acct['mailbox'].is_a?(String) && !acct['mailbox'].empty? ? acct['mailbox'] : acct['id']
    end

    def mythos_read_device?(obj)
      obj.is_a?(Hash) && (obj['type'] == 'mail_terminal' || obj.dig('laptopApp', 'kind') == 'mail')
    end

    # The mail devices among `objects` and everything inside them.
    def mythos_read_devices(objects)
      out = []
      walk = lambda do |list|
        list.each do |obj|
          next unless obj.is_a?(Hash)

          out << obj if mythos_read_device?(obj)
          walk.call(Array(obj['contents']))
        end
      end
      walk.call(objects)
      out
    end

    # Mail devices the player can use now: a mail_terminal in a reached room, reachable and not in a shut box, and a
    # laptop mail app on a laptop the player holds (unlocked, the app shown), as GET /osint_texts judges its apps.
    def mythos_read_reached_devices
      out = []
      BreakEscape::DeductionRoutes.rooms(scenario_data).each do |room_id, room|
        next unless room_earned?(room_id)

        BreakEscape::DeductionRoutes.each_room_object(room) do |obj|
          next unless obj['type'] == 'mail_terminal' && obj['id'].is_a?(String)
          next if route_container_closed?(obj) || !route_item_reachable?(obj['id'])

          out << obj
        end
      end
      Array(player_state['inventory']).each do |item|
        next unless item.is_a?(Hash) && item['laptopDesktop'] == true

        laptop = mythos_read_scenario_laptop(item['id'])
        next unless laptop && topic_post_laptop_held?(laptop)

        Array(laptop['contents']).each do |app|
          next unless app.is_a?(Hash) && app.dig('laptopApp', 'kind') == 'mail'

          out << app if path_unlocked?([laptop, app]) && topic_post_app_shown?(app)
        end
      end
      out
    end

    # The scenario's own copy of a laptop (never the inventory's, which the page writes).
    def mythos_read_scenario_laptop(id)
      return nil unless id.is_a?(String)

      laptops = []
      visit = lambda do |obj|
        next unless obj.is_a?(Hash)

        laptops << obj if obj['laptopDesktop'] == true && obj['id'] == id
        Array(obj['contents']).each { |c| visit.call(c) }
      end
      Array(scenario_data['startItemsInInventory']).each { |i| visit.call(i) }
      holders = Array(scenario_data['npcs'])
      BreakEscape::DeductionRoutes.rooms(scenario_data).each_value do |room|
        Array(room['objects']).each { |o| visit.call(o) }
        holders += Array(room['npcs'])
      end
      holders.each { |npc| Array(npc.is_a?(Hash) ? npc['itemsHeld'] : nil).each { |i| visit.call(i) } }
      laptops.first
    end
  end
end
