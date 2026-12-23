# frozen_string_literal: true

require 'set'
require_relative 'deduction_eval'
require_relative 'access_identities'
require 'json'

module BreakEscape
  # The dealer for a case with `social.deduction.roleSets` (personal-quests plan 3.2, 3.3, 4.7).
  #
  # Plain Ruby, no Rails and no ActiveSupport: the validator, the tests and (slice 3) the game-creation concern all call
  # it. Everything is JSON-shaped and String-keyed. Nothing here is written for one scenario: the suspect pool is
  # `social.deduction.suspects`, the slots are the keys of `roleSets.cells`, and every number (count range, gate, marks per
  # cultist, herring range, hearsay truth rate, tide amounts, thresholds) is read from the scenario with the plan's value
  # as the default. An owner call (Q1 to Q4) can only change data.
  #
  # R3 (steps) and R6 (effects) are derived from `social.deduction.quests` (slice 4): a member's steps are the slots each
  # step's `cells` entry reaches, and its effects are the targets of its `reward` and `onReveal` actions. The lists R10
  # (hearsay) is a hand-written mirror. R12 (requiredLocks) is derived by the validator from the lock graph and passed to `run(locks:)`; the hand-written list is the fallback.
  # An empty list passes R12 with nothing to check, so the validator warns when a case with quests derives none.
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
    SAID_MAX = 60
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
    # `extra_open` is the set of cell ids the validator's own opening walk (DL8's opening_facts) can reach, fed into R4.
    Model = Struct.new(:ded, :rs, :rules, :members, :slots, :cells, :quest_only, :general, :range, :proven, :gate, :gates,
                       :extra_open, :pool, keyword_init: true)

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
      # Who may be dealt guilty: `roleSets.rules.cultistPool` (ids that are suspects), else every suspect.
      pool = rules['cultistPool'].is_a?(Array) ? members & rules['cultistPool'] : members
      Model.new(ded: ded, rs: rs, rules: rules, members: members, pool: pool, slots: slots, cells: cells, quest_only: quest_only,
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
      if want[1] > model.pool.size
        raise RangeRefused, "range #{want.join('..')} exceeds the #{model.pool.size} suspects who can be dealt guilty"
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

    # Plan 3.2 steps 1 to 5. The draw order is fixed (count, cultists, marks, herring count, herrings, hearsay, clean values,
    # wording) and every draw goes through `rng.rand` alone (no Array#shuffle or #sample, whose use of the generator is not
    # documented), so one seed gives one deal on any Ruby. The herring count comes from `herring_counts`, the same helper
    # the enumeration uses, and does not look at k except through the number of innocents left.
    def deal(scenario, seed:, range: nil)
      m = model(scenario)
      r = resolve_range(m, range)
      rng = Random.new(seed)
      k = r[0] + rng.rand(r[1] - r[0] + 1)
      guilty = sample_n(rng, m.pool, k).sort_by { |g| m.members.index(g) }
      marks = {}
      guilty.each { |g| marks[g] = pick(rng, mark_options(m, g)) }
      counts = herring_counts(m, k)
      h = counts.empty? ? 0 : pick(rng, counts)
      sample_n(rng, m.members - guilty, h).each do |x|
        marks[x] = sample_n(rng, m.slots, m.rules['herringMarks']).sort_by { |sl| m.slots.index(sl) }
      end
      finish(m, { 'seed' => seed, 'guilty' => guilty, 'marks' => marks }, rng)
    end

    def pick(rng, list)
      list[rng.rand(list.size)]
    end

    # n distinct items, drawn by a Fisher-Yates walk over rng.rand
    def sample_n(rng, list, n)
      a = list.dup
      (a.size - 1).downto(1) { |i| j = rng.rand(i + 1); a[i], a[j] = a[j], a[i] }
      a.first(n)
    end

    # The herring counts a deal can draw for k cultists: from the low bound to min(high bound, innocents). Empty when the
    # low bound is above the innocents (R9 reports that statically).
    def herring_counts(model, k)
      lo, hi = Array(model.rules['herrings']).first(2)
      hi = [hi.to_i, model.members.size - k].min
      (lo.to_i..hi).to_a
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
          key = options.empty? ? nil : (rng ? pick(rng, options) : options.first)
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
        m.pool.combination(k).each do |guilty|
          per_cultist = guilty.map { |g| mark_options(m, g) }
          product(per_cultist).each do |cultist_marks|
            innocents = m.members - guilty
            herring_counts(m, k).each do |h|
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

    def choose(n, r)
      return 0 if r.negative? || r > n

      (1..r).reduce(1) { |acc, i| acc * (n - r + i) / i }
    end

    # { k => deals } for each cultist count in the range, in closed form: it equals what each_deal walks, without the walk.
    def deal_count(m, range)
      herd = choose(m.slots.size, m.rules['herringMarks'])
      (range[0]..range[1]).to_h do |k|
        per_herd = herring_counts(m, k).sum { |h| choose(m.members.size - k, h) * (herd**h) }
        cultists = m.members.combination(k).sum { |g| g.reduce(1) { |acc, x| acc * mark_options(m, x).size } }
        [k, cultists * per_herd]
      end
    end

    # Small deals that between them cover every per-member case: each member as the lone cultist with each mark set, each
    # member as the lone herring with each slot set, and a deal with no marks. R1, R2, R4, R5, R8, R10 and R11 read one
    # member's cells at a time, so these prove them for every full deal without walking the product.
    def member_deals(m)
      out = [{ 'guilty' => [], 'marks' => {} }]
      m.members.each do |mem|
        mark_options(m, mem).each { |opt| out << { 'guilty' => [mem], 'marks' => { mem => opt } } }
        m.slots.combination(m.rules['herringMarks']).each { |sl| out << { 'guilty' => [], 'marks' => { mem => sl } } }
      end
      out.map { |d| finish(m, d.merge('seed' => nil), nil) }
    end

    # ------------------------------------------------------------------ evidence model

    def cell_state(deal, member, slot)
      (deal['marks'][member] || []).include?(slot) ? :mark : :clean
    end

    # Clean cells that clear a member: the data's `clearAt`, else the count at which no profile can still be met (every
    # mark pair needs marksPerCultist marks, so slots - marksPerCultist + 1 clean cells close it). `check_thresholds`
    # proves whatever is in use against the real evaluator.
    def clear_at(model)
      model.rules['clearAt'] || (model.slots.size - model.rules['marksPerCultist'].to_i + 1)
    end

    # { member => [circle?, cleared?, marks, clean] } over the revealed slots per member.
    def rows(model, deal, revealed)
      circle_at = model.rules['circleAt'] || model.rules['marksPerCultist']
      clear_at = clear_at(model)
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
      open = Array(model.rs['openingCells']).map(&:to_s) + Array(model.extra_open).map(&:to_s)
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
    def render_notes(scenario, deal, model: nil)
      m = model || self.model(scenario)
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

    # PQ 7c part 2: [{ 'id' =>, 'field' =>, 'text' => }] for each `roleSets.texts` entry: a page block or profile text
    # whose words say what one member's cell holds (a forum byline, a directory lookup, a portal profile's forum name).
    # The authored field stays neutral in the template; the deal writes the variant for the member's dealt value.
    def render_texts(scenario, deal)
      m = model(scenario)
      Array(m.rs['texts']).filter_map do |t|
        next unless t.is_a?(Hash)

        text = if cell_state(deal, t['member'], t['slot']) == :mark
                 t['mark']
        else
                 (t['clean'] || {})[(deal['clean'][t['member']] || {})[t['slot']].to_s]
        end
        { 'id' => t['id'], 'field' => t['field'] || 'text', 'text' => text }
      end
    end

    # R13 (static) Every dealt text names a real target, a member, a slot, and a string for the mark and for each clean
    # value the member can be dealt; no text carries another member's name, card or other deal word.
    def r13_static(scenario, m)
      Array(m.rs['texts']).each_with_index.flat_map do |t, i|
        label = "texts[#{i}]"
        next [fail_('R13', "#{label} is not an object")] unless t.is_a?(Hash)

        f = []
        f << fail_('R13', "#{label} has no id") unless t['id'].is_a?(String) && !t['id'].empty?
        f << fail_('R13', "#{label} names #{t['member'].inspect}, who is not a suspect") unless m.members.include?(t['member'])
        f << fail_('R13', "#{label} names slot #{t['slot'].inspect}, which is not a slot") unless m.slots.include?(t['slot'])
        next f unless f.empty?

        node = find_by_id(scenario, t['id'], skip: m.rs['texts'])
        field = t['field'] || 'text'
        f << fail_('R13', "#{label}: no object, block or profile text has the id #{t['id']} with a text field #{field}") unless node.is_a?(Hash) && node[field].is_a?(String)
        variants = { 'mark' => t['mark'] }
        clean_options(m, t['member'], t['slot']).each { |o| variants["clean #{o}"] = (t['clean'] || {})[o] }
        others = other_member_values(m, [t['member']])
        variants.each do |name, text|
          if !text.is_a?(String) || text.strip.empty?
            f << fail_('R13', "#{label} has no text for #{name}")
          else
            others.select { |n| text.include?(n) }.each { |n| f << fail_('R13', "#{label} (#{name}) mentions #{n}") }
          end
        end
        f << fail_('R13', "#{label} mark text equals a clean text: the value would not show") if t['mark'].is_a?(String) && (t['clean'] || {}).values.include?(t['mark'])
        f
      end
    end

    # The first hash anywhere in the scenario whose 'id' is `id` (a page block, an object, a profile content item),
    # not looking inside `skip` (the roleSets.texts list, whose entries carry the same ids).
    def find_by_id(node, id, skip: nil)
      return nil if skip && node.equal?(skip)

      case node
      when Hash
        return node if node['id'] == id

        node.each_value do |v|
          hit = find_by_id(v, id, skip: skip)
          return hit if hit
        end
        nil
      when Array
        node.each do |v|
          hit = find_by_id(v, id, skip: skip)
          return hit if hit
        end
        nil
      end
    end

    # The rows a document shows for a deal: [{ 'member' =>, 'slot' =>, 'lines' => }]. Only the document's own members.
    def render_document(scenario, deal, doc_id)
      m = model(scenario)
      doc = (m.rs['documents'] || {})[doc_id] or raise BadRoleSets, "no document '#{doc_id}'"
      listed = doc['member'] ? [doc['member']] : Array(doc['members'])
      listed.filter_map do |mem|
        vs = variants(m, mem, doc['slot'], deal)
        v = vs[deal['wording']["#{mem}/#{doc['slot']}"].to_i] || vs.first or next
        out = { 'member' => mem, 'slot' => doc['slot'], 'lines' => Array(v['lines']).map { |l| fill(l, vars_for(m, mem)) } }
        out['row'] = fill_row(v['row'], vars_for(m, mem).merge('member' => mem)) if v['row'].is_a?(Hash)
        out
      end
    end

    # A template's seed-row shape with every string filled (`{member}` is the member id); a string with an unknown
    # placeholder is left as authored, which R11 reports.
    def fill_row(node, vars)
      case node
      when Hash then node.transform_values { |v| fill_row(v, vars) }
      when Array then node.map { |v| fill_row(v, vars) }
      when String then fill(node, vars) || node
      else node
      end
    end

    # { card id => { 'text' =>, 'said' =>, 'truth' =>, 'says' =>, 'clue' =>, 'markClue' =>, 'saysGlobal' =>, 'debriefText' => } }: a
    # true card states the cell's real value, a false one the opposite. `says` is the stance the card speaks ('mark' or
    # 'clean'); GET /ink sends it as the card's `saysGlobal` ink VAR once the source NPC is met (EarnedFacts
    # #hearsay_stances_for), so the ink speaks the matching line. A false card keeps its debriefText for the final report.
    def render_hearsay(scenario, deal)
      m = model(scenario)
      hearsay_cards(m).to_h do |c|
        from = c['dealFrom'] || {}
        truth = deal['hearsay'][c['id']] != false
        real = cell_state(deal, from['subject'], from['slot'])
        says = truth ? real : (real == :mark ? :clean : :mark)
        text = (c['text'] || {})[says.to_s]
        said = c['said'].is_a?(Hash) ? c['said'][says.to_s] : nil
        [c['id'], { 'text' => text, 'said' => said, 'truth' => truth, 'says' => says.to_s, 'clue' => says_clue(m, deal, from, says),
                    'markClue' => template_clue(m, from['slot'], :mark), 'saysGlobal' => c['saysGlobal'],
                    'debriefText' => truth ? nil : c['debriefText'] }]
      end
    end

    # The clue a hearsay card pencils: the slot template's first mark clue or first clean clue, whatever the cell really
    # holds. It depends only on the stance, so a card's clue never tells a true card from a false one, nor names the
    # member's real clean value.
    def says_clue(model, _deal, from, says)
      template_clue(model, from['slot'], says)
    end

    # The first `state` (:mark or :clean) clue of a slot's template; nil when the template has none.
    def template_clue(model, slot, state)
      t = (model.rs['templates'] || {})[slot]
      return nil unless t.is_a?(Hash)

      node = state == :mark ? t['mark'] : (t['clean'].is_a?(Hash) ? t['clean'].values.first : nil)
      (node.is_a?(Array) ? node.first : node)&.then { |v| v.is_a?(Hash) ? v['clue'] : nil }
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
      static_failures(scenario, m) + deal_failures(m, deal, range || m.range, scenario: scenario)
    end

    # Rules that read only the scenario's data (R3, R6, R7, R8 templates, R9 and R12 bounds, R10 cards, R11 lists, the range).
    def static_failures(scenario, model = nil)
      m = model || self.model(scenario)
      f = []
      f.concat(range_failures(m))
      return f unless f.empty?

      f.concat(r3(m))
      f.concat(required_lists(m))
      f.concat(r6(m))
      f.concat(check_thresholds(scenario, m))
      f.concat(r7(m, scenario))
      f.concat(r8_static(scenario, m))
      f.concat(r9_static(m))
      f.concat(r10_static(m))
      f.concat(r10_globals(scenario, m))
      f.concat(r10_mark_clue(m))
      f.concat(r11_static(m))
      f.concat(r11_logs(scenario, m))
      f.concat(r13_static(scenario, m))
      f.concat(r12_static(m))
      f
    end

    # `full` is false for the small per-member deals of `member_deals`, which carry one cultist or herring and so cannot
    # satisfy R9 (a count rule, checked statically for every k).
    def deal_failures(m, deal, range, scenario: nil, full: true)
      f = []
      f.concat(r1(m, deal, range))
      f.concat(r2(m, deal))
      f.concat(r2_graded(scenario, m, deal)) if scenario
      f.concat(r4(m, deal))
      f.concat(r5(m, deal))
      f.concat(r8_deal(m, deal))
      f.concat(r9(m, deal)) if full
      f.concat(r10_deal(m, deal))
      f.concat(r11_deal(m, deal))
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
      if m.proven && m.proven[1] > m.pool.size
        f << fail_('range', "maxRangeProven #{m.proven.join('..')} exceeds the #{m.pool.size} suspects who can be dealt guilty")
      end
      if m.rules['cultistPool'].is_a?(Array) && (m.rules['cultistPool'] - m.members).any?
        f << fail_('range', "cultistPool names #{(m.rules['cultistPool'] - m.members).join(', ')}, who are not suspects")
      end
      %w[marksPerCultist maxGeneralMarks herringMarks stepsPerMember].each do |k|
        v = m.rules[k]
        f << fail_('range', "roleSets.rules.#{k} must be a whole number from 0") unless v.is_a?(Integer) && v >= 0
      end
      %w[marksPerCultist herringMarks].each do |k|
        v = m.rules[k]
        f << fail_('range', "roleSets.rules.#{k} must be at least 1") if v.is_a?(Integer) && v < 1
      end
      if m.rs['tide'].is_a?(Hash)
        m.rs['tide'].each { |k, v| f << fail_('range', "roleSets.tide.#{k} must be a whole number") unless v.is_a?(Integer) }
      elsif m.rs.key?('tide')
        f << fail_('range', 'roleSets.tide must be an object of whole numbers')
      end
      f.concat(never_dealt_failures(m))
      h = m.rules['herrings']
      f << fail_('range', 'roleSets.rules.herrings must be [low, high] whole numbers') unless h.is_a?(Array) && h.size == 2 && h.all? { |x| x.is_a?(Integer) && x >= 0 } && h[0] <= h[1]
      f << fail_('range', 'roleSets.rules.hearsayTrue must be a number from 0 to 1') unless m.rules['hearsayTrue'].is_a?(Numeric) && m.rules['hearsayTrue'].between?(0, 1)
      f
    end

    # A member with no mark options could never be dealt as a cultist (the draw would have no set to pick), and a herring
    # needs herringMarks distinct slots to put them in.
    def never_dealt_failures(m)
      mp = m.rules['marksPerCultist']
      mg = m.rules['maxGeneralMarks']
      hm = m.rules['herringMarks']
      f = []
      if [mp, mg].all?(Integer) && mp >= 1 && m.slots.any?
        m.members.each do |mem|
          f << fail_('range', "#{mem} can never be dealt as a cultist: no #{mp} slots with at most #{mg} general (quest-only slots #{m.quest_only[mem].inspect})") if mark_options(m, mem).empty?
        end
      end
      f << fail_('range', "herringMarks #{hm} is more than the #{m.slots.size} slots") if hm.is_a?(Integer) && hm > m.slots.size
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

    # R2 Evidence before commitment: with every step done, every staff reward and general tool and no catches, cultists are
    # in the circle (and not cleared), innocents cleared (and not in it). Checked on the abstract rows, then by running
    # DeductionEval over the clues the notes really carry: the GUILTY set must equal the deal's.
    def r2(m, deal)
      rows = rows(m, deal, reveal_all(m))
      m.members.filter_map do |mem|
        r = rows[mem]
        if deal['guilty'].include?(mem)
          fail_('R2', "cultist #{mem} shows #{r[:marks]} marks with every step done") unless r[:circle] && !r[:cleared]
        else
          fail_('R2', "innocent #{mem} shows #{r[:clean]} clean cells with every step done") unless r[:cleared] && !r[:circle]
        end
      end
    end

    # The scenario's intel facts with every cell's clue and member set from the notes of `deal`.
    def dealt_facts(scenario, m, deal)
      facts = scenario.dig('social', 'intelFacts')
      return nil unless facts.is_a?(Hash)

      facts = Marshal.load(Marshal.dump(facts))
      notes = render_notes(scenario, deal, model: m)
      m.members.each do |mem|
        (m.cells[mem] || {}).each_value do |cell|
          note = notes[cell] or next
          next unless facts[cell].is_a?(Hash)

          facts[cell]['deduction'] = (facts[cell]['deduction'].is_a?(Hash) ? facts[cell]['deduction'] : {}).merge('suspect' => mem, 'clue' => note['clue'])
        end
      end
      facts
    end

    # R2 (graded): the dealt clue of every cell, graded by the real evaluator with every cell held.
    def r2_graded(scenario, m, deal)
      facts = dealt_facts(scenario, m, deal) or return []
      ev = DeductionEval.truth(m.ded, facts)
      return [fail_('R2', 'the evaluator rejects the case, so no dealt clue can be graded')] unless ev

      m.members.filter_map do |mem|
        want = deal['guilty'].include?(mem) ? DeductionEval::GUILTY : DeductionEval::CLEAR
        got = (ev[mem] || {})['status']
        fail_('R2', "#{mem} grades as #{got.inspect} from the dealt clues, want #{want.inspect}") if got != want
      end
    end

    # R2/R4/R5 thresholds (static): the abstract rows (`circleAt`, `clearAt`) must say what the evaluator says. For the
    # first member, every split of marked and clean cells over the slots is held in turn, and "circle" must equal GUILTY and
    # "cleared" must equal CLEAR, read without the count steps (a dealt case authors no clue count, and the rows are what a
    # player can read off the cells alone). Needs the scenario's intel facts and templates; silent without them.
    def check_thresholds(scenario, m)
      return [] unless m.members.any? && m.slots.any? && dealt_facts(scenario, m, { 'marks' => {}, 'clean' => {}, 'wording' => {} })

      mem = m.members.first
      circle_at = m.rules['circleAt'] || m.rules['marksPerCultist']
      clear_at = clear_at(m)
      bad = []
      (0..m.slots.size).each do |a|
        m.slots.combination(a).each do |marked|
          deal = finish(m, { 'seed' => nil, 'guilty' => [], 'marks' => { mem => marked } }, nil)
          facts = dealt_facts(scenario, m, deal)
          (0..(m.slots.size - a)).each do |c|
            (m.slots - marked).combination(c).each do |clean|
              held = (marked + clean).filter_map { |sl| (m.cells[mem] || {})[sl] }.to_set
              status = rows_status(m, mem, held, facts) or return [fail_('R2', 'the evaluator rejects the case, so the thresholds cannot be checked')]
              bad << "#{a} marks and #{c} clean (#{marked.join}/#{clean.join}) grade #{status.inspect}, rows say circle #{a >= circle_at}, cleared #{c >= clear_at}" if (status == DeductionEval::GUILTY) != (a >= circle_at) || (status == DeductionEval::CLEAR) != (c >= clear_at)
            end
          end
        end
      end
      bad.first(3).map { |x| fail_('R2', "circleAt #{circle_at} / clearAt #{clear_at} disagree with the evaluator: #{x}") }
    end

    # The evaluator's status for one member from the held cells alone (no count steps); nil when it rejects the case.
    def rows_status(m, member, held, facts)
      DeductionEval.assert_profiles!(m.ded)
      ctx = DeductionEval.build_context(held, m.ded, facts)
      DeductionEval.status_of_values(DeductionEval.profiles_of(m.ded).map { |p| DeductionEval.eval_node(p['rule'], member, ctx, false, nil) })
    rescue DeductionEval::BadRule, BadRoleSets
      nil
    end

    # R3 Each member's own steps reach exactly their quest-only pair (and there are stepsPerMember of them). The lists come
    # from `quests[member].cells` ("0" => slots of step 0, "1" => slots of step 1), never from a hand-written mirror.
    def r3(m)
      m.members.flat_map do |mem|
        list = quest_step_slots(m, mem)
        next [fail_('R3', "#{mem} has no quest with a steps list")] unless list

        reach = list.flat_map { |s| Array(s) }.map(&:to_s)
        out = []
        out << fail_('R3', "#{mem} has #{list.size} steps, not #{m.rules['stepsPerMember']}") if list.size != m.rules['stepsPerMember']
        if reach.to_set != m.quest_only[mem].to_set
          out << fail_('R3', "#{mem} steps reach #{reach.sort.inspect}, quest-only is #{m.quest_only[mem].sort.inspect}")
        end
        out << fail_('R3', "#{mem} has a step that reaches nothing") if list.any? { |s| Array(s).empty? }
        out << fail_('R3', "#{mem} quest has #{Array(m.ded.dig('quests', mem, 'steps')).size} step evidences, not #{list.size}") if
          Array(m.ded.dig('quests', mem, 'steps')).size != list.size
        out
      end
    end

    # [[slots of step 0], [slots of step 1], ...] from the quest's `cells`, or nil when the quest or its cells are missing.
    def quest_step_slots(m, mem)
      quests = m.ded['quests'].is_a?(Hash) ? m.ded['quests'] : {}
      cells = quests[mem].is_a?(Hash) ? quests[mem]['cells'] : nil
      return nil unless cells.is_a?(Hash) && cells.any?

      cells.sort_by { |k, _| k.to_s.to_i }.map { |_, slots| Array(slots) }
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

    # R6 No hand-in or settle effect targets another member's cell, global or row. The effects are derived from each member's
    # quest (`reward` and `onReveal`): the cell ids, suspect ids and set_global keys the actions name, all checked against
    # the quest's owner. A global belongs to the member `roleSets.memberOf` names, or to the member whose id it embeds as
    # `pq_<member>_...` (the server-owned hand-in globals).
    def r6(m)
      quests = m.ded['quests'].is_a?(Hash) ? m.ded['quests'] : {}
      owner = {}
      m.members.each { |mem| (m.cells[mem] || {}).each_value { |c| owner[c] = mem } }
      member_of = m.rs['memberOf'].is_a?(Hash) ? m.rs['memberOf'] : {}
      quests.flat_map do |mem, q|
        next [] unless q.is_a?(Hash) && m.members.include?(mem)

        quest_action_targets(q, m.members).filter_map do |t|
          who = owner[t] || (m.members.include?(t) ? t : member_of[t])
          who ||= mem if t.start_with?("pq_#{mem}_")
          if who.nil?
            fail_('R6', "#{mem} effect targets #{t}, which is no cell, suspect or memberOf global")
          elsif who != mem
            fail_('R6', "#{mem} effect targets #{t}, which belongs to #{who}")
          end
        end
      end
    end

    # The ids a quest's reward and onReveal actions name: set_global keys, grant_fact(s) cells, suspect, cell and npc
    # fields, and (for a doom_add) the member a source id ends with, so a copied lose_ally or doom source that still
    # names another member is caught. A source naming no member (a shared one) is not a target.
    def quest_action_targets(quest, members = [])
      %w[reward onReveal onBeaten onWronged].flat_map { |k| Array(quest[k]) }.grep(Hash).flat_map do |a|
        ids = []
        ids << a['key'] if a['type'] == 'set_global'
        ids << a['fact'] if a['type'] == 'grant_fact'
        ids.concat(Array(a['facts']).map { |f| f.is_a?(Hash) ? f['id'] : f }) if a['type'] == 'grant_facts'
        ids.concat(%w[suspect cell npc].filter_map { |f| a[f] })
        if a['type'] == 'doom_add' && a['source'].is_a?(String)
          named = members.find { |mm| a['source'].end_with?("_#{mm}") }
          ids << named if named
        end
        ids.map(&:to_s).reject(&:empty?)
      end
    end

    # R7 Every member has exactly cellsPerMember cells (one per slot, default every slot), no cell id twice.
    def r7(m, scenario = nil)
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
      f += seen.select { |_, n| n > 1 }.keys.map { |c| fail_('R7', "cell id #{c} is used more than once") }
      f + r7_facts(m, scenario)
    end

    # Each cell is an intel fact about its own member, whose clue sits in its own slot, and every slot is a deduction slot.
    def r7_facts(m, scenario)
      return [] unless scenario

      f = []
      slot_ids = DeductionEval.slot_ids(m.ded).compact
      (m.slots - slot_ids).each { |sl| f << fail_('R7', "slot #{sl} is not one of social.deduction.slots") }
      facts = scenario.dig('social', 'intelFacts')
      clues = m.ded['clues'].is_a?(Hash) ? m.ded['clues'] : {}
      return f unless facts.is_a?(Hash)

      m.members.each do |mem|
        (m.cells[mem] || {}).each do |sl, cell|
          next unless facts[cell].is_a?(Hash)

          d = facts[cell]['deduction']
          unless d.is_a?(Hash)
            f << fail_('R7', "cell #{cell} (#{mem} #{sl}) has no deduction block, so its suspect and clue are unchecked")
            next
          end

          f << fail_('R7', "cell #{cell} is dealt to #{mem} but its intel fact is about #{d['suspect'].inspect}") if d['suspect'] != mem
          cs = (clues[d['clue']] || {})['slot']
          f << fail_('R7', "cell #{cell} is slot #{sl} but its clue #{d['clue']} is slot #{cs.inspect}") if cs != sl
        end
      end
      f
    end

    # R8 (static) Templates: every slot has a mark template and every clean value in use; clue ids exist; lines resolve and
    # fit four lines; every variant of every member.
    def r8_static(scenario, m)
      f = []
      clues = scenario.dig('social', 'deduction', 'clues')
      facts = scenario.dig('social', 'intelFacts')
      templates = m.rs['templates'].is_a?(Hash) ? m.rs['templates'] : {}
      marks = profile_clues(m)
      f << fail_('R8', 'the cultist profile names no clue, so no mark can be graded') if marks.empty?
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
              f.concat(grading_failures("#{s} #{label} for #{mem}", v, s, label == :mark, clues, marks)) if v.is_a?(Hash)
            end
          end
        end
      end
      f
    end

    # The clues the guilty profile's rule asks for: the mark clues. Every other clue is a clean one.
    def profile_clues(m)
      id = m.rs['profile'] || 'cultist'
      prof = Array(m.ded['profiles']).find { |x| x.is_a?(Hash) && x['id'] == id }
      leaves(prof && prof['rule']).uniq
    end

    def leaves(rule)
      case rule
      when Hash then rule.flat_map { |k, v| k == 'has' ? [v.to_s] : leaves(v) }
      when Array then rule.flat_map { |v| leaves(v) }
      else []
      end
    end

    # A mark template's clue is a profile clue, a clean one is not; both belong to the cell's own slot.
    def grading_failures(label, v, slot, mark, clues, marks)
      clue = v['clue']
      return [] unless clues.is_a?(Hash) && clues.key?(clue) && !marks.empty?

      f = []
      f << fail_('R8', "#{label}: clue #{clue} is slot #{clues[clue]['slot'].inspect}, not #{slot}") if clues[clue]['slot'] != slot
      f << fail_('R8', "#{label}: a mark must use a clue the profile asks for, and #{clue} is not one") if mark && !marks.include?(clue)
      f << fail_('R8', "#{label}: a clean cell must not use #{clue}, which the profile asks for") if !mark && marks.include?(clue)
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

    # R9 (static) Every k in the proven range can draw a herring count of at least one.
    def r9_static(m)
      return [] unless m.proven && m.range

      lo = [m.proven[0], m.range[0]].min
      hi = [m.proven[1], m.range[1]].max
      (lo..hi).filter_map do |k|
        counts = herring_counts(m, k)
        fail_('R9', "#{k} cultist(s) can draw a herring count of #{counts.empty? ? 'none (the low bound is above the innocents)' : counts.min}, not at least 1") if counts.empty? || counts.min < 1
      end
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
      f = []
      want = m.members.flat_map { |mem| m.quest_only[mem].map { |s| [mem, s] } }
      have = cards.map { |c| [(c['dealFrom'] || {})['subject'], (c['dealFrom'] || {})['slot']] }
      f << fail_('R10', 'a hearsay card repeats a quest-only cell') if have.uniq.size != have.size
      (have - want).each { |mem, s| f << fail_('R10', "hearsay card on #{mem} #{s}, which is not a quest-only cell") }
      (want - have).each { |mem, s| f << fail_('R10', "no hearsay card for quest-only cell #{mem} #{s}") }
      cards.each do |c|
        f << fail_('R10', "card #{c['id']} says the same for a mark and a clean cell") if c['text'].is_a?(Hash) && c['text']['mark'] == c['text']['clean']
        %w[mark clean].each do |k|
          f << fail_('R10', "card #{c['id']} has no '#{k}' text") unless c['text'].is_a?(Hash) && c['text'][k].is_a?(String) && !c['text'][k].empty?
        end
        f.concat(r10_said(c)) if c.key?('said')
      end
      p = m.rules['hearsayTrue']
      f << fail_('R10', 'hearsayTrue must be a number from 0 to 1') unless p.is_a?(Numeric) && p >= 0 && p <= 1
      f
    end

    # R10 (static) the optional `said` (what the casebook tile shows): both stances, different, at most SAID_MAX characters.
    def r10_said(card)
      said = card['said']
      f = []
      %w[mark clean].each do |k|
        line = said.is_a?(Hash) ? said[k] : nil
        if !line.is_a?(String) || line.strip.empty?
          f << fail_('R10', "card #{card['id']} has no '#{k}' said")
        elsif line.length > SAID_MAX
          f << fail_('R10', "card #{card['id']} '#{k}' said is over #{SAID_MAX} characters")
        end
      end
      f << fail_('R10', "card #{card['id']} said is the same for a mark and a clean cell") if said.is_a?(Hash) && said['mark'].is_a?(String) && said['mark'] == said['clean']
      f
    end

    # R10 (static) a card's `saysGlobal` names the ink VAR its source NPC's story branches on. It must NOT be declared in
    # globalVariables: a scenario global ships in the bootstrap and syncs into every story, so a dealt value there would
    # tell an unmet NPC's stance, and its default would be synced over the dealt one. GET /ink sets it instead.
    def r10_globals(scenario, m)
      globals = scenario['globalVariables'].is_a?(Hash) ? scenario['globalVariables'] : {}
      hearsay_cards(m).filter_map do |c|
        g = c['saysGlobal']
        next if g.nil?
        next fail_('R10', "card #{c['id']} saysGlobal must be a name") unless g.is_a?(String) && !g.empty?

        fail_('R10', "card #{c['id']} saysGlobal #{g} is declared in globalVariables; it must be an ink VAR only") if globals.key?(g)
      end
    end

    # R10 (static) every mark variant of a slot a hearsay card names carries the same clue: the board settles a dealt
    # claim against one markClue per slot (social-deduction.js hearsayState), so a second mark clue would strike a true
    # mark claim.
    def r10_mark_clue(m)
      slots = hearsay_cards(m).filter_map { |c| c.dig('dealFrom', 'slot') if c['dealFrom'].is_a?(Hash) }.uniq
      slots.filter_map do |slot|
        t = (m.rs['templates'] || {})[slot]
        next unless t.is_a?(Hash)

        variants = t['mark'].is_a?(Array) ? t['mark'] : [t['mark']]
        clues = variants.filter_map { |v| v['clue'] if v.is_a?(Hash) }.uniq
        fail_('R10', "slot #{slot} mark variants carry #{clues.size} clues (#{clues.join(', ')}); hearsay needs one") if clues.size > 1
      end
    end

    # R10 (per deal) every card has a dealt truth. No rule above reads hearsay, so that it never counts is the slice 6 board test's.
    def r10_deal(m, deal)
      f = []
      hearsay_cards(m).each do |c|
        f << fail_('R10', "card #{c['id']} has no dealt truth") unless [true, false].include?((deal['hearsay'] || {})[c['id']])
      end
      f
    end

    # R11 (static) A general document lists exactly the members for whom its slot is general, in a fixed list. Every wording
    # variant of every listed member's mark and clean cell (not only the one a deal draws) names nobody else.
    def r11_static(m)
      docs = m.rs['documents'].is_a?(Hash) ? m.rs['documents'] : {}
      docs.flat_map do |id, d|
        next [fail_('R11', "document #{id} is not an object")] unless d.is_a?(Hash)

        if d['member']
          next [fail_('R11', "document #{id} names #{d['member']}, who is not a suspect")] unless m.members.include?(d['member'])
        else
          fixed = m.members.select { |mem| m.general[mem].include?(d['slot']) }
          listed = Array(d['members'])
          if listed.sort != fixed.sort
            next [fail_('R11', "document #{id} lists #{listed.sort.inspect} but slot #{d['slot']} is general for #{fixed.sort.inspect}")]
          end
        end
        r11_variants(m, id, d)
      end
    end

    # R11 (static) An authored log row (seed or event row) never names a suspect: a hand-written row holds in every deal, so a member's name on
    # it would state or imply a mark across deals. Rows that carry a member are the dealer's own (`{member}` rows). The
    # whole row is read (`as` in every form the log takes: a string id or username, or a one-key hash of npc, account, card
    # or typed; and `detail`, `where` and the rest), against every way a member is spelled: id, username and its aliases,
    # surname, display name, card ids and the dealVars values.
    def r11_logs(scenario, m)
      sources = scenario.is_a?(Hash) && scenario['logSources'].is_a?(Hash) ? scenario['logSources'] : {}
      idents = r11_identities(scenario, m)
      sources.flat_map do |id, src|
        rows = %w[seedRows eventRows].flat_map { |key| src.is_a?(Hash) && src[key].is_a?(Array) ? src[key] : [] }
        rows.filter_map do |row|
          next unless row.is_a?(Hash)

          text = JSON.generate(row).downcase
          who = idents.find { |_mem, words| words.any? { |w| text.match?(/(?<![[:alnum:]])#{Regexp.escape(w)}(?![[:alnum:]])/) } }
          next unless who

          fail_('R11', "log source #{id} row #{row['id']} names #{who[0]}: an authored log row must not name a member")
        end
      end
    end

    # { member => [lowercase spellings] } for R11's log scan.
    def r11_identities(scenario, m)
      npcs = AccessIdentities.room_npcs(scenario).map { |h| h[:npc] }
      dv = m.rs['dealVars'].is_a?(Hash) ? m.rs['dealVars'] : {}
      m.members.to_h do |mem|
        words = [mem, mem.to_s.sub(/\Aded_/, '')]
        npcs.select { |n| n['id'] == mem }.each do |n|
          words << n['displayName'] << n['name']
          user = n.dig('creds', 'username')
          if user.is_a?(String) && !user.strip.empty?
            u = AccessIdentities.normalise_username(user)
            words.push(u, u.gsub(/[._\s-]/, ''), u.split(/[._\s-]+/).last)
          end
          words << AccessIdentities.card_id_of(AccessIdentities.npc_card(n))
        end
        words.concat(dv[mem].values) if dv[mem].is_a?(Hash)
        [mem, words.compact.map { |w| w.to_s.strip.downcase }.reject { |w| w.size < 3 && !w.start_with?('#') }.uniq]
      end
    end

    # Every variant a document row can show: the mark templates and each clean value the member can be dealt.
    def r11_variants(m, id, doc)
      allowed = doc['member'] ? [doc['member']] : Array(doc['members'])
      names = other_member_values(m, allowed)
      t = (m.rs['templates'] || {})[doc['slot']]
      return [] unless t.is_a?(Hash)

      allowed.select { |mem| m.members.include?(mem) }.flat_map do |mem|
        nodes = [[:mark, t['mark']]] + clean_options(m, mem, doc['slot']).map { |o| [:"clean #{o}", (t['clean'] || {})[o]] }
        nodes.flat_map do |label, node|
          (node.is_a?(Array) ? node : [node]).each_with_index.flat_map do |v, i|
            next [] unless v.is_a?(Hash)

            row = v.key?('row') ? row_failures(id, v['row'], "#{doc['slot']} #{label} wording #{i}") : []
            text = Array(v['lines']).filter_map { |l| fill(l, vars_for(m, mem)) }.flat_map do |line|
              names.select { |n| line.include?(n) }.map { |n| fail_('R11', "document #{id} (#{doc['slot']} #{label} wording #{i} for #{mem}) mentions #{n}") }
            end
            row + text
          end
        end
      end
    end

    # A template row (slice 3 writes it into the log source of the same id) is a seed-row shape whose holder is the
    # member the row is rendered for, written `{member}`, or no holder at all; any other holder could name an outsider.
    def row_failures(id, row, label)
      return [fail_('R11', "document #{id} (#{label}) row must be an object")] unless row.is_a?(Hash)
      return [] if !row.key?('as') || row['as'] == '{member}'

      [fail_('R11', "document #{id} (#{label}) row holder must be {member}, not #{row['as'].inspect}")]
    end

    # R11 (per deal) Rendered rows name only the document's list, and never a member's quest-only cell of a general document.
    def r11_deal(m, deal)
      docs = m.rs['documents'].is_a?(Hash) ? m.rs['documents'] : {}
      docs.flat_map do |id, d|
        next [] unless d.is_a?(Hash)

        rows = render_documents_rows(m, deal, d)
        allowed = d['member'] ? [d['member']] : Array(d['members'])
        out = rows.reject { |r| allowed.include?(r['member']) }.map { |r| fail_('R11', "document #{id} names #{r['member']}") }
        names = other_member_values(m, allowed)
        rows.each do |r|
          names.each do |n|
            out << fail_('R11', "document #{id} text mentions #{n}") if r['lines'].compact.any? { |l| l.include?(n) }
          end
        end
        out
      end
    end

    # Every dealVars value of the members a document does not list (names, cards, anything), minus the values the listed
    # members and the shared '*' block use too.
    def other_member_values(m, allowed)
      dv = m.rs['dealVars'].is_a?(Hash) ? m.rs['dealVars'] : {}
      own = ([dv['*']] + allowed.map { |x| dv[x] }).compact.flat_map { |h| h.is_a?(Hash) ? h.values.map(&:to_s) : [] }
      (m.members - allowed).flat_map { |x| dv[x].is_a?(Hash) ? dv[x].values.map(&:to_s) : [] }.uniq.reject { |v| v.size < 3 || own.include?(v) }
    end

    def render_documents_rows(m, deal, d)
      listed = d['member'] ? [d['member']] : Array(d['members'])
      listed.filter_map do |mem|
        vs = variants(m, mem, d['slot'], deal)
        v = vs[(deal['wording'] || {})["#{mem}/#{d['slot']}"].to_i] || vs.first or next
        { 'member' => mem, 'lines' => Array(v['lines']).map { |l| fill(l, vars_for(m, mem)) } }
      end
    end

    # R12 (static) The gate is fixed per range maximum; innocents are at least gate + 1 at every maximum the validator proves,
    # so one wrong KO never kills the seal; every required lock has at least two routes.
    def r12_static(m)
      f = []
      locks = m.rs['requiredLocks'].is_a?(Hash) ? m.rs['requiredLocks'] : {}
      locks.each do |id, routes|
        f << fail_('R12', "required lock #{id} has #{Array(routes).uniq.size} route(s): a tool would be the only way in") if Array(routes).uniq.size < 2
      end
      m.gates.each_key do |k|
        f << fail_('R12', "gates key #{k.inspect} is not a count") unless k.match?(/\A\d+\z/)
      end
      if m.proven && m.gate.is_a?(Integer)
        (m.proven[0]..m.proven[1]).each do |max|
          innocents = m.members.size - max
          gate = gate_for(m, max)
          f << fail_('R12', "#{innocents} innocents at #{max} cultists is under gate #{gate} + 1") if !gate.is_a?(Integer) || innocents < gate + 1
        end
      end
      f
    end

    # The lists R10 and R12 read must exist and have their shape; one left empty on purpose needs a `_why` note in
    # roleSets._why.
    def required_lists(m)
      { 'requiredLocks' => ['R12', Hash], 'hearsay' => ['R10', Array] }.flat_map do |key, (rule, type)|
        v = m.rs[key]
        why = m.rs['_why'].is_a?(Hash) ? m.rs['_why'][key] : nil
        if v.nil?
          [fail_(rule, "roleSets.#{key} is missing")]
        elsif !v.is_a?(type)
          [fail_(rule, "roleSets.#{key} must be #{type == Hash ? 'an object' : 'a list'}")]
        elsif v.empty? && !(why.is_a?(String) && !why.strip.empty?)
          [fail_(rule, "roleSets.#{key} is empty with no roleSets._why.#{key} note")]
        else
          list_shape_failures(key, rule, v)
        end
      end
    end

    def list_shape_failures(key, rule, value)
      case key
      when 'requiredLocks'
        value.filter_map { |id, routes| fail_(rule, "roleSets.requiredLocks.#{id} must be a list of routes") unless routes.is_a?(Array) }
      else
        []
      end
    end

    # ------------------------------------------------------------------ whole-scenario run (validator, tests)

    # Result: { deals:, counts:, failures: [Failure], range:, proven: }. The deal counts are closed-form. R1, R2 (graded by the
    # real evaluator), R4, R5, R8, R10 and R11 read one member at a time, so they run over `member_deals` (every member as
    # the lone cultist with each mark set, as the lone herring with each slot set), and R9 and R12 per k, which together
    # cover every full deal without walking the product (an eight-suspect pool is as quick as a three). The scenario's own
    # range and the proven range are both counted; the fixtures are checked as whole deals. `opening` is the set of cell ids
    # the validator's opening walk reaches; R4 reads it.
    #
    # `locks` is the validator's derivation of R12's required locks from the real lock and key graph ({ lock id => [route
    # ids] }). When it is given it replaces `roleSets.requiredLocks`, which stays the hand-written fallback (the dealer's own
    # tests mutate it, and a scenario run without the validator has no graph).
    def run(scenario, cap: 20, opening: nil, locks: nil)
      m = model(scenario)
      m.extra_open = opening.to_a.map(&:to_s).to_set if opening
      if locks.is_a?(Hash)
        why = m.rs['_why'].is_a?(Hash) ? m.rs['_why'] : {}
        why = why.merge('requiredLocks' => 'derived from the lock graph by the validator') if locks.empty?
        m.rs = m.rs.merge('requiredLocks' => locks.transform_keys(&:to_s).transform_values { |v| Array(v).map(&:to_s) }, '_why' => why)
      end
      result = { deals: 0, counts: {}, failures: static_failures(scenario, m), range: m.range, proven: m.proven }
      return result if result[:failures].any? { |x| x.rule == 'range' }

      [m.range, m.proven].uniq.each do |r|
        per_k = deal_count(m, r)
        per_k.each { |k, n| result[:failures] << fail_('R9', "no deal exists for #{k} cultist(s)") if n.zero? }
        result[:counts][r.join('..')] = per_k.values.sum
        result[:deals] = [result[:deals], per_k.values.sum].max
      end
      member_deals(m).each do |d|
        deal_failures(m, d, nil, scenario: scenario, full: false).each { |x| result[:failures] << x }
      end
      check_fixtures(scenario, m, result)
      result[:failures] = result[:failures].uniq { |x| [x.rule, x.message] }.first(cap * 4)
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
        deal_failures(m, deal, m.range, scenario: scenario).each { |x| result[:failures] << fail_('fixture', "#{fx['id']}: #{x}") }
      end
    end
  end
end
