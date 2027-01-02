# frozen_string_literal: true

# Influence, favours and quests (CONTRACT §7 and §11). Everything here is opt-in: a mission gets these checks only
# when social.deduction.topicClues.influence exists. The one exception is the shape of deduction.favours, where
# `kind` tells the two meanings of an entry apart (§11.5), so a wrong mix is reported with or without influence.
#
# Called from ValidateSocial::Deduction.check with its Data object.
module ValidateSocial
  module Influence
    D = ValidateSocial::Deduction

    KEYS = %w[start startByRole cost find favour falseAccusation con events].freeze
    # event kind => the sign `by` must have
    EVENT_KINDS = { 'moment' => 1, 'lapse' => -1, 'caught' => -1, 'con' => 1, 'rapport' => 1 }.freeze
    # §12: kinds the player chooses. The ink choice is gated on a server-written global: kind => its prefix
    OFFERED_KINDS = { 'con' => 'con', 'rapport' => 'rap' }.freeze
    WHEN_KEYS = %w[talk fact global].freeze
    CON_ARTIST = 'con_artist'
    STEP_KINDS = %w[signed_in helpdesk_reset capture cracked unlocked held log_read feed_fact talked cell global].freeze
    # Things a favour never carries: a favour makes nobody angry, moves no tide and confirms no clue
    FAVOUR_FORBIDDEN_KEYS = %w[onReveal onBackfire clue unlockFact].freeze
    FAVOUR_FORBIDDEN_ACTIONS = %w[doom_add grant_fact grant_facts].freeze
    TAG_RE = /#\s*(moment|favour_ask|favour|quest_ask)(?![\w-])(?:\s*:\s*([\w-]+))?/

    def self.on?(json)
      tc = json.is_a?(Hash) ? json.dig('social', 'deduction') : nil
      tc = tc['topicClues'] if tc.is_a?(Hash)
      tc.is_a?(Hash) && tc.key?('influence')
    end

    # The names the server writes for influence: inf_<suspect>, and fav_<suspect>_* for each favour
    def self.server_globals(json)
      return [] unless on?(json)

      ded = json['social']['deduction']
      favours = ded['favours'].is_a?(Hash) ? ded['favours'] : {}
      Array(ded['suspects']).grep(String).flat_map { |s| ["inf_#{s}", "con_#{s}", "rap_#{s}"] } +
        favours.select { |_, f| f.is_a?(Hash) && f['kind'] == 'favour' }.keys.flat_map do |s|
          %w[taken wants ready done].map { |k| "fav_#{s}_#{k}" }
        end
    end

    def self.check(d)
      on = on?(d.json)
      issues = favour_shapes(d, on)
      return issues unless on

      inf = d.ded['topicClues']['influence']
      unless inf.is_a?(Hash)
        return issues << D.err('INF1: topicClues.influence is an object ({"start": 1, "cost": {...}, "events": {...}})')
      end

      issues.concat(block(d, inf))
      issues.concat(con_artist(d, inf))
      issues.concat(events(d, inf))
      issues.concat(offers(d, inf))
      issues.concat(quests(d))
      issues.concat(favours(d))
      issues.concat(favour_routes(d))
      issues.concat(tasks(d))
      issues.concat(ink_tags(d, inf))
      issues.concat(left_overs(d, inf))
    end

    # §11.5: an entry with `kind` is a small request; without it, today's evidence-case errand
    def self.favour_shapes(d, on)
      entries = d.hash_at('favours').reject { |k, _| k.start_with?('_') }
      kinded, plain = entries.partition { |_, v| v.is_a?(Hash) && v.key?('kind') }
      return [] if kinded.empty? && !on

      issues = []
      if kinded.any? && plain.any?
        issues << D.err("INF2: deduction.favours mixes entries with \"kind\" (#{kinded.map(&:first).join(', ')}) and " \
                        "without (#{plain.map(&:first).join(', ')}); one case uses one shape")
      end
      if !on && kinded.any?
        issues << D.err("INF2: favours '#{kinded.map(&:first).join("', '")}' have \"kind\" but there is no " \
                        'topicClues.influence block; add it, or drop "kind"')
      elsif on && plain.any?
        issues << D.err("INF2: favours '#{plain.map(&:first).join("', '")}' have no \"kind\"; with " \
                        'topicClues.influence every favours entry is "kind": "favour"')
      end
      issues
    end

    def self.block(d, inf)
      issues = []
      unknown = inf.keys.reject { |k| k.start_with?('_') } - KEYS
      issues << D.err("INF1: topicClues.influence has unknown keys: #{unknown.join(', ')}") unless unknown.empty?
      %w[start find favour falseAccusation].each do |k|
        issues << D.err("INF1: influence.#{k} is a whole number") if inf.key?(k) && !inf[k].is_a?(Integer)
      end
      %w[start find favour].each do |k|
        issues << D.err("INF1: influence.#{k} is 0 or more") if inf[k].is_a?(Integer) && inf[k].negative?
      end
      if inf['falseAccusation'].is_a?(Integer) && inf['falseAccusation'].positive?
        issues << D.err('INF1: influence.falseAccusation is 0 or less; a wrong accusation costs influence')
      end
      issues.concat(costs(inf['cost'])) if inf.key?('cost')
      issues.concat(start_by_role(d, inf['startByRole'])) if inf.key?('startByRole')
      issues.concat(con_block(d, inf['con'])) if inf.key?('con')
      issues
    end

    def self.costs(cost)
      ok = cost.is_a?(Hash) && (cost.keys - %w[other self]).all? { |k| k.start_with?('_') } &&
           cost.slice('other', 'self').values.all? { |v| v.is_a?(Integer) && !v.negative? }
      ok ? [] : [D.err('INF1: influence.cost is {"other": n, "self": n}, each a whole number of 0 or more')]
    end

    def self.start_by_role(d, by_role)
      unless by_role.is_a?(Hash) && by_role.reject { |k, _| k.start_with?('_') }.values.all?(Integer)
        return [D.err('INF1: influence.startByRole is an object of role id => whole number')]
      end

      unknown = by_role.keys.reject { |k| k.start_with?('_') } - role_ids(d)
      return [] if unknown.empty?

      [D.err("INF1: influence.startByRole names '#{unknown.join("', '")}', not a role in playerRoles")]
    end

    def self.role_ids(d)
      Array(d.json['playerRoles']).filter_map { |r| r.is_a?(Hash) ? r['id'] : r }
    end

    # §12: {"roles": [who is offered the con from the start], "level": the influence that opens it to anyone}
    def self.con_block(d, con)
      unless con.is_a?(Hash) && (con.keys - %w[roles level]).all? { |k| k.start_with?('_') }
        return [D.err('INF1: influence.con is {"roles": ["role id"], "level": 2}')]
      end

      issues = []
      if con.key?('level') && !(con['level'].is_a?(Integer) && con['level'] >= 1)
        issues << D.err('INF1: influence.con.level is a whole number of 1 or more')
      end
      roles = con.fetch('roles', [])
      return issues << D.err('INF1: influence.con.roles is a list of role ids') unless roles.is_a?(Array)

      unknown = roles - role_ids(d)
      issues << D.err("INF1: influence.con.roles names '#{unknown.join("', '")}', not a role in playerRoles") if unknown.any?
      issues
    end

    # §12: con and rapport events, their posts, and the ink choice behind each talk one
    def self.offers(d, inf)
      events = inf['events'].is_a?(Hash) ? inf['events'] : {}
      texts = D.ink_texts(d).join("\n").lines.grep_v(%r{\A\s*(VAR\s|//)}).join
      d.suspects.flat_map do |s|
        offered = Array(events[s]).grep(Hash).select { |e| OFFERED_KINDS.key?(e['kind']) }
        if offered.empty?
          next [D.warn_("INF9: suspect '#{s}' has neither a \"con\" nor a \"rapport\" event")]
        end

        offered.flat_map { |e| offer(d, s, e, texts) }
      end
    end

    def self.offer(d, suspect, entry, texts)
      at = "INF9: #{entry['kind']} event '#{entry['id']}'"
      cond = entry['when'].is_a?(Hash) ? entry['when'] : {}
      issues = []
      if cond.key?('fact')
        issues << D.err("#{at} waits for a fact; a #{entry['kind']} is {\"talk\": true} or {\"global\": \"name\"}")
      end
      issues.concat(posts(d, suspect, at, entry['posts'])) if entry['kind'] == 'rapport'
      return issues unless cond['talk'] == true

      unless texts.match?(/#\s*moment\s*:\s*#{Regexp.escape(entry['id'].to_s)}(?![\w-])/)
        issues << D.warn_("#{at}: no ink sends #moment:#{entry['id']}, so it can never happen")
      end
      flag = "#{OFFERED_KINDS[entry['kind']]}_#{suspect}"
      # tags are left out: #moment:con_ann names the event, it does not gate on the variable
      unless texts.gsub(/#[ \t]*[\w-]+(:[\w-]+)?/, '').match?(/(?<![\w-])#{Regexp.escape(flag)}(?![\w-])/)
        issues << D.warn_("#{at}: no ink reads #{flag}; gate the choice on it, or it shows when it is not on offer")
      end
      issues
    end

    # Rapport opens once the player has read one of these: facts of posts on the person's own feed or profile page
    def self.posts(d, suspect, where, posts)
      unless posts.is_a?(Array) && !posts.empty?
        return [D.err("#{where} needs \"posts\": the fact ids of posts on #{suspect}'s feed or profile page")]
      end

      own = d.npcs.select { |n| n['id'] == suspect }
             .flat_map { |n| BreakEscape::AccessWork.feed_posts(n) }
             .filter_map { |p| p['fact'].to_s.delete_prefix('se_intel_') if p['fact'] }
      own += profile_facts(d.json, suspect)
      issues = posts.reject { |f| own.include?(f.to_s.delete_prefix('se_intel_')) }.map do |f|
        D.err("#{where}: '#{f}' is not the \"fact\" of a post on #{suspect}'s own feed or profile page")
      end
      issues + shared_posts(d, suspect, where, posts)
    end

    # The facts on profile pages that are the suspect's, by the server's owner rule (topic_case_pack_owners), from
    # posts the browser lets the player tap (osint-model.js visiblePages and NOT_SELECTABLE)
    UNTAPPABLE_KINDS = %w[h heading link image list].freeze

    def self.profile_facts(json, suspect)
      sites = Array(json.dig('social', 'osint', 'sites')).grep(Hash).select { |s| s['type'] == 'social' }
      profiles = sites.flat_map { |s| Array(s['profiles']).grep(Hash) }.select { |pr| pr['person'].is_a?(String) }
      profiles.flat_map do |pr|
        (Array(pr['blocks']) + Array(pr['posts'])).grep(Hash).filter_map do |b|
          next unless b['id'] && !UNTAPPABLE_KINDS.include?(b['kind'])

          who = b['author'].to_s.empty? ? pr['person'] : b['author']
          b['fact'].to_s.delete_prefix('se_intel_') if who == suspect && b['fact']
        end
      end
    end

    # §12: the Con Artist's advantage. Only for a mission whose playerRoles has that role.
    def self.con_artist(d, inf)
      return [] unless role_ids(d).include?(CON_ARTIST)

      issues = []
      unless inf['startByRole'].is_a?(Hash) && inf['startByRole'].key?(CON_ARTIST)
        issues << D.warn_("INF10: playerRoles has '#{CON_ARTIST}' but influence.startByRole has no '#{CON_ARTIST}' entry, " \
                          'so the Con Artist starts no better off than anyone else')
      end
      unless inf['con'].is_a?(Hash) && Array(inf['con']['roles']).include?(CON_ARTIST)
        issues << D.warn_("INF10: playerRoles has '#{CON_ARTIST}' but influence.con.roles does not list it, " \
                          'so the Con Artist has no con on offer from the start')
      end
      issues
    end

    # A live feed is matched by fact id, whoever's it is (the server checks the owner of a profile post itself)
    def self.shared_posts(d, suspect, where, posts)
      others = d.npcs.reject { |n| n['id'] == suspect }
      posts.flat_map do |f|
        id = f.to_s.delete_prefix('se_intel_')
        who = others.select do |n|
          BreakEscape::AccessWork.feed_posts(n).any? { |p| p['fact'].to_s.delete_prefix('se_intel_') == id }
        end
        who.map { |n| n['id'] }.uniq.map do |npc|
          D.err("#{where}: '#{f}' is also posted by '#{npc}'; rapport would open from their post")
        end
      end
    end

    def self.events(d, inf)
      events = inf['events'] || {}
      return [D.err('INF3: influence.events is an object of suspect => list of events')] unless events.is_a?(Hash)

      issues = []
      seen = Set.new
      events.each do |s, list|
        next if s.start_with?('_')

        issues << D.err("INF3: influence.events names '#{s}', which is not a suspect") unless d.suspects.include?(s)
        next issues << D.err("INF3: influence.events '#{s}' is a list") unless list.is_a?(Array)

        list.each { |e| issues.concat(event(d, s, e, seen)) }
      end
      d.suspects.each do |s|
        next if Array(events[s]).any? { |e| e.is_a?(Hash) && e['kind'] == 'moment' }

        issues << D.warn_("INF3: suspect '#{s}' has no \"moment\" event; nothing said or done wins them over")
      end
      issues
    end

    def self.event(d, suspect, entry, seen)
      return [D.err("INF3: influence.events '#{suspect}' entries are objects")] unless entry.is_a?(Hash)

      id = entry['id']
      return [D.err("INF3: an event of '#{suspect}' has no \"id\"")] unless D.text?(id)

      at = "INF3: event '#{id}'"
      issues = []
      issues << D.err("#{at} is listed twice; event ids are unique across suspects") unless seen.add?(id)
      sign = EVENT_KINDS[entry['kind']]
      issues << D.err("#{at} has kind '#{entry['kind']}'; use #{EVENT_KINDS.keys.join(', ')}") unless sign
      by = entry['by']
      if !by.is_a?(Integer) || by.zero? || (sign && (by <=> 0) != sign)
        want = { 1 => 'above 0', -1 => 'below 0' }.fetch(sign, 'other than 0')
        issues << D.err("#{at} needs \"by\" as a whole number #{want}")
      end
      issues.concat(event_when(d, at, entry['when']))
    end

    def self.event_when(d, at, cond)
      keys = cond.is_a?(Hash) ? cond.keys.reject { |k| k.start_with?('_') } : []
      unless keys.size == 1 && WHEN_KEYS.include?(keys.first)
        return [D.err("#{at} needs one \"when\": {\"talk\": true}, {\"fact\": \"id\"} or {\"global\": \"name\"}")]
      end

      value = cond[keys.first]
      case keys.first
      when 'talk' then value == true ? [] : [D.err("#{at}: \"talk\" is true")]
      when 'fact' then event_fact(d, at, value)
      else
        game_var?(d, value) ? [] : [D.err("#{at} waits for '#{value}', which is not declared in globalVariables")]
      end
    end

    # §13.4: the event fires only for a fact the server holds
    def self.event_fact(d, where, id)
      return [D.err("#{where} waits for fact '#{id}', which is not an intel fact")] unless d.intel_facts.key?(id)
      return [] if fact_earnable?(d, id)

      [D.err("#{where} waits for fact '#{id}', which the player can never earn: the server counts NPC ink or an action's " \
             'grant_fact only for an opener or story mark. Use {"talk": true} and #moment, a "global", or give the fact ' \
             "with a flag reward, an item's revealsFacts or a feed post")]
    end

    # Cells and hearsay have their own routes. A plain fact is listed (an opener or story mark) or needs a source the
    # server counts for any fact.
    def self.fact_earnable?(d, id)
      return true unless ValidateSocial::TopicClues.plain_listed?(d.intel_facts[id], d.cells.key?(id))

      listed = BreakEscape::TopicClues.listed_fact_ids(d.json).include?(id)
      return true if ValidateSocial::TopicClues.server_grants?(d, id, listed: listed)

      marks = d.ded.dig('topicClues', 'storyMarks')
      marks.is_a?(Hash) && marks.any? { |s, f| f == id && ValidateSocial::TopicClues.case_pack_of?(d.json, id, s) }
    end

    def self.game_var?(d, name)
      d.declared?(name) || D.server_written_globals(d).include?(name)
    end

    # ---- Quests: one per suspect, both endings, one or two steps, no keepsake ---------------------------------
    # §13.2: an entry with no "kind" for somebody who is not a suspect stays under the older rules
    def self.quest_entries(d)
      d.hash_at('quests').reject { |k, v| k.start_with?('_') || (!d.suspects.include?(k) && v.is_a?(Hash) && !v.key?('kind')) }
    end

    def self.quests(d)
      quests = quest_entries(d)
      issues = (d.suspects - quests.keys).map do |s|
        D.err("INF4: suspect '#{s}' has no quest; with influence every suspect has exactly one")
      end
      quests.each do |s, q|
        at = "INF4: quests '#{s}'"
        next issues << D.err("#{at} is an object") unless q.is_a?(Hash)

        unless d.suspects.include?(s)
          next issues << D.err("#{at} is not a suspect; only suspects have influence quests. Drop \"kind\" and tag its " \
                               'task "kind": "favour" with no "suspect"')
        end

        issues << D.err("#{at} needs \"kind\": \"quest\"") unless q['kind'] == 'quest'
        issues << D.err("#{at} has \"relic\"; a keepsake is a favour, never a quest") if q['relic']
        issues.concat(steps(d, at, q['steps']))
        issues.concat(honour_system(d, at, q['steps']))
        issues.concat(endings(at, s, q))
      end
      issues
    end

    def self.steps(d, where, steps)
      return [D.err("#{where} needs one or two \"steps\"")] unless steps.is_a?(Array) && (1..2).cover?(steps.size)

      # The server reads "or" only when it is one object; a list there would be silently ignored
      lists = steps.grep(Hash).reject { |st| st['or'].nil? || st['or'].is_a?(Hash) }.map do
        D.err("#{where}: a step's \"or\" is one object with a \"kind\"; the server ignores anything else")
      end
      ways = steps.flat_map { |st| st.is_a?(Hash) ? [st, *[st['or']].grep(Hash)] : [st] }
      lists + ways.flat_map do |st|
        next [D.err("#{where}: each step is an object with a \"kind\"")] unless st.is_a?(Hash)
        next [D.err("#{where}: step kind '#{st['kind']}' is unknown")] unless STEP_KINDS.include?(st['kind'])
        next [] unless st['kind'] == 'global'
        next [] if D.text?(st['id']) && game_var?(d, st['id'])

        [D.err("#{where}: a \"global\" step names a variable in globalVariables as its \"id\" (got '#{st['id']}')")]
      end
    end

    # A "global" or "talked" step reads a variable the browser reports, unless the server writes it
    def self.honour_system(d, where, steps)
      return [] unless steps.is_a?(Array) && !steps.empty?

      written = D.server_written_globals(d)
      trusted = steps.all? do |st|
        st.is_a?(Hash) && [st, st['or']].any? do |way|
          way.is_a?(Hash) && %w[global talked].include?(way['kind']) && !written.include?(way['id'])
        end
      end
      return [] unless trusted

      [D.warn_("#{where}: every step can be ticked by a variable that only the browser sets, so the server takes the " \
               'player\'s word for the whole quest and hands over its clues. Make at least one step something the server ' \
               'checks itself: something found or held, a flag, or a break-in')]
    end

    def self.endings(where, suspect, quest)
      issues = []
      villain = D.flat_actions(Array(quest['onReveal']))
      unless villain.any? { |a| a['type'] == 'quest_reveal' && a['npc'] == suspect }
        issues << D.err("#{where} has no ending for a guilty #{suspect}: onReveal needs " \
                        "{\"type\": \"quest_reveal\", \"npc\": \"#{suspect}\"}")
      end
      # The server hands over the suspect's clues with every hand-in, so the list needs nothing but the quest's own gift
      unless quest['reward'].is_a?(Array)
        issues << D.err("#{where} has no thank-you ending: give it a \"reward\" list (its own gift, or [])")
      end
      issues
    end

    # ---- Favours: small, no villain ending, a way to finish, no shared gift ------------------------------------
    def self.favour_entries(d)
      d.hash_at('favours').select { |k, v| !k.start_with?('_') && v.is_a?(Hash) && v.key?('kind') }
    end

    def self.favours(d)
      issues = []
      gifts = {}
      favour_entries(d).each do |s, f|
        at = "INF5: favours '#{s}'"
        issues << D.err("#{at} is not a suspect; a small request from anyone else is a task with no entry here") \
          unless d.suspects.include?(s)
        issues << D.err("#{at} has kind '#{f['kind']}'; use \"favour\"") unless f['kind'] == 'favour'
        issues.concat(favour_forbidden(at, f))
        issues.concat(favour_finish(d, at, f))
        gift_keys(f).each do |gift|
          other = gifts[gift]
          issues << D.err("#{at} gives the same #{gift} as favours '#{other}'") if other && other != s
          gifts[gift] ||= s
        end
      end
      unless (2..3).cover?(favour_entries(d).size)
        issues << D.warn_("INF5: #{favour_entries(d).size} favours; two or three is about right")
      end
      issues
    end

    def self.favour_forbidden(where, favour)
      issues = FAVOUR_FORBIDDEN_KEYS.select { |k| favour.key?(k) }.map do |k|
        D.err("#{where} has \"#{k}\"; a favour has no villain ending, no backfire and no clue")
      end
      D.flat_actions(Array(favour['reward'])).each do |a|
        intel = a['type'] == 'set_global' && a['key'].to_s.start_with?('se_intel_')
        next unless intel || FAVOUR_FORBIDDEN_ACTIONS.include?(a['type'])

        issues << D.err("#{where} reward has #{intel ? "set_global #{a['key']}" : a['type']}; " \
                        'a favour never moves the tide or confirms a clue')
      end
      issues
    end

    def self.favour_finish(d, where, favour)
      return [] if favour['relic'] == true || D.text?(favour['item'])
      return steps(d, where, favour['steps']) if favour.key?('steps')

      [D.err("#{where} has no way to finish; give it \"relic\": true, one or two \"steps\", or an \"item\"")]
    end

    def self.gift_keys(favour)
      D.flat_actions(Array(favour['reward'])).filter_map do |a|
        case a['type']
        when 'give_item' then a['item'].is_a?(Hash) && "item '#{a['item']['id'] || a['item']['type']}'"
        when 'set_global' then "variable '#{a['key']}'"
        when 'unlock_door' then "door '#{a['room_id']}'"
        end
      end.uniq
    end

    # A {"via": "favour"} route earns nothing here: the server confirms no clue for a favour (§11.6)
    def self.favour_routes(d)
      d.cells.flat_map do |fact, cell|
        Array(cell['routes']).grep(Hash).select { |r| r['via'] == 'favour' }.map do
          D.err("INF5: fact '#{fact}' has a \"favour\" route; with influence a favour confirms no clue, " \
                'so give it a route by asking, finding or hacking')
        end
      end
    end

    # ---- Tasks: "kind" and "suspect" tie a task to its quest or favour ----------------------------------------
    def self.tasks(d)
      tasks = Array(d.json['objectives']).grep(Hash).flat_map { |a| Array(a['tasks']).grep(Hash) }
      entries = { 'quest' => quest_entries(d).slice(*d.suspects), 'favour' => favour_entries(d) }
      issues = tasks.flat_map { |t| task(d, t, entries) }
      entries.each do |kind, list|
        list.each_key do |s|
          next if tasks.any? { |t| t['kind'] == kind && t['suspect'] == s }

          issues << D.err("INF6: #{kind}s '#{s}' has no task with \"kind\": \"#{kind}\" and \"suspect\": \"#{s}\"")
        end
      end
      issues
    end

    def self.task(d, task, entries)
      kind = task['kind']
      suspect = task['suspect']
      at = "INF6: task '#{task['taskId']}'"
      return suspect ? [D.err("#{at} names suspect '#{suspect}' but has no \"kind\"")] : [] if kind.nil?
      return [D.err("#{at} has kind '#{kind}'; use \"quest\" or \"favour\"")] unless entries.key?(kind)
      # §11.7: a small request from somebody who is not a suspect is a favour task on its own
      return kind == 'quest' ? [D.err("#{at} is a quest task with no \"suspect\"")] : [] if suspect.nil?
      return [D.err("#{at} names '#{suspect}', which is not a suspect")] unless d.suspects.include?(suspect)
      return [] if entries[kind].key?(suspect)

      [D.err("#{at} is a #{kind} task for '#{suspect}', who has no #{kind}")]
    end

    # ---- Ink: #moment:<event id>, #favour_ask[:<suspect>], #favour[:<suspect>], #quest_ask[:<quest>] ---------
    def self.ink_tags(d, inf)
      talk = (inf['events'].is_a?(Hash) ? inf['events'].values : []).grep(Array).flatten.grep(Hash)
                 .select { |e| e['when'].is_a?(Hash) && e['when']['talk'] == true }.map { |e| e['id'] }
      favours = favour_entries(d).keys
      d.npcs.flat_map { |n| npc_tags(d, n, talk, favours) }.uniq
    end

    def self.npc_tags(d, npc, talk, favours)
      src = ValidateSocial.ink_source_path(d.ctx.repo_root, npc['storyPath'])
      return [] unless src && File.exist?(src)

      ValidateSocial.ink_files(src).flat_map do |file|
        ValidateSocial.ink_lines(file).flat_map do |line, i|
          line.scan(TAG_RE).filter_map do |tag, arg|
            at = "INF7: #{File.basename(file)}:#{i + 1}"
            if tag == 'quest_ask'
              quest_ask(d, at, arg || npc['id'])
            elsif tag == 'moment'
              D.err("#{at} #moment:#{arg} names no event with \"when\": {\"talk\": true}") unless talk.include?(arg)
            elsif !favours.include?(arg || npc['id'])
              D.err("#{at} ##{tag} is for '#{arg || npc['id']}', who has no favour in deduction.favours")
            end
          end
        end
      end
    end

    # §13.1: only a keepsake (relic) quest is taken with #quest_ask
    def self.quest_ask(d, where, id)
      quest = d.hash_at('quests')[id]
      return unless quest.is_a?(Hash) && quest['relic'] != true

      D.err("#{where} #quest_ask is only for a keepsake (relic) quest; for '#{id}' remove it and use " \
            "#set_global:pq_#{id}_taken:true when the player agrees")
    end

    # Settings that influence replaces
    def self.left_overs(d, inf)
      tc = d.ded['topicClues']
      return [] unless inf.is_a?(Hash)

      issues = %w[askCap askCost].select { |k| tc.key?(k) }.map do |k|
        D.warn_("INF8: topicClues.#{k} is ignored with influence; remove it")
      end
      if tc.key?('openers') && D.ink_texts(d).none? { |t| t.include?('tc_open_') }
        issues << D.warn_('INF8: topicClues.openers is ignored with influence and no story reads tc_open_; remove it')
      end
      issues
    end
  end
end
