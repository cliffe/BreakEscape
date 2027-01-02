# frozen_string_literal: true

module BreakEscape
  # Mythos clues as hearsay (tmp/handover/hack1/MYTHOS_HEARSAY.md, contract HEARSAY_CONTRACT.md):
  # POST /games/:id/mythos/clue { person, post, launcher? }. When the Mythos people run reads a post that carries an
  # unearned case-board cell, the server hands back a hearsay item about that cell instead of the cell. The first
  # Mythos clue of a game is right; each later one is right with chance RIGHT_CHANCE. A wrong one names another clue
  # of the same slot that the suspect does not hold (in a topic case, one the post itself could show). Only in a mission with networkView.assistant.people true and a
  # deduction case; the controller answers 404 elsewhere.
  #
  # The item is an intel fact with a `hearsay` block and no `deduction` block, so it is never a cell: no count,
  # verdict, grade or early catch sees it, and the board settles it only against tiles the player earns another way.
  # The route earns nothing and charges nothing. The pick is made once, under the row lock, and kept in
  # player_state['mythosClues'], which is server-only: the bootstrap copies named keys only and sync_state merges
  # named sections only, so a page can neither read, add nor clear it. A right and a wrong answer have the same keys,
  # the same fact id and the same wording frame; whether it was wrong ships only in the reveal.
  module MythosClues
    extend ActiveSupport::Concern

    STATE_KEY = 'mythosClues'
    ID_PREFIX = 'mythos_'
    SOURCE = 'mythos'
    RIGHT_CHANCE = 0.8
    MAX_PARAM = 200
    MAX_PICKS = 500
    REFUSED = { granted: false, facts: {} }.freeze
    FRAME = "Mythos read %<name>s's feed%<says>s: %<label>s"
    FRAME_ABOUT = "Mythos read %<name>s's feed, about %<about>s%<says>s: %<label>s"
    REVEAL = "Mythos was wrong about %<name>s: %<slot>s."

    class << self
      # The draw, replaceable in tests (rand -> Float in [0, 1), rand(n) -> Integer in [0, n)).
      attr_writer :rng

      def rng
        @rng ||= Random.new
      end
    end

    def mythos_people_enabled?
      cfg = mythos_assistant_config
      cfg.is_a?(Hash) && cfg['people'] == true && deduction_case?
    end

    # The controller has checked mythos_people_enabled? and the run, under the game lock.
    # Returns { status:, body: }.
    def mythos_clue!(params)
      person, post, launcher = params.values_at('person', 'post', 'launcher')
      return { status: :bad_request, body: { error: 'bad request' } } unless mythos_param?(person) && mythos_param?(post)
      return { status: :bad_request, body: { error: 'bad request' } } unless launcher.nil? || mythos_param?(launcher)

      found = mythos_clue_post(person, post)
      return { status: :ok, body: REFUSED.deep_dup } unless found

      cell = found[:cell]
      pick = mythos_clue_picks[cell]
      return { status: :ok, body: mythos_granted(cell, pick) } if pick.is_a?(Hash)
      return { status: :ok, body: REFUSED.deep_dup } unless mythos_clue_open?(found, launcher)

      pick = mythos_pick!(cell, person, found[:post])
      return { status: :ok, body: REFUSED.deep_dup } unless pick

      save!
      { status: :ok, body: mythos_granted(cell, pick) }
    end

    # { fact id => entry } for every pick so far, as the clue route answered it (bootstrap and replays).
    def mythos_clue_entries_for_client
      mythos_clue_picks.each_with_object({}) do |(cell, pick), out|
        entry = mythos_clue_entry(cell, pick)
        out["#{ID_PREFIX}#{cell}"] = entry if entry
      end
    end

    # Adds the picks' entries to a bootstrap copy's social.intelFacts, so a reload shows what the run noted.
    def inject_mythos_clue_entries!(filtered)
      return filtered unless filtered.is_a?(Hash) && mythos_people_enabled?

      entries = mythos_clue_entries_for_client
      return filtered if entries.empty?

      social = filtered['social']
      return filtered unless social.is_a?(Hash)

      social['intelFacts'] = {} unless social['intelFacts'].is_a?(Hash)
      social['intelFacts'].merge!(entries)
      filtered
    end

    # Reveal-only: { fact id => "Mythos was wrong about {name}: {slot}." } for each wrong pick.
    def mythos_reveal_lines
      return {} unless mythos_people_enabled?

      mythos_clue_picks.each_with_object({}) do |(cell, pick), out|
        next unless pick.is_a?(Hash) && pick['right'] == false

        target = mythos_cell_target(cell)
        next unless target

        slot = hearsay_slot_label(scenario_data, target[:slot]) || target[:slot]
        out["#{ID_PREFIX}#{cell}"] = format(REVEAL, name: mythos_person_name(target[:suspect]), slot: slot.to_s.downcase)
      end
    end

    private

    def mythos_param?(value)
      value.is_a?(String) && !value.empty? && value.length <= MAX_PARAM
    end

    def mythos_clue_record
      rec = player_state.is_a?(Hash) ? player_state[STATE_KEY] : nil
      rec.is_a?(Hash) ? rec : {}
    end

    def mythos_clue_picks
      picks = mythos_clue_record['picks']
      picks.is_a?(Hash) ? picks : {}
    end

    # The post `post` on `person`'s profile on any osint site, when it carries a case cell:
    # { cell:, post:, site:, site_type:, show_ifs:, hide_ifs: }, else nil. Read from the stored scenario, never the client.
    def mythos_clue_post(person, post)
      cells = deduction_cell_ids
      Array(scenario_data.dig('social', 'osint', 'sites')).each do |site|
        next unless site.is_a?(Hash) && site['id'].is_a?(String)

        Array(site['profiles']).each do |pr|
          next unless pr.is_a?(Hash) && pr['person'] == person

          block = (Array(pr['posts']) + Array(pr['blocks'])).find { |b| b.is_a?(Hash) && b['id'] == post }
          next unless block

          cell = block['fact'].is_a?(String) ? block['fact'].delete_prefix(EarnedFacts::FEED_FACT_PREFIX) : nil
          return nil unless cell && cells.include?(cell)

          return { cell: cell, post: post, site: site['id'], site_type: site['type'],
                   show_ifs: BreakEscape::TopicPostTexts.gate_globals([pr, block], 'showIf'),
                   hide_ifs: BreakEscape::TopicPostTexts.hide_groups([pr, block]) }
        end
      end
      nil
    end

    # Unearned, not faded, claimable by reading (its osint route is open), the post shown now, and a reached launcher
    # shows the site.
    def mythos_clue_open?(found, launcher)
      cell = found[:cell]
      return false if deduction_earned_cells.include?(cell) || deduction_cell_faded?(cell)
      return false unless deduction_claim_ok?(cell, 'osint', '')
      return false unless found[:show_ifs].all? { |g| topic_post_truthy?(global_variable_value(g)) }
      return false if found[:hide_ifs].any? { |names| names.all? { |g| topic_post_truthy?(global_variable_value(g)) } }
      return false unless BreakEscape::TopicPostTexts.site_listed?(found[:site_type], topic_post_profile)

      launchers = launcher ? [launcher] : mythos_osint_launcher_ids
      launchers.any? { |id| mythos_launcher_shows?(id, found[:site]) }
    end

    # Every launcher the people run could open a feed at: osint workstations, and osint-browser apps on laptop desktops
    # under the id the page opens them by (laptop_app_<app id>).
    def mythos_osint_launcher_ids
      ids = []
      BreakEscape::DeductionRoutes.rooms(scenario_data).each_value do |room|
        BreakEscape::DeductionRoutes.each_room_object(room) { |obj| ids << obj['id'] if obj['type'] == 'osint-workstation' }
      end
      topic_post_laptop_apps(nil).each { |_laptop, app| ids << "#{TopicPostServe::LAPTOP_APP_PREFIX}#{app['id']}" }
      ids.grep(String).uniq
    end

    # A launcher that shows the site now: a reached osint workstation, or an osint-browser app on a laptop the player
    # holds (the same checks GET /osint_texts makes). No siteIds: every site.
    def mythos_launcher_shows?(launcher, site_id)
      obj = mythos_launcher_object(launcher)
      return false unless obj

      ids = obj.dig('minigameData', 'siteIds')
      !(ids.is_a?(Array) && ids.any?) || ids.include?(site_id)
    end

    def mythos_launcher_object(launcher)
      prefix = TopicPostServe::LAPTOP_APP_PREFIX
      if launcher.start_with?(prefix)
        app_id = launcher.delete_prefix(prefix)
        return nil if app_id.empty?

        found = topic_post_laptop_apps(app_id).find do |laptop, app|
          topic_post_laptop_held?(laptop) && path_unlocked?([laptop, app]) && topic_post_app_shown?(app)
        end
        return found&.last
      end

      obj = BreakEscape::DeductionRoutes.find_object(scenario_data, launcher)
      return nil unless obj.is_a?(Hash) && obj['type'] == 'osint-workstation'

      room = BreakEscape::DeductionRoutes.object_room(scenario_data, launcher)
      room_earned?(room) && route_item_reachable?(launcher) && !route_container_closed?(obj) ? obj : nil
    end

    # { suspect:, clue:, slot: } for a cell, or nil.
    def mythos_cell_target(cell)
      d = BreakEscape::DeductionRoutes.intel_facts(scenario_data).dig(cell, 'deduction')
      return nil unless d.is_a?(Hash) && d['suspect'].is_a?(String) && d['clue'].is_a?(String)

      slot = mythos_clues_config.dig(d['clue'], 'slot')
      slot.is_a?(String) ? { suspect: d['suspect'], clue: d['clue'], slot: slot } : nil
    end

    def mythos_clues_config
      c = deduction_config && deduction_config['clues']
      c.is_a?(Hash) ? c : {}
    end

    # Picks once and stores it. The first pick of the game is right; later ones are right with RIGHT_CHANCE. A wrong
    # pick names a clue from mythos_wrong_clues; with none, the pick is right. Both outcomes do the same work: the pool
    # is always built and both draws always made, then one is chosen. Returns the stored pick, or nil (cap reached, no
    # target). `extra` (a mail read's via and account, MythosReads) is kept on the pick for its wording.
    def mythos_pick!(cell, person, post = nil, extra = nil)
      target = mythos_cell_target(cell)
      return nil unless target

      rec = mythos_clue_record.deep_dup
      picks = rec['picks'].is_a?(Hash) ? rec['picks'] : {}
      return nil if picks.length >= MAX_PICKS

      count = rec['count'].is_a?(Integer) ? rec['count'] : 0
      roll = MythosClues.rng.rand
      others = mythos_wrong_clues(target, post, mail_cell: extra.is_a?(Hash) && extra['via'] == 'mail' ? cell : nil)
      index = MythosClues.rng.rand([others.length, 1].max)
      right = count.zero? || roll < RIGHT_CHANCE || others.empty?
      clue = right ? target[:clue] : others[index]
      pick = { 'right' => right, 'clue' => clue, 'person' => person, 'post' => post }
      pick.merge!(extra) if extra.is_a?(Hash)
      picks[cell] = pick
      player_state[STATE_KEY] = rec.merge('count' => count + 1, 'picks' => picks)
      pick
    end

    # The slot's clues the suspect does not hold, less any whose every copy the player already holds elsewhere (a
    # wrong name the board would strike before any real check). In a topic case, also only clues the post's block could
    # show (its postTexts entry) and never a hidden one, the same rules the dealer keeps for post cells; a block with no
    # entry gives none. A mail read (MythosReads, `mail_cell`) has no post: in a topic case it draws from the slot's pool,
    # less hidden clues when the cell is in sight. Sorted, so one draw gives one answer.
    def mythos_wrong_clues(target, post = nil, mail_cell: nil)
      facts = BreakEscape::DeductionRoutes.intel_facts(scenario_data)
      cells = deduction_cell_ids.filter_map { |id| facts.dig(id, 'deduction')&.merge('id' => id) }
      held_here = cells.select { |d| d['suspect'] == target[:suspect] }.map { |d| d['clue'] }
      earned = deduction_earned_cells
      seen = cells.select { |d| earned.include?(d['id']) }.map { |d| d['clue'] }.tally
      pool = mythos_clues_config.select do |id, c|
        next false unless c.is_a?(Hash) && c['slot'] == target[:slot] && !held_here.include?(id)

        copies = c['count'].is_a?(Integer) ? c['count'] : nil
        copies.nil? || seen.fetch(id, 0) < copies
      end.keys.sort
      mail_cell ? mythos_topic_mail_clues(mail_cell, target, pool) : mythos_topic_post_clues(post, pool)
    end

    # In a topic case, for a cell in sight (where the dealer never puts a hidden clue), `pool` less the hidden clues. A
    # cell out of sight may hold one, so a wrong note there may name it too. Otherwise `pool` as it is.
    def mythos_topic_mail_clues(cell, target, pool)
      tc = BreakEscape::TopicClues.config(scenario_data)
      return pool unless tc && mythos_cell_in_sight?(cell, target)

      hidden = BreakEscape::TopicClues.hidden_clues(tc)
      pool.reject { |id| hidden.include?(id) }
    end

    # The dealer's own test (TopicClues.in_sight?), with the cell's place in the deal found from its id.
    def mythos_cell_in_sight?(cell, target)
      model = BreakEscape::TopicClues.model(scenario_data)
      suspect, topic = target.values_at(:suspect, :slot)
      index = (0...model.tiles[topic].to_i).find { |i| BreakEscape::TopicClues.cell_id(suspect, topic, i) == cell }
      !index.nil? && BreakEscape::TopicClues.in_sight?(model, suspect, topic, index)
    end

    # `pool` as it is outside a topic case; in one, only the clues `post` could show, less hidden ones.
    def mythos_topic_post_clues(post, pool)
      tc = BreakEscape::TopicClues.config(scenario_data)
      return pool unless tc

      shown = BreakEscape::TopicPostTexts.clue_ids(scenario_data, post)
      hidden = BreakEscape::TopicClues.hidden_clues(tc)
      pool.select { |id| shown.include?(id) && !hidden.include?(id) }
    end

    def mythos_granted(cell, pick)
      entry = mythos_clue_entry(cell, pick)
      return REFUSED.deep_dup unless entry

      { granted: true, facts: { "#{ID_PREFIX}#{cell}" => entry } }
    end

    # The hearsay entry. The same keys, in the same order, for a right and a wrong pick; only the clue named differs.
    # `post` is the post Mythos read, so the page can fold it in any browser (nil on a pick stored without one).
    def mythos_clue_entry(cell, pick)
      target = mythos_cell_target(cell)
      return nil unless target && pick.is_a?(Hash) && pick['clue'].is_a?(String)

      label = mythos_clues_config.dig(pick['clue'], 'label')
      label = pick['clue'] unless label.is_a?(String) && !label.empty?
      line = pick['via'] == 'mail' ? mythos_mail_line(pick, target, label) : mythos_clue_line(pick['person'], target, label)
      {
        'label' => line,
        'text' => "#{line}.",
        'subject' => target[:suspect],
        'source' => SOURCE,
        'post' => pick['post'].is_a?(String) ? pick['post'] : nil,
        'hearsay' => { 'suspect' => target[:suspect], 'clue' => pick['clue'], 'slot' => target[:slot], 'source' => SOURCE }
      }
    end

    # The frame names whose feed Mythos read and, when that is not the cell's suspect, who the clue is about. It depends
    # on the cell and the stored person only, never on whether the pick is right.
    def mythos_clue_line(person, target, label)
      mythos_framed(FRAME, FRAME_ABOUT, mythos_person_name(person), person, target, label)
    end

    # The clue's own words can be a bare phrase ("a poster tube"), so its column's heading says what it answers:
    # "Mythos read Ann Lee's mail, about Bo Day. What they took out: a poster tube". No heading, no sentence for it.
    def mythos_framed(own, about, name, person, target, label)
      heading = hearsay_slot_label(scenario_data, target[:slot])
      says = heading ? ". #{heading}" : ''
      return format(own, name: name, says: says, label: label) if person == target[:suspect]

      format(about, name: name, about: mythos_person_name(target[:suspect]), says: says, label: label)
    end

    # A mail read's frame (MythosReads): whose mail, and who the clue is about when that is someone else. The owner is
    # the account's person, else its displayName (for a created account, that of the createMenu entry the player chose),
    # else its id. Never depends on whether the pick is right.
    def mythos_mail_line(pick, target, label)
      person = pick['person']
      name = person.is_a?(String) ? mythos_person_name(person) : mythos_mail_owner_name(pick['account'])
      mythos_framed(MythosReads::MAIL_FRAME, MythosReads::MAIL_FRAME_ABOUT, name, person, target, label)
    end

    def mythos_mail_owner_name(account)
      acct = Array(scenario_data.dig('social', 'mailClient', 'accounts')).find { |a| a.is_a?(Hash) && a['id'] == account }
      shown = acct && acct['kind'] == 'created' ? mythos_read_choice(acct) : acct
      name = shown && shown['displayName']
      name.is_a?(String) && !name.empty? ? name : account.to_s
    end

    # The person's name as the casebook shows it: social.people forms.full or name, else the id.
    def mythos_person_name(person)
      people = scenario_data.dig('social', 'people')
      found = Array(people).find { |p| p.is_a?(Hash) && p['id'] == person }
      name = found && (found.dig('forms', 'full') || found['name'])
      name.is_a?(String) && !name.empty? ? name : person.to_s
    end
  end
end
