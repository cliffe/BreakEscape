# frozen_string_literal: true

require 'set'

module BreakEscape
  # The dealer for a case with `social.deduction.roleSets` (personal-quests plan 3.2, 3.3, 4.7).
  #
  # Plain Ruby, no Rails and no ActiveSupport: the validator, the tests and (slice 3) the game-creation concern all call
  # it. Everything is JSON-shaped and String-keyed. Nothing here is written for one scenario: the suspect pool is
  # `social.deduction.suspects`, the slots are the keys of `roleSets.cells`, and every number (count range, gate, marks per
  # cultist, herring range, hearsay truth rate, tide amounts, thresholds) is read from the scenario with the plan's value
  # as the default. An owner call (Q1 to Q4) can only change data.
  #
  # A *deal* is a Hash:
  #   'seed'    Integer or nil (a fixture)
  #   'guilty'  [member ids]
  #   'marks'   { member => [slots] }  cultists (marksPerCultist slots) and herrings (one slot); nobody else has a key
  #   'clean'   { member => { slot => clean value key } }
  #   'wording' { "member/slot" => index into that cell's template variants }
  #   'hearsay' { card id => true | false }  (true: the card states the cell's real value)
  #
  # Cells are `mark` or `clean`. A member with `circleAt` marks is in the circle; with `clearAt` clean cells, cleared.
  module DeductionDealer
    DEFAULT_RULES = {
      'marksPerCultist' => 2,
      'maxGeneralMarks' => 1,
      'herrings' => [1, 2],
      'herringMarks' => 1,
      'hearsayTrue' => 0.75,
      'stepsPerMember' => 2,
      'maxRangeProven' => [1, 3]
    }.freeze

    # Plan 1.5, section "Q2 a": the starting numbers. The slice-4 and slice-7 code reads them through `tide`.
    DEFAULT_TIDE = {
      'reveal' => 20, 'help' => -8, 'staff' => -4, 'beatCultist' => -12, 'wrongKo' => 25, 'lostFight' => 5
    }.freeze

    NOTE_MAX_LINES = 4
    PLACEHOLDER = /\{([A-Za-z_][A-Za-z0-9_]*)\}/.freeze

    # Raised for a range the validator has not proven (or a malformed one).
    class RangeRefused < StandardError; end
    # Raised when a fixture or a roleSets block cannot be read at all.
    class BadRoleSets < StandardError; end

    Failure = Struct.new(:rule, :message) do
      def to_s
        "#{rule}: #{message}"
      end
    end

    # The scenario's roleSets read once: everything the rules need, no per-deal work.
    Model = Struct.new(:ded, :rs, :rules, :members, :slots, :cells, :quest_only, :general, :range, :proven, :gate, :gates,
                       keyword_init: true)

    module_function

    # ------------------------------------------------------------------ reading the scenario

    def role_sets?(scenario)
      !role_sets_hash(scenario).nil?
    end

    def role_sets_hash(scenario)
      rs = scenario.is_a?(Hash) && scenario['social'].is_a?(Hash) && scenario['social']['deduction'].is_a?(Hash) &&
           scenario['social']['deduction']['roleSets']
      rs.is_a?(Hash) ? rs : nil
    end

    def model(scenario)
      rs = role_sets_hash(scenario) or raise BadRoleSets, 'no social.deduction.roleSets'
      ded = scenario['social']['deduction']
      rules = DEFAULT_RULES.merge(rs['rules'].is_a?(Hash) ? rs['rules'] : {})
      members = Array(ded['suspects']).select { |s| s.is_a?(String) }.uniq
      cells = rs['cells'].is_a?(Hash) ? rs['cells'] : {}
      slots = cells.values.select { |v| v.is_a?(Hash) }.flat_map(&:keys).uniq
      slots = Array(rs['slotOrder']) if rs['slotOrder'].is_a?(Array)
      quest_only = members.to_h { |m| [m, Array((rs['questOnly'] || {})[m]).map(&:to_s)] }
      general = members.to_h { |m| [m, slots - quest_only[m]] }
      Model.new(ded: ded, rs: rs, rules: rules, members: members, slots: slots, cells: cells, quest_only: quest_only,
                general: general, range: range_of(ded['cultists']), proven: range_of(rules['maxRangeProven']),
                gate: ded['gate'], gates: ded['gates'].is_a?(Hash) ? ded['gates'] : {})
    end

    # [min, max] from { min, max } or [min, max]; nil when it is not one.
    def range_of(value)
      pair = case value
             when Hash then [value['min'], value['max']]
             when Array then value.first(2)
             end
      return nil unless pair && pair.size == 2 && pair.all?(Integer) && pair[0] >= 0 && pair[0] <= pair[1]

      pair
    end

    # The count range a deal draws from: the scenario's own, or `requested` (a later player setting), which must lie inside
    # the range the validator proved. A range outside `maxRangeProven` is refused, never clamped silently.
    def resolve_range(model, requested = nil)
      proven = model.proven or raise RangeRefused, 'maxRangeProven is missing or malformed'
      base = model.range or raise RangeRefused, 'cultists must be { min, max } with 0 <= min <= max'
      want = requested.nil? ? base : (range_of(requested) or raise RangeRefused, "range #{requested.inspect} is not { min, max }")
      unless want[0] >= proven[0] && want[1] <= proven[1]
        raise RangeRefused, "range #{want.join('..')} is outside maxRangeProven #{proven.join('..')}"
      end
      if want[1] > model.members.size
        raise RangeRefused, "range #{want.join('..')} exceeds the #{model.members.size} suspects"
      end

      want
    end

    # The gate for a range maximum: a range-specific `gates` entry, else the one `gate`.
    def gate_for(model, max)
      g = model.gates[max.to_s]
      g.nil? ? model.gate : g
    end

    def tide(scenario)
      rs = role_sets_hash(scenario) || {}
      DEFAULT_TIDE.merge(rs['tide'].is_a?(Hash) ? rs['tide'] : {})
    end

    # ------------------------------------------------------------------ dealing

    # Plan 3.2 steps 1 to 5. The draw order is fixed (count, cultists, marks, herring count, herrings, hearsay, wording,
    # clean values) so one seed always gives one deal, and the herring count is drawn without looking at k: its upper bound
    # is min(max, suspects - k), which is the plain `max` whenever there are at least that many innocents.
    def deal(scenario, seed:, range: nil)
      m = model(scenario)
      r = resolve_range(m, range)
      rng = Random.new(seed)
      k = r[0] + rng.rand(r[1] - r[0] + 1)
      guilty = m.members.shuffle(random: rng).first(k).sort_by { |g| m.members.index(g) }
      marks = {}
      guilty.each { |g| marks[g] = mark_options(m, g).sample(random: rng) }
      lo, hi = herring_bounds(m, k)
      h = hi < lo ? 0 : lo + rng.rand(hi - lo + 1)
      m.members.reject { |x| guilty.include?(x) }.shuffle(random: rng).first(h).each do |x|
        marks[x] = m.slots.sample(m.rules['herringMarks'], random: rng).sort_by { |s| m.slots.index(s) }
      end
      finish(m, { 'seed' => seed, 'guilty' => guilty, 'marks' => marks }, rng)
    end

    def herring_bounds(model, k)
      lo, hi = Array(model.rules['herrings']).first(2)
      lo = lo.to_i
      hi = [hi.to_i, model.members.size - k].min
      [lo, hi]
    end

    # Every slot set a member can be dealt as a cultist: marksPerCultist slots, at most maxGeneralMarks of them general for
    # that member (general slots differ per member, because questOnly does).
    def mark_options(model, member)
      model.slots.combination(model.rules['marksPerCultist']).select do |combo|
        combo.count { |s| model.general[member].include?(s) } <= model.rules['maxGeneralMarks']
      end
    end

    # Fill the parts of a deal that are not roles: hearsay truth, wording, clean values (drawn from rng, or the defaults
    # for a fixture and for the enumeration).
    def finish(model, deal, rng)
      deal = deal.dup
      deal['hearsay'] ||= hearsay_cards(model).to_h { |c| [c['id'], rng ? rng.rand < model.rules['hearsayTrue'].to_f : true] }
      deal['wording'] ||= {}
      deal['clean'] ||= {}
      model.members.each do |mem|
        model.slots.each do |s|
          next if (deal['marks'][mem] || []).include?(s)

          options = clean_options(model, mem, s)
          key = options.empty? ? nil : (rng ? options.sample(random: rng) : options.first)
          (deal['clean'][mem] ||= {})[s] = key unless key.nil?
        end
      end
      model.members.each do |mem|
        model.slots.each do |s|
          n = variants(model, mem, s, deal).size
          deal['wording']["#{mem}/#{s}"] ||= n > 1 && rng ? rng.rand(n) : 0
        end
      end
      deal
    end

    def clean_options(model, member, slot)
      v = ((model.rs['cleanFor'] || {})[member] || {})[slot]
      v.is_a?(Array) ? v.map(&:to_s) : (v.nil? ? [] : [v.to_s])
    end

    # ------------------------------------------------------------------ fixtures

    def fixtures(scenario)
      Array((role_sets_hash(scenario) || {})['fixtures']).select { |f| f.is_a?(Hash) }
    end

    def fixture_deal(scenario, id)
      m = model(scenario)
      f = fixtures(scenario).find { |x| x['id'] == id } or raise BadRoleSets, "no fixture '#{id}'"
      deal = { 'seed' => nil, 'guilty' => Array(f['guilty']), 'marks' => (f['marks'] || {}).transform_values { |v| Array(v) } }
      deal['hearsay'] = f['hearsay'] if f['hearsay'].is_a?(Hash)
      deal['clean'] = f['clean'] if f['clean'].is_a?(Hash)
      deal['wording'] = f['wording'] if f['wording'].is_a?(Hash)
      finish(m, deal, nil)
    end

    # ------------------------------------------------------------------ enumeration

    # Every deal the rules can draw for the range (hearsay, wording and clean values are not enumerated: they never change a
    # rule's answer, and the static checks cover every variant). Yields one deal at a time; returns the count.
    def each_deal(scenario, range: nil, model: nil)
      return enum_for(:each_deal, scenario, range: range, model: model) unless block_given?

      m = model || model(scenario)
      r = resolve_range(m, range)
      count = 0
      (r[0]..r[1]).each do |k|
        m.members.combination(k).each do |guilty|
          per_cultist = guilty.map { |g| mark_options(m, g) }
          product(per_cultist).each do |cultist_marks|
            innocents = m.members - guilty
            lo, hi = herring_bounds(m, k)
            (lo..hi).each do |h|
              innocents.combination(h).each do |herds|
                product(herds.map { m.slots.combination(m.rules['herringMarks']).to_a }).each do |herd_marks|
                  marks = guilty.zip(cultist_marks).to_h
                  herds.zip(herd_marks).each { |x, s| marks[x] = s }
                  yield finish(m, { 'seed' => nil, 'guilty' => guilty, 'marks' => marks }, nil)
                  count += 1
                end
              end
            end
          end
        end
      end
      count
    end

    # Cartesian product of a list of lists ([] gives [[]]).
    def product(lists)
      lists.reduce([[]]) { |acc, list| acc.flat_map { |prefix| list.map { |x| prefix + [x] } } }
    end

    # ------------------------------------------------------------------ evidence model

    def cell_state(deal, member, slot)
      (deal['marks'][member] || []).include?(slot) ? :mark : :clean
    end

    # { member => [circle?, cleared?, marks, clean] } over the revealed slots per member.
    def rows(model, deal, revealed)
      circle_at = model.rules['circleAt'] || model.rules['marksPerCultist']
      clear_at = model.rules['clearAt'] || 3
      model.members.to_h do |mem|
        shown = revealed.fetch(mem, [])
        marks = shown.count { |s| cell_state(deal, mem, s) == :mark }
        clean = shown.size - marks
        [mem, { circle: marks >= circle_at, cleared: clean >= clear_at, marks: marks, clean: clean }]
      end
    end

    def reveal_general(model)
      model.members.to_h { |mem| [mem, model.general[mem]] }
    end

    def reveal_all(model)
      model.members.to_h { |mem| [mem, model.slots] }
    end

    def reveal_opening(model)
      open = Array(model.rs['openingCells']).map(&:to_s)
      model.members.to_h do |mem|
        [mem, model.slots.select { |s| open.include?((model.cells[mem] || {})[s].to_s) }]
      end
    end

    # ------------------------------------------------------------------ templates and rendering

    def variants(model, member, slot, deal)
      t = (model.rs['templates'] || {})[slot]
      return [] unless t.is_a?(Hash)

      node = if cell_state(deal, member, slot) == :mark
               t['mark']
             else
               (t['clean'] || {})[(deal['clean'][member] || {})[slot].to_s]
             end
      case node
      when Hash then [node]
      when Array then node.select { |x| x.is_a?(Hash) }
      else []
      end
    end

    def vars_for(model, member)
      base = model.rs['dealVars'].is_a?(Hash) ? model.rs['dealVars'] : {}
      (base['*'].is_a?(Hash) ? base['*'] : {}).merge(base[member].is_a?(Hash) ? base[member] : {})
    end

    # nil when a placeholder has no value.
    def fill(line, vars)
      missing = false
      out = line.to_s.gsub(PLACEHOLDER) do
        name = Regexp.last_match(1)
        vars.key?(name) ? vars[name].to_s : (missing = true; '')
      end
      missing ? nil : out
    end

    # { cell id => { 'clue' =>, 'lines' => } } for every cell, the notes slice 3 writes into the scenario.
    def render_notes(scenario, deal)
      m = model(scenario)
      out = {}
      m.members.each do |mem|
        m.slots.each do |s|
          cell = (m.cells[mem] || {})[s] or next
          vs = variants(m, mem, s, deal)
          v = vs[deal['wording']["#{mem}/#{s}"].to_i] || vs.first or next
          out[cell] = { 'clue' => v['clue'], 'lines' => Array(v['lines']).map { |l| fill(l, vars_for(m, mem)) } }
        end
      end
      out
    end

    # The rows a document shows for a deal: [{ 'member' =>, 'slot' =>, 'lines' => }]. Only the document's own members.
    def render_document(scenario, deal, doc_id)
      m = model(scenario)
      doc = (m.rs['documents'] || {})[doc_id] or raise BadRoleSets, "no document '#{doc_id}'"
      listed = doc['member'] ? [doc['member']] : Array(doc['members'])
      listed.filter_map do |mem|
        vs = variants(m, mem, doc['slot'], deal)
        v = vs[deal['wording']["#{mem}/#{doc['slot']}"].to_i] || vs.first or next
        { 'member' => mem, 'slot' => doc['slot'], 'lines' => Array(v['lines']).map { |l| fill(l, vars_for(m, mem)) } }
      end
    end

    # { card id => { 'text' =>, 'truth' =>, 'debriefText' => } }: a true card states the cell's real value, a false one the
    # opposite. A false card keeps its debriefText for the final report.
    def render_hearsay(scenario, deal)
      m = model(scenario)
      hearsay_cards(m).to_h do |c|
        from = c['dealFrom'] || {}
        truth = deal['hearsay'][c['id']] != false
        real = cell_state(deal, from['subject'], from['slot'])
        says = truth ? real : (real == :mark ? :clean : :mark)
        text = (c['text'] || {})[says.to_s]
        [c['id'], { 'text' => text, 'truth' => truth, 'debriefText' => truth ? nil : c['debriefText'] }]
      end
    end

    def hearsay_cards(model)
      Array(model.rs['hearsay']).select { |c| c.is_a?(Hash) && c['id'] }
    end

    # The solution the case grades against: guilty members get the profile named by `profile` (default "cultist").
    def solution_for(scenario, deal)
      m = model(scenario)
      profile = m.rs['profile'] || 'cultist'
      m.members.to_h { |mem| [mem, deal['guilty'].include?(mem) ? profile : nil] }
    end

    # ------------------------------------------------------------------ the rules

    # All failures for one deal (the static ones too). `range` is the count range the deal was drawn for.
    def check(scenario, deal, range: nil, model: nil)
      m = model || self.model(scenario)
      static_failures(scenario, m) + deal_failures(m, deal, range || m.range)
    end

    # Rules that read only the scenario's data (R3, R6, R7, R8 templates, R10 cards, R11 lists, R12 and the range).
    def static_failures(scenario, model = nil)
      m = model || self.model(scenario)
      f = []
      f.concat(range_failures(m))
      f.concat(r3(m))
      f.concat(r6(m))
      f.concat(r7(m))
      f.concat(r8_static(scenario, m))
      f.concat(r10_static(m))
      f.concat(r11_static(m))
      f.concat(r12_static(m))
      f
    end

    def deal_failures(m, deal, range)
      f = []
      f.concat(r1(m, deal, range))
      f.concat(r2(m, deal))
      f.concat(r4(m, deal))
      f.concat(r5(m, deal))
      f.concat(r8_deal(m, deal))
      f.concat(r9(m, deal))
      f.concat(r10_deal(m, deal))
      f.concat(r11_deal(m, deal))
      f.concat(r12_deal(m, deal, range))
      f
    end

    def fail_(rule, msg)
      Failure.new(rule, msg)
    end

    def range_failures(m)
      f = []
      f << fail_('range', 'cultists must be { min, max } with 0 <= min <= max') unless m.range
      f << fail_('range', 'roleSets.rules.maxRangeProven must be [min, max]') unless m.proven
      if m.range && m.proven && !(m.range[0] >= m.proven[0] && m.range[1] <= m.proven[1])
        f << fail_('range', "cultists #{m.range.join('..')} is outside maxRangeProven #{m.proven.join('..')}")
      end
      f << fail_('range', 'gate must be a whole number from 0') unless m.gate.is_a?(Integer) && m.gate >= 0
      f << fail_('range', 'roleSets.cells is empty or the suspect pool is empty') if m.members.empty? || m.slots.empty?
      f
    end

    # R1 Each cultist has exactly marksPerCultist marks, in different slots, at most maxGeneralMarks general; each innocent
    # has at most herringMarks. The guilty count is inside the range.
    def r1(m, deal, range)
      f = []
      guilty = deal['guilty']
      f << fail_('R1', "#{guilty.size} cultists is outside #{range.join('..')}") if range && !(range[0]..range[1]).cover?(guilty.size)
      f << fail_('R1', 'a cultist is listed twice') if guilty.uniq.size != guilty.size
      m.members.each do |mem|
        marks = deal['marks'][mem] || []
        f << fail_('R1', "#{mem} has a mark in a slot twice") if marks.uniq.size != marks.size
        f << fail_('R1', "#{mem} has a mark in an unknown slot") unless marks.all? { |s| m.slots.include?(s) }
        if guilty.include?(mem)
          f << fail_('R1', "cultist #{mem} has #{marks.size} marks, not #{m.rules['marksPerCultist']}") if marks.size != m.rules['marksPerCultist']
          general = marks.count { |s| m.general[mem].include?(s) }
          f << fail_('R1', "cultist #{mem} has #{general} general marks (max #{m.rules['maxGeneralMarks']})") if general > m.rules['maxGeneralMarks']
        elsif marks.size > m.rules['herringMarks']
          f << fail_('R1', "innocent #{mem} has #{marks.size} marks (max #{m.rules['herringMarks']})")
        end
      end
      (deal['marks'].keys - m.members).each { |x| f << fail_('R1', "marks for #{x}, who is not a suspect") }
      (guilty - m.members).each { |x| f << fail_('R1', "#{x} is not a suspect") }
      f
    end

    # R2 Evidence before commitment: every step done, every staff reward and general tool, no catches: cultists in the
    # circle, innocents cleared.
    def r2(m, deal)
      rows = rows(m, deal, reveal_all(m))
      m.members.filter_map do |mem|
        r = rows[mem]
        if deal['guilty'].include?(mem)
          fail_('R2', "cultist #{mem} shows #{r[:marks]} marks with every step done") unless r[:circle]
        else
          fail_('R2', "innocent #{mem} shows #{r[:clean]} clean cells with every step done") unless r[:cleared]
        end
      end
    end

    # R3 Each member's own steps reach exactly their quest-only pair (and there are stepsPerMember of them).
    def r3(m)
      steps = m.rs['steps'].is_a?(Hash) ? m.rs['steps'] : {}
      m.members.flat_map do |mem|
        list = steps[mem].is_a?(Array) ? steps[mem] : nil
        next [fail_('R3', "#{mem} has no steps list")] unless list

        reach = list.flat_map { |s| Array(s) }.map(&:to_s)
        out = []
        out << fail_('R3', "#{mem} has #{list.size} steps, not #{m.rules['stepsPerMember']}") if list.size != m.rules['stepsPerMember']
        if reach.to_set != m.quest_only[mem].to_set
          out << fail_('R3', "#{mem} steps reach #{reach.sort.inspect}, quest-only is #{m.quest_only[mem].sort.inspect}")
        end
        out << fail_('R3', "#{mem} has a step that reaches nothing") if list.any? { |s| Array(s).empty? }
        out
      end
    end

    # R4 The opening settles nobody: before any step or staff reward no row reads (the opening cells, none by default).
    def r4(m, deal)
      rows = rows(m, deal, reveal_opening(m))
      m.members.filter_map do |mem|
        fail_('R4', "#{mem} is settled by the opening cells") if rows[mem][:circle] || rows[mem][:cleared]
      end
    end

    # R5 General tools and staff rewards alone settle no cultist and clear no innocent.
    def r5(m, deal)
      rows = rows(m, deal, reveal_general(m))
      m.members.filter_map do |mem|
        r = rows[mem]
        fail_('R5', "#{mem} is settled by general tools alone (marks #{r[:marks]}, clean #{r[:clean]})") if r[:circle] || r[:cleared]
      end
    end

    # R6 No hand-in or settle effect targets another member's cell, global or row. An effect lists `targets`: cell ids and
    # suspect ids (rows), plus `globals` named for a member by `memberOf` (a global's owner), all checked against the owner.
    def r6(m)
      effects = m.rs['effects'].is_a?(Hash) ? m.rs['effects'] : {}
      owner = {}
      m.members.each { |mem| (m.cells[mem] || {}).each_value { |c| owner[c] = mem } }
      member_of = m.rs['memberOf'].is_a?(Hash) ? m.rs['memberOf'] : {}
      effects.flat_map do |mem, e|
        Array(e.is_a?(Hash) ? e['targets'] : nil).filter_map do |t|
          who = owner[t] || (m.members.include?(t) ? t : member_of[t])
          fail_('R6', "#{mem} effect targets #{t}, which belongs to #{who}") if who && who != mem
        end
      end
    end

    # R7 Every member has exactly cellsPerMember cells (one per slot, default every slot), no cell id twice.
    def r7(m)
      want = m.rules['cellsPerMember'] || m.slots.size
      seen = Hash.new(0)
      f = m.members.flat_map do |mem|
        have = (m.cells[mem] || {}).keys
        out = []
        out << fail_('R7', "#{mem} has #{have.size} cells, not #{want}") if have.size != want
        out << fail_('R7', "#{mem} lacks a cell for #{(m.slots - have).inspect}") unless (m.slots - have).empty?
        (m.cells[mem] || {}).each_value { |c| seen[c] += 1 }
        out
      end
      f + seen.select { |_, n| n > 1 }.keys.map { |c| fail_('R7', "cell id #{c} is used more than once") }
    end

    # R8 (static) Templates: every slot has a mark template and every clean value in use; clue ids exist; lines resolve and
    # fit four lines; every variant of every member.
    def r8_static(scenario, m)
      f = []
      clues = scenario.dig('social', 'deduction', 'clues')
      facts = scenario.dig('social', 'intelFacts')
      templates = m.rs['templates'].is_a?(Hash) ? m.rs['templates'] : {}
      m.members.each do |mem|
        m.slots.each do |s|
          cell = (m.cells[mem] || {})[s]
          f << fail_('R8', "cell #{cell} (#{mem} #{s}) is not an intelFact") if cell && facts.is_a?(Hash) && !facts.key?(cell)
          t = templates[s]
          unless t.is_a?(Hash)
            f << fail_('R8', "no template for slot #{s}")
            next
          end
          nodes = [[:mark, t['mark']]]
          options = clean_options(m, mem, s)
          f << fail_('R8', "#{mem} has no clean value for slot #{s}") if options.empty?
          options.each { |o| nodes << [:"clean #{o}", (t['clean'] || {})[o]] }
          nodes.each do |label, node|
            list = node.is_a?(Array) ? node : [node]
            f << fail_('R8', "#{s} #{label} has no template") if list.compact.empty?
            list.compact.each do |v|
              f.concat(note_failures("#{s} #{label} for #{mem}", v, vars_for(m, mem), clues))
            end
          end
        end
      end
      f
    end

    def note_failures(label, v, vars, clues)
      return [fail_('R8', "#{label} is not an object")] unless v.is_a?(Hash)

      f = []
      f << fail_('R8', "#{label} has no clue id") unless v['clue'].is_a?(String) && !v['clue'].empty?
      f << fail_('R8', "#{label}: clue #{v['clue']} is not in social.deduction.clues") if clues.is_a?(Hash) && v['clue'] && !clues.key?(v['clue'])
      lines = v['lines']
      f << fail_('R8', "#{label} has no lines") unless lines.is_a?(Array) && !lines.empty?
      f << fail_('R8', "#{label} has #{Array(lines).size} lines (max #{NOTE_MAX_LINES})") if lines.is_a?(Array) && lines.size > NOTE_MAX_LINES
      Array(lines).each do |l|
        f << fail_('R8', "#{label}: line #{l.inspect} has an unresolved placeholder") if fill(l, vars).nil?
      end
      f
    end

    # R8 (per deal) The drawn wording index and clean value exist.
    def r8_deal(m, deal)
      f = []
      m.members.each do |mem|
        m.slots.each do |s|
          vs = variants(m, mem, s, deal)
          idx = (deal['wording'] || {})["#{mem}/#{s}"].to_i
          f << fail_('R8', "#{mem} #{s}: no template variant #{idx}") if vs[idx].nil?
        end
      end
      f
    end

    # R9 At least one innocent per deal carries a herring.
    def r9(m, deal)
      herrings = deal['marks'].count { |mem, marks| !deal['guilty'].include?(mem) && !marks.empty? }
      herrings >= 1 ? [] : [fail_('R9', 'no innocent carries a herring')]
    end

    # R10 (static) Hearsay: one card per quest-only cell, the same set in every deal; each card states both the mark and the
    # clean value, and nothing else reads it.
    def r10_static(m)
      cards = hearsay_cards(m)
      return [] if cards.empty? && !m.rs.key?('hearsay')

      f = []
      want = m.members.flat_map { |mem| m.quest_only[mem].map { |s| [mem, s] } }
      have = cards.map { |c| [(c['dealFrom'] || {})['subject'], (c['dealFrom'] || {})['slot']] }
      f << fail_('R10', 'a hearsay card repeats a quest-only cell') if have.uniq.size != have.size
      (have - want).each { |mem, s| f << fail_('R10', "hearsay card on #{mem} #{s}, which is not a quest-only cell") }
      (want - have).each { |mem, s| f << fail_('R10', "no hearsay card for quest-only cell #{mem} #{s}") }
      cards.each do |c|
        %w[mark clean].each do |k|
          f << fail_('R10', "card #{c['id']} has no '#{k}' text") unless c['text'].is_a?(Hash) && c['text'][k].is_a?(String) && !c['text'][k].empty?
        end
      end
      p = m.rules['hearsayTrue']
      f << fail_('R10', 'hearsayTrue must be a number from 0 to 1') unless p.is_a?(Numeric) && p >= 0 && p <= 1
      f
    end

    # R10 (per deal) every card has a dealt truth; the rules above give the same answer with hearsay removed.
    def r10_deal(m, deal)
      f = []
      hearsay_cards(m).each do |c|
        f << fail_('R10', "card #{c['id']} has no dealt truth") unless [true, false].include?((deal['hearsay'] || {})[c['id']])
      end
      bare = deal.merge('hearsay' => {})
      if r1(m, bare, nil) != r1(m, deal, nil) || r2(m, bare) != r2(m, deal) || r5(m, bare) != r5(m, deal)
        f << fail_('R10', 'a rule changes when hearsay is removed')
      end
      f
    end

    # R11 (static) A general document lists exactly the members for whom its slot is general, in a fixed list.
    def r11_static(m)
      docs = m.rs['documents'].is_a?(Hash) ? m.rs['documents'] : {}
      docs.flat_map do |id, d|
        next [fail_('R11', "document #{id} is not an object")] unless d.is_a?(Hash)

        if d['member']
          m.members.include?(d['member']) ? [] : [fail_('R11', "document #{id} names #{d['member']}, who is not a suspect")]
        else
          fixed = m.members.select { |mem| m.general[mem].include?(d['slot']) }
          listed = Array(d['members'])
          if listed.sort != fixed.sort
            [fail_('R11', "document #{id} lists #{listed.sort.inspect} but slot #{d['slot']} is general for #{fixed.sort.inspect}")]
          else
            []
          end
        end
      end
    end

    # R11 (per deal) Rendered rows name only the document's list, and never a member's quest-only cell of a general document.
    def r11_deal(m, deal)
      docs = m.rs['documents'].is_a?(Hash) ? m.rs['documents'] : {}
      docs.flat_map do |id, d|
        next [] unless d.is_a?(Hash)

        rows = render_documents_rows(m, deal, d)
        allowed = d['member'] ? [d['member']] : Array(d['members'])
        out = rows.reject { |r| allowed.include?(r['member']) }.map { |r| fail_('R11', "document #{id} names #{r['member']}") }
        names = m.rs['dealVars'].is_a?(Hash) ? (m.members - allowed).filter_map { |x| (m.rs['dealVars'][x] || {})['NAME'] } : []
        rows.each do |r|
          names.each do |n|
            out << fail_('R11', "document #{id} text mentions #{n}") if r['lines'].compact.any? { |l| l.include?(n) }
          end
        end
        out
      end
    end

    def render_documents_rows(m, deal, d)
      listed = d['member'] ? [d['member']] : Array(d['members'])
      listed.filter_map do |mem|
        vs = variants(m, mem, d['slot'], deal)
        v = vs[(deal['wording'] || {})["#{mem}/#{d['slot']}"].to_i] || vs.first or next
        { 'member' => mem, 'lines' => Array(v['lines']).map { |l| fill(l, vars_for(m, mem)) } }
      end
    end

    # R12 (static) The gate is fixed per range; every required lock has at least two routes.
    def r12_static(m)
      f = []
      locks = m.rs['requiredLocks'].is_a?(Hash) ? m.rs['requiredLocks'] : {}
      locks.each do |id, routes|
        f << fail_('R12', "required lock #{id} has #{Array(routes).uniq.size} route(s): a tool would be the only way in") if Array(routes).uniq.size < 2
      end
      m.gates.each_key do |k|
        f << fail_('R12', "gates key #{k.inspect} is not a count") unless k.match?(/\A\d+\z/)
      end
      f
    end

    # R12 (per deal) Innocents are at least gate + 1 at the range maximum, so one wrong KO never kills the seal.
    def r12_deal(m, deal, range)
      return [] unless range && m.gate.is_a?(Integer)

      gate = gate_for(m, range[1])
      innocents_at_max = m.members.size - range[1]
      return [] if innocents_at_max >= gate + 1

      [fail_('R12', "#{innocents_at_max} innocents at #{range[1]} cultists is under gate #{gate} + 1")]
    end

    # ------------------------------------------------------------------ whole-scenario run (validator, tests)

    # Result: { deals:, counts:, failures: [Failure], range:, proven: }. Static failures are reported once; per-deal ones are
    # capped (cap) so a broken rule set cannot print thousands of lines. The scenario's own range and the proven range are
    # both enumerated (R12 reads the gate for each one's maximum); the fixtures are checked too.
    def run(scenario, cap: 20)
      m = model(scenario)
      static = static_failures(scenario, m)
      result = { deals: 0, counts: {}, failures: static.dup, range: m.range, proven: m.proven }
      return result if static.any? { |x| x.rule == 'range' }

      per_deal = Hash.new(0)
      [m.range, m.proven].uniq.each do |r|
        n = each_deal(scenario, range: r, model: m) do |deal|
          deal_failures(m, deal, r).each do |x|
            per_deal[x.rule] += 1
            result[:failures] << x if per_deal[x.rule] <= cap
          end
        end
        result[:counts][r.join('..')] = n
        result[:deals] = [result[:deals], n].max
      end
      per_deal.each { |rule, n| result[:failures] << fail_(rule, "#{n} deal(s) failed this rule") if n > cap }
      check_fixtures(scenario, m, result)
      result
    end

    def check_fixtures(scenario, m, result)
      fixtures(scenario).each do |fx|
        deal = begin
          fixture_deal(scenario, fx['id'])
        rescue BadRoleSets => e
          result[:failures] << fail_('fixture', e.message)
          next
        end
        deal_failures(m, deal, m.range).each { |x| result[:failures] << fail_('fixture', "#{fx['id']}: #{x}") }
      end
    end
  end
end
