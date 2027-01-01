require 'digest'

module BreakEscape
  # Choosing a role (EH1, ROLES_PLAN.md "How it would be built"). A scenario may list
  # `playerRoles`: each has an id, a name, one plain line, the items it brings and optional
  # starting settings (`startGlobals`). The player picks one once per game, before play starts.
  # A scenario without the list behaves exactly as before: nothing here runs for it.
  #
  # (The plan called the list `roles`; that top-level key already holds the NPC work roles of
  # the access model, so the player's list is `playerRoles`.)
  #
  # The browser sends only a role id. Under the game lock the server refuses the pick when the
  # copy has no roles, the id is not among them, a role is already set, or the game has progress.
  # Otherwise it adds the role's items to the game's own copy of the start items, sets the role's
  # starting settings and `player_role` as declared defaults in that copy, rebuilds the inventory
  # and records the role in player_state. Because the copy changed, a Restart rebuilds the same
  # kit; a New session makes a new copy from the template and asks again.
  #
  # player_state keys (only for a scenario with playerRoles):
  #   playerRole         the chosen role id. Server-written only; kept by a Restart, asked again for a new case.
  #   roleBaseline       a digest of the globals and inventory as the game was created (or
  #                      restarted), so the pick can tell a changed setting or a picked-up item.
  #   serverRoleGlobals  'player_role' and every name a role's startGlobals sets: memo for the
  #                      sync's read-only list (sync_state's narrow load has no scenario_data).
  module PlayerRoles
    extend ActiveSupport::Concern

    ROLE_STATE_KEY = 'playerRole'.freeze
    ROLE_BASELINE_KEY = 'roleBaseline'.freeze
    ROLE_GLOBALS_MEMO_KEY = 'serverRoleGlobals'.freeze
    # The global the ink reads to know the role. Server-owned: a sync cannot write it.
    ROLE_GLOBAL = 'player_role'.freeze
    ROLE_ID_MAX = 40
    # player_state sections a sync or a game action writes. They are part of the baseline, so a
    # change to any of them since creation counts as progress.
    ROLE_PROGRESS_KEYS = %w[notes triggeredEvents scenarioBriefShown room_states npc_given_items health
                            biometricSamples phoneState mailState npcInkVariables npcStoryStates
                            timedMessages npcVisibility npcHostility commandBoardLog wifiCardsSeen].freeze

    # The roles in this game's own copy of the mission: entries that are objects with a
    # String id. Empty for a mission without the list, or a game made before it.
    def player_roles
      list = scenario_data.is_a?(Hash) ? scenario_data['playerRoles'] : nil
      return [] unless list.is_a?(Array)

      list.select { |r| r.is_a?(Hash) && r['id'].is_a?(String) && !r['id'].empty? }
    end

    def player_roles?
      player_roles.any?
    end

    # The chosen role id, or nil.
    def player_role_id
      id = player_state.is_a?(Hash) ? player_state[ROLE_STATE_KEY] : nil
      id.is_a?(String) && !id.empty? ? id : nil
    end

    def player_role
      id = player_role_id
      id && player_roles.find { |r| r['id'] == id }
    end

    # games#show sends the player to the role page only when a pick would be taken: a game with
    # roles, none chosen yet and no progress. A game with progress and no role plays on with the
    # shared kit (a role only adds), so the page can never loop on a refusal.
    def role_choice_needed?
      player_roles? && player_role_id.nil? && !role_progress?
    end

    # Any sign the game has started: a finished task or aim, an unlocked object, a person met,
    # a room open beyond the start room, a move out of it, a submitted flag, or a changed setting,
    # inventory or synced section (ROLE_PROGRESS_KEYS) since creation. A game with no baseline (made before this code) counts as
    # started, so it is never changed under the player.
    def role_progress?
      return true if tasks_completed.to_i.positive? || objectives_completed.to_i.positive?

      state = player_state.is_a?(Hash) ? player_state : {}
      start = scenario_data.is_a?(Hash) ? scenario_data['startRoom'] : nil
      return true if Array(state['unlockedObjects']).any? || Array(state['encounteredNPCs']).any?
      return true if (Array(state['unlockedRooms']) - [start]).any?
      return true if state['currentRoom'].present? && state['currentRoom'] != start
      return true if Array(state['submitted_flags']).any?

      # An empty skeleton ({ 'aims' => {}, 'tasks' => {} }) is not progress.
      objectives = state['objectivesState']
      return true if objectives.is_a?(Hash) && objectives.values.any?(&:present?)

      baseline = state[ROLE_BASELINE_KEY]
      !baseline.is_a?(String) || baseline != role_baseline_digest
    end

    # Pick a role. Returns { status:, body: } for the controller. The caller holds the game lock.
    def choose_player_role!(role_id)
      roles = player_roles
      return role_refusal(:no_roles, 'This mission has no roles to choose from.', :unprocessable_entity) if roles.empty?
      unless role_id.is_a?(String) && !role_id.empty? && role_id.length <= ROLE_ID_MAX
        return role_refusal(:bad_role, 'That is not one of the roles.', :unprocessable_entity)
      end

      role = roles.find { |r| r['id'] == role_id }
      return role_refusal(:bad_role, 'That is not one of the roles.', :unprocessable_entity) unless role
      return role_refusal(:already_chosen, 'A role is already set for this game.', :conflict) if player_role_id
      if role_progress?
        return role_refusal(:started, 'This game has already started, so its kit stays as it is.', :conflict)
      end

      apply_player_role!(role)
      save!
      { status: :ok, body: { success: true, role: role_public_view(role) } }
    end

    # What the browser may see of a role: its id, name, line, icon and the kit's names and art.
    # Nothing a role carries beyond that (an item's other fields) is sent. 'assistantLine' is there
    # only where the mission's assistant works on people too.
    def role_public_view(role)
      view = {
        'id' => role['id'],
        'name' => role['name'].to_s,
        'summary' => role['summary'].to_s,
        'icon' => role_art_name(role['icon']),
        'items' => Array(role['items']).grep(Hash).map { |i| { 'name' => i['name'].to_s, 'art' => role_item_art(i) } }
      }
      line = assistant_uses_line(role)
      line ? view.merge('assistantLine' => line) : view
    end

    # What the game page may see of the player's own role, for the assistant only: its id, what the
    # assistant works on and the tokens it starts with. nil before a pick, and unless
    # networkView.assistant.people is true, so every other mission's page is as it was.
    def player_role_assistant_view
      role = player_role
      view = scenario_data['networkView'] if role
      assistant = view.is_a?(Hash) ? view['assistant'] : nil
      return unless assistant.is_a?(Hash) && assistant['people'] == true

      uses = role['assistantUses'].is_a?(Array) ? ASSISTANT_USES & role['assistantUses'] : []
      global = assistant['tokensGlobal']
      start = role['startGlobals'].is_a?(Hash) && global.is_a?(String) ? role['startGlobals'][global] : nil
      out = { 'id' => role['id'] }
      out['assistantUses'] = uses if uses.any?
      out['startGlobals'] = { global => start } if start.is_a?(Numeric)
      out
    end

    ASSISTANT_USES = %w[machines people].freeze
    TECHNIQUE_GROUPS = %w[hacking social].freeze

    # EH start screens: the role card's starting techniques (shared start cards and this role's),
    # each { id, name, group, sentence, picture, art, extra, only }, and per group whether the role
    # adds one beyond the shared kit (the card's "++"). Only names, sentences and art of STARTING
    # cards: the registry's summary and worksOn never reach the page. A technique with no group is
    # placed by its class (talk is social). extra: this role adds it to the shared kit; only: no
    # other role or the shared kit has it.
    def role_technique_view(role)
      registry = NetworkModel.techniques(scenario_data)
      cards = ->(items) { Array(items).grep(Hash).select { |i| i['type'] == 'technique_card' && i['technique_card'].is_a?(String) } }
      role_item_ids = player_roles.flat_map { |r| Array(r['items']).grep(Hash).map { |i| i['id'] } }.compact
      # After a pick the role's items sit in the copy's start items too: they are not shared.
      shared = cards.call(Array(scenario_data['startItemsInInventory']).grep(Hash).reject { |i| role_item_ids.include?(i['id']) })
      mine = cards.call(role['items'])
      others = player_roles.reject { |r| r['id'] == role['id'] }.flat_map { |r| cards.call(r['items']) }.map { |i| i['technique_card'] }
      shared_ids = shared.map { |i| i['technique_card'] }
      seen = {}
      list = (shared + mine).filter_map do |card|
        id = card['technique_card']
        entry = registry[id]
        next if seen[id] || !entry.is_a?(Hash)

        seen[id] = true
        extra = !shared_ids.include?(id)
        {
          'id' => id, 'name' => entry['name'].to_s, 'group' => technique_group(entry),
          'sentence' => entry['sentence'].is_a?(String) ? entry['sentence'] : '',
          'picture' => role_art_name(entry['picture']), 'art' => role_item_art(card),
          'extra' => extra, 'only' => extra && !others.include?(id)
        }
      end
      boost = TECHNIQUE_GROUPS.index_with { |g| list.any? { |t| t['group'] == g && t['extra'] } }
      { 'techniques' => list, 'boost' => boost }
    end

    # The sync's read-only list: player_role and the roles' starting settings for a game whose
    # copy has roles, else [].
    def server_role_global_names
      names = player_state.is_a?(Hash) ? player_state[ROLE_GLOBALS_MEMO_KEY] : nil
      names.is_a?(Array) ? names.grep(String) : []
    end

    private

    def assistant_tokens_global
      view = scenario_data['networkView']
      assistant = view.is_a?(Hash) ? view['assistant'] : nil
      assistant.is_a?(Hash) ? assistant['tokensGlobal'] : nil
    end

    # The role card's line about the assistant's tokens, worded as usesLine in mythos.js, with the
    # same starting count (roleTokens there). nil unless networkView.assistant.people is true.
    def assistant_uses_line(role)
      view = scenario_data['networkView']
      assistant = view.is_a?(Hash) ? view['assistant'] : nil
      return unless assistant.is_a?(Hash) && assistant['people'] == true

      name = assistant['name']
      name = name.is_a?(String) && !name.strip.empty? ? name.strip[0, 40] : 'Mythos'
      "#{assistant_start_text(role, assistant)} #{name} tokens, #{assistant_uses_words(role)}."
    end

    def assistant_start_text(role, assistant)
      global = assistant['tokensGlobal']
      set = nil
      if global.is_a?(String) && !global.empty?
        set = role['startGlobals'][global] if role['startGlobals'].is_a?(Hash)
        set = scenario_data['globalVariables'][global] if set.nil? && scenario_data['globalVariables'].is_a?(Hash)
      end
      own = assistant['tokens']
      set = (own.is_a?(Numeric) && own >= 0 ? own : 3200) unless set.is_a?(Numeric) && set.finite? && set >= 0
      set.floor.to_s.reverse.scan(/\d{1,3}/).join(',').reverse
    end

    def assistant_uses_words(role)
      uses = role['assistantUses'].is_a?(Array) ? ASSISTANT_USES & role['assistantUses'] : []
      case uses
      when ['machines'] then 'for hacking machines only'
      when ['people'] then 'for social engineering only'
      else 'for machines or people'
      end
    end

    def technique_group(entry)
      return entry['group'] if TECHNIQUE_GROUPS.include?(entry['group'])

      entry['worksOn'].is_a?(Hash) && entry['worksOn']['class'] == 'talk' ? 'social' : 'hacking'
    end

    def role_refusal(reason, message, status)
      { status: status, body: { success: false, reason: reason.to_s, error: message } }
    end

    def role_item_art(item)
      # A technique card with no picture of its own shows its technique's (EH start screens)
      technique = item['technique_card'] && scenario_data['techniques'].is_a?(Hash) && scenario_data['techniques'][item['technique_card']]
      role_art_name(item['sprite'] || item['texture'] || (technique.is_a?(Hash) && technique['picture']) || item['type'])
    end

    # An object art name (assets/objects/<name>.png) safe to put in a path, or nil.
    def role_art_name(name)
      name.is_a?(String) && name.match?(/\A[A-Za-z0-9_\-]{1,80}\z/) ? name : nil
    end

    def apply_player_role!(role)
      data = scenario_data.deep_dup
      items = Array(role['items']).grep(Hash).map(&:deep_dup)
      data['startItemsInInventory'] = Array(data['startItemsInInventory']) + items
      globals = data['globalVariables'].is_a?(Hash) ? data['globalVariables'] : {}
      globals = globals.merge(role_start_globals(role, globals))
      globals[ROLE_GLOBAL] = role['id']
      data['globalVariables'] = globals
      self.scenario_data = data

      player_state[ROLE_STATE_KEY] = role['id']
      player_state['inventory'] = []
      fill_start_inventory!
      apply_player_role_globals!
      player_state.delete(ROLE_BASELINE_KEY)
    end

    # A role's starting settings: only names the mission declares, with a true/false, number
    # or short text value. Anything else in the list is ignored.
    def role_start_globals(role, declared)
      start = role['startGlobals']
      return {} unless start.is_a?(Hash)

      start.each_with_object({}) do |(name, value), out|
        next unless name.is_a?(String) && name != ROLE_GLOBAL && declared.key?(name)
        next unless [true, false].include?(value) || value.is_a?(Numeric) || (value.is_a?(String) && value.length <= 200)

        out[name] = value
      end
    end

    # The role's settings in player_state too, for server readers that look only there. Only a
    # name with no stored value is written, so a Restart re-seeds them and nothing is overwritten.
    def apply_player_role_globals!
      role = player_role
      return unless role

      globals = (player_state['globalVariables'] ||= {})
      declared = scenario_data['globalVariables'].is_a?(Hash) ? scenario_data['globalVariables'] : {}
      role_start_globals(role, declared).each { |name, value| globals[name] = value unless globals.key?(name) }
      globals[ROLE_GLOBAL] = role['id']
    end

    # player_role and every declared name any role's startGlobals sets: all the roles', so one
    # role's player cannot write another's setting. Mirrored in scripts/server_owned_globals.rb.
    # Except the hacking assistant's token count: a role sets where it starts, then the game
    # spends it, so the sync must be able to save it (a reload would otherwise refill it).
    def role_owned_global_names
      declared = scenario_data['globalVariables'].is_a?(Hash) ? scenario_data['globalVariables'] : {}
      names = player_roles.flat_map { |r| r['startGlobals'].is_a?(Hash) ? r['startGlobals'].keys : [] }
      [ROLE_GLOBAL] | (names.select { |n| declared.key?(n) } - [assistant_tokens_global])
    end

    # Called at the end of initialize_player_state: seed the memo and either the role's globals
    # (a Restart of a game with a role) or the baseline (a game still waiting for its pick).
    def seed_player_role_state!
      # A start-screens mission without roles still needs the baseline: the difficulty is taken
      # only before progress (StartScreens#start_screens_open?).
      return unless player_roles? || start_screens?

      player_state[ROLE_GLOBALS_MEMO_KEY] = role_owned_global_names if player_roles?
      if player_role_id
        apply_player_role_globals!
      else
        player_state[ROLE_BASELINE_KEY] = role_baseline_digest
      end
    end

    def role_baseline_digest
      state = player_state.is_a?(Hash) ? player_state : {}
      Digest::SHA256.hexdigest(JSON.generate(role_canonical('g' => state['globalVariables'] || {},
                                                            'i' => state['inventory'] || [],
                                                            's' => state.slice(*ROLE_PROGRESS_KEYS))))
    end

    # Sorted keys at every depth: jsonb does not keep key order.
    def role_canonical(value)
      case value
      when Hash then value.map { |k, v| [k.to_s, role_canonical(v)] }.sort_by(&:first)
      when Array then value.map { |v| role_canonical(v) }
      else value
      end
    end
  end
end
