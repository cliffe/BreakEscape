module BreakEscape
  # Network operations, stage S1 (docs/achitechture/OPS_CORE_PLAN.md sections 5.2, 6 and 8): the
  # server side of scanning. A sweep lists the hosts of a discovery network; a host scan lists
  # the services of one host. Included in Game beside NetworkAccess, which keeps the view
  # builders; this file holds the route's model methods and the rows only scanning adds.
  #
  # player_state key (in Game::ACCESS_STATE_DEFAULTS, server-written only, never read from a sync
  # body, never sent whole):
  #   opsDiscovered  { 'networks' => [networkId], 'hosts' => [hostId] }, grow-only, bounded by the
  #                  scenario's networks and 64 hosts. It decides which rows GET /network builds.
  #                  S2 adds `services`: ["<hostId>.<serviceName>"], the services checked.
  #                  H7b L1 adds `looks`: ["<pcId>.<via>"], the looks round a PC (at most 4 a PC).
  #   opsFindings    { "<findingId>" => "<u|c|f><n>" } (S2): the findings the player holds, the
  #                  letter its status (unconfirmed, confirmed, false) and n its alias number
  #                  (alias "f<n>", given in the order found, kept in the value because the JSON
  #                  column does not keep key order). Findings ride on host rows.
  #   opsUsed        [findingId] (S3): the findings a technique grant has been given for, once each.
  #                  The keyring's technique_card proof reads it. Server-owned, never synced.
  #   opsUsedWith    { findingId => techniqueId }: the card each used finding was last granted with, so a
  #                  reload names it. Server-written only, never in a sync body, never sent whole. Not
  #                  seeded, so an absent key (an older save) reads as empty.
  #   opsKnack       { techniqueId => [hostId] } (EH1 knack): the different machines each technique card
  #                  has worked on (a new grant), each host once, at most KNACK_HOSTS_MAX a technique.
  #                  Server-written only, never in a sync body, never sent whole. Written only in a
  #                  scenario that opts in to the knack; not seeded, so an absent key reads as empty.
  #   opsWrong       { findingId => [techniqueId] }: the different wrong techniques tried on a finding in
  #                  "ask" mode, at most WRONG_PICKS_NAME_KIND each. Server-written only, not seeded.
  #   opsHinted      [findingId]: the findings asked about with "Need a hint?" in "ask" mode, each once.
  #                  Server-written only, not seeded.
  #
  # Discovery changes the view and nothing else (5.2): sign-in, the desktop, shares and the
  # keyring never read opsDiscovered.
  module NetworkOps
    # The one 404 answer (section 6). Built here and nowhere else; no branch adds a field.
    NOT_FOUND_BODY = { success: false, reason: 'not_found' }.freeze

    # The keys a `cli` object may give each kind of row (5.2). Any other key, a `_` note
    # included, is never copied.
    CLI_RANGE_KEYS = %w[range].freeze
    CLI_ADDRESS_KEYS = %w[address].freeze
    CLI_SERVICE_KEYS = %w[protocol service banner].freeze
    SERVICE_KEYS = %w[name label port product version].freeze

    # S2: the player's own finding state. A stored value is a status letter and an alias number.
    FINDING_VALUE = /\A([ucf])([0-9]{1,4})\z/.freeze
    FINDING_STATUS = { 'u' => 'unconfirmed', 'c' => 'confirmed', 'f' => 'false' }.freeze
    # The catalog entry keys a finding's `cli` may copy (5.3), in this order, by name only: never a
    # `_` note, never the link id, never the entry as a whole.
    CLI_FINDING_KEYS = %w[title module script advisories output].freeze
    CLI_LIST_KEYS = %w[advisories output].freeze
    # What the view shows for a finding with no authored summary: one plain line per class.
    CLASS_SUMMARIES = {
      'default_creds' => 'A factory or default account may still be accepted.',
      'unpatched' => 'The service may be running an out-of-date build.',
      'misconfig' => 'A setting may have been left in an unsafe state.',
      'weak_auth' => 'The sign-in protection may be weak.',
      'cleartext' => 'Information may be sent without protection.'
    }.freeze

    HIDDEN_SUMMARY = 'Something here looks out of place. Test it to see what.'.freeze
    # "ask" mode, confirmed, with no authored summary: the class lines above would name the kind.
    HIDDEN_CONFIRMED_SUMMARY = 'The vulnerability is real. Work out which kind it is.'.freeze

    # The most hosts the knack record keeps for one technique (the hosts with services are at most 64).
    KNACK_HOSTS_MAX = 64

    # "ask" mode: this many different wrong techniques on one finding name its kind (as a hint does).
    WRONG_PICKS_NAME_KIND = 2

    # --- the checks ---------------------------------------------------------------------------

    def ops_not_found
      { status: :not_found, body: NOT_FOUND_BODY.dup }
    end

    def ops_refusal(status, reason)
      { status: status, body: { success: false, reason: reason } }
    end

    # Is the target listed for this player through this foothold? target is { network: id } or
    # { host: id }. A network: the foothold is held and the network is in its reach. A host of
    # either kind: it exists on such a network and that network is open or swept.
    def ops_listed?(foothold_id, target)
      return false unless target.is_a?(Hash)
      return !ops_listed_host(foothold_id, target[:host]).nil? if target.key?(:host)

      ops_listed_network?(foothold_id, target[:network])
    end

    def ops_listed_network?(foothold_id, network_id)
      ops_foothold_held?(foothold_id) && network_id.is_a?(String) &&
        NetworkModel.networks(scenario_data).key?(network_id) && player_reach(foothold_id).include?(network_id)
    end

    # The host record (NetworkModel.hosts_on) when listed, else nil.
    def ops_listed_host(foothold_id, host_id)
      return nil unless ops_foothold_held?(foothold_id) && host_id.is_a?(String)

      player_reach(foothold_id).to_a.sort.each do |net|
        next unless ops_network_listing?(net)

        record = NetworkModel.hosts_on(net, scenario_data).find { |rec| rec[:id] == host_id }
        return record if record
      end
      nil
    end

    def ops_foothold_held?(foothold_id)
      foothold_id.is_a?(String) && network_footholds[foothold_id].is_a?(Hash)
    end

    # A network lists its hosts when it is open or has been swept.
    def ops_network_listing?(network_id)
      !NetworkModel.discovery?(scenario_data, network_id) || ops_discovered_list('networks').include?(network_id)
    end

    def ops_host_off?(record)
      host_service_off?(record[:object])
    end

    # --- the actions --------------------------------------------------------------------------

    # POST /network/scan with network_id: the sweep. Returns { status:, body: }.
    def scan_network!(foothold_id, network_id)
      return ops_not_found unless ops_listed?(foothold_id, network: network_id)
      return ops_refusal(:unprocessable_entity, 'not_needed') unless NetworkModel.discovery?(scenario_data, network_id)

      already = ops_discovered_list('networks').include?(network_id)
      ops_discover!('networks', network_id) unless already
      # Every sweep writes a row. The first one changed state and saves anyway; a repeat saves
      # only when the helper kept the row.
      result = ops_write_scan_row!('network_swept', foothold_id, { kind: 'network', id: network_id }, save_limit: already)
      save! if !already || result&.stored?

      body = { success: true }
      body[:already] = true if already
      body[:network] = { id: network_id, swept: true, hosts: network_rows(network_id, foothold_id) }
      { status: :ok, body: body }
    end

    # POST /network/scan with host_id: the host scan. Returns { status:, body: }.
    def scan_host!(foothold_id, host_id)
      record = ops_listed_host(foothold_id, host_id)
      return ops_not_found unless record
      return ops_refusal(:forbidden, 'not_responding') if ops_host_off?(record)
      # A machine with nothing listening is recorded like any other scan, so the screen can show it as
      # done. The answer is the same refusal, first time and after.
      if record[:services].empty?
        ops_record_host_scan!(foothold_id, record)
        return ops_refusal(:unprocessable_entity, 'not_needed')
      end

      already = ops_discovered_list('hosts').include?(host_id)
      ops_record_host_scan!(foothold_id, record)

      body = { success: true }
      body[:already] = true if already
      body[:host] = ops_host_row(record, foothold_id)
      { status: :ok, body: body }
    end

    # The first scan of a host: remembered, logged and saved. A repeat writes nothing.
    def ops_record_host_scan!(foothold_id, record)
      return if ops_discovered_list('hosts').include?(record[:id])

      ops_discover!('hosts', record[:id])
      ops_write_scan_row!('host_scanned', foothold_id, ops_where(record))
      save!
    end

    # The row of a scan. A row stores a foothold id of at most 40 characters; a built foothold id
    # (jack_, wifi_ or implant_ plus an authored id) can be longer, and the validator refuses that
    # in a scenario with logSources. Should one get here anyway, the row is not written (the guard
    # would raise in test and development, a 500) and the scan itself still succeeds.
    def ops_write_scan_row!(event, foothold_id, where, save_limit: false)
      return nil unless foothold_id.match?(OpsLogEvents::ID_PATTERN)

      write_log_row!(event, as: nil, where: where, detail: { 'from' => foothold_id }, save_limit: save_limit)
    end

    # --- S2: check and confirm ----------------------------------------------------------------

    # POST /network/check: records the service as checked and adds a finding, with the next alias, for
    # each weakness not fixed and each decoy the player does not hold yet (section 5.3). Returns
    # { status:, body: }.
    def check_service!(foothold_id, host_id, service_name)
      record = ops_listed_host(foothold_id, host_id)
      return ops_not_found unless record && ops_discovered_list('hosts').include?(host_id)

      service = record[:services].find { |svc| svc['name'] == service_name }
      return ops_not_found unless service
      return ops_refusal(:forbidden, 'not_responding') if ops_host_off?(record)

      key = "#{host_id}.#{service_name}"
      first = !ops_discovered_list('services').include?(key)
      ops_discover!('services', key) if first
      added = ops_add_findings!(host_id, service)
      if first
        write_log_row!('service_checked', as: nil, where: ops_where(record), detail: { 'service' => service_name })
      end
      knacked = ops_knack_settle!(record, service, added)
      save! if first || added.any?

      body = { success: true, hostId: host_id, service: service_name }
      body[:already] = true if !first && added.empty?
      if knacked.any?
        body[:knackChecked] = knacked.map(&:first)
        body[:knackBy] = knacked.to_h
      end
      body[:findings] = ops_service_findings(host_id, service)
      { status: :ok, body: body }
    end

    # POST /network/confirm: settles a held finding (free). A weakness becomes confirmed and a decoy
    # false. Returns { status:, body: }.
    def confirm_finding!(foothold_id, finding_id, pc: nil)
      found, record = ops_finding_reach(foothold_id, finding_id, pc: pc)
      return ops_not_found unless found
      return ops_refusal(:forbidden, 'not_responding') if ops_host_off?(record)

      letter, number = ops_finding_value(finding_id)
      settled = letter != 'u'
      unless settled
        letter = found[:kind] == 'weakness' ? 'c' : 'f'
        ops_set_finding!(finding_id, letter, number)
        write_log_row!('finding_confirmed', as: nil, where: ops_where(record),
                                            detail: { 'finding' => "f#{number}", 'status' => FINDING_STATUS[letter] })
        save!
      end

      body = { success: true }
      body[:already] = true if settled
      body[:finding] = ops_finding_row(found, letter, number)
      { status: :ok, body: body }
    end

    # The one preamble of confirm and use_technique! (the first 404): the held finding and its host
    # record, only when the finding is held and its host is listed through the foothold; else nil.
    #
    # H7b L1 (CONTRACT_LOOK.md 5): the request names a foothold or a PC (`pc`), never both (the
    # controller checks). A local finding is reached through a live session at its own PC, never the
    # network listing: with `pc`, that PC must be the finding's; with a foothold, the foothold must be
    # held. A network finding sent with `pc` is not found.
    def ops_finding_reach(foothold_id, finding_id, pc: nil)
      found = ops_held_finding(finding_id)
      return nil unless found

      if found[:local]
        return nil if pc.nil? && !ops_foothold_held?(foothold_id)
        return nil if !pc.nil? && pc != found[:host_id]
        return nil unless ops_local_session_live?(found[:host_id])

        record = ops_local_record(found[:host_id])
        return record ? [found, record] : nil
      end
      return nil unless pc.nil?

      record = ops_listed_host(foothold_id, found[:host_id])
      record ? [found, record] : nil
    end

    # The log place of a host record: a sign-in host is a pc, anything else a host.
    def ops_where(record)
      { kind: record[:kind] == 'pc' ? 'pc' : 'host', id: record[:id] }
    end

    # --- S2: findings state -------------------------------------------------------------------

    def ops_findings
      held = player_state.is_a?(Hash) ? player_state['opsFindings'] : nil
      held.is_a?(Hash) ? held : {}
    end

    # [letter, alias number] of a held finding, or nil (a missing or malformed value is not held).
    def ops_finding_value(finding_id)
      match = FINDING_VALUE.match(ops_findings[finding_id].to_s)
      match && [match[1], match[2].to_i]
    end

    def ops_set_finding!(finding_id, letter, number)
      player_state['opsFindings'] = ops_findings.merge(finding_id => "#{letter}#{number}")
    end

    # One more than the highest alias number held.
    def ops_next_alias_number
      ops_findings.each_value.filter_map { |value| FINDING_VALUE.match(value.to_s)&.[](2)&.to_i }.max.to_i + 1
    end

    # The authored record of a held finding id (NetworkModel.findings_of shape, with host_id), or nil
    # when the id is not held or names nothing in the scenario.
    def ops_held_finding(finding_id)
      return nil unless finding_id.is_a?(String) && ops_finding_value(finding_id)

      NetworkModel.hosts_on_all(scenario_data).each do |rec|
        rec[:services].each do |svc|
          found = NetworkModel.findings_of(rec[:id], svc).find { |f| f[:finding_id] == finding_id }
          return found if found
        end
      end
      # H7b L1: a finding on a PC's local service (found: local: true)
      NetworkModel.local_hosts(scenario_data).each do |rec|
        found = NetworkModel.local_findings_of(rec[:id], rec).find { |f| f[:finding_id] == finding_id }
        return found if found
      end
      nil
    end

    # Adds an unconfirmed entry, with the next alias, for each weakness not fixed and each decoy of
    # the service that has no entry yet. Answers the finding ids added.
    def ops_add_findings!(host_id, service)
      globals = frustration_globals
      added = []
      NetworkModel.findings_of(host_id, service).each do |found|
        next if ops_finding_value(found[:finding_id])
        next if found[:kind] == 'weakness' && ops_fixed?(found[:entry], globals)

        ops_set_finding!(found[:finding_id], 'u', ops_next_alias_number)
        added << found[:finding_id]
      end
      added
    end

    # fixedIf holds now (the requireGlobal form, read as offWhen is).
    def ops_fixed?(entry, globals = nil)
      cond = entry['fixedIf']
      return false unless BreakEscape::AccessWork.off_when_present?(cond)

      BreakEscape::AccessWork.globals_hold?(cond, globals || frustration_globals)
    end

    # Whether a finding's row carries `fits`. "show": always. "ask": only for the one finding a GET
    # /network asks about (`hint`), so no other answer says which card fits. Unset, or anything
    # else: never. The mode is the player's switch (TechniqueHints#technique_hints_mode).
    def ops_fits_wanted?(finding_id)
      mode = technique_hints_mode
      mode == 'show' || (mode == 'ask' && @ops_hint == finding_id)
    end

    # Whether a settled finding's row carries `family`. In "ask" mode the family beside the cards'
    # families would answer the question, so only the finding the hint asks about has it.
    def ops_family_shown?(finding_id)
      technique_hints_mode != 'ask' || @ops_hint == finding_id || ops_kind_opened?(finding_id)
    end

    # "ask" mode: whether a hint or wrong picks have opened this finding's kind.
    def ops_kind_opened?(finding_id)
      technique_hints_mode == 'ask' &&
        (ops_hinted.include?(finding_id) || ops_wrong_picks(finding_id).length >= WRONG_PICKS_NAME_KIND)
    end

    # "ask" mode: a mistake found by looking round, once tested, whose author wrote an explanation. The
    # player has then read what is wrong, so the kind counts as shown. No card is marked as the one that
    # fits, and without an explanation the kind stays back.
    def ops_kind_told?(found, letter)
      text = found[:entry]['summary']
      technique_hints_mode == 'ask' && found[:local] && letter == 'c' && text.is_a?(String) && !text.strip.empty?
    end

    def ops_hinted
      list = player_state.is_a?(Hash) ? player_state['opsHinted'] : nil
      list.is_a?(Array) ? list : []
    end

    # "ask" mode: keeps a finding the player asked a hint about open, for later answers and a reload.
    # Held findings only, once each. GET /network is not under the game lock, so it takes it here.
    def ops_record_hint!(finding_id)
      return unless technique_hints_mode == 'ask' && ops_held_finding(finding_id)
      return if ops_hinted.include?(finding_id)

      with_lock do
        next if ops_hinted.include?(finding_id)

        player_state['opsHinted'] = ops_hinted + [finding_id]
        save!
      end
    end

    def ops_wrong_picks(finding_id)
      held = player_state.is_a?(Hash) ? player_state['opsWrong'] : nil
      list = held.is_a?(Hash) ? held[finding_id] : nil
      list.is_a?(Array) ? list.select { |tid| tid.is_a?(String) }.uniq : []
    end

    # Records a wrong technique on a finding; true when the state changed.
    def ops_record_wrong_pick!(finding_id, technique_id)
      list = ops_wrong_picks(finding_id)
      return false if list.include?(technique_id) || list.length >= WRONG_PICKS_NAME_KIND

      held = player_state['opsWrong'].is_a?(Hash) ? player_state['opsWrong'] : {}
      player_state['opsWrong'] = held.merge(finding_id => list + [technique_id])
      true
    end

    # The held technique ids that fit a held finding, by the rule a use applies. A decoy is matched
    # like a weakness, so the list says nothing about which it is. In "ask" mode the browser can't work
    # this out: a finding's family is sent only with its hint or a wrong pick (ops_family_shown?), and
    # the held cards say in words which families they work on.
    def ops_fitting_cards(found)
      service = ops_finding_service(found)
      registry = NetworkModel.techniques(scenario_data)
      ops_held_techniques.keys.select { |tid| ops_card_fits?(registry[tid], service, found[:entry]) }
    end

    # "show" mode, on an unconfirmed finding: the weakness's kind is not known yet, so the cards are
    # judged by the service's product and version alone. A card made for this product and version
    # beats one made for the product; the one best card is listed, and none when two tie or no card
    # names the product.
    def ops_visible_fit(found)
      service = ops_finding_service(found)
      registry = NetworkModel.techniques(scenario_data)
      ranked = ops_held_techniques.keys.filter_map do |tid|
        works = registry.dig(tid, 'worksOn')
        next unless service && works.is_a?(Hash) && works['product'] && works['product'] == service['product']
        next [1, tid] unless works.key?('versions')

        [0, tid] if works['versions'].is_a?(Array) && works['versions'].include?(service['version'])
      end
      best = ranked.map(&:first).min
      top = ranked.select { |tier, _| tier == best }.map(&:last)
      top.one? ? top : []
    end

    # On a finding no held card fits ("show" mode, or a confirmed finding whose hint is open in "ask"
    # mode): whether some card in the scenario does. Only the yes is sent, never which card, how many
    # or where.
    def ops_fit_missing?(found)
      service = ops_finding_service(found)
      NetworkModel.techniques(scenario_data).values.any? { |technique| ops_card_fits?(technique, service, found[:entry]) }
    end

    def ops_finding_service(found)
      return found[:service] if found[:local]

      host = NetworkModel.hosts_on_all(scenario_data).find { |rec| rec[:id] == found[:host_id] }
      host && host[:services].find { |svc| svc['name'] == found[:service_name] }
    end

    # The technique that worked on a used finding: the one recorded at the grant. A save from before
    # that record has only the knack's: the technique that fits the finding and has this machine there,
    # nil unless exactly one does (kept only in a scenario that opts in to the knack).
    def ops_worked_with(found)
      return nil unless technique_finding_used?(found[:finding_id])

      recorded = ops_used_with[found[:finding_id]]
      return recorded if NetworkModel.techniques(scenario_data).key?(recorded)

      service = ops_finding_service(found)
      registry = NetworkModel.techniques(scenario_data)
      worked = ops_knack_record.select do |tid, hosts|
        hosts.include?(found[:host_id]) && registry.key?(tid) &&
          ops_card_fits?(registry[tid], service, found[:entry])
      end.keys
      worked.length == 1 ? worked.first : nil
    end

    # 'session', 'credential' or 'record': what the use of a used finding gave. nil for a finding not
    # used (so nothing says what an untried attack would give), or whose grant can no longer be read.
    def ops_worked_grant(found)
      return nil unless technique_finding_used?(found[:finding_id])

      record = found[:local] ? ops_local_record(found[:host_id]) : NetworkModel.hosts_on_all(scenario_data).find { |rec| rec[:id] == found[:host_id] }
      record && ops_grant_of(found[:entry], record, local: found[:local])&.fetch(:kind)
    end

    def ops_used_with
      held = player_state.is_a?(Hash) ? player_state['opsUsedWith'] : nil
      held.is_a?(Hash) ? held : {}
    end

    # --- S2: the finding builder --------------------------------------------------------------

    # The findings the player holds on one service, built by the one builder, in finding id order.
    def ops_service_findings(host_id, service)
      NetworkModel.findings_of(host_id, service).filter_map do |found|
        letter, number = ops_finding_value(found[:finding_id])
        ops_finding_row(found, letter, number) if letter
      end
    end

    # The findings the player holds on a host, across its services, in finding id order.
    def ops_host_findings(host_id, services)
      services.flat_map { |svc| ops_service_findings(host_id, svc) }.sort_by { |row| row['id'] }
    end

    # The one builder of a finding, for a weakness and a decoy alike: the same keys in the same order,
    # so nothing tells them apart before the confirm (section 5.3). A confirmed weakness gains `needs`
    # (and `fixed: true` while its fixedIf holds); a decoy that was confirmed false gains
    # `falseBecause`.
    def ops_finding_row(found, letter, number)
      entry = found[:entry]
      # "ask" mode: the type names the technique that fits, and the risk would set a decoy apart, so
      # neither is sent before the confirm. The type stays back after it as well, until a hint, a second
      # wrong pick or a technique that worked. Every `cli` key names the type too. An authored summary is
      # sent on the confirm: it is the clue the player reasons from.
      told = ops_kind_told?(found, letter)
      kind_hidden = letter != 'f' && !told && !ops_family_shown?(found[:finding_id]) &&
                    !(letter == 'c' && technique_finding_used?(found[:finding_id]))
      row = { 'id' => found[:finding_id], 'alias' => "f#{number}", 'hostId' => found[:host_id], 'service' => found[:service_name] }
      # H7b L1: a finding on the PC's own local service says so
      row['local'] = true if found[:local]
      row.merge!('class' => entry['class'], 'severity' => entry['severity'],
                 'summary' => ops_finding_summary(found, letter, kind_hidden), 'status' => FINDING_STATUS[letter])
      if kind_hidden
        row.delete('class')
        row.delete('severity') if letter == 'u'
        row['kindHidden'] = true
      end
      # A local mistake says only what is seen until a test or the attack settles it
      unread = found[:local] && letter == 'u'
      row.delete('severity') if unread
      cli = ops_finding_cli(entry) unless kind_hidden || unread
      row['cli'] = cli if cli
      if letter != 'f' && ops_fits_wanted?(found[:finding_id])
        fitting = ops_fitting_cards(found)
        # "show" marks before any test, so then only from what the player can see
        untested = letter == 'u' && technique_hints_mode == 'show'
        row['fits'] = untested ? ops_visible_fit(found) : fitting
        # "ask" mode: only a confirmed finding, as a decoy has no technique to be missing
        missing_sent = technique_hints_mode == 'show' || letter == 'c'
        row['missing'] = true if row['fits'].empty? && fitting.empty? && missing_sent && ops_fit_missing?(found)
      end
      if letter == 'c'
        row['needs'] = ops_needs_rows(entry['needs'], found[:host_id])
        row['fixed'] = true if ops_fixed?(entry)
      elsif letter == 'f'
        row['falseBecause'] = entry['falseBecause']
      end
      # EH1 knack: settled rows only, so an unconfirmed weakness and decoy keep the same keys. Only a
      # scenario that opts in has a `family` key on an entry.
      family = letter != 'u' && (told || ops_family_shown?(found[:finding_id])) ? ops_family(entry['family']) : nil
      row['family'] = family if family
      # "ask" mode: tells the browser that a hint, wrong picks or the written explanation have opened
      # this kind (the browser draws the family and kind line on this).
      row['kindShown'] = true if told || ops_kind_opened?(found[:finding_id])
      worked = ops_worked_with(found)
      row['workedWith'] = worked if worked
      grant = ops_worked_grant(found)
      row['workedGrant'] = grant if grant
      # H7b L1: a found settings-file mistake carries the file's text (the password in it)
      if found[:local] && letter && entry['foundBy'] == 'config'
        lines = ops_look_strings(entry['look'].is_a?(Hash) ? entry['look']['lines'] : nil)
        row['lines'] = lines if lines
      end
      row
    end

    # { id, name } of a known family id, else nil.
    def ops_family(id)
      return nil unless id.is_a?(String)

      name = NetworkModel.families(scenario_data)[id]
      name && { 'id' => id, 'name' => name }
    end

    # A finding's `cli`, from the realism catalog entry its `realism` link names (5.3). Only a finding
    # with a link reads the loader. Copies the named keys the entry has, unchanged (a copy, so the frozen
    # entry is never shared), and nothing else; nil when there is no link, the link resolves to nothing
    # (one server warning naming the link id, never an answer) or the entry holds none of the keys, so
    # an answer never carries `cli: {}` or `null`. Nothing reads the result to decide anything.
    def ops_finding_cli(entry)
      link = entry['realism']
      return nil unless link.is_a?(String) && !link.empty?

      linked = BreakEscape::RealismCatalog.lookup(link)
      unless linked.is_a?(Hash)
        BreakEscape::RealismCatalog.warn_unresolved(link)
        return nil
      end

      out = {}
      CLI_FINDING_KEYS.each do |key|
        value = ops_cli_value(key, linked[key])
        out[key] = value if value
      end
      out.empty? ? nil : out
    end

    # One `cli` value by type: a non-empty String for title, module and script; the Strings of an
    # Array for advisories and output (nil when none is left). Nothing nested is ever copied, so a `_`
    # note key cannot ride along.
    def ops_cli_value(key, value)
      if CLI_LIST_KEYS.include?(key)
        list = value.is_a?(Array) ? value.select { |item| item.is_a?(String) && !item.empty? }.map(&:dup) : []
        list.empty? ? nil : list
      else
        value.is_a?(String) && !value.empty? ? value.dup : nil
      end
    end

    # While a finding is unconfirmed, an entry with `unconfirmed` text sends that and never its
    # `summary`; a decoy the same way, so the two stay alike.
    def ops_finding_summary(found, letter, kind_hidden)
      entry = found[:entry]
      early = entry['unconfirmed']
      return early if letter == 'u' && early.is_a?(String) && !early.strip.empty?
      # "ask" mode hides the kind until a confirm, a hint or a wrong pick, and a summary often names it.
      return HIDDEN_SUMMARY if letter == 'u' && !ops_family_shown?(found[:finding_id])
      # A local mistake: what the look showed, with no verdict and no fix. The player works that out, then tests it.
      return ops_seen_summary(entry) if letter == 'u' && found[:local]

      text = entry['summary']
      return text if text.is_a?(String) && !text.strip.empty?
      return HIDDEN_CONFIRMED_SUMMARY if letter == 'c' && kind_hidden

      CLASS_SUMMARIES[entry['class']].to_s
    end

    # What a look shows of one local mistake, in plain words: the rule, or who runs a file and its permissions.
    def ops_seen_summary(entry)
      seen = ops_look_entry(entry) || {}
      case seen['shape']
      when 'sudo_rule' then "An admin rule for this account: #{seen['rule']}"
      when 'root_job' then "An admin job runs #{seen['script']}. Its permissions: #{seen['mode']}"
      when 'service_perms' then "#{seen['service']} runs as admin from #{seen['path']}. Its permissions: #{seen['acl']}"
      else HIDDEN_SUMMARY
      end
    end

    # --- S2: needs ----------------------------------------------------------------------------

    # `needs` as rows { kind, label, met }, in the order credential, item, itemType, session, global. The
    # label is a name the scenario already shows (a credential's label, an item's name, a session's
    # host name) or the authored label of an itemType or global; never a global's name. This is the
    # one needs predicate: the confirmed finding's rows show `met`, and use_technique! refuses on the
    # first row not met (ops_unmet_need), so the tick and the refusal cannot disagree.
    def ops_needs_rows(needs, host_id = nil)
      return [] unless needs.is_a?(Hash)

      rows = []
      rows << ops_need_credential(needs['credential']) if needs['credential'].is_a?(String)
      rows << ops_need_item(needs['item']) if needs['item'].is_a?(String)
      if needs['itemType'].is_a?(String)
        # A technique card is refused as an itemType need (plan 348): the row stays and is never met.
        met = needs['itemType'] != 'technique_card' && ops_item_type_held?(needs['itemType'])
        rows << { 'kind' => 'itemType', 'label' => needs['label'].to_s, 'met' => met }
      end
      rows << ops_need_session(host_id, needs['session']) if needs['session'].is_a?(String)
      if BreakEscape::AccessWork.off_when_present?(needs['global'])
        rows << { 'kind' => 'global', 'label' => needs['label'].to_s,
                  'met' => BreakEscape::AccessWork.globals_hold?(needs['global'], frustration_globals) }
      end
      rows
    end

    # The first need row not met, as { 'kind', 'label' } (and 'level' where its row has one), or nil
    # when every need holds.
    def ops_unmet_need(needs, host_id)
      row = ops_needs_rows(needs, host_id).find { |r| !r['met'] }
      row&.slice('kind', 'label', 'level')
    end

    # A LIVE session held at the host's PC, not locked, at the level named or above (plan 5.4; S3
    # server R1 M1). Live is what every other reader of a held session means: not a relay record
    # (relay_session?, the account holder's own screen) and not an expired token session
    # (credential_session_expired?, the one expiry predicate). The level is the record's own
    # `access`, worked out by session_access (S5a): a session whose route is down or whose account is
    # gone has no level and meets nothing; a `user` need is met by any other live session; an
    # `admin` need only by an admin one (session_admin?). An `admin` need's row says so in `level`,
    # so the screen does not ask a player who holds a user session for "a session".
    def ops_need_session(host_id, level)
      pc = host_id.is_a?(String) ? find_login_pc(host_id)&.dig(:object) : nil
      session = pc ? access_sessions[host_id] : nil
      met = session.is_a?(Hash) && !relay_session?(session) && !credential_session_expired?(session) &&
            !session_locked?(session) &&
            !session_access(host_id).nil? &&
            (level == 'user' || (level == 'admin' && session_admin?(host_id)))
      row = { 'kind' => 'session', 'label' => pc ? host_label(pc).to_s : '', 'met' => met }
      row['level'] = 'admin' if level == 'admin'
      row
    end

    def ops_need_credential(cred_id)
      entry = CredentialModel.registry(scenario_data)[cred_id]
      label = entry.is_a?(Hash) ? ops_credential_label(entry) : ''
      { 'kind' => 'credential', 'label' => label, 'met' => entry.is_a?(Hash) && ops_keyring_serves?(cred_id) }
    end

    # Met by the keyring's own rule (plan 4.2): the registry entry is one the keyring would list now
    # (its kind is built, its proof holds and its account names an NPC) AND is still usable: the
    # keyring also lists an expired token and an ended assist invite as greyed rows (`expired`,
    # `ended`), which do not meet a need (S3 server R1 M1, S2 R2 N1).
    def ops_keyring_serves?(cred_id)
      registry_keyring_entries.any? do |item|
        item['id'] == cred_id && !item['expired'] && !item['ended']
      end
    end

    # A credential's label: its own, else (a password) the name of the item it is found in.
    def ops_credential_label(entry)
      label = credential_label(entry)
      return label unless label.empty?

      definition = CredentialModel.item_definition(scenario_data, entry['foundIn'])
      definition.is_a?(Hash) && definition['name'].is_a?(String) ? definition['name'] : ''
    end

    def ops_need_item(item_id)
      definition = CredentialModel.item_definition(scenario_data, item_id)
      name = definition.is_a?(Hash) && definition['name'].is_a?(String) ? definition['name'] : ''
      { 'kind' => 'item', 'label' => name, 'met' => ops_item_held?(item_id) }
    end

    # Identity-strict, as credential_held_proof_holds? is: an unforged inventory entry whose id and
    # type equal the authored definition's. Never by name.
    def ops_item_held?(item_id)
      definition = CredentialModel.item_definition(scenario_data, item_id)
      return false unless definition.is_a?(Hash) && definition['type'].is_a?(String) && definition['id'].to_s == item_id.to_s

      ops_held_items.any? { |data| data['id'].to_s == item_id.to_s && data['type'].to_s == definition['type'] }
    end

    # Some held, unforged entry whose id is an authored item of that type and whose own type equals it.
    def ops_item_type_held?(type)
      return false if type.to_s.empty?

      ops_held_items.any? do |data|
        definition = CredentialModel.item_definition(scenario_data, data['id'])
        definition.is_a?(Hash) && definition['type'] == type && data['type'].to_s == type
      end
    end

    # The inventory entries the player really holds (not client-forged), unwrapped.
    def ops_held_items
      Array(player_state['inventory']).filter_map do |inv|
        next if !inv.is_a?(Hash) || BreakEscape::ItemIdentity.client_forged?(inv)

        data = inv['scenarioData'] || inv
        data.is_a?(Hash) && data['id'].is_a?(String) ? data : nil
      end
    end

    # --- S3: use a technique card (plan 5.4) ---------------------------------------------------

    # GET /network gains a top-level `techniques` map for the cards the player holds, and nothing
    # else changes (a game holding no card answers exactly as before). NetworkOps is included after
    # NetworkAccess, so this wraps its builder.
    # `hint` is a finding id the player asked "Need a hint?" about (ops_fits_wanted?).
    def network_view(foothold_id = nil, hint: nil)
      ops_record_hint!(hint) if hint
      @ops_hint = hint
      result = super(foothold_id)
      if result[:status] == :ok && result[:body].is_a?(Hash)
        held = ops_held_techniques
        result[:body][:techniques] = held if held.any?
        mode = technique_hints_mode
        result[:body][:techniqueHints] = mode if mode
        # H7b L1: the mission has looking round at all (some PC has a local service); never which PC
        result[:body][:localLook] = true if NetworkModel.local_hosts(scenario_data).any?
      end
      result
    ensure
      @ops_hint = nil
    end

    # { techniqueId => { name, summary?, defence?, worksOn, itemId } } for each registry entry whose card the
    # player holds; where several held items carry one technique, the first in id order is the itemId.
    def ops_held_techniques
      registry = NetworkModel.techniques(scenario_data)
      out = {}
      opted = ops_knack_scenario?
      ops_held_items.map { |data| data['id'] }.sort.each do |item_id|
        technique_id = ops_card_technique(item_id)
        next if technique_id.nil? || out.key?(technique_id)

        entry = registry[technique_id]
        works_on = ops_works_on(entry['worksOn'])
        next if works_on.nil?

        row = { 'name' => entry['name'] }
        row['summary'] = entry['summary'] if entry['summary'].is_a?(String) && !entry['summary'].empty?
        row['defence'] = entry['defence'] if entry['defence'].is_a?(String) && !entry['defence'].empty?
        row['worksOn'] = works_on
        row['itemId'] = item_id
        ops_add_knack_fields!(row, technique_id, entry) if opted
        out[technique_id] = row
      end
      out.sort.to_h
    end

    # `worksOn` as sent: the named keys only, by type (class and product strings, versions an array of
    # strings), so a `_note` key an author left in it never reaches the browser (S3 server R1 m1).
    # nil when it is not a Hash with a class: that technique is not listed.
    def ops_works_on(works_on)
      return nil unless works_on.is_a?(Hash) && works_on['class'].is_a?(String) && !works_on['class'].empty?

      out = { 'class' => works_on['class'].dup }
      out['product'] = works_on['product'].dup if works_on['product'].is_a?(String)
      if works_on['versions'].is_a?(Array)
        out['versions'] = works_on['versions'].select { |version| version.is_a?(String) }.map(&:dup)
      end
      out
    end

    # The registry key a held card names, or nil. The item must be held, unforged, with its id and
    # type equal to the authored definition (ops_item_held?); the key is read from the authored
    # definition, never from the inventory copy, and must be a registry key.
    def ops_card_technique(item_id)
      definition = CredentialModel.item_definition(scenario_data, item_id)
      return nil unless definition.is_a?(Hash) && definition['type'] == 'technique_card' && ops_item_held?(item_id)

      key = definition['technique_card']
      key.is_a?(String) && NetworkModel.techniques(scenario_data).key?(key) ? key : nil
    end

    # POST /network/technique: a held technique card used on a held finding. Returns { status:, body: }.
    # Checks in order (5.4): the finding held and its host listed (404); the card (404); the host
    # responding (403); the repeat (of a card that fits); confirmed; has a grant; not fixed; the match; the needs.
    def use_technique!(foothold_id, finding_id, item_id, pc: nil)
      found, record = ops_finding_reach(foothold_id, finding_id, pc: pc)
      return ops_not_found unless found

      technique_id = ops_card_technique(item_id)
      return ops_not_found unless technique_id

      letter, number = ops_finding_value(finding_id)
      refuse = lambda do |status, reason, need = nil|
        ops_technique_refusal(record, number, technique_id, status, reason, need)
      end
      return refuse.call(:forbidden, 'not_responding') if ops_host_off?(record)

      entry = found[:entry]
      grant = ops_grant_of(entry, record, local: found[:local])
      # H7b L1: a session granted at a local finding keeps the route of the session held there
      route = ops_grant_route(found, foothold_id)
      service = found[:local] ? found[:service] : record[:services].find { |svc| svc['name'] == found[:service_name] }
      mismatch = ops_technique_mismatch(NetworkModel.techniques(scenario_data)[technique_id], service, entry)
      # Only a card that fits repeats: one that does not is refused below, used finding or not
      repeat = ops_technique_repeat(grant, route, finding_id, record[:id]) unless mismatch
      return ops_technique_repeat_answer(grant, repeat, route, record, number, technique_id) if repeat

      return refuse.call(:unprocessable_entity, 'not_confirmed') if letter == 'u'
      return refuse.call(:unprocessable_entity, 'false_positive') if letter == 'f'
      return refuse.call(:unprocessable_entity, 'no_grant') unless grant
      return refuse.call(:unprocessable_entity, 'fixed') if ops_fixed?(entry)

      if mismatch
        # "ask" mode: the first wrong technique is told nothing about the finding's kind; a second,
        # different one is told it.
        stored = technique_hints_mode == 'ask' && ops_record_wrong_pick!(finding_id, technique_id)
        refused = refuse.call(:unprocessable_entity, mismatch)
        save! if stored
        if ops_kind_opened?(finding_id)
          ops_add_refused_kind!(refused[:body], entry)
          refused[:body][:finding] = ops_finding_row(found, letter, number)
        end
        return refused
      end

      unmet = ops_unmet_need(entry['needs'], record[:id])
      return refuse.call(:unprocessable_entity, 'need_unmet', unmet) if unmet

      ops_technique_grant!(grant, route, finding_id, record, number, technique_id)
    end

    # The route a granted session is opened by: { foothold:, from: }. Through the network, the foothold
    # of the request. At a local finding, the route of the live session held at the PC (the same
    # foothold or `from`, or neither: the keyboard).
    def ops_grant_route(found, foothold_id)
      return { foothold: foothold_id, from: nil } unless found[:local]

      session = access_sessions[found[:host_id]]
      session = {} unless session.is_a?(Hash)
      { foothold: session['foothold'].presence, from: session['from'].presence }
    end

    # The grant a weakness carries, or nil when it has none that can be given: a record (the use is
    # written down and nothing is opened, for a machine with no accounts), a session on a host with
    # a sign-in for an account the scenario holds, or a credential the registry names. At a local
    # finding (`local`) the account named must be that PC's own account-only administrator.
    def ops_grant_of(entry, record, local: false)
      grants = entry['grants']
      return nil unless grants.is_a?(Hash)
      return { kind: 'record' } if grants['record'] == true

      session = grants['session']
      if session.is_a?(Hash)
        npc = account_npcs.find { |n| n['id'].to_s == session['account'].to_s }
        level = session['access']
        return nil unless record[:kind] == 'pc' && npc && %w[user admin].include?(level)
        # The PC must admit the account as its own sign-in would (kind first, then the access list).
        return nil unless CredentialModel.pc_admits_account?(record[:object], npc)
        return nil if local && !ops_local_admin?(npc, record)

        return { kind: 'session', npc: npc, access: level }
      end
      cred = grants['credential']
      return nil unless cred.is_a?(String) && CredentialModel.registry(scenario_data)[cred].is_a?(Hash)

      if local
        account = CredentialModel.registry(scenario_data)[cred]['account']
        return nil unless ops_local_admin?(account_npcs.find { |n| n['id'].to_s == account.to_s }, record)
      end

      { kind: 'credential', id: cred }
    end

    # The only account a local way up may end in: account-only (no person behind it), an
    # administrator at this PC, and naming this PC in its localTo. The validator asks the same of
    # the author.
    def ops_local_admin?(npc, record)
      AccessIdentities.account_only?(npc) && account_admin_at?(npc, record[:object]) &&
        Array(npc['creds']['localTo']).include?(record[:id])
    end

    # Whether a card fits a finding. A password in a settings file is read, not attacked: no card does.
    def ops_card_fits?(technique, service, entry)
      entry['foundBy'] != 'config' && NetworkModel.technique_matches?(technique, service, entry)
    end

    # Why a card does not fit a finding's service: wrong_class, wrong_family, wrong_product,
    # wrong_version, or nil.
    # ops_card_fits? decides; the code names the first part that differs.
    def ops_technique_mismatch(technique, service, entry)
      return nil if ops_card_fits?(technique, service, entry)
      return 'wrong_class' if entry['foundBy'] == 'config'

      works = technique.is_a?(Hash) ? technique['worksOn'] : nil
      return 'wrong_class' unless works.is_a?(Hash) && service.is_a?(Hash) && works['class'] == entry['class']
      # A family is a finer kind of weakness than the class, so it has its own code.
      return 'wrong_family' if entry.key?('family') && !NetworkModel.technique_families(technique).include?(entry['family'])
      return 'wrong_product' if works.key?('product') && works['product'] != service['product']

      'wrong_version'
    end

    # The existing technique session an exact repeat reports: for a session grant, the held record when
    # it is a technique session for this finding through this foothold (and its account is known);
    # for a credential or record grant, true when opsUsed holds the finding. Otherwise nil.
    def ops_technique_repeat(grant, route, finding_id, host_id)
      return nil unless grant

      if %w[credential record].include?(grant[:kind])
        return technique_finding_used?(finding_id) ? true : nil
      end
      session = access_sessions[host_id]
      return nil unless session.is_a?(Hash) && session['via'] == 'technique' && session['technique'] == finding_id &&
                        session['foothold'] == route[:foothold]

      account_npcs.find { |n| n['id'].to_s == session['id'].to_s }
    end

    def ops_technique_repeat_answer(grant, repeat, route, record, number, technique_id)
      detail = { 'finding' => "f#{number}", 'technique' => technique_id, 'grant' => grant[:kind] }
      if grant[:kind] == 'session'
        stored = access_sessions[record[:id]]
        detail['access'] = stored.is_a?(Hash) && stored['access'] == 'admin' ? 'admin' : 'user'
        row = write_log_row!('technique_used', as: ops_account_as(repeat['id']), where: ops_where(record), detail: detail, save_limit: true)
        body = { success: true, already: true, grant: 'session',
                 session: login_session_answer(repeat, 'technique', pc_id: record[:id], foothold: route[:foothold], from: route[:from]) }
      else
        row = write_log_row!('technique_used', as: nil, where: ops_where(record), detail: detail, save_limit: true)
        body = { success: true, already: true, grant: grant[:kind] }
        body[:keyringChanged] = false if grant[:kind] == 'credential'
      end
      save! if row&.stored?
      { status: :ok, body: body }
    end

    # A new use: the grant, the finding id in opsUsed (once), the row, the save.
    def ops_technique_grant!(grant, route, finding_id, record, number, technique_id)
      detail = { 'finding' => "f#{number}", 'technique' => technique_id, 'grant' => grant[:kind] }
      if grant[:kind] == 'session'
        npc = grant[:npc]
        ended = start_login_session!(record[:id], npc, 'technique', foothold: route[:foothold], from: route[:from],
                                                                    access: grant[:access], technique: finding_id)
        detail['access'] = grant[:access]
        as = ops_account_as(npc['id'])
        # the answer is built below, once the use is recorded: its local finding rows say what worked
        body = with_ended_pc_ids({ success: true, grant: 'session', session: nil }, ended)
      else
        as = nil
        body = { success: true, grant: grant[:kind] }
        body[:keyringChanged] = true if grant[:kind] == 'credential'
      end
      used = player_state['opsUsed'].is_a?(Array) ? player_state['opsUsed'] : []
      player_state['opsUsed'] = used + [finding_id] unless used.include?(finding_id)
      player_state['opsUsedWith'] = ops_used_with.merge(finding_id => technique_id)
      ops_record_knack!(technique_id, record[:id])
      if npc
        body[:session] = login_session_answer(npc, 'technique', pc_id: record[:id], foothold: route[:foothold], from: route[:from])
      end
      write_log_row!('technique_used', as: as, where: ops_where(record), detail: detail)
      save!
      { status: :ok, body: body }
    end

    # A refusal past the two 404s: a `technique_refused` row (limited, so it saves only when it was
    # stored) and the refusal answer. Nothing else in the state changes.
    def ops_technique_refusal(record, number, technique_id, status, reason, need = nil)
      row = write_log_row!('technique_refused', as: nil, where: ops_where(record), result: 'refused', save_limit: true,
                                                detail: { 'finding' => "f#{number}", 'technique' => technique_id, 'reason' => reason })
      save! if row&.stored?
      body = { success: false, reason: reason }
      body[:need] = need if need
      { status: status, body: body }
    end

    # "ask" mode, a second wrong technique: the finding's risk and family ({ id, name, about? }), which
    # its row does not carry before that or the hint.
    def ops_add_refused_kind!(body, entry)
      body[:kindShown] = true
      body[:severity] = entry['severity'] if entry['severity']
      family = ops_family(entry['family'])
      return unless family

      about = NetworkModel.family_abouts(scenario_data)[family['id']]
      body[:family] = about ? family.merge('about' => about) : family
    end

    # --- EH1: the knack (LAPTOP_PLAN.md section 4, Mastery) -------------------------------------

    # NetworkModel.knack_scenario? walks every weakness, so it is worked out once per scenario hash
    # (once a request).
    def ops_knack_scenario?
      data = scenario_data
      @ops_knack_memo = [data, NetworkModel.knack_scenario?(data)] unless @ops_knack_memo && @ops_knack_memo[0].equal?(data)
      @ops_knack_memo[1]
    end

    # The stored record, read defensively: { techniqueId => [hostId] } with string ids only. A game
    # saved before the record existed, or a malformed value, reads as {}.
    def ops_knack_record
      held = player_state.is_a?(Hash) ? player_state['opsKnack'] : nil
      return {} unless held.is_a?(Hash)

      held.each_with_object({}) do |(tid, hosts), out|
        next unless tid.is_a?(String) && hosts.is_a?(Array)

        out[tid] = hosts.select { |h| h.is_a?(String) }.uniq
      end
    end

    # A new grant: the host joins the technique's list once. The technique id is a registry key (the
    # route read it from the authored card), so the record has at most one key a registry entry.
    # Only a scenario that opts in to the knack stores anything.
    def ops_record_knack!(technique_id, host_id)
      return unless ops_knack_scenario?

      record = ops_knack_record
      list = record[technique_id] || []
      return if list.include?(host_id) || list.length >= KNACK_HOSTS_MAX

      player_state['opsKnack'] = record.merge(technique_id => list + [host_id])
    end

    # The machines a technique counts toward its knack, as host records in id order: hosts of this
    # scenario the record names that also hold a confirmed weakness finding of the player's (a grant
    # needs one, so a real entry always has it). Anything else in the record (a host of another
    # scenario, an id never confirmed here) neither counts nor is shown.
    def ops_knack_machines(technique_id)
      hosts = ops_knack_record[technique_id]
      return [] if hosts.nil? || hosts.empty?

      confirmed = ops_findings.select { |_id, value| value.to_s.start_with?('c') }.keys
      (NetworkModel.hosts_on_all(scenario_data) + NetworkModel.local_hosts(scenario_data)).uniq { |rec| rec[:id] }.select do |rec|
        hosts.include?(rec[:id]) && confirmed.any? { |fid| fid.start_with?("#{rec[:id]}.") }
      end.sort_by { |rec| rec[:id] }
    end

    def ops_knack_earned?(technique_id)
      ops_knack_machines(technique_id).length >= NetworkModel.knack_machines(scenario_data)
    end

    # The Notebook fields of a held technique's row: `families` ({ id, name } per family the card lists,
    # unknown ids left out), `machines` ({ hostId, name } per machine it has worked on), `knack` (earned)
    # and `knackAt` (the machines needed). Only the card's own data and hosts the player has confirmed a
    # weakness on, so no unscanned host and no unconfirmed finding shows.
    def ops_add_knack_fields!(row, technique_id, entry)
      abouts = NetworkModel.family_abouts(scenario_data)
      row['families'] = NetworkModel.technique_families(entry).filter_map do |fam|
        family = ops_family(fam)
        family && abouts[fam] ? family.merge('about' => abouts[fam]) : family
      end
      machines = ops_knack_machines(technique_id)
      row['machines'] = machines.map { |rec| { 'hostId' => rec[:id], 'name' => rec[:object]['name'].to_s } }
      row['knack'] = machines.length >= NetworkModel.knack_machines(scenario_data)
      row['knackAt'] = NetworkModel.knack_machines(scenario_data)
      row
    end

    # The knack's one effect, in a scenario that opts in (NetworkModel.knack_scenario?): a finding a check has just added arrives already settled (confirmed, or
    # false for a decoy) when a held technique with its knack fits it. Confirm is free and open to every
    # player, so this saves a click and opens nothing. Writes the same finding_confirmed row a confirm
    # writes. Answers the finding ids it settled; the caller saves (the check saves whenever it added).
    def ops_knack_settle!(record, service, added)
      return [] if added.empty? || !ops_knack_scenario?

      registry = NetworkModel.techniques(scenario_data)
      knacks = ops_held_techniques.keys.select { |tid| ops_knack_earned?(tid) }.map { |tid| registry[tid] }
      return [] if knacks.empty?

      NetworkModel.findings_of(record[:id], service).filter_map do |found|
        next unless added.include?(found[:finding_id])
        card = knacks.find { |tech| NetworkModel.technique_matches?(tech, service, found[:entry]) }
        next unless card

        _letter, number = ops_finding_value(found[:finding_id])
        letter = found[:kind] == 'weakness' ? 'c' : 'f'
        ops_set_finding!(found[:finding_id], letter, number)
        write_log_row!('finding_confirmed', as: nil, where: ops_where(record),
                                            detail: { 'finding' => "f#{number}", 'status' => FINDING_STATUS[letter] })
        [found[:finding_id], card['name'].to_s]
      end
    end

    # --- H7b L1: looking round a machine from inside (CONTRACT_LOOK.md) ------------------------

    # The four looks, in the order `looked` lists them.
    LOOK_VIAS = NetworkModel::LOOK_VIAS
    # The `look` keys each shape copies to the session answer. A `settings` entry carries `file` only;
    # its `lines` arrive on the finding row once found.
    LOOK_SHAPE_KEYS = {
      'sudo_rule' => %w[rule help],
      'root_job' => %w[file job script mode],
      'service_perms' => %w[service path acl],
      'settings' => %w[file]
    }.freeze
    LOOK_FOUND_BY = NetworkModel::LOOK_FOUND_BY
    LOOK_LIST_MAX = 8
    LOOK_STRING_MAX = 200

    # POST /network/look: looks round a sign-in PC the player holds a live session at. `vias` is the
    # controller's checked list (1 to 4 distinct LOOK_VIAS). Records the looks, then adds each local
    # weakness a look finds that the player does not hold and that is not fixed: a card mistake
    # unconfirmed, a settings-file mistake (foundBy config) confirmed and used at once, so the keyring
    # serves its password. A wrong look, or a look at a clean PC, answers exactly as a clean PC does.
    def look_round!(pc_id, vias, hint: nil)
      # a mission with no local service has no looking round: nothing is written
      return ops_not_found unless ops_local_mission?
      return ops_not_found unless pc_id.is_a?(String) && ops_local_session_live?(pc_id)

      changed = false
      vias.each do |via|
        key = "#{pc_id}.#{via}"
        next if ops_discovered_list('looks').include?(key)

        ops_discover!('looks', key)
        changed = true
      end
      keyring_changed = false
      record = ops_local_record(pc_id)
      if record
        globals = frustration_globals
        NetworkModel.local_findings_of(pc_id, record).each do |found|
          entry = found[:entry]
          next unless ops_look_finds?(entry, vias)
          next if ops_finding_value(found[:finding_id]) || ops_fixed?(entry, globals)

          if entry['foundBy'] == 'config'
            ops_set_finding!(found[:finding_id], 'c', ops_next_alias_number)
            used = player_state['opsUsed'].is_a?(Array) ? player_state['opsUsed'] : []
            player_state['opsUsed'] = used + [found[:finding_id]] unless used.include?(found[:finding_id])
            keyring_changed = true
          else
            ops_set_finding!(found[:finding_id], 'u', ops_next_alias_number)
          end
          changed = true
        end
      end
      hint = nil unless hint.is_a?(String) && ops_local_rows_held(pc_id).any? { |found| found[:finding_id] == hint }
      if hint && technique_hints_mode == 'ask' && !ops_hinted.include?(hint)
        player_state['opsHinted'] = ops_hinted + [hint]
        changed = true
      end
      save! if changed

      begin
        @ops_hint = hint
        body = { success: true, looked: ops_looked(pc_id), findings: ops_local_finding_rows(pc_id) }
      ensure
        @ops_hint = nil
      end
      body[:keyringChanged] = true if keyring_changed
      { status: :ok, body: body }
    end

    # A live session (user or admin) at this sign-in PC: ops_need_session's test, so a look, a confirm
    # and a use at a local finding all mean the same by it. Not while the PC is off: nobody can sit at it.
    def ops_local_session_live?(pc_id)
      info = pc_id.is_a?(String) ? find_login_pc(pc_id) : nil
      return false unless info && info[:object]['id'].to_s == pc_id
      return false if host_service_off?(info[:object])

      ops_need_session(pc_id, 'user')['met'] == true
    end

    # Whether this mission has looking round at all.
    def ops_local_mission?
      NetworkModel.local_hosts(scenario_data).any?
    end

    # The host record of a sign-in PC with a local service, or nil. local_hosts is the one source, so a
    # PC inside a container (which nothing else could confirm or use a finding on) is simply clean.
    def ops_local_record(pc_id)
      NetworkModel.local_hosts(scenario_data).find { |rec| rec[:id] == pc_id }
    end

    # The shape of a local weakness (its family, or `settings` for a settings-file mistake), or nil when
    # its family and foundBy do not go together: such a weakness is never shown or found.
    def ops_look_shape(entry)
      NetworkModel.look_shape(entry)
    end

    # Whether any of these looks finds a local weakness. A root_job is found by the job list and by the
    # rights on its script, whichever `foundBy` names: both show it, so neither may pass over it.
    def ops_look_finds?(entry, vias)
      shape = ops_look_shape(entry)
      shape ? (vias & (LOOK_FOUND_BY[shape] || [entry['foundBy']])).any? : false
    end

    # The looks done at a PC so far, in LOOK_VIAS order.
    def ops_looked(pc_id)
      done = ops_discovered_list('looks')
      LOOK_VIAS.select { |via| done.include?("#{pc_id}.#{via}") }
    end

    # The held local findings of a PC (findings_of shape).
    def ops_local_rows_held(pc_id)
      record = ops_local_record(pc_id)
      return [] unless record

      NetworkModel.local_findings_of(pc_id, record).select { |found| ops_finding_value(found[:finding_id]) }
    end

    # The rows of the held local findings of a PC, by the one builder, in finding id order.
    def ops_local_finding_rows(pc_id)
      ops_local_rows_held(pc_id).map do |found|
        letter, number = ops_finding_value(found[:finding_id])
        ops_finding_row(found, letter, number)
      end
    end

    # What a session answer at a PC gains: `look`, `looked` and `localFindings`, each only when it has
    # something. A PC with no local service gains `looked` alone, and only once a look was made there.
    def ops_local_session_fields(pc_id)
      return {} unless ops_local_mission?

      pc_id = pc_id.to_s
      out = {}
      record = ops_local_record(pc_id)
      if record
        globals = frustration_globals
        look = NetworkModel.local_findings_of(pc_id, record).filter_map do |found|
          ops_look_entry(found[:entry]) unless ops_fixed?(found[:entry], globals)
        end
        out['look'] = look if look.any?
      end
      looked = ops_looked(pc_id)
      out['looked'] = looked if looked.any?
      rows = ops_local_finding_rows(pc_id)
      out['localFindings'] = rows if rows.any?
      out
    end

    # One `look` entry: { via, shape } and the shape's authored keys, strings only (lists of strings at
    # most LOOK_LIST_MAX), so a `_` note never rides along.
    def ops_look_entry(entry)
      shape = ops_look_shape(entry)
      return nil unless shape

      look = entry['look'].is_a?(Hash) ? entry['look'] : {}
      row = { 'via' => entry['foundBy'], 'shape' => shape }
      LOOK_SHAPE_KEYS[shape].each do |key|
        value = look[key]
        if value.is_a?(Array)
          list = ops_look_strings(value)
          row[key] = list if list
        elsif value.is_a?(String) && !value.empty?
          row[key] = value[0, LOOK_STRING_MAX]
        end
      end
      row
    end

    # A list of non-empty strings, at most LOOK_LIST_MAX, or nil when none is left.
    def ops_look_strings(value)
      return nil unless value.is_a?(Array)

      list = value.select { |item| item.is_a?(String) && !item.empty? }.first(LOOK_LIST_MAX).map { |item| item[0, LOOK_STRING_MAX] }
      list.empty? ? nil : list
    end

    # --- state --------------------------------------------------------------------------------

    def ops_discovered
      held = player_state.is_a?(Hash) ? player_state['opsDiscovered'] : nil
      held.is_a?(Hash) ? held : {}
    end

    # A missing or malformed list reads as empty.
    def ops_discovered_list(key)
      list = ops_discovered[key]
      list.is_a?(Array) ? list : []
    end

    # Adds an id to one list, creating the list; the other lists are kept.
    def ops_discover!(key, id)
      held = ops_discovered.dup
      held[key] = ops_discovered_list(key) + [id]
      player_state['opsDiscovered'] = held
    end

    # --- rows ---------------------------------------------------------------------------------

    # A host row for a host the player can see, of either kind, as GET /network lists it.
    def ops_host_row(record, foothold_id = nil)
      record[:kind] == 'pc' ? host_row(record[:object], foothold_id) : ops_device_row(record)
    end

    # The row of a host with no sign-in: { id, kind: 'device', name, sprite?, responding? },
    # plus address, scanned and services by the same rules as a PC's row.
    def ops_device_row(record)
      entry = record[:object]
      row = { 'id' => record[:id], 'kind' => 'device', 'name' => entry['name'] }
      row['sprite'] = entry['sprite'] if entry['sprite'].present?
      kind = NetworkModel.machine_kind(entry)
      row['machineKind'] = kind if kind
      row['responding'] = false if host_service_off?(entry)
      ops_add_host_fields!(row, record[:id], record[:network], record[:services])
    end

    # The fields a host row gains from discovery: `address` when its network lists it, and
    # `scanned` with `services` once scanned. Changes and answers row.
    def ops_add_host_fields!(row, host_id, network_id, services)
      address = ops_host_address(host_id, network_id)
      row['address'] = address if address
      # A host with nothing listening carries an empty list, and only once it has been scanned
      if ops_discovered_list('hosts').include?(host_id)
        row['scanned'] = true
        row['services'] = services.map { |svc| ops_service_row(svc) }
        findings = ops_host_findings(host_id, services)
        row['findings'] = findings if findings.any?
      end
      row
    end

    # `address` from networks.<id>.cli.hosts.<hostId>, only when the host's own network lists
    # it (open, or swept). nil when not authored or not yet listed.
    def ops_host_address(host_id, network_id)
      return nil unless network_id && ops_network_listing?(network_id)

      cli = ops_dig(NetworkModel.networks(scenario_data)[network_id], 'cli', 'hosts', host_id)
      ops_cli_copy(cli, CLI_ADDRESS_KEYS)&.[]('address')
    end

    def ops_service_row(service)
      row = {}
      SERVICE_KEYS.each { |key| row[key] = service[key] unless service[key].nil? }
      cli = ops_cli_copy(service['cli'], CLI_SERVICE_KEYS)
      row['cli'] = cli if cli
      row
    end

    # The fields a network block gains (5.2): `cli: { range }` where authored; `swept` on a
    # discovery network; `ops: true` when a host there declares services, only on an open or a
    # swept network. A block of a network with none of these gains nothing.
    def ops_block_fields(network_id, with_ops: true)
      fields = {}
      cli = ops_cli_copy(NetworkModel.networks(scenario_data).dig(network_id, 'cli'), CLI_RANGE_KEYS)
      fields['cli'] = cli if cli
      fields['swept'] = ops_discovered_list('networks').include?(network_id) if NetworkModel.discovery?(scenario_data, network_id)
      if with_ops && ops_network_listing?(network_id) &&
         NetworkModel.hosts_on(network_id, scenario_data).any? { |rec| rec[:services].any? }
        fields['ops'] = true
      end
      fields
    end

    # The rows of the PCs the player holds a session on, on a network that lists no host yet.
    def ops_held_session_rows(network_id, foothold_id = nil)
      held = view_session_hosts.select { |h| h[:net] == network_id }.map { |h| h[:pc_id] }
      NetworkModel.sign_in_objects_on(network_id, scenario_data).select { |entry| held.include?(entry[:object]['id'].to_s) }
                  .map { |entry| host_row(entry[:object], foothold_id) }
    end

    # The device rows of a network's view: none until the network lists its hosts.
    def ops_device_rows(network_id)
      return [] unless ops_network_listing?(network_id)

      NetworkModel.hosts_on(network_id, scenario_data).select { |rec| rec[:kind] == 'device' }.map { |rec| ops_device_row(rec) }
    end

    # Copies the named keys of a `cli` object, never the object: only non-empty strings, and
    # nil when none is left, so an answer never carries `{}` or `null`.
    def ops_cli_copy(cli, keys)
      return nil unless cli.is_a?(Hash)

      out = {}
      keys.each { |key| out[key] = cli[key] if cli[key].is_a?(String) && !cli[key].empty? }
      out.empty? ? nil : out
    end

    # dig that stops at anything that is not a Hash instead of raising.
    def ops_dig(node, *path)
      path.each do |key|
        return nil unless node.is_a?(Hash)

        node = node[key]
      end
      node
    end
  end
end
