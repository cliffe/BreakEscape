# frozen_string_literal: true

require 'set'
require_relative 'topic_clues'
require_relative 'topic_object_texts'

module BreakEscape
  # Posts in the OSINT browser that show a dealt topic clue: the player looks someone up and reads the clue in the post
  # itself. `social.deduction.topicClues.postTexts` (server-only, like all of topicClues):
  #
  #   "postTexts": {
  #     "<osint block id>": { "texts": { "<clue id>": "<the whole post, as its author writes it>", ... } }
  #     "<osint block id>": { "words": { "<clue id>": "<words for {words} in the block's text>", ... } }
  #   }
  #
  # The block is a post or text block anywhere in social.osint (a page's, profile's or document's blocks, or a profile's
  # posts) and its `fact` is the cell, tc_<suspect>_<topic>_<index>. Every clue of the topic that can be dealt there has
  # a text: a hidden clue (the pendant) never is, because the dealer keeps hidden clues out of post cells as it does out
  # of reader cells and the opening cell. `texts` replaces the block's text; `words` fills "{words}" in it, as the log
  # readers do. Prefer `texts`: one whole sentence per clue reads as the author's own post.
  #
  # What the browser gets: the bootstrap ships the block with an empty `text` and `dealtText: true`. The browser asks
  # GET /osint_texts with the workstation it was opened at, and the server answers the filled text of each block on a
  # site that workstation shows, on a page whose showIf globals hold, once the player has reached the workstation
  # (TopicPostServe). The raw table, the cell's clue and the other texts never leave the server.
  #
  # Plain Ruby, no Rails, so the deal, the validator and the tests share it. Without postTexts nothing here runs.
  module TopicPostTexts
    TEXT_MAX = TopicObjectTexts::TEXT_MAX
    WORDS_MAX = 40
    PLACEHOLDER = '{words}'

    class BadConfig < TopicClues::BadConfig; end

    Spot = Struct.new(:block, :site_id, :site_type, :show_ifs, :hide_ifs, keyword_init: true)

    # The kinds of site the OSINT browser lists (osint-model.js SITE_TYPES, siteAllowed).
    SITE_TYPES = %w[company-site social document].freeze

    module_function

    # { block id => entry Hash } as authored, or {}.
    def entries(data)
      pt = TopicClues.config(data)&.dig('postTexts')
      pt.is_a?(Hash) ? pt.select { |_, e| e.is_a?(Hash) } : {}
    end

    # { block id => [Spot, ...] } for every block with an id in social.osint, with the site and the showIf and hideIf
    # globals on the way to it (page or profile, then the block's own).
    def spots(data)
      social = data.is_a?(Hash) ? data['social'] : nil
      osint = social.is_a?(Hash) ? social['osint'] : nil
      sites = osint.is_a?(Hash) ? osint['sites'] : nil
      out = Hash.new { |h, k| h[k] = [] }
      Array(sites).each do |site|
        next unless site.is_a?(Hash) && site['id'].is_a?(String)

        at = [site['id'], site['type']]
        add_blocks(out, site['blocks'], at, [])
        Array(site['pages']).each do |pg|
          add_blocks(out, pg['blocks'], at, [pg]) if pg.is_a?(Hash)
        end
        Array(site['profiles']).each do |pr|
          next unless pr.is_a?(Hash)

          add_blocks(out, pr['blocks'], at, [pr])
          add_blocks(out, pr['posts'], at, [pr])
        end
      end
      out
    end

    # `parents` are the pages or profiles the blocks sit in, which gate them too.
    def add_blocks(out, list, site, parents)
      Array(list).each do |b|
        next unless b.is_a?(Hash) && b['id'].is_a?(String)

        out[b['id']] << Spot.new(block: b, site_id: site[0], site_type: site[1],
                                 show_ifs: gate_globals(parents + [b], 'showIf'),
                                 hide_ifs: hide_groups(parents + [b]))
      end
    end

    def gate_globals(entries, key)
      entries.map { |e| e[key] }.grep(String).reject(&:empty?)
    end

    # One list of names per hideIf on the way to the block: it hides when every name in a list is truthy. A list the
    # browser would never hide on (empty, or holding a non-name) is left out.
    def hide_groups(entries)
      entries.map { |e| e['hideIf'].is_a?(Array) ? e['hideIf'] : [e['hideIf']] }
             .select { |names| names.any? && names.all? { |n| n.is_a?(String) && !n.empty? } }
    end

    # Whether the browser lists a site of this type under the osint profile (osint-model.js siteAllowed): one of
    # SITE_TYPES, and never a document site under the awareness profile.
    def site_listed?(type, profile)
      SITE_TYPES.include?(type) && !(profile == 'awareness' && type == 'document')
    end

    # The cells post texts show (the dealer keeps hidden clues out of them). Valid cell ids only.
    def cells(data)
      found = spots(data)
      entries(data).keys.filter_map do |id|
        cell = Array(found[id]).first&.block&.dig('fact')
        cell if TopicObjectTexts.parse_cell(cell)
      end.uniq
    end

    # { block id => { 'text', 'site', 'show_ifs', 'hide_ifs', 'cell' } } for a deal (the stored `topicClues.dealt`). Raises BadConfig
    # when an entry names no single block, its cell is not dealt, or there is no text for the dealt clue.
    def render(data, deal)
      found = spots(data)
      entries(data).to_h do |id, e|
        list = Array(found[id])
        raise BadConfig, "postTexts '#{id}' names no single osint block" unless list.size == 1

        spot = list.first
        parsed = TopicObjectTexts.parse_cell(spot.block['fact']) or raise BadConfig, "postTexts '#{id}': the block's fact is no cell"
        clue = Array(deal.dig('tiles', parsed[0], parsed[1]))[parsed[2]]
        raise BadConfig, "postTexts '#{id}': its cell is not dealt" unless clue.is_a?(String)

        [id, { 'text' => text_for(spot.block, e, clue), 'site' => spot.site_id, 'site_type' => spot.site_type,
               'show_ifs' => spot.show_ifs, 'hide_ifs' => spot.hide_ifs,
               'cell' => spot.block['fact'] }]
      end
    end

    # The entry's clue table as text_for reads it: `texts` when it has one, else `words`, else nil.
    def clue_table(entry)
      return nil unless entry.is_a?(Hash)

      entry['texts'].is_a?(Hash) ? entry['texts'] : (entry['words'] if entry['words'].is_a?(Hash))
    end

    # The clue ids block `block_id` could show: those its postTexts entry has a text or words for. [] without an entry.
    def clue_ids(data, block_id)
      table = block_id.is_a?(String) ? clue_table(entries(data)[block_id]) : nil
      return [] unless table

      table.select { |_, v| v.is_a?(String) && !v.strip.empty? }.keys
    end

    def text_for(block, entry, clue)
      if entry['texts'].is_a?(Hash)
        text = entry['texts'][clue]
        raise BadConfig, 'a post text is missing for one clue of its topic' unless text.is_a?(String) && !text.strip.empty?

        return text
      end
      words = entry['words'].is_a?(Hash) ? entry['words'][clue] : nil
      raise BadConfig, 'post words are missing for one clue of its topic' unless words.is_a?(String) && !words.strip.empty?
      raise BadConfig, 'the block has no {words}' unless block['text'].is_a?(String) && block['text'].include?(PLACEHOLDER)

      block['text'].sub(PLACEHOLDER, words)
    end

    # Empties the text of every listed block in a payload (the bootstrap copy) and marks it `dealtText`, so the browser
    # asks for it. Runs whether or not the game is dealt: the authored text and table never ship.
    def withhold!(payload)
      ids = entries(payload).keys
      return if ids.empty?

      found = spots(payload)
      ids.each do |id|
        Array(found[id]).each do |spot|
          spot.block['text'] = ''
          spot.block['dealtText'] = true
        end
      end
    end

    # ------------------------------------------------------------------ validator (TP1 to TP8)

    # Issue strings ("❌ ..." errors). They name block ids, cell ids and clue ids from the authored file only.
    # The block gives the globals the server owns (TP8); without it none is.
    def static_issues(data, &server_owned)
      return [] unless TopicClues.on?(data)

      pt = TopicClues.config(data)['postTexts']
      return [] if pt.nil?
      return ['❌ TP1 topicClues.postTexts must be an object: osint block id -> { texts } or { words }'] unless pt.is_a?(Hash)

      ded = data['social']['deduction']
      found = spots(data)
      shown = launcher_sites(data)
      pt.flat_map do |id, e|
        entry_issues(data, ded, found, id, e) + gate_issues(found, id, &server_owned) + launcher_issues(found, shown, id)
      end
    end

    # TP8: a showIf the browser can write is no gate, since a hand-made sync sets it and the server then answers the post.
    def gate_issues(found, id)
      list = Array(found[id])
      return [] unless list.size == 1 && list.first.show_ifs.any?

      owned = block_given? ? yield : []
      list.first.show_ifs.uniq.reject { |g| owned.include?(g) }.map do |g|
        "❌ TP8 topicClues.postTexts['#{id}'] is gated by showIf '#{g}', which the browser can write, so a hand-made sync " \
          'opens the post early. Gate it on a global the server owns (one a deduction case, quest, lure or doom block ' \
          "writes, a door's creditOnPass.setGlobal or an imported global), or drop the showIf"
      end
    end

    # Block kinds the browser never makes selectable: a post there could never earn its cell.
    UNSELECTABLE_KINDS = %w[h heading link image list].freeze

    # Sites some launcher shows: nil when one shows every site, else the set of site ids. Launchers are osint
    # workstations (minigameData.siteIds) and osint-browser laptop apps whose showWhen the server can check
    # (TopicPostServe#topic_post_app_shown?: none, global, item, itemType).
    def launcher_sites(data)
      ids = []
      every = false
      visit = lambda do |node|
        case node
        when Array then node.each { |n| visit.call(n) }
        when Hash
          if node['type'] == 'osint-workstation' || (node.dig('laptopApp', 'kind') == 'osint-browser' && server_checked_app?(node))
            list = node.dig('minigameData', 'siteIds')
            list.is_a?(Array) && list.any? ? ids.concat(list) : every = true
          end
          node.each_value { |v| visit.call(v) if v.is_a?(Hash) || v.is_a?(Array) }
        end
      end
      %w[rooms startItemsInInventory npcs].each { |k| visit.call(data[k]) }
      every ? nil : ids.to_set
    end

    def server_checked_app?(app)
      w = app.dig('laptopApp', 'showWhen')
      return !w.is_a?(Array) unless w.is_a?(Hash)

      w['hasContent'] != true && %w[global item itemType].any? { |k| w[k].is_a?(String) }
    end

    # TP7 (warning): no launcher shows the post's site, so nothing would ever fill it.
    def launcher_issues(found, shown, id)
      list = Array(found[id])
      return [] unless list.size == 1 && shown && !shown.include?(list.first.site_id)

      ["⚠️ TP7 topicClues.postTexts['#{id}'] is on site #{list.first.site_id}, which no osint-workstation or osint-browser " \
       'laptop app shows (an app with a hasContent or arrived showWhen does not count): nothing would fill it']
    end

    def entry_issues(data, ded, found, id, entry)
      at = "topicClues.postTexts['#{id}']"
      return ["❌ TP1 #{at} must be an object { texts } or { words }"] unless entry.is_a?(Hash)

      issues = []
      unknown = entry.keys - %w[texts words]
      issues << "❌ TP1 #{at} has unknown keys: #{unknown.join(', ')}" if unknown.any?
      table_key = %w[texts words].select { |k| entry.key?(k) }
      return issues + ["❌ TP1 #{at} needs exactly one of texts or words"] unless table_key.size == 1

      list = Array(found[id])
      return issues + ["❌ TP2 #{at} names no block in social.osint (a page, profile or document block with that id)"] if list.empty?
      return issues + ["❌ TP2 #{at}: #{list.size} osint blocks have that id; give the post its own id"] if list.size > 1

      block = list.first.block
      kind = block['kind'] || 'p'
      if UNSELECTABLE_KINDS.include?(kind)
        issues << "❌ TP2 #{at}: the block is a #{kind}, which the player cannot select, so its cell could never be earned; use a post or p"
      end
      cell = block['fact']
      issues.concat(cell_issues(data, ded, at, cell))
      parsed = TopicObjectTexts.parse_cell(cell)
      return issues unless parsed

      table_key == ['texts'] ? issues.concat(table_issues(data, ded, at, parsed[1], entry['texts'], 'texts', TEXT_MAX)) : issues.concat(words_issues(data, ded, at, parsed[1], block, entry['words']))
      issues
    end

    # TP3: the block's fact is a real cell of the case, with its intel fact and an osint route to claim it by.
    def cell_issues(data, ded, at, cell)
      parsed = TopicObjectTexts.parse_cell(cell)
      return ["❌ TP3 #{at}: the block has no cell; its fact must be tc_<suspect>_<topic>_<index>"] unless parsed

      s, t, i = parsed
      tiles = TopicClues.config(data)['tiles']
      n = tiles.is_a?(Hash) ? tiles[t] : nil
      return ["❌ TP3 #{at}: the cell names #{s}, who is not a suspect"] unless Array(ded['suspects']).include?(s)
      return ["❌ TP3 #{at}: cell index #{i} is past tiles.#{t}"] unless n.is_a?(Integer) && i < n

      facts = data['social'].is_a?(Hash) ? data['social']['intelFacts'] : nil
      fact = facts.is_a?(Hash) ? facts[cell] : nil
      return ["❌ TP3 #{at}: the cell #{cell} has no intel fact with a deduction block"] unless fact.is_a?(Hash) && fact['deduction'].is_a?(Hash)

      routes = Array(fact['deduction']['routes'])
      return [] if routes.any? { |r| r.is_a?(Hash) && r['via'] == 'osint' }

      ["❌ TP3 #{at}: the cell #{cell} has no osint route, so reading the post would not earn it"]
    end

    # TP4: a text for every clue of the topic the dealer can put here, none for a hidden clue (never dealt to a post)
    # and none for another topic's clue. TP5: one form and similar lengths (TopicObjectTexts.form_issues). TP6: no text
    # names a suspect.
    def table_issues(data, ded, at, topic, table, key, max)
      return ["❌ TP4 #{at}.#{key} must be an object: clue id -> text"] unless table.is_a?(Hash)

      hidden = TopicClues.hidden_clues(TopicClues.config(data))
      topic_clues = ded['clues'].is_a?(Hash) ? ded['clues'].select { |_, c| c.is_a?(Hash) && c['slot'] == topic }.keys : []
      dealable = topic_clues.reject { |c| hidden.include?(c) }
      issues = []
      missing = dealable - table.keys
      issues << "❌ TP4 #{at}.#{key} has no text for #{missing.join(', ')} (every #{topic} clue that can be dealt here needs one)" if missing.any?
      shut = table.keys & hidden.to_a
      issues << "❌ TP4 #{at}.#{key} has a text for the hidden clue #{shut.join(', ')}: a hidden clue is never dealt to a post, so drop it" if shut.any?
      extra = table.keys - topic_clues
      issues << "❌ TP4 #{at}.#{key} names clues outside #{topic}: #{extra.join(', ')}" if extra.any?
      good = table.select { |c, v| dealable.include?(c) && v.is_a?(String) && !v.strip.empty? }
      (table.keys & dealable).reject { |c| good.key?(c) }.each { |c| issues << "❌ TP4 #{at}.#{key}['#{c}'] must be a non-empty string" }
      good.each { |c, v| issues << "❌ TP4 #{at}.#{key}['#{c}'] is longer than #{max} characters" if v.length > max }
      form = TopicObjectTexts.form_issues(at, good).map { |s| s.sub('TO5', 'TP5') }
      form = form.grep(/differ in length/) if key == 'words' # words sit inside the block's sentence: only length tells
      issues.concat(form)
      names = TopicObjectTexts.suspect_words(data, ded)
      good.each do |c, v|
        hit = names.find { |w| TopicObjectTexts.contains_word?(v, w) }
        issues << "❌ TP6 #{at}.#{key}['#{c}'] names a suspect (#{hit})" if hit
        other = other_clue_words(data, ded, topic, c).find { |w| TopicObjectTexts.contains_word?(v, w) }
        issues << "❌ TP6 #{at}.#{key}['#{c}'] names another clue of #{topic} (#{other}), which would give away a second one" if other
      end
      issues
    end

    # The ids, labels and `x` words of the topic's other clues, less any word the clue's own words share.
    def other_clue_words(data, ded, topic, clue)
      own_cfg = TopicClues.config(data)['clues']
      own_cfg = {} unless own_cfg.is_a?(Hash)
      words_of = lambda do |id|
        c = ded['clues'][id]
        [id, c.is_a?(Hash) ? c['label'] : nil, own_cfg.dig(id, 'x')].grep(String).map(&:strip).reject { |w| w.length < 3 }
      end
      mine = words_of.call(clue).map(&:downcase)
      others = TopicObjectTexts.topic_clue_words(ded, TopicClues.config(data), topic) - words_of.call(clue)
      others.reject { |w| mine.include?(w.downcase) }
    end

    def words_issues(data, ded, at, topic, block, words)
      text = block['text']
      issues = []
      unless text.is_a?(String) && text.scan(PLACEHOLDER).size == 1
        issues << "❌ TP1 #{at}: with words, the block's text must hold {words} exactly once"
      end
      issues + table_issues(data, ded, at, topic, words, 'words', WORDS_MAX)
    end
  end
end
