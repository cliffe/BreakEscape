# frozen_string_literal: true

require 'set'
require 'zlib'
require_relative 'deduction_eval'
require_relative 'deduction_dealer'

module BreakEscape
  # Clues by topic (ENGINE_PLAN_A.md sections 1 and 2): a case with `social.deduction.topicClues` (a Hash) has every
  # suspect's location, interests and belongings dealt at game creation, and the people of the case answer questions
  # about each other from that deal. Innocents tell the truth; a cultist asked about a cultist (themselves included)
  # names a clue nobody holds this game.
  #
  # Plain Ruby, no Rails (like deduction_dealer.rb), so the validator, the tests and the game model all call it.
  # JSON-shaped and String-keyed. Every random draw goes through `rng.rand` (DeductionDealer.sample_n), so one seed gives
  # one deal on any Ruby.
  #
  # Without `topicClues` nothing here runs: every caller starts with `on?` and returns at once when it is false.
  #
  # The stored deal (`topicClues.dealt`, server-only, written by DeductionDeal#deal_topic_clues!):
  #   'seed'    Integer
  #   'k'       the cultist count drawn
  #   'attempt' the shuffle that met k (1-based)
  #   'tiles'   { suspect => { topic => [clue ids, index order] } }  cell tc_<suspect>_<topic>_<i> holds tiles[s][t][i]
  #   'guilty'  [suspects], in suspect order
  #   'undealt' { topic => [clue ids nobody holds this game] }   that game's lies
  #   'rows'    { reader id => [seed row ids] }                  added by the game model
  #
  # Relic quests (RELIC_PLAN.md with BE0's rulings of 27 Dec), opt-in, server-only config inside `topicClues`:
  #   "relicIndex": 1,                       optional, default 1: the interests cell a relic quest wants
  #   "relics": {                            one entry per interests clue id (key and ordinary), exactly those
  #     "<interests clue id>": { "name": "the drowned bell",        1..60 characters, scenario words
  #                              "items": ["relic_bell"] }          item ids, each placed once in a room container
  #   }
  # and `"relic": true` (with no `item`) on a suspect's quest in `deduction.quests.<s>`. A relic quest wants the clue
  # at tc_<s>_interests_<relicIndex>. At deal the dealer orders each relic suspect's interests so that every relic
  # suspect wants a different clue (no copies needed); a deal with no such order is drawn again. Asking
  # (`POST deduction/quest_ask`, the ink tag #quest_ask) stores the request and the server global pq_<s>_wants
  # (the clue id); the hand-in (`POST deduction/quest`) takes the first held id of that clue's `items`.
  # Neither `relics` nor `relicIndex` ever reaches the page.
  module TopicClues
    TOPICS = %w[location interests belongings].freeze
    RELIC_TOPIC = 'interests'
    DEFAULT_RELIC_INDEX = 1
    DEFAULT_RULES = { 'lieMargin' => 1, 'maxShuffles' => 2000 }.freeze

    class BadConfig < StandardError; end
    class DealFailed < StandardError; end

    Model = Struct.new(:ded, :tc, :suspects, :topics, :tiles, :key, :filler, :range, :lie_margin, :max_shuffles,
                       :hidden, :shown_at, :sight_cells, :opening, :post_cells, :relic_suspects, :relic_index,
                       keyword_init: true)

    module_function

    # ------------------------------------------------------------------ reading the scenario

    def config(data)
      ded = data.is_a?(Hash) && data['social'].is_a?(Hash) ? data['social']['deduction'] : nil
      tc = ded.is_a?(Hash) ? ded['topicClues'] : nil
      tc.is_a?(Hash) ? tc : nil
    end

    def on?(data)
      !config(data).nil?
    end

    # Every fact id the case lists in openers or storyMarks (cells and plain facts alike). [] without topicClues.
    def listed_fact_ids(data)
      tc = config(data)
      return [] unless tc

      ids = tc['openers'].is_a?(Hash) ? tc['openers'].values.flat_map { |l| l.is_a?(Array) ? l.grep(String) : [] } : []
      ids += tc['storyMarks'].values.grep(String) if tc['storyMarks'].is_a?(Hash)
      ids.reject(&:empty?).uniq
    end

    # The stored deal, or nil (no topicClues, or not dealt yet: the endpoints answer not_dealt, plan A 6.3).
    def dealt(data)
      d = config(data)&.dig('dealt')
      d.is_a?(Hash) && d['tiles'].is_a?(Hash) ? d : nil
    end

    def cell_id(suspect, topic, index)
      "tc_#{suspect}_#{topic}_#{index}"
    end

    def model(data)
      tc = config(data) or raise BadConfig, 'no social.deduction.topicClues'
      ded = data['social']['deduction']
      suspects = Array(ded['suspects']).select { |s| s.is_a?(String) }.uniq
      topics = Array(ded['slots']).filter_map { |y| y.is_a?(Hash) ? y['id'] : nil }
      raise BadConfig, "slots must be #{TOPICS.join(', ')}" unless topics.sort == TOPICS.sort

      tiles = tc['tiles'].is_a?(Hash) ? tc['tiles'] : {}
      raise BadConfig, 'tiles needs an integer 1..3 for every topic' unless topics.all? { |t| tiles[t].is_a?(Integer) && tiles[t].between?(1, 3) }

      clues = ded['clues'].is_a?(Hash) ? ded['clues'] : {}
      key = topics.to_h { |t| [t, []] }
      filler = topics.to_h { |t| [t, []] }
      clues.each do |c, d|
        next unless d.is_a?(Hash) && key.key?(d['slot'])

        if d.key?('count')
          raise BadConfig, "clue '#{c}' count must be an integer of at least 1" unless d['count'].is_a?(Integer) && d['count'] >= 1

          key[d['slot']] << [c, d['count']]
        else
          filler[d['slot']] << c
        end
      end
      range = cultist_range(tc, ded)
      raise BadConfig, 'cultists must be { min, max } with 1 <= min <= max <= suspects' unless range && range[0] >= 1 && range[1] <= suspects.size

      rules = DEFAULT_RULES.merge(tc['rules'].is_a?(Hash) ? tc['rules'] : {})
      Model.new(ded: ded, tc: tc, suspects: suspects, topics: topics, tiles: tiles, key: key, filler: filler, range: range,
                lie_margin: [rules['lieMargin'].to_i, 1].max, max_shuffles: rules['maxShuffles'].to_i,
                hidden: hidden_clues(tc), shown_at: reader_indices(tc), sight_cells: object_sight_cells(tc),
                opening: tc.dig('opening', 'cell'), post_cells: Set.new(TopicPostTexts.cells(data)),
                relic_suspects: relic_suspects(data, suspects), relic_index: relic_index(tc))
    end

    # ------------------------------------------------------------------ relic quests (RELIC_PLAN.md, BE0's rulings)

    # The interests index a relic quest wants (topicClues.relicIndex, default 1).
    def relic_index(tc)
      i = tc.is_a?(Hash) ? tc['relicIndex'] : nil
      i.is_a?(Integer) && i >= 0 ? i : DEFAULT_RELIC_INDEX
    end

    # The suspects (in suspect order) whose quest or favour (kind 'favour') wants a keepsake, when the case has
    # `relics`; else [].
    def relic_suspects(data, suspects = nil)
      tc = config(data)
      return [] unless tc && tc['relics'].is_a?(Hash)

      suspects ||= Array(data.dig('social', 'deduction', 'suspects')).grep(String).uniq
      suspects.select { |s| relic_owner(data, s) }
    end

    # 'quest', 'favour' or nil: which of the suspect's asks the keepsake belongs to.
    def relic_owner(data, suspect)
      quest = data.dig('social', 'deduction', 'quests', suspect)
      return 'quest' if quest.is_a?(Hash) && quest['relic'] == true

      favour = data.dig('social', 'deduction', 'favours', suspect)
      'favour' if favour.is_a?(Hash) && favour['kind'] == 'favour' && favour['relic'] == true
    end

    def relic_quest?(data, suspect)
      relic_suspects(data).include?(suspect)
    end

    # The interests clue id `suspect`'s relic quest wants this game, or nil (no relic quest, or not dealt).
    def wanted_relic(data, suspect)
      return nil unless relic_quest?(data, suspect)

      deal = dealt(data) or return nil
      clue = Array(deal.dig('tiles', suspect, RELIC_TOPIC))[relic_index(config(data))]
      clue.is_a?(String) ? clue : nil
    end

    # { 'name' =>, 'items' => [ids] } for an interests clue, or nil when not authored.
    def relic_for(data, clue)
      entry = config(data)&.dig('relics', clue)
      return nil unless entry.is_a?(Hash)

      items = Array(entry['items']).grep(String).reject(&:empty?)
      name = entry['name'].is_a?(String) ? entry['name'].strip[0, 60] : ''
      { 'name' => name.empty? ? clue : name, 'items' => items }
    end

    # BE0's ruling: orders each relic suspect's interests so that every relic suspect wants a different clue at
    # relic_index. Only swaps cells within one suspect's interests, so nobody's clues (and no guilt) change, and never
    # moves a hidden clue into a cell in sight (in_sight?). Every valid order is listed and one is drawn
    # evenly. Answers false (the attempt is drawn again) when none exists. Draws nothing without relic suspects.
    def order_relics!(m, tiles, rng)
      return true if m.relic_suspects.empty?

      t = RELIC_TOPIC
      ri = m.relic_index
      options = m.relic_suspects.map do |s|
        list = tiles[s][t]
        raise BadConfig, "relicIndex #{ri} is outside #{t} (#{list.size} cells)" if ri >= list.size

        (0...list.size).select { |i| relic_swap_ok?(m, s, list, i, ri) }
      end
      found = []
      walk = lambda do |k, used, picked|
        if k == options.size
          found << picked.dup
          return
        end
        list = tiles[m.relic_suspects[k]][t]
        options[k].each do |i|
          next if used.include?(list[i])

          used << list[i]
          picked << i
          walk.call(k + 1, used, picked)
          picked.pop
          used.delete(list[i])
        end
      end
      walk.call(0, Set.new, [])
      return false if found.empty?

      pick = found[rng.rand(found.size)]
      m.relic_suspects.each_with_index do |s, k|
        list = tiles[s][t]
        i = pick[k]
        list[i], list[ri] = list[ri], list[i]
      end
      true
    end

    # Whether swapping cells i and ri of `suspect`'s interests keeps every hidden clue out of sight.
    def relic_swap_ok?(m, suspect, list, i, ri)
      return true if i == ri

      after = list.dup
      after[i], after[ri] = after[ri], after[i]
      [i, ri].none? { |j| m.hidden.include?(after[j]) && in_sight?(m, suspect, RELIC_TOPIC, j) }
    end

    # The cultist count range: topicClues.cultists { min, max } (the author setting), else deduction.cultists, else 1 to 3.
    # A present but malformed value is not replaced by the next one: it comes back nil and model() refuses it.
    DEFAULT_CULTISTS = [1, 3].freeze

    def cultist_range(tc, ded)
      return DeductionDealer.range_of(tc['cultists']) if tc.key?('cultists')
      return DeductionDealer.range_of(ded['cultists']) if ded.key?('cultists')

      DEFAULT_CULTISTS.dup
    end

    # Clues marked `"hidden": true` in topicClues.clues (server-only, so the mark never reaches the page): kept out of
    # sight, so the dealer never puts one in a cell a reader lists, nor in the opening cell (CLUE_SET.md, the pendant).
    def hidden_clues(tc)
      clues = tc['clues'].is_a?(Hash) ? tc['clues'] : {}
      Set.new(clues.select { |_, e| e.is_a?(Hash) && e['hidden'] == true }.keys)
    end

    # { topic => Set of indices some reader lists }. A reader lists the cell at its (topic, index) for every suspect.
    def reader_indices(tc)
      readers = tc['readers'].is_a?(Hash) ? tc['readers'] : {}
      readers.each_value.with_object(Hash.new { |h, k| h[k] = Set.new }) do |r, out|
        out[r['topic']] << r['index'] if r.is_a?(Hash) && r['topic'].is_a?(String) && r['index'].is_a?(Integer)
      end
    end

    # Cell ids an objectTexts entry marked `"inSight": true` shows (a coat rail anyone can look at). Such a cell counts
    # as in sight like a reader's, so a hidden clue is never dealt there. An entry without the mark stays out of sight
    # (a locked bag): the hidden clue may land there, and finding it is the point.
    def object_sight_cells(tc)
      ot = tc['objectTexts'].is_a?(Hash) ? tc['objectTexts'] : {}
      Set.new(ot.each_value.filter_map { |e| e['cell'] if e.is_a?(Hash) && e['inSight'] == true && e['cell'].is_a?(String) })
    end

    # ------------------------------------------------------------------ dealing (plan A 2.2)

    # Draw order is fixed (k, then per attempt the topics in slot order), so one seed gives one deal. k is drawn evenly
    # from the range and the shuffles are rejected until exactly k suspects match a profile, which makes every k equally
    # likely and every deal with that k equally likely.
    #
    # Ordinary (filler) clues are drawn WITH repeats, one draw per cell left after the key copies (BE0's ruling after
    # Innsmouth's fit check, as clue_set_check.py deals its "final" row, where the balance was measured). An attempt is
    # drawn again when a suspect holds one clue twice in a topic or fewer than lieMargin (at least 1) kinds of a topic
    # go undealt, so a cultist always has a lie.
    def deal(data, seed:)
      m = model(data)
      rng = Random.new(seed)
      k = m.range[0] + rng.rand(m.range[1] - m.range[0] + 1)
      m.topics.each do |t|
        need = m.tiles[t] * m.suspects.size
        copies = m.key[t].sum { |_, n| n }
        raise BadConfig, "topic '#{t}' has #{copies} key copies for #{need} cells" if copies > need
        too_few = m.filler[t].size < m.lie_margin || (need > copies && m.filler[t].size <= m.lie_margin)
        raise BadConfig, "topic '#{t}' has too few ordinary clues to leave #{m.lie_margin} undealt" if too_few
      end
      m.max_shuffles.times do |attempt|
        tiles = draw_tiles(m, rng)
        next unless tiles && place_hidden!(m, tiles, rng)
        next if tiles.any? { |_, by_topic| by_topic.any? { |_, list| list.uniq.size != list.size } }

        undealt = m.topics.to_h { |t| [t, all_clues(m, t) - m.suspects.flat_map { |s| tiles[s][t] }] }
        next if undealt.any? { |_, list| list.size < m.lie_margin }

        evals = evaluate_dealt(m, tiles)
        guilty = m.suspects.select { |s| evals[s]['status'] == DeductionEval::GUILTY }
        next unless guilty.size == k
        next unless order_relics!(m, tiles, rng)

        return { 'seed' => seed, 'k' => k, 'attempt' => attempt + 1, 'tiles' => tiles, 'guilty' => guilty,
                 'undealt' => undealt }
      end
      raise DealFailed, "no deal with #{k} cultists in #{m.max_shuffles} shuffles"
    end

    def draw_tiles(m, rng)
      tiles = m.suspects.to_h { |s| [s, {}] }
      m.topics.each do |t|
        need = m.tiles[t] * m.suspects.size
        bag = m.key[t].flat_map { |c, n| [c] * n }
        bag += Array.new(need - bag.size) { m.filler[t][rng.rand(m.filler[t].size)] }
        bag = DeductionDealer.sample_n(rng, bag, bag.size)
        m.suspects.each_with_index { |s, j| tiles[s][t] = bag[j * m.tiles[t], m.tiles[t]] }
      end
      tiles
    end

    # Moves each hidden clue out of a cell in sight (one a reader lists, an inSight object's cell, a post's cell, or the opening cell)
    # into one of the same suspect's other cells of that topic that is out of sight, chosen evenly by the seed, swapping
    # the two clues. A hidden clue the draw already put out of sight stays, and the shuffle put it in each cell alike, so
    # it lands in any of that person's out-of-sight cells of the topic with the same chance. The suspect's clues are unchanged, so guilt is too, and the
    # result is the deal the plain draw gives when that draw is kept only if no hidden clue sits in sight. Answers false
    # (the attempt is drawn again) when a suspect has no free cell for it. Draws nothing when the case has no hidden clue,
    # so such deals are unchanged.
    def place_hidden!(m, tiles, rng)
      return true if m.hidden.empty?

      m.suspects.each do |s|
        m.topics.each do |t|
          list = tiles[s][t]
          seen = (0...list.size).select { |i| in_sight?(m, s, t, i) }
          seen.each do |i|
            next unless m.hidden.include?(list[i])

            free = (0...list.size).reject { |j| in_sight?(m, s, t, j) || m.hidden.include?(list[j]) }
            return false if free.empty?

            j = free[rng.rand(free.size)]
            list[i], list[j] = list[j], list[i]
          end
        end
      end
      true
    end

    def in_sight?(m, suspect, topic, index)
      cell = cell_id(suspect, topic, index)
      m.shown_at[topic].include?(index) || m.sight_cells.include?(cell) || m.opening == cell || m.post_cells.include?(cell)
    end

    def all_clues(m, topic)
      m.key[topic].map(&:first) + m.filler[topic]
    end

    # Every suspect's evaluation with every cell held: each rule is T or F, so a suspect is guilty or clear.
    def evaluate_dealt(m, tiles)
      facts = dealt_facts(m, tiles)
      evals = DeductionEval.evaluate_all(facts.keys, m.ded, facts)
      raise BadConfig, 'a profile rule is malformed' if evals.nil?
      raise BadConfig, 'a profile names a clue outside the case' if evals.values.any? { |e| e['status'] == DeductionEval::OPEN }

      evals
    end

    def dealt_facts(m, tiles)
      m.suspects.each_with_object({}) do |s, out|
        m.topics.each do |t|
          tiles[s][t].each_with_index do |c, i|
            out[cell_id(s, t, i)] = { 'deduction' => { 'suspect' => s, 'clue' => c } }
          end
        end
      end
    end

    # { suspect => first matching profile id, or nil }, as DeductionDealer.solution_for shapes it.
    def solution_for(data, deal)
      m = model(data)
      evals = evaluate_dealt(m, deal['tiles'])
      m.suspects.to_h { |s| [s, evals[s]['status'] == DeductionEval::GUILTY ? evals[s]['matched'] : nil] }
    end

    # ------------------------------------------------------------------ answers (plan A 2.3, BE0's ruling)

    # The answer `speaker` gives about `about`'s `topic`: { 'clue' => id, 'lie' => bool }. Only `clue` may leave the
    # server. A cultist asked about a cultist (themselves included) lies; everyone else tells the truth.
    #
    # Truth: one of `about`'s dealt clues for the topic whose cell is not in `held` (the cells the player has for certain).
    # When every cell of that person and topic is held there is no answer (nil), for a liar too. Lie: one of the topic's undealt clues. Both lists are built on
    # every call and one draw picks from the one used, from a generator seeded by the stored seed and the question. The
    # endpoint stores the first answer in `heard` and replays it, so a later change in `held` never changes an answer.
    def answer(data, speaker:, about:, topic:, held:)
      deal = dealt(data) or raise BadConfig, 'not dealt'
      held_set = held.is_a?(Set) ? held : Set.new(Array(held))
      dealt_list = Array(deal.dig('tiles', about, topic))
      raise BadConfig, "no dealt #{topic} for '#{about}'" if dealt_list.empty?

      unheld = dealt_list.each_with_index.reject { |_, i| held_set.include?(cell_id(about, topic, i)) }.map(&:first)
      return nil if unheld.empty?

      lies = Array(deal.dig('undealt', topic))
      guilty = Array(deal['guilty'])
      lie = guilty.include?(speaker) && guilty.include?(about)
      list = lie ? lies : unheld
      raise BadConfig, "no undealt #{topic} clue to lie with" if list.empty?

      rng = Random.new(Zlib.crc32("#{deal['seed']}/#{speaker}/#{about}/#{topic}"))
      { 'clue' => list[rng.rand(list.size)], 'lie' => lie }
    end

    # The spoken line for an answer: `saidSelf` when the speaker answers about themselves and the clue has one, else `said`.
    def said_line(data, clue, self_answer:)
      entry = config(data)&.dig('clues', clue)
      return nil unless entry.is_a?(Hash)

      self_answer && entry['saidSelf'].is_a?(String) ? entry['saidSelf'] : entry['said']
    end

    # ------------------------------------------------------------------ break-in and readers (plan A 2.4, 2.5)

    # The cell a break-in pick reveals: the lowest-index cell of the suspect and topic not in `held`; nil when all are held.
    def tile_for_pick(data, held, suspect, topic)
      held_set = held.is_a?(Set) ? held : Set.new(Array(held))
      n = config(data)&.dig('tiles', topic)
      return nil unless n.is_a?(Integer)

      (0...n).map { |i| cell_id(suspect, topic, i) }.find { |id| !held_set.include?(id) }
    end

    # A pick reader (RULES_V63_SPEC.md section 1): a reader on `location` shows one person's row, chosen once by the
    # player. Decided by the topic dealt, never by the reader's type or a flag.
    def pick_reader?(data, reader_id)
      reader = config(data)&.dig('readers', reader_id)
      reader.is_a?(Hash) && reader['topic'] == 'location'
    end

    # The cells a read of `reader_id` may earn: each suspect's cell at the reader's (topic, index) whose dealt clue the
    # reader shows in words (a string). A null ("not seen") row earns nothing. A pick reader earns only the picked
    # suspect's cell (`picked:`, the stored pick; nil before it), words or not: a pick always records the true place.
    def reader_earns(data, reader_id, picked: nil)
      reader = config(data)&.dig('readers', reader_id)
      deal = dealt(data)
      return [] unless reader.is_a?(Hash) && deal

      if reader['topic'] == 'location'
        suspects = Array(data.dig('social', 'deduction', 'suspects'))
        return [] unless picked.is_a?(String) && suspects.include?(picked)

        clue = Array(deal.dig('tiles', picked, 'location'))[reader['index'].to_i]
        return clue ? [cell_id(picked, 'location', reader['index'].to_i)] : []
      end

      words = reader['words'].is_a?(Hash) ? reader['words'] : {}
      Array(data.dig('social', 'deduction', 'suspects')).filter_map do |s|
        clue = Array(deal.dig('tiles', s, reader['topic']))[reader['index'].to_i]
        cell_id(s, reader['topic'], reader['index'].to_i) if clue && words[clue].is_a?(String)
      end
    end

    # One seed row per suspect, in suspect order, for a reader (plan A 2.5 step 2). `names` maps suspect id to display name.
    def reader_rows(data, reader_id, deal, names)
      reader = config(data).dig('readers', reader_id)
      raise BadConfig, "reader '#{reader_id}' is not a Hash" unless reader.is_a?(Hash) && reader['row'].is_a?(Hash)

      words = reader['words'].is_a?(Hash) ? reader['words'] : {}
      row_vars = reader['rowVars'].is_a?(Hash) ? reader['rowVars'] : {}
      Array(data.dig('social', 'deduction', 'suspects')).map do |s|
        clue = Array(deal.dig('tiles', s, reader['topic']))[reader['index'].to_i]
        shown = words[clue].is_a?(String) ? words[clue] : reader['notSeen']
        own = row_vars[s].is_a?(Hash) ? row_vars[s] : {}
        vars = own.merge('suspect' => s, 'name' => names[s] || s, 'words' => shown.to_s)
        DeductionDealer.fill_row(reader['row'], vars)
      end
    end

    # ------------------------------------------------------------------ engine-set ink VARs (plan A 1.5, plan B 5.7)

    # Every ink VAR name the engine sets in this case. The validator refuses an ink `VAR tc_...` not on this list.
    def ink_var_names(data)
      return [] unless on?(data)

      suspects = Array(data.dig('social', 'deduction', 'suspects')).select { |s| s.is_a?(String) }
      per = suspects.flat_map do |s|
        ["tc_open_#{s}", "tc_mark_#{s}", "tc_held_#{s}"] + TOPICS.map { |t| "tc_held_#{s}_#{t}" }
      end
      per + TOPICS.map { |t| "tc_held_#{t}" } + %w[tc_openers tc_breakins tc_asked]
    end
  end
end

require_relative 'topic_post_texts' # postTexts cells are in sight too; loaded last, as it builds on TopicClues
