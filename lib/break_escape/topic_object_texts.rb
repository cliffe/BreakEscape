# frozen_string_literal: true

require_relative 'topic_clues'
require_relative 'deduction_routes'

module BreakEscape
  # Things in the world that show a dealt topic clue (ENGINE_SPLIT.md, builder 1D): a coat on a rail, a device's
  # screen, a shelf in someone's room. `social.deduction.topicClues.objectTexts` (server-only, like all of topicClues):
  #
  #   "objectTexts": {
  #     "<object id>": { "cell": "tc_<suspect>_<topic>_<index>", "field": "observations", "place": "The coat rail",
  #                      "inSight": true,
  #                      "texts": { "<clue id>": "<what the object shows>", ... every clue of the topic } }
  #   }
  #
  # `inSight: true` marks an object anyone can see (a coat rail): its cell counts as in sight, so the dealer never puts
  # a hidden clue there, and its texts need none for a hidden clue. Without it the object is out of sight (a locked bag).
  #
  # At the deal, `apply!` writes the text for the cell's dealt clue into the object's `field` (default "text"), as
  # roleSets.texts does, and wires the look: a `grant_fact` of the cell on the object's triggerOnInteract, the cell in
  # its `routeFacts`, and an object route (`via: object`, the entry's `place`) on the cell's intel fact. Looking at the
  # object then claims the cell through POST deduction/fact like any route object: origin `found`, certain, with the
  # entry's place (or the room's words), and only once the player has reached the object's room.
  #
  # What the page receives before the look: the object as authored, the bare `routeObject: true` marker, `clueText: true`
  # (the page runs a lock first and opens a reader after the grant only on these), and the grant in its route form
  # ({ type: grant_fact, route: n }). `field` holds the dealt text only once the cell is earned, or for an `inSight`
  # entry whose object is open and whose room the player has reached (never through a preview); otherwise it holds the
  # author's own words (`topicClues.objectAuthored`, kept at the deal), and the claim that earns the cell answers with
  # the dealt text as `objectText` { id, field, text } for the page's reader (DeductionCase#withhold_object_text!,
  # joined server review major 1). No mark tells a withheld text from a shown one. The cell id, the clue id, the other
  # texts and the whole objectTexts block stay on the server.
  #
  # Plain Ruby, no Rails, so the deal, the validator and the tests share it. Without objectTexts nothing here runs.
  module TopicObjectTexts
    DEFAULT_FIELD = 'text'
    PLACE_MAX = 60
    TEXT_MAX = 160
    CELL_RE = /\Atc_(.+)_(location|interests|belongings)_(\d+)\z/
    # The lock types a tap can run before the clue (unlock-system.js handleUnlock)
    TAP_LOCKS = %w[key cryptex combination pin password ransomware_display infusion_pump backup_recovery biometric
                   bluetooth ble rfid].freeze

    # A TopicClues::BadConfig, so the deal's fallback catches it with the others.
    class BadConfig < TopicClues::BadConfig; end

    module_function

    # { object id => entry Hash } as authored, or {} (no topicClues, no objectTexts, or not a Hash).
    def entries(data)
      ot = TopicClues.config(data)&.dig('objectTexts')
      ot.is_a?(Hash) ? ot.select { |_, e| e.is_a?(Hash) } : {}
    end

    # [suspect, topic, index] of a cell id, or nil.
    def parse_cell(cell)
      m = cell.is_a?(String) ? CELL_RE.match(cell) : nil
      m ? [m[1], m[2], m[3].to_i] : nil
    end

    # [{ 'id', 'field', 'text', 'cell', 'place' }] for a deal (the stored `topicClues.dealt`). Raises BadConfig when an
    # entry's cell is not dealt or has no text for its dealt clue, so the caller falls back before anything is written.
    def render(data, deal)
      entries(data).map do |obj_id, e|
        parsed = parse_cell(e['cell']) or raise BadConfig, "objectTexts '#{obj_id}' has no valid cell"
        clue = Array(deal.dig('tiles', parsed[0], parsed[1]))[parsed[2]]
        raise BadConfig, "objectTexts '#{obj_id}': its cell is not dealt" unless clue.is_a?(String)

        text = e['texts'].is_a?(Hash) ? e['texts'][clue] : nil
        raise BadConfig, "objectTexts '#{obj_id}' has no text for one clue of its topic" unless text.is_a?(String) && !text.strip.empty?

        { 'id' => obj_id, 'field' => e['field'].is_a?(String) ? e['field'] : DEFAULT_FIELD, 'text' => text,
          'cell' => e['cell'], 'place' => e['place'].is_a?(String) ? e['place'][0, PLACE_MAX] : nil }
      end
    end

    # Writes every entry into the scenario (see the module note). Checks everything first, then writes, so a bad entry
    # raises BadConfig with nothing changed. Re-dealing is safe: the text is rewritten, the wiring added only once.
    def apply!(data, deal)
      rendered = render(data, deal)
      facts = data.dig('social', 'intelFacts')
      targets = rendered.map do |r|
        obj = DeductionRoutes.find_object(data, r['id'])
        raise BadConfig, "objectTexts '#{r['id']}' names no object in a room" unless obj.is_a?(Hash)
        raise BadConfig, "objectTexts '#{r['id']}': the object has no #{r['field']} text" unless obj[r['field']].is_a?(String)

        fact = facts.is_a?(Hash) ? facts[r['cell']] : nil
        raise BadConfig, "objectTexts '#{r['id']}': its cell has no intel fact with a deduction block" unless fact.is_a?(Hash) && fact['deduction'].is_a?(Hash)

        [r, obj, fact]
      end
      authored = TopicClues.config(data)['objectAuthored'] ||= {}
      targets.each do |r, obj, fact|
        # The author's own words, kept once (a re-deal must not keep the last deal's text as "authored")
        authored[r['id']] = obj[r['field']] unless authored[r['id']].is_a?(String)
        obj[r['field']] = r['text']
        wire_object!(obj, r['cell'])
        wire_route!(fact, r)
      end
      rendered
    end

    # The words the author wrote in the object's field before the deal (stored by apply!), or nil.
    def authored_text(data, obj_id)
      a = TopicClues.config(data)&.dig('objectAuthored')
      a.is_a?(Hash) && a[obj_id].is_a?(String) ? a[obj_id] : nil
    end

    def wire_object!(obj, cell)
      actions = obj['triggerOnInteract'].is_a?(Array) ? obj['triggerOnInteract'] : (obj['triggerOnInteract'] = [])
      granted = actions.any? { |a| a.is_a?(Hash) && a['type'] == 'grant_fact' && a['fact'] == cell }
      actions << { 'type' => 'grant_fact', 'fact' => cell } unless granted
      facts = Array(obj['routeFacts'])
      obj['routeFacts'] = facts + [cell] unless facts.include?(cell)
      # The page's mark (review R2, major 2): only these objects run their lock before the clue and open their reader
      # after it. It says no more than routeObject does.
      obj['clueText'] = true
    end

    def wire_route!(fact, rendered)
      routes = fact['deduction']['routes'].is_a?(Array) ? fact['deduction']['routes'] : (fact['deduction']['routes'] = [])
      return if routes.any? { |r| r.is_a?(Hash) && r['via'] == 'object' && r['id'] == rendered['id'] }

      route = { 'via' => 'object', 'id' => rendered['id'] }
      route['place'] = rendered['place'] if rendered['place']
      routes << route
    end

    # ------------------------------------------------------------------ validator (TO1 to TO6)

    # Issue strings ("❌ ..." errors, "⚠️ ..." warnings). They name object ids, cell ids and clue ids from the authored
    # file only: nothing here knows a deal, so nothing dealt can reach the output.
    def static_issues(data)
      return [] unless TopicClues.on?(data)

      ot = TopicClues.config(data)['objectTexts']
      return [] if ot.nil?
      return ['❌ TO1 topicClues.objectTexts must be an object: object id -> { cell, field?, place?, texts }'] unless ot.is_a?(Hash)

      ded = data['social']['deduction']
      ot.flat_map { |obj_id, e| entry_issues(data, ded, obj_id, e) }
    end

    def entry_issues(data, ded, obj_id, entry)
      at = "topicClues.objectTexts['#{obj_id}']"
      return ["❌ TO1 #{at} must be an object { cell, field?, place?, texts }"] unless entry.is_a?(Hash)

      issues = []
      unknown = entry.keys - %w[cell field place texts inSight]
      issues << "❌ TO1 #{at} has unknown keys: #{unknown.join(', ')}" if unknown.any?
      issues << "❌ TO1 #{at}.inSight must be true or false" if entry.key?('inSight') && ![true, false].include?(entry['inSight'])
      issues.concat(cell_issues(data, ded, at, entry['cell']))
      issues.concat(object_issues(data, ded, at, obj_id, entry))
      parsed = parse_cell(entry['cell'])
      issues.concat(text_issues(data, ded, at, parsed[1], entry['texts'], in_sight: entry['inSight'] == true)) if parsed
      if entry.key?('place') && !(entry['place'].is_a?(String) && !entry['place'].strip.empty? && entry['place'].length <= PLACE_MAX)
        issues << "❌ TO1 #{at}.place must be words of at most #{PLACE_MAX} characters"
      end
      issues
    end

    # TO2: a real cell of the case, with its intel fact.
    def cell_issues(data, ded, at, cell)
      parsed = parse_cell(cell)
      return ["❌ TO2 #{at}.cell must be a cell id tc_<suspect>_<topic>_<index>"] unless parsed

      s, t, i = parsed
      tiles = TopicClues.config(data)['tiles']
      n = tiles.is_a?(Hash) ? tiles[t] : nil
      return ["❌ TO2 #{at}.cell names #{s}, who is not a suspect"] unless Array(ded['suspects']).include?(s)
      return ["❌ TO2 #{at}.cell index #{i} is past tiles.#{t}"] unless n.is_a?(Integer) && i < n

      facts = data['social'].is_a?(Hash) ? data['social']['intelFacts'] : nil
      fact = facts.is_a?(Hash) ? facts[cell] : nil
      return [] if fact.is_a?(Hash) && fact['deduction'].is_a?(Hash)

      ["❌ TO2 #{at}.cell #{cell} has no intel fact with a deduction block"]
    end

    # TO3: the object is in a room and has the field as a string. TO6: its id, name and authored field name no clue of
    # the topic and no suspect other than the cell's own (they ship before the look and are the same in every deal).
    def object_issues(data, ded, at, obj_id, entry)
      obj = DeductionRoutes.find_object(data, obj_id)
      return ["❌ TO3 #{at} names no object in a room"] unless obj.is_a?(Hash)

      field = entry['field'].is_a?(String) ? entry['field'] : DEFAULT_FIELD
      issues = []
      issues << "❌ TO3 #{at}: the object has no #{field} text to write into" unless obj[field].is_a?(String)
      issues.concat(tap_issues(at, obj))
      parsed = parse_cell(entry['cell'])
      return issues unless parsed

      shipped = { 'id' => obj_id.to_s, 'name' => obj['name'].to_s, field => obj[field].to_s }
      words = topic_clue_words(ded, TopicClues.config(data), parsed[1])
      shipped.each do |what, value|
        hit = words.find { |w| contains_word?(value, w) }
        issues << "❌ TO6 #{at}: the object's #{what} names a clue of the topic (#{hit}), which shows before the look" if hit
      end
      issues
    end

    # TO7: a tap must be able to show the clue. Some objects take the tap to their own screen (interactions.js, ahead
    # of triggerOnInteract), a lock the tap cannot run keeps a locked object shut for good, and contents never open.
    def tap_issues(at, obj)
      # The clue's tap returns before the container screen (interactions.js), so contents would never open (R2 minor 4).
      # Any `contents` key counts, an empty list too: unlockTarget takes its container branch on it and returns before
      # the same-tap grant (unlock-system.js), so the player sees an empty box and needs a second tap (R3 minor 2).
      if obj.key?('contents')
        return ["❌ TO7 #{at}: the object has contents, which a tap on a clue object never opens: put the objectTexts " \
                'on a note inside it instead (leave `contents` out, an empty list too)']
      end

      own = obj['lockType'] == 'login' || %w[networkJack wifiAp wifiTwin].any? { |k| obj[k] == true } ||
            obj['panelPorts'].is_a?(Array) || obj['type'] == 'network_link'
      shut = obj['locked'] == true && !TAP_LOCKS.include?(obj['lockType'] || 'key')
      return [] unless own || shut

      why = own ? 'a tap on it opens its own screen' : "a tap cannot open its #{obj['lockType']} lock"
      ["❌ TO7 #{at}: #{why}, so the clue is never shown: put the objectTexts on a note instead " \
       '(inside the object, if the clue is to stay behind its lock)']
    end

    # TO4: a text for every clue of the topic and none for other clues (an inSight object may leave out a hidden clue,
    # which is never dealt where it can be seen). TO5: one form (as many sentences, the same
    # closing mark) and similar lengths (the longest at most 1.5 times the shortest plus 10). TO6: no text names a
    # suspect (id or display name).
    def text_issues(data, ded, at, topic, texts, in_sight: false)
      return ["❌ TO4 #{at}.texts must be an object: clue id -> text"] unless texts.is_a?(Hash)

      clues = ded['clues'].is_a?(Hash) ? ded['clues'].select { |_, c| c.is_a?(Hash) && c['slot'] == topic }.keys : []
      issues = []
      optional = in_sight ? TopicClues.hidden_clues(TopicClues.config(data)).to_a : []
      missing = clues - texts.keys - optional
      issues << "❌ TO4 #{at}.texts has no text for #{missing.join(', ')} (every #{topic} clue needs one)" if missing.any?
      extra = texts.keys - clues
      issues << "❌ TO4 #{at}.texts names clues outside #{topic}: #{extra.join(', ')}" if extra.any?
      good = texts.select { |c, v| clues.include?(c) && v.is_a?(String) && !v.strip.empty? }
      (texts.keys & clues).reject { |c| good.key?(c) }.each { |c| issues << "❌ TO4 #{at}.texts['#{c}'] must be a non-empty string" }
      good.each { |c, v| issues << "❌ TO4 #{at}.texts['#{c}'] is longer than #{TEXT_MAX} characters" if v.length > TEXT_MAX }
      issues.concat(form_issues(at, good))
      names = suspect_words(data, ded)
      good.each do |c, v|
        hit = names.find { |w| contains_word?(v, w) }
        issues << "❌ TO6 #{at}.texts['#{c}'] names a suspect (#{hit})" if hit
      end
      issues
    end

    def form_issues(at, good)
      return [] if good.size < 2

      issues = []
      shapes = good.transform_values { |v| [v.scan(/[.!?]+(?:\s|\z)/).size, v.strip[-1]] }
      if shapes.values.uniq.size > 1
        issues << "❌ TO5 #{at}.texts differ in form (sentence count or closing mark): every text must read alike, or the form gives the clue away"
      end
      lengths = good.values.map(&:length)
      if lengths.max > (lengths.min * 1.5) + 10
        issues << "❌ TO5 #{at}.texts differ in length (#{lengths.min} to #{lengths.max} characters): keep them similar"
      end
      issues
    end

    # The ids and labels of the topic's clues, and the topicClues `x` words, longest first.
    def topic_clue_words(ded, tc, topic)
      clues = ded['clues'].is_a?(Hash) ? ded['clues'] : {}
      own = tc['clues'].is_a?(Hash) ? tc['clues'] : {}
      clues.select { |_, c| c.is_a?(Hash) && c['slot'] == topic }.flat_map do |id, c|
        [id, c['label'], own.dig(id, 'x')]
      end.grep(String).map(&:strip).reject { |w| w.length < 3 }.uniq.sort_by { |w| -w.length }
    end

    # Every suspect's id and the display name of the NPC with that id.
    def suspect_words(data, ded)
      suspects = Array(ded['suspects']).grep(String)
      names = []
      DeductionRoutes.rooms(data).each_value do |room|
        DeductionRoutes.room_npcs(room).each do |npc|
          next unless npc.is_a?(Hash) && suspects.include?(npc['id'])

          names.concat([npc['displayName'], npc['name']].grep(String))
        end
      end
      (suspects + names).map(&:strip).reject { |w| w.length < 2 }.uniq
    end

    def contains_word?(text, word)
      text.to_s.match?(/(?<![A-Za-z0-9])#{Regexp.escape(word)}(?![A-Za-z0-9])/i)
    end
  end
end
