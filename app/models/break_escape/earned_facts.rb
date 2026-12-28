module BreakEscape
  # Earned facts (S7, feature A21): the intel fact ids the server knows the player has earned, for
  # the offline cracker. The browser never sends a fact it holds; it sends the ids it wants to try
  # and the server checks them against this set (docs/agents/ops_core_build/S7_BUILD_BRIEF.md, 4).
  #
  # player_state key (in Game::ACCESS_STATE_DEFAULTS):
  #   earnedFacts [factId, ...] written in two places only: add_inventory_item!(item, fact_source: true)
  #   and stamp_earned_facts!. Server-written only, at most 64 ids, never in a sync body or any answer.
  #
  # earned_fact_ids is the union of that list, the revealsFacts of the scenario's start items, and
  # the fact of every feed post the server has served AND the player has read: tapped it
  # (se_intel_<fact>) or had it on screen for a moment (se_feed_read_<fact>, from the OSINT browser's
  # read tracker). A game saved before that rule holds `feedReadLegacy`, the facts it already had
  # (server-written only, stamped at the bootstrap), which keep counting.
  module EarnedFacts
    extend ActiveSupport::Concern

    EARNED_FACTS_CAP = 64
    FEED_FACT_PREFIX = 'se_intel_'.freeze
    FEED_READ_PREFIX = 'se_feed_read_'.freeze
    FEED_READ_LEGACY_KEY = 'feedReadLegacy'.freeze

    # Sorted, unique fact ids the player has earned. Reads only; a pre-S7 state with no keys is empty.
    def earned_fact_ids
      ids = Array(player_state['earnedFacts']).grep(String)
      start_ids = start_item_fact_ids
      feed = served_feed_fact_ids
      legacy = player_state.key?(FEED_READ_LEGACY_KEY) ? Array(player_state[FEED_READ_LEGACY_KEY]).grep(String) : feed
      feed = feed.select { |f| feed_fact_seen?(f) || legacy.include?(f) }
      # P10-S1 (deduction plan §5.14): in a case a cell is earned only through the record's `earned`
      # (fade-checked), so a post served after its cell faded does not count; `earned` joins the union
      # and stays outside EARNED_FACTS_CAP. Without a case the record never exists and nothing changes.
      if deduction_case?
        cells = deduction_cell_ids
        feed -= cells unless cells.empty?
        start_ids -= cells # m8: a start item never earns a cell; only the record's `earned` does
        ids.concat(deduction_earned_cells)
      end
      ids.concat(start_ids)
      ids.concat(feed)
      ids.reject(&:empty?).uniq.sort
    end

    # Adds the ids that name a social.intelFacts entry, up to the cap of 64. Called from inside a
    # caller's own save (a flag reward the server has just accepted), so it does NOT save: the
    # caller's save! writes the state. Returns the ids newly added. `origin` (clue rules 4.1) is stored for
    # every id newly earned, cell or not, in a case only.
    def stamp_earned_facts!(ids, origin: nil)
      known = known_intel_fact_ids
      # P10-S1: in a case, cell ids go to earn_cells! (fade check, the record's `earned`, outside the
      # cap) and never onto earnedFacts
      earned_cells = []
      if deduction_case?
        cells = deduction_cell_ids
        cell_ids, ids = Array(ids).partition { |id| cells.include?(id.to_s) }
        earned_cells = earn_cells!(cell_ids.map(&:to_s), origin: origin)
      end
      held = player_state['earnedFacts'] = Array(player_state['earnedFacts']).grep(String)
      added = []
      Array(ids).each do |id|
        break if held.length >= EARNED_FACTS_CAP

        id = id.to_s
        next if id.empty? || held.include?(id) || !known.include?(id)

        held << id
        added << id
        record_deduction_origin!(id, origin) if origin
      end
      refresh_topic_clue_globals! if added.any? # a story mark or opener fact (clue rules 5.7; no-op without topicClues)
      earned_cells + added
    end

    # S7 review R1-S1: deletes from the bootstrap's social.intelFacts every fact that an item's
    # revealsFacts or a flag reward's grant_fact can award and that the player has not earned, as
    # withhold_feed_facts! does for feed facts. An earned fact keeps its entry, so a reload still
    # has its text. The block itself stays (an object), never deleted.
    def withhold_unearned_facts!(filtered)
      social = filtered['social']
      return unless social.is_a?(Hash) && social['intelFacts'].is_a?(Hash)

      social['intelFacts'].each_value { |e| BreakEscape::DeductionRoutes.strip_debrief_text!(e) }
      earned = earned_fact_ids
      (award_source_fact_ids - earned).each { |f| social['intelFacts'].delete(f) }
      # Personal quests slice 3 (M1): a dealt hearsay card's fact carries the dealt side in its text, label and clue, so it
      # ships only once earned: the NPC who says it (ink #grant_fact) claims it through deduction/fact
      # (claim_hearsay_fact!). A save from before that claim existed has the se_intel_ global (the ink sets it) and no
      # earnedFacts entry: it ships when the same claim test passes for an NPC who says it. Without roleSets nothing
      # changes.
      (dealt_hearsay_fact_ids - earned).each do |f|
        social['intelFacts'].delete(f) unless hearsay_recovered?(f)
      end
      # Clues by topic: a listed plain fact an NPC grants by talk ships only once earned, as a hearsay card does, so the
      # browser's #grant_fact claims it (hearsayClaims) instead of flipping its global. Without topicClues: [].
      (topic_talk_withheld_ids - earned).each { |f| social['intelFacts'].delete(f) }
    end

    # The dealt hearsay cards that are also intel facts (roleSets only; [] otherwise). Their ids are public (the ink
    # that says them holds them); their entries are not, until earned.
    def dealt_hearsay_intel_ids
      facts = scenario_data.is_a?(Hash) ? scenario_data.dig('social', 'intelFacts') : nil
      return [] unless facts.is_a?(Hash)

      dealt_hearsay_fact_ids.select { |id| hearsay_entry?(facts[id]) }
    end

    # Whether the NPC `npc_id` may give the dealt hearsay `fact` by talk: the same test as a cell's npc route (the NPC
    # met, its talk not closed), the NPC in the scenario, and its own story holding `#grant_fact:<fact>`. `log:` false
    # for the read-only bootstrap check. Best effort past that: the server cannot tell whether the line was reached.
    def hearsay_claim_ok?(fact, via, npc_id, log: true)
      return false unless dealt_hearsay_intel_ids.include?(fact)

      npc_talk_claim_ok?(fact, via, npc_id, log: log)
    end

    # Clues by topic: the plain facts (no deduction block, no hearsay block, not a dealt card) that the case lists as an
    # opener or a story mark ("she trusts you"). One of these may be earned by talk (claim_topic_talk_fact!) or by a
    # server-run grant_fact. [] without topicClues.
    def topic_talk_fact_ids
      return [] unless scenario_data.is_a?(Hash) && BreakEscape::TopicClues.on?(scenario_data)

      facts = scenario_data.dig('social', 'intelFacts')
      return [] unless facts.is_a?(Hash)

      cells = deduction_cell_ids
      dealt = dealt_hearsay_fact_ids
      BreakEscape::TopicClues.listed_fact_ids(scenario_data).select do |f|
        e = facts[f]
        e.is_a?(Hash) && !e['deduction'].is_a?(Hash) && !e['hearsay'].is_a?(Hash) && !cells.include?(f) && !dealt.include?(f)
      end
    end

    # Whether the NPC `npc_id` may give the listed plain fact `fact` by talk: the same NPC checks as a dealt hearsay
    # claim (npc_talk_claim_ok?).
    def topic_talk_claim_ok?(fact, via, npc_id, log: true)
      topic_talk_fact_ids.include?(fact) && npc_talk_claim_ok?(fact, via, npc_id, log: log)
    end

    # The listed plain facts some NPC's own story grants (#grant_fact:<id>): the bootstrap withholds these until earned,
    # so the browser claims them from the NPC who says them and the server decides.
    def topic_talk_withheld_ids
      ids = topic_talk_fact_ids
      return [] if ids.empty?

      npcs = scenario_npc_records.select { |n| n.is_a?(Hash) }
      ids.select { |f| npcs.any? { |n| npc_says_fact?(n, f) } }
    end

    # The ink VAR the engine sets once an NPC's stances are known (ded_l_*.ink: `VAR hearsay_dealt = false`).
    HEARSAY_DEALT_VAR = 'hearsay_dealt'.freeze

    # The hearsay stances GET /ink sends with `npc`'s story (hearsay deal R1, Session 4 design): nil when no dealt card
    # with a `saysGlobal` sits in that NPC's own story (every other scenario and NPC), :pending while the NPC has not been
    # met (a story fetched for a room shown before it is opened), else { saysGlobal => true for a mark stance }.
    # Computed from the stored deal; only cards whose `#grant_fact` tag is in this NPC's own story, so never another
    # NPC's stance, and never a card's truth or debrief text. A game dealt before cards carried saysGlobal gets nil.
    def hearsay_stances_for(npc)
      return nil unless npc.is_a?(Hash) && npc['id'].is_a?(String)

      cards = dealt_hearsay_cards_with_says_global
      return nil if cards.empty?

      own = cards.select { |id, _| npc_says_fact?(npc, id) }
      return nil if own.empty?
      return :pending unless npc_encountered?(npc['id'])

      own.each_value.to_h { |c| [c['saysGlobal'], c['says'] == 'mark'] }
    end

    # player_state memo of hearsay_stance_var_names (server-written, never sent by or to a sync).
    HEARSAY_STANCE_MEMO_KEY = 'serverHearsayStanceVars'.freeze

    # Every name an engine-set hearsay ink VAR can take in `data` (each roleSets.hearsay card's saysGlobal, and
    # hearsay_dealt). [] when no card carries a saysGlobal.
    def self.hearsay_stance_var_names_in(data)
      rs = data.is_a?(Hash) ? BreakEscape::DeductionDealer.role_sets_hash(data) : nil
      cards = rs && rs['hearsay'].is_a?(Array) ? rs['hearsay'] : []
      names = cards.filter_map { |c| c['saysGlobal'] if c.is_a?(Hash) && c['saysGlobal'].is_a?(String) && !c['saysGlobal'].empty? }
      names.empty? ? [] : (names + [HEARSAY_DEALT_VAR]).uniq
    end

    # Every name an engine-set hearsay ink VAR can take in this game, so a sync never stores one (merge_global_variables!).
    # sync_state and doom_tick load the narrow SYNC_STATE_COLUMNS row without scenario_data, so this reads the
    # player_state memo seeded at creation (seed_hearsay_stance_vars!) and on load (memoise_hearsay_stance_vars!), like
    # serverQuestClosedByGlobals. Without the memo it derives the list only when scenario_data is already loaded; on the
    # narrow row it answers [] and never loads the column. A game with no memo and stance cards can only be one created
    # before the memo existed, by this branch's code (main never had saysGlobal); its first load writes the memo.
    def hearsay_stance_var_names
      names = player_state.is_a?(Hash) ? player_state[HEARSAY_STANCE_MEMO_KEY] : nil
      return names.grep(String) if names.is_a?(Array)
      return [] unless has_attribute?(:scenario_data) && scenario_data.is_a?(Hash)

      EarnedFacts.hearsay_stance_var_names_in(scenario_data)
    end

    # Writes the memo at creation, only for a scenario whose hearsay cards carry a saysGlobal.
    def seed_hearsay_stance_vars!(data)
      found = EarnedFacts.hearsay_stance_var_names_in(data)
      player_state[HEARSAY_STANCE_MEMO_KEY] = found unless found.empty?
    end

    # Writes the memo once for a game stored without it (called from ensure_current_format!), under the row lock.
    def memoise_hearsay_stance_vars!
      return unless has_attribute?(:scenario_data) && scenario_data.is_a?(Hash) && player_state.is_a?(Hash)
      return if player_state[HEARSAY_STANCE_MEMO_KEY].is_a?(Array)
      return if EarnedFacts.hearsay_stance_var_names_in(scenario_data).empty?

      with_lock do
        reload
        seed_hearsay_stance_vars!(scenario_data) unless player_state[HEARSAY_STANCE_MEMO_KEY].is_a?(Array)
        save!
      end
    end

    # The author-note-free, debrief-free copy of one intel fact entry, or nil.
    def public_intel_entry(id)
      facts = scenario_data.is_a?(Hash) ? scenario_data.dig('social', 'intelFacts') : nil
      return nil unless facts.is_a?(Hash) && facts[id].is_a?(Hash)

      entry = facts[id].deep_dup
      BreakEscape::AuthorNotes.strip_notes!(entry, BreakEscape::ScenarioSchema.at('#/definitions/socialIntelFact'))
      BreakEscape::DeductionRoutes.strip_debrief_text!(entry)
      origin = deduction_origin(id) # clue rules 4.3: the first-found record rides on the entry
      entry['origin'] = origin.deep_dup if origin
      entry
    end

    # The author-note-free entries (id => entry) of the given fact ids that the player has earned,
    # for the answer that earns them (an inventory add, a flag submission): the browser reads the
    # entry's label and text from social.intelFacts, which the bootstrap no longer holds for them.
    def earned_fact_entries(ids)
      facts = scenario_data.is_a?(Hash) ? scenario_data.dig('social', 'intelFacts') : nil
      return {} unless facts.is_a?(Hash)

      held = earned_fact_ids
      Array(ids).grep(String).uniq.each_with_object({}) do |id, out|
        next unless held.include?(id) && facts[id].is_a?(Hash)

        out[id] = public_intel_entry(id)
      end
    end

    private

    # The ids of the hearsay cards of a dealt case (roleSets). Empty for every other scenario.
    def dealt_hearsay_fact_ids
      rs = scenario_data.is_a?(Hash) ? BreakEscape::DeductionDealer.role_sets_hash(scenario_data) : nil
      return [] unless rs && rs['hearsay'].is_a?(Array)

      rs['hearsay'].filter_map { |c| c['id'] if c.is_a?(Hash) && c['id'].is_a?(String) }
    end

    # The authored roleSets.hearsay cards (hashes with an id); [] without roleSets.
    def hearsay_role_set_cards
      rs = scenario_data.is_a?(Hash) ? BreakEscape::DeductionDealer.role_sets_hash(scenario_data) : nil
      return [] unless rs && rs['hearsay'].is_a?(Array)

      rs['hearsay'].select { |c| c.is_a?(Hash) && c['id'].is_a?(String) }
    end

    # { card id => rendered card } for the dealt cards that carry a saysGlobal, rendered from the stored deal
    # (roleSets.dealt). {} when the game has no deal or no card names a saysGlobal.
    def dealt_hearsay_cards_with_says_global
      return {} unless hearsay_role_set_cards.any? { |c| c['saysGlobal'].is_a?(String) }

      deal = scenario_data.dig('social', 'deduction', 'roleSets', 'dealt')
      return {} unless deal.is_a?(Hash) && deal['hearsay'].is_a?(Hash)

      BreakEscape::DeductionDealer.render_hearsay(scenario_data, deal).select do |_, c|
        c['saysGlobal'].is_a?(String) && %w[mark clean].include?(c['says'])
      end
    end

    # A hearsay item, not a cell (social-deduction.js hearsayOf): a `hearsay` block and no `deduction` block.
    def hearsay_entry?(entry)
      entry.is_a?(Hash) && entry['hearsay'].is_a?(Hash) && !entry['deduction'].is_a?(Hash)
    end

    # An unearned dealt hearsay whose se_intel_ global is true (set by the ink that says it) and that some NPC in the
    # scenario passes hearsay_claim_ok? for. Reads only.
    def hearsay_recovered?(fact)
      return false unless global_true?("#{FEED_FACT_PREFIX}#{fact}")

      scenario_npc_records.any? { |npc| npc.is_a?(Hash) && hearsay_claim_ok?(fact, 'npc', npc['id'], log: false) }
    end

    # A talk claim by NPC `npc_id` (via 'npc'): the NPC in the scenario, met, its talk not closed, and its own story
    # holding `#grant_fact:<fact>`. Shared by dealt hearsay and a topic case's listed plain facts.
    def npc_talk_claim_ok?(fact, via, npc_id, log: true)
      return false unless via == 'npc' && npc_id.is_a?(String) && !npc_id.empty?

      npc = find_npc_in_scenario(npc_id)
      return false unless npc.is_a?(Hash) && npc_encountered?(npc_id)
      return false if log ? npc_claim_closed?(npc_id) : npc_talk_closed?(npc_id)

      npc_says_fact?(npc, fact)
    end

    # The NPC's story (compiled JSON, else its ink source) holds a `grant_fact:<fact>` tag for this exact id.
    def npc_says_fact?(npc, fact)
      re = /grant_fact:\s*#{Regexp.escape(fact)}(?![A-Za-z0-9_])/
      deduction_story_texts.call(npc).drop(1).any? { |text| text.match?(re) }
    end

    # Every fact id named by any revealsFacts or by a flagRewards grant_fact (or, in a case, grant_facts), anywhere in the
    # scenario (rooms, NPC holdings, stations, containers, start items).
    def award_source_fact_ids
      ids = Set.new
      cased = deduction_case?
      walk = lambda do |node, key|
        case node
        when Hash
          if key == 'flagRewards' # the hash form { "<flag>": { type: grant_fact, ... } }
            node.each_value { |r| flag_reward_fact_ids(r, cased).each { |f| ids << f } }
          end
          node.each { |k, v| walk.call(v, k) }
        when Array
          if key == 'revealsFacts'
            node.each { |f| ids << f if f.is_a?(String) && !f.empty? }
          elsif key == 'flagRewards'
            node.each { |r| flag_reward_fact_ids(r, cased).each { |f| ids << f } }
          end
          node.each { |v| walk.call(v, key) }
        end
      end
      walk.call(scenario_data.except('social'), nil) if scenario_data.is_a?(Hash)
      ids.to_a
    end

    # The fact ids one flagRewards entry awards: a grant_fact's fact, and in a deduction case (EQ13) a
    # grant_facts' facts too (process_flag_rewards earns those only in a case; §4.10 invariant 6).
    def flag_reward_fact_ids(reward, cased)
      return [] unless reward.is_a?(Hash)
      return [reward['fact']] if reward['type'] == 'grant_fact' && reward['fact'].is_a?(String)
      return Array(reward['facts']).grep(String) if cased && reward['type'] == 'grant_facts'

      []
    end

    # The stamp add_inventory_item!(item, fact_source: true) uses. Reads the STORED copy
    # (item['scenarioData'] || item), never a definition looked up by id. Never for a notepad or a
    # decor cup (client-built types). Does not save: add_inventory_item! saves right after.
    def stamp_item_facts!(item)
      return [] unless item.is_a?(Hash)

      data = item['scenarioData'].is_a?(Hash) ? item['scenarioData'] : item
      return [] if BreakEscape::DeclaredGrants::ALWAYS_ALLOWED.include?(data['type'].to_s)
      return [] if BreakEscape::DeclaredGrants::DECOR_CUPS.include?(data['type'].to_s)

      facts = data['revealsFacts']
      return [] unless facts.is_a?(Array)

      stamp_earned_facts!(facts.grep(String))
    end

    def known_intel_fact_ids
      facts = scenario_data.is_a?(Hash) ? scenario_data.dig('social', 'intelFacts') : nil
      facts.is_a?(Hash) ? facts.keys.map(&:to_s) : []
    end

    # The revealsFacts of every startItemsInInventory definition, read from scenario_data.
    def start_item_fact_ids
      items = scenario_data.is_a?(Hash) ? scenario_data['startItemsInInventory'] : nil
      return [] unless items.is_a?(Array)

      items.flat_map do |item|
        next [] unless item.is_a?(Hash)

        data = item['scenarioData'].is_a?(Hash) ? item['scenarioData'] : item
        Array(data['revealsFacts']).grep(String)
      end
    end

    # Whether the player has read a feed post's fact: the server served the post AND the player either
    # tapped it (grantFact set `se_intel_<fact>`) or had it on screen for a moment (the OSINT browser's
    # read tracker set `se_feed_read_<fact>`). Both globals are synced at once and kept across a reload.
    # A serve alone (the NPC's own phone use) never counts, and a global with no serve behind it never
    # counts either. Reads only; adds no state. The cracker, the lure judge and quest steps share this.
    def feed_fact_read?(fact)
      fact = fact.to_s.delete_prefix(FEED_FACT_PREFIX)
      return false if fact.empty?

      served_feed_fact_ids.include?(fact) && feed_fact_seen?(fact)
    end

    # A read recorded before the serve counts once the post is really served, by design: the same trust as
    # se_intel_. The guard covers only facts that were never served (served_feed_fact_ids).
    def feed_fact_seen?(fact)
      global_true?("#{FEED_FACT_PREFIX}#{fact}") || global_true?("#{FEED_READ_PREFIX}#{fact}")
    end

    # The fact of each feed post the server has served, one leading "se_intel_" removed.
    def served_feed_fact_ids
      store = player_state['feedRevealed']
      return [] unless store.is_a?(Hash)

      store.flat_map do |npc_id, entry|
        npc = AccessWork.room_npc(scenario_data, npc_id)
        next [] unless npc && entry.is_a?(Hash)

        shown = AccessWork.feed_shown_ids(npc, entry)
        AccessWork.feed_posts(npc).filter_map do |post|
          fact = post['fact']
          next unless shown.include?(post['id']) && fact.is_a?(String) && !fact.empty?

          fact.delete_prefix(FEED_FACT_PREFIX)
        end
      end
    end
  end
end
