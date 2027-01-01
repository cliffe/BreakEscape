# frozen_string_literal: true

module BreakEscape
  # Helpdesk recovery (S8b, feature A23): a desk resets an account's password or second factor when
  # a request meets its rule. Every grant is a server decision from server-held state; nothing the
  # client says about a global grants anything. The two state keys (accountResets, helpdeskTries)
  # are server-owned and read only through the accessors here. Time comes only through `mfa_now`.
  module HelpdeskAccess
    extend ActiveSupport::Concern

    # What the helpdesk log source treats as secret: every account's authored reset password.
    # Recovery answers are public facts and are deliberately not registered.
    OpsLog.register_secret_source(:helpdesk) do |game|
      out = []
      OpsLog.each_scenario_hash(game.scenario_data) do |node|
        out.concat(OpsLog.scalar_secret(node['creds']['resetPassword'])) if node['creds'].is_a?(Hash)
      end
      out
    end

    # { npcId => { 'password' => true?, 'mfa' => true?, 'typed' => true? } }
    # Writes on first use: for writers only; readers use the view (account_resets_view).
    def account_resets
      player_state['accountResets'] = {} unless player_state['accountResets'].is_a?(Hash)
      player_state['accountResets']
    end

    # { "<deskId>|<normalised username>" => { 'n' =>, 'at' =>, 'stoppedAt' =>? } }; 'at' is the last refusal
    # Writes on first use: for writers only; readers use the view (helpdesk_tries_view).
    def helpdesk_tries
      player_state['helpdeskTries'] = {} unless player_state['helpdeskTries'].is_a?(Hash)
      player_state['helpdeskTries']
    end

    # Whether a desk has done this reset (`password` or `mfa`) for the account
    def account_reset?(npc_id, what)
      entry = account_resets_view[npc_id.to_s]
      entry.is_a?(Hash) && entry[what.to_s] == true
    end

    # The password this account signs in with now: the desk's issued one once a desk has reset it,
    # else the authored one. A reset without an authored resetPassword changes nothing.
    def effective_password(npc)
      creds = npc.is_a?(Hash) && npc['creds'].is_a?(Hash) ? npc['creds'] : {}
      issued = creds['resetPassword']
      if account_reset?(npc['id'], 'password') && issued.is_a?(String) && !issued.empty?
        issued
      else
        creds['password']
      end
    end

    # Every loginFailures key and loginLockouts entry ("pcId|username") for this account
    def login_lockout_keys_for(npc)
      wanted = AccessIdentities.normalise_username(npc.dig('creds', 'username'))
      return [] if wanted.empty?

      (login_failures.keys + login_lockouts).select do |key|
        AccessIdentities.lockout_key_parts(key)&.last == wanted
      end.uniq
    end

    # A typed sign-in with the new password has happened: a saved connection made before the reset
    # no longer opens. A no-op for an account whose password no desk reset. The caller saves.
    def note_typed_sign_in!(npc_id)
      entry = account_resets_view[npc_id.to_s]
      entry['typed'] = true if entry.is_a?(Hash) && entry['password'] == true
    end

    # POST /helpdesk/request, checks 2 to 7 (check 1 is the controller's). `username` and `answers`
    # arrive as the controller got them; they are cut and cleaned here. Answers { status:, body: }.
    # Neither the typed username nor any answer is echoed. Runs inside with_game_lock.
    def request_helpdesk!(desk_id, username, what, answers, pc_id = nil)
      desk = HelpdeskModel.desks(scenario_data)[desk_id.to_s]
      return helpdesk_refusal(:not_found, 'not_found') unless desk

      npc_id = desk['npc']
      return helpdesk_refusal(:unprocessable_entity, 'unavailable') unless helpdesk_npc_serving?(npc_id, desk)
      return helpdesk_refusal(:unprocessable_entity, 'unavailable') unless helpdesk_pc_open?(pc_id)
      return helpdesk_refusal(:unprocessable_entity, 'unavailable') unless desk['resets'].include?(what.to_s)
      # A burned desk (its tries were used up on a wrong answer) never serves again; judged from the
      # server's own globals, so nothing the client sends can reopen it
      return helpdesk_refusal(:unprocessable_entity, 'unavailable') if helpdesk_burned?(desk)

      what = what.to_s
      typed = AccessIdentities.normalise_username(HelpdeskModel.clean_username(username.to_s))
      key = HelpdeskModel.tries_key(desk_id, typed)
      now = mfa_now
      stamp_untimed_helpdesk_tries!(now)
      lift_spent_helpdesk_try!(key, now, desk)
      entry = helpdesk_tries_view[key]
      if entry.is_a?(Hash) && entry['stoppedAt'].is_a?(Integer)
        retry_in = entry['stoppedAt'] + desk['stopSeconds'] - now
        # Past ten stored rows the log call stores nothing, so there is nothing to save
        save! if log_helpdesk_request(desk_id, typed, what, 'blocked')&.stored?
        return { status: :unprocessable_entity, body: { reason: 'blocked', retryIn: retry_in } }
      end

      # A name with no entry at a full desk is answered stopped whatever its answers: nothing is
      # judged, counted or granted, so no one gets free guesses by filling the table first
      unless entry.is_a?(Hash)
        retry_in = make_room_for_helpdesk_try!(helpdesk_tries, desk_id, now)
        return helpdesk_blocked_by_cap!(desk_id, typed, what, retry_in) if retry_in
      end

      npc = typed.empty? ? nil : account_for_username(typed)
      # An account-only or local account is not one a people desk serves: it is judged on a stub
      # and refused and counted exactly as an unknown name is
      npc = nil unless npc && HelpdeskModel.desk_serves_account?(npc)
      # The rule is judged for every name, account or not, and the result discarded for a non-account:
      # there is no branch on "is this an account" before the rule has run
      covered = helpdesk_covers_request?(desk, npc || { 'id' => typed, 'creds' => {} }, what, answers)
      if npc && covered
        grant_helpdesk!(desk_id, desk, npc, typed, what, key)
      else
        refuse_helpdesk!(desk_id, desk, typed, what, key, now)
      end
    end

    # The bootstrap's helpdeskForms: per desk npc, resets, questionLabels (and triesLeftGlobal when
    # set). nil with no desk.
    def helpdesk_forms_for_client
      HelpdeskModel.forms(scenario_data)
    end

    # One keyring entry per account a desk has reset the password of (the `<npcId>.reset` entry)
    def helpdesk_keyring_entries
      account_npcs.filter_map do |npc|
        next unless account_reset?(npc['id'], 'password')

        secret = npc['creds']['resetPassword']
        next unless secret.is_a?(String) && !secret.empty?

        {
          'id' => "#{npc['id']}.reset",
          'kind' => 'password',
          'source' => 'helpdesk',
          'account' => account_block(npc, npc['creds']['username']),
          'label' => 'Reset',
          'how' => 'issued',
          'password' => secret
        }
      end
    end

    private

    # Non-writing readers: the stored Hash, or a frozen empty one. Never touch player_state.
    EMPTY_STATE = {}.freeze

    def account_resets_view
      stored = player_state['accountResets']
      stored.is_a?(Hash) ? stored : EMPTY_STATE
    end

    def helpdesk_tries_view
      stored = player_state['helpdeskTries']
      stored.is_a?(Hash) ? stored : EMPTY_STATE
    end

    def helpdesk_refusal(status, reason)
      { status: status, body: { reason: reason } }
    end

    # The desk's NPC exists, has been met and is not recorded as knocked out
    def helpdesk_npc_serving?(npc_id, desk = {})
      npc = npc_id.is_a?(String) ? scenario_room_npc(npc_id) : nil
      return false unless npc
      return false if AccessIdentities.account_only?(npc) # S5c: an account with no person behind it serves no desk
      return false if npc_ko_record_present?(npc_id)

      Array(player_state['encounteredNPCs']).include?(npc_id) || helpdesk_phone_line_reachable?(desk['phoneLine'])
    end

    # Opt-in (desk 'phoneLine'): a desk rung by phone is reachable without meeting its person when
    # the player could place the call. Read from the scenario file and from rooms the server has
    # already served, never from phoneState (a client claim). A line that is not a phone-type NPC
    # of the scenario, or that no reachable phone lists, is not reachable. Phones nested inside
    # containers are not looked at. Which phones list the line is HelpdeskModel.phone_line_sources
    # (the same rule the validator runs). A phone in an npcRouteRooms room does not count: that
    # room is only served so an NPC can walk through it, and dialling a phone is an object action,
    # which GATED_DOOR §3.6 refuses there until the room is promoted. room_earned? leaves it out.
    def helpdesk_phone_line_reachable?(line)
      return false unless scenario_room_npc(line)&.dig('npcType') == 'phone'

      HelpdeskModel.phone_line_sources(scenario_data, line).any? do |room_id|
        room_id.nil? || room_earned?(room_id)
      end
    end

    # No pc_id: no session needed. With one: a sign-in PC with an open, unlocked session record.
    # A real and an invented id fail the same way.
    def helpdesk_pc_open?(pc_id)
      return true if pc_id.nil?
      return false unless pc_id.is_a?(String) && find_login_pc(pc_id)

      session = access_sessions[pc_id]
      session.is_a?(Hash) && !session_locked?(session)
    end

    # A stopped entry is spent once the desk's stopSeconds have passed since the stop; an entry that
    # never stopped the desk, DESK_STOP_SECONDS after its last refusal. A spent entry is deleted
    # (count back to 0), stopped or not. A live entry is never dropped. A desk with an onFailGlobal
    # never lapses: its counts are a lifetime budget per username, so waiting cannot dodge the burn
    # (the desk burns for good at maxTries, so no stop outlives it).
    def lift_spent_helpdesk_try!(key, now, desk)
      entry = helpdesk_tries_view[key]
      return if desk['onFailGlobal'].is_a?(String)

      helpdesk_tries.delete(key) if helpdesk_try_spent?(entry, now, desk['stopSeconds'])
    end

    # Ids of the desks whose counts never lapse (the ones naming an onFailGlobal)
    def lifetime_helpdesk_ids
      HelpdeskModel.desks(scenario_data).select { |_id, d| d['onFailGlobal'].is_a?(String) }.keys
    end

    def helpdesk_try_last(entry)
      entry['stoppedAt'].is_a?(Integer) ? entry['stoppedAt'] : entry['at']
    end

    # An entry saved with no time (an early build) is stamped as last touched now the first time a
    # request reaches the desk, and saved so the stamp holds; it then lapses like any other. Readers
    # (the views) never stamp: with no time an entry is simply not spent.
    def stamp_untimed_helpdesk_tries!(now)
      stamped = false
      helpdesk_tries_view.each_value do |e|
        next unless e.is_a?(Hash) && !e['stoppedAt'].is_a?(Integer) && !e['at'].is_a?(Integer)

        e['at'] = now
        stamped = true
      end
      save! if stamped
    end

    # How long after `helpdesk_try_last` the entry is spent, on a desk with this stop length
    def helpdesk_try_life(entry, stop_seconds)
      entry['stoppedAt'].is_a?(Integer) ? stop_seconds : HelpdeskModel::DESK_STOP_SECONDS
    end

    def helpdesk_try_spent?(entry, now, stop_seconds)
      return false unless entry.is_a?(Hash)

      last = helpdesk_try_last(entry)
      last.is_a?(Integer) && now - last >= helpdesk_try_life(entry, stop_seconds)
    end

    # The rule, and (for a password) the account having something to issue. The rule is always
    # evaluated first, so a name with no account does the same work as one with an account.
    def helpdesk_covers_request?(desk, npc, what, answers)
      creds = npc['creds'].is_a?(Hash) ? npc['creds'] : {}
      met =
        case desk['verify']
        when 'none' then true
        when 'callback' then !held_friendface_phone(npc['id']).nil?
        else
          given = answers.is_a?(Hash) ? answers : {}
          recovery = creds['recovery'].is_a?(Hash) ? creds['recovery'] : {}
          HelpdeskModel.rule_met?(desk, recovery, given)
        end
      issues = what != 'password' || (creds['resetPassword'].is_a?(String) && !creds['resetPassword'].empty?)
      met && issues
    end

    def refuse_helpdesk!(desk_id, desk, typed, what, key, now)
      tries = helpdesk_tries
      entry = tries[key]
      if entry.is_a?(Hash)
        entry['n'] = entry['n'].to_i + 1
      else
        retry_in = make_room_for_helpdesk_try!(tries, desk_id, now)
        return helpdesk_blocked_by_cap!(desk_id, typed, what, retry_in) if retry_in

        entry = tries[key] = { 'n' => 1 }
      end
      entry['at'] = now
      left = [desk['maxTries'] - entry['n'], 0].max
      entry['stoppedAt'] = now if left.zero?
      burned = left.zero? ? burn_helpdesk!(desk) : {}
      log_helpdesk_request(desk_id, typed, what, 'refused')
      save!
      body = { reason: 'refused', triesLeft: left }
      body[:globals] = burned unless burned.empty? # the same change the server recorded, so the browser mirrors it
      # One try left on a desk that can burn: the desk's own line, if the scenario wrote one
      body[:warning] = desk['lastTryWarning'] if left == 1 && desk['lastTryWarning'].is_a?(String)
      { status: :unprocessable_entity, body: body }
    end

    # Sets the desk's onFailGlobal true in the server's copy and records it for the answer (the
    # tailgate-sync delta rule: only this change is sent). { name => true }, or {} for a desk with none.
    def burn_helpdesk!(desk)
      name = desk['onFailGlobal']
      return {} unless name.is_a?(String)

      (player_state['globalVariables'] ||= {})[name] = true
      record_server_global_writes([name])
      { name => true }
    end

    # Each desk's table holds at most TRIES_CAP names, accounts and others alike, so a refusal never
    # tells one from the other. Room is made by dropping spent entries only; a live entry (a count or
    # a stop) is never dropped, so other names cannot wipe it. Answers nil when there is room, else
    # the seconds until the soonest entry of this desk is spent: a new name is then answered as
    # stopped, account or not.
    def make_room_for_helpdesk_try!(tries, desk_id, now)
      keep = lifetime_helpdesk_ids.map { |id| "#{id}|" }
      stops = HelpdeskModel.desks(scenario_data).transform_values { |d| d['stopSeconds'] }
      stop_of = ->(k) { stops.find { |id, _| k.start_with?("#{id}|") }&.last || HelpdeskModel::DESK_STOP_SECONDS }
      tries.delete_if { |k, e| keep.none? { |p| k.start_with?(p) } && helpdesk_try_spent?(e, now, stop_of.call(k)) }
      prefix = "#{desk_id}|"
      mine = tries.select { |k, e| k.start_with?(prefix) && e.is_a?(Hash) }
      return nil if mine.size < HelpdeskModel::TRIES_CAP
      # a lifetime desk's counts never lapse, so a full table has no soonest-spent entry to wait for
      stop = stops.fetch(desk_id.to_s, HelpdeskModel::DESK_STOP_SECONDS)
      return stop if keep.include?(prefix)

      mine.values.map { |e| (helpdesk_try_last(e) || now) + helpdesk_try_life(e, stop) - now }.min
    end

    def helpdesk_blocked_by_cap!(desk_id, typed, what, retry_in)
      save! if log_helpdesk_request(desk_id, typed, what, 'blocked')&.stored?
      { status: :unprocessable_entity, body: { reason: 'blocked', retryIn: retry_in } }
    end

    def grant_helpdesk!(desk_id, desk, npc, typed, what, key)
      npc_id = npc['id']
      body = helpdesk_grant_body(npc, what, desk_id)
      return { status: :ok, body: body } if account_reset?(npc_id, what)

      entry = account_resets[npc_id]
      entry = account_resets[npc_id] = {} unless entry.is_a?(Hash)
      entry[what] = true
      helpdesk_tries.delete(key)
      if what == 'password'
        login_lockout_keys_for(npc).each do |k|
          login_failures.delete(k)
          login_lockouts.delete(k)
        end
        write_reset_mail_globals!(npc_id)
        body = helpdesk_grant_body(npc, what, desk_id)
        drop_pending_second_steps!(npc_id)
      else
        account = mfa_account_for(npc_id)
        account['wrong'] = 0
        account.delete('closedAt')
      end
      log_helpdesk_request(desk_id, typed, what, 'granted')
      account_name = AccessIdentities.normalise_username(npc['creds']['username'])
      write_log_row!(what == 'password' ? 'account_password_reset' : 'account_mfa_reenrolled',
                     as: { account: account_name }, where: { kind: 'desk', id: desk_id.to_s },
                     detail: { agent: desk['npc'] })
      save!
      { status: :ok, body: body }
    end

    # A step begun on the old password cannot finish on the new one: every pending second-step
    # record of this account goes. Reads the map only when it is already stored (creates no key).
    def drop_pending_second_steps!(npc_id)
      pending = player_state['mfaPending']
      return unless pending.is_a?(Hash)

      pending.delete_if { |_k, rec| rec.is_a?(Hash) && rec['npcId'].to_s == npc_id.to_s }
    end

    # npcId is the account NPC's id (never the typed username) and deskId the key the request was
    # judged against; a repeat grant carries the same two
    def helpdesk_grant_body(npc, what, desk_id)
      ids = { npcId: npc['id'].to_s, deskId: desk_id.to_s }
      if what == 'password'
        body = { granted: true, what: 'password', password: npc['creds']['resetPassword'], lockoutPcIds: lockout_pcs_for_client }.merge(ids)
        mail = reset_mail_globals(npc['id'])
        body[:globals] = mail unless mail.empty?
        body
      else
        { granted: true, what: 'mfa' }.merge(ids)
      end
    end

    # Found mailboxes a password reset opens (personal quests slice 2): a mailClient account with
    # `unlockedByReset: <npc id>` and an `unlockedBy` global is the mailbox the desk mails the reset to.
    # { global name => true } for the NPC, from the authored scenario only.
    def reset_mail_globals(npc_id)
      accounts = scenario_data.dig('social', 'mailClient', 'accounts')
      Array(accounts).each_with_object({}) do |acct, out|
        next unless acct.is_a?(Hash) && acct['unlockedByReset'] == npc_id.to_s
        next unless acct['unlockedBy'].is_a?(String) && !acct['unlockedBy'].empty?

        out[acct['unlockedBy']] = true
      end
    end

    # Every `unlockedBy` global of a mailClient account with `unlockedByReset`: server-owned, so a sync
    # cannot open the mailbox the desk reset is meant to open. [] for a scenario with no such account.
    # Mirrored by scenario_server_owned_globals (scripts/server_owned_globals.rb).
    # sync_state's narrow load has no scenario_data, so the list is memoised into player_state at creation
    # (seed_reset_mail_globals!) and read from there, like server_lure_global_names; a game stored before
    # the memo falls back to the scenario when it is loaded. Only a scenario with such an account stores it,
    # the list is bounded by authorship and server-written only, so it never grows or rides a sync.
    def server_reset_mail_global_names
      names = player_state.is_a?(Hash) ? player_state['serverResetMailGlobals'] : nil
      return names.grep(String) if names.is_a?(Array)
      return [] unless has_attribute?(:scenario_data) && scenario_data.is_a?(Hash) && player_state.is_a?(Hash)

      found = self.class.reset_mail_global_names_in(scenario_data)
      player_state['serverResetMailGlobals'] = found unless found.empty?
      found
    end

    # Writes the memo once for a game stored without it (called from ensure_current_format!, scenario
    # loaded), under the row lock, only when the scenario has a reset-opened mailbox.
    def memoise_reset_mail_globals!
      return unless has_attribute?(:scenario_data) && scenario_data.is_a?(Hash) && player_state.is_a?(Hash)
      return if player_state['serverResetMailGlobals'].is_a?(Array)
      return if self.class.reset_mail_global_names_in(scenario_data).empty?

      with_lock do
        reload
        seed_reset_mail_globals!(scenario_data) unless player_state['serverResetMailGlobals'].is_a?(Array)
        save!
      end
    end

    def seed_reset_mail_globals!(data)
      found = self.class.reset_mail_global_names_in(data)
      player_state['serverResetMailGlobals'] = found unless found.empty?
    end

    # Every desk's `onFailGlobal`: set true by the server when a wrong answer uses up the desk's tries,
    # and never writable by a client sync. Memoised into player_state at creation like the reset-mail
    # list (sync_state's narrow load has no scenario_data); only a scenario with such a desk stores it,
    # the list is bounded by authorship and server-written only, so it never grows or rides a sync.
    def server_helpdesk_burn_global_names
      names = player_state.is_a?(Hash) ? player_state['serverHelpdeskBurnGlobals'] : nil
      return names.grep(String) if names.is_a?(Array)
      return [] unless has_attribute?(:scenario_data) && scenario_data.is_a?(Hash) && player_state.is_a?(Hash)

      found = HelpdeskModel.on_fail_global_names(scenario_data)
      player_state['serverHelpdeskBurnGlobals'] = found unless found.empty?
      found
    end

    # Writes the memo once for a game stored without it (called from ensure_current_format!), under
    # the row lock, only when a desk names an onFailGlobal.
    def memoise_helpdesk_burn_globals!
      return unless has_attribute?(:scenario_data) && scenario_data.is_a?(Hash) && player_state.is_a?(Hash)
      return if player_state['serverHelpdeskBurnGlobals'].is_a?(Array)
      return if HelpdeskModel.on_fail_global_names(scenario_data).empty?

      with_lock do
        reload
        seed_helpdesk_burn_globals!(scenario_data) unless player_state['serverHelpdeskBurnGlobals'].is_a?(Array)
        save!
      end
    end

    def seed_helpdesk_burn_globals!(data)
      found = HelpdeskModel.on_fail_global_names(data)
      player_state['serverHelpdeskBurnGlobals'] = found unless found.empty?
    end

    # Whether this desk is burned: its onFailGlobal is true in the server's own copy of the globals
    def helpdesk_burned?(desk)
      name = desk['onFailGlobal']
      name.is_a?(String) && player_state.dig('globalVariables', name) == true
    end

    class_methods do
      def reset_mail_global_names_in(data)
        social = data.is_a?(Hash) ? data['social'] : nil
        mail = social.is_a?(Hash) ? social['mailClient'] : nil
        accounts = mail.is_a?(Hash) ? mail['accounts'] : nil
        Array(accounts).filter_map do |acct|
          next unless acct.is_a?(Hash) && acct['unlockedByReset'].is_a?(String) && !acct['unlockedByReset'].empty?

          acct['unlockedBy'] if acct['unlockedBy'].is_a?(String) && !acct['unlockedBy'].empty?
        end.uniq.sort
      end
    end

    # Writes those globals on the server's own copy, so the found mailbox is served by GET /found_mail.
    # The caller saves.
    def write_reset_mail_globals!(npc_id)
      mail = reset_mail_globals(npc_id)
      return if mail.empty?

      globals = (player_state['globalVariables'] ||= {})
      mail.each_key { |name| globals[name] = true }
      record_server_global_writes(mail.keys)
    end

    def log_helpdesk_request(desk_id, typed, what, result)
      write_log_row!('helpdesk_request', as: { typed: typed }, where: { kind: 'desk', id: desk_id.to_s },
                                         result: result, detail: { what: what },
                                         save_limit: result == 'blocked')
    end
  end
end
