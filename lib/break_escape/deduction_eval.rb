# frozen_string_literal: true

require 'set'

module BreakEscape
  # The deduction evaluator and grader (deduction plan §4.3, §5.1, §5.8): the Ruby twin of
  # public/break_escape/js/systems/social-deduction.js, function for function, in snake_case.
  # The server grades with it (§5.14) and the validator's scripts/validate_social/deduction.rb
  # require_relatives it, so there is one port. It is held in step with the JS module by the shared
  # conformance file (test/js/fixtures/social_deduction/conformance.json), which both sides run.
  #
  # Plain Ruby, no ActiveSupport. Inputs and outputs are JSON-shaped, String-keyed hashes, with the
  # JS module's camelCase keys in results ('byCount', 'decidedBy', 'perSuspect', ...).
  #
  # Values are 'T', 'F' or 'U'. A suspect is guilty when any profile is T, clear when every profile
  # is F, and undetermined otherwise. With `guiltyCount` set, evaluate_all applies §4.3's
  # stated-count step once after every suspect's own status.
  #
  # Where the JS module throws on a profile rule that validate_rule rejects, every function here
  # that evaluates profiles returns nil (§5.8).
  module DeductionEval
    GUILTY = 'guilty'
    CLEAR = 'clear'
    OPEN = 'undetermined'
    RULE_KEYS = %w[has not all any markedAtLeast atLeast].freeze
    # Leaf kinds: rules with no sub-rule.
    LEAF_KEYS = %w[has markedAtLeast atLeast].freeze

    # Raised inside on a malformed rule; the public functions answer nil instead.
    class BadRule < StandardError; end

    module_function

    # ---------------------------------------------------------------- small helpers

    def js_int?(value)
      value.is_a?(Integer) || (value.is_a?(Float) && value.finite? && value == value.truncate)
    end

    # JS template-string text of a value, for error messages
    def js_str(value)
      case value
      when nil then 'undefined'
      when Hash then '[object Object]'
      when Array then value.map { |v| v.nil? ? '' : js_str(v) }.join(',')
      when Float then js_int?(value) ? value.to_i.to_s : value.to_s
      else value.to_s
      end
    end

    def key_of(rule)
      rule.is_a?(Hash) ? rule.keys.first : nil
    end

    def as_set(ids)
      return ids if ids.is_a?(Set)

      Set.new(ids.is_a?(Array) ? ids : [])
    end

    def slot_ids(deduction)
      slots = deduction.is_a?(Hash) ? deduction['slots'] : nil
      return [] unless slots.is_a?(Array)

      slots.map { |y| y.is_a?(Hash) ? y['id'] : nil }
    end

    def clues_of(deduction)
      clues = deduction.is_a?(Hash) ? deduction['clues'] : nil
      clues.is_a?(Hash) ? clues : {}
    end

    def suspects_of(deduction)
      s = deduction.is_a?(Hash) ? deduction['suspects'] : nil
      s.is_a?(Array) ? s : []
    end

    def profiles_of(deduction)
      p = deduction.is_a?(Hash) ? deduction['profiles'] : nil
      p.is_a?(Array) ? p : []
    end

    def clue_def(clues, clue)
      d = clues[clue]
      d.is_a?(Hash) ? d : {}
    end

    def marked_clue?(clues, clue)
      clue_def(clues, clue)['marked'] == true
    end

    # Runs the block; a malformed rule answers nil
    def guarded
      yield
    rescue BadRule
      nil
    end

    # ---------------------------------------------------------------- cells

    # The cells, in fact order: [{ 'fact', 'suspect', 'clue', 'slot', 'marked' }]. Undeclared
    # suspect, clue or slot: left out. With a skeleton (the browser's public view) the cells are its
    # keys, and a cell's clue is known only when its own entry is present.
    def cells_of(deduction, intel_facts)
      suspects = Set.new(suspects_of(deduction))
      slots = Set.new(slot_ids(deduction))
      clues = clues_of(deduction)
      facts = intel_facts.is_a?(Hash) ? intel_facts : {}
      skeleton = deduction.is_a?(Hash) ? deduction['skeleton'] : nil
      return skeleton_cells(skeleton, suspects, slots, clues, facts) if skeleton

      facts.each_with_object([]) do |(fact, entry), out|
        d = entry.is_a?(Hash) ? entry['deduction'] : nil
        next unless d.is_a?(Hash) && suspects.include?(d['suspect']) && clues.key?(d['clue'])

        slot = clue_def(clues, d['clue'])['slot']
        next unless slots.include?(slot)

        out << { 'fact' => fact, 'suspect' => d['suspect'], 'clue' => d['clue'], 'slot' => slot,
                 'marked' => marked_clue?(clues, d['clue']) }
      end
    end

    def skeleton_cells(skeleton, suspects, slots, clues, facts)
      return [] unless skeleton.is_a?(Hash)

      skeleton.each_with_object([]) do |(fact, sk), out|
        next unless sk.is_a?(Hash) && suspects.include?(sk['suspect']) && slots.include?(sk['slot'])

        entry = facts[fact]
        d = entry.is_a?(Hash) ? entry['deduction'] : nil
        clue = nil
        if d.is_a?(Hash) && clues.key?(d['clue']) && clue_def(clues, d['clue'])['slot'] == sk['slot']
          clue = d['clue']
        end
        out << { 'fact' => fact, 'suspect' => sk['suspect'], 'clue' => clue, 'slot' => sk['slot'],
                 'marked' => clue ? marked_clue?(clues, clue) : false }
      end
    end

    # ---------------------------------------------------------------- rule shape

    # Shape check of a rule (§4.3). Returns error strings; empty when the rule is well formed.
    def validate_rule(rule, clue_ids)
      known = as_set(clue_ids.is_a?(Set) ? clue_ids : Array(clue_ids))
      errors = []
      walk_rule(rule, 'rule', known, errors)
      errors
    end

    def walk_rule(rule, path, known, errors)
      return errors << "#{path}: not a rule object" unless rule.is_a?(Hash)
      return errors << "#{path}: a rule has exactly one key, got #{rule.size}" unless rule.size == 1

      k = rule.keys.first
      return errors << "#{path}: unknown key '#{k}'" unless RULE_KEYS.include?(k)

      v = rule[k]
      case k
      when 'has'
        errors << "#{path}: has names unknown clue '#{js_str(v)}'" unless v.is_a?(String) && known.include?(v)
      when 'markedAtLeast'
        errors << "#{path}: markedAtLeast must be an integer of at least 1" unless js_int?(v) && v >= 1
      when 'atLeast'
        errors << "#{path}: atLeast needs n (an integer of at least 1) and of (at least n distinct known clues)" unless at_least_ok?(v, known)
      when 'not'
        walk_rule(v, "#{path}.not", known, errors)
      else
        if !v.is_a?(Array) || v.empty?
          errors << "#{path}: #{k} takes one or more rules"
        else
          v.each_with_index { |c, i| walk_rule(c, "#{path}.#{k}[#{i}]", known, errors) }
        end
      end
    end

    # { n, of } with exactly those keys, n an integer >= 1, of an array of at least n distinct known clue ids.
    def at_least_ok?(spec, known)
      return false unless spec.is_a?(Hash) && spec.keys.sort == %w[n of]

      n = spec['n']
      of = spec['of']
      js_int?(n) && n >= 1 && of.is_a?(Array) && of.all? { |c| c.is_a?(String) && known.include?(c) } &&
        of.uniq.length == of.length && of.length >= n
    end

    def assert_profiles!(deduction)
      clue_ids = clues_of(deduction).keys
      profiles_of(deduction).each do |p|
        errs = validate_rule(p.is_a?(Hash) ? p['rule'] : nil, clue_ids)
        raise BadRule, "profile '#{p.is_a?(Hash) ? p['id'] : nil}' #{errs.join('; ')}" unless errs.empty?
      end
    end

    # ---------------------------------------------------------------- context

    # The evaluation context for a held set: per suspect and slot the cell total, the revealed clues
    # and facts; seen and remaining per clue; hidden cells per slot over every suspect.
    def build_context(held_ids, deduction, intel_facts)
      held = as_set(held_ids)
      clues = clues_of(deduction)
      ys = slot_ids(deduction)
      suspects = suspects_of(deduction)
      cell_list = cells_of(deduction, intel_facts)
      cells = {}
      suspects.each do |s|
        cells[s] = {}
        ys.each { |y| cells[s][y] = { total: 0, revealed: [], facts: [], rev_facts: [] } }
      end
      seen = clues.keys.to_h { |c| [c, 0] }
      cell_list.each do |cell|
        box = cells[cell['suspect']][cell['slot']]
        box[:total] += 1
        box[:facts] << cell['fact']
        next unless held.include?(cell['fact']) && cell['clue']

        box[:revealed] << cell['clue']
        box[:rev_facts] << cell['fact']
        seen[cell['clue']] += 1
      end
      hidden_tot = ys.to_h { |y| [y, suspects.sum { |s| cells[s][y][:total] - cells[s][y][:revealed].length }] }
      # A clue with no integer count (a dealt case authors none) has no "remaining": nil, and no counting step reads it.
      remaining = clues.to_h do |c, d|
        count = d.is_a?(Hash) ? d['count'] : nil
        [c, js_int?(count) ? count.to_i - seen[c] : nil]
      end
      { deduction: deduction, intel_facts: intel_facts, held: held, clues: clues, slots: ys, suspects: suspects,
        cell_list: cell_list, cells: cells, seen: seen, remaining: remaining, hidden_tot: hidden_tot,
        stated_count: Set.new }
    end

    def hidden_of(ctx, sid, slot)
      box = ctx[:cells][sid][slot]
      box[:total] - box[:revealed].length
    end

    def others_of(ctx, sid, slot)
      ctx[:hidden_tot][slot] - hidden_of(ctx, sid, slot)
    end

    def counted?(ctx, clue)
      ctx[:remaining][clue].is_a?(Integer)
    end

    def flip(value)
      { 'T' => 'F', 'F' => 'T' }.fetch(value, 'U')
    end

    # ---------------------------------------------------------------- evaluation

    # trace: optional array receiving byCount entries { 'clue', 'how' }. counting: false is the reduced
    # evaluation behind decidedBy (no pigeonhole, no count elimination, no forced marked cells).
    def eval_node(rule, sid, ctx, counting, trace)
      case key_of(rule)
      when 'has' then eval_has(rule['has'], sid, ctx, counting, trace)
      when 'not' then flip(eval_node(rule['not'], sid, ctx, counting, trace))
      when 'all'
        vs = rule['all'].map { |r| eval_node(r, sid, ctx, counting, trace) }
        if vs.include?('F') then 'F'
        elsif vs.all?('T') then 'T'
        else 'U'
        end
      when 'any'
        vs = rule['any'].map { |r| eval_node(r, sid, ctx, counting, trace) }
        if vs.include?('T') then 'T'
        elsif vs.all?('F') then 'F'
        else 'U'
        end
      when 'markedAtLeast' then eval_marked(rule['markedAtLeast'], sid, ctx, counting, trace)
      when 'atLeast' then eval_at_least(rule['atLeast'], sid, ctx, counting, trace)
      else raise BadRule, "bad rule #{rule.inspect}"
      end
    end

    def eval_has(clue, sid, ctx, counting, trace)
      definition = ctx[:clues][clue]
      raise BadRule, "has names unknown clue '#{clue}'" unless definition

      slot = definition.is_a?(Hash) ? definition['slot'] : nil
      box = ctx[:cells][sid] && ctx[:cells][sid][slot]
      return 'F' unless box
      return 'T' if box[:revealed].include?(clue)

      if counting && counted?(ctx, clue) && ctx[:remaining][clue] > others_of(ctx, sid, slot)
        trace&.push({ 'clue' => clue, 'how' => 'pigeonhole' })
        return 'T'
      end
      return 'F' if hidden_of(ctx, sid, slot).zero?

      if counting && counted?(ctx, clue) && ctx[:remaining][clue] <= 0
        trace&.push({ 'clue' => clue, 'how' => 'count' })
        return 'F'
      end
      'U'
    end

    def eval_marked(need, sid, ctx, counting, trace)
      m = marked_counts(sid, ctx, counting)
      if m[:k] + m[:forced] >= need
        trace&.push({ 'clue' => m[:first_forced_clue], 'how' => 'markedForced' }) if m[:k] < need
        return 'T'
      end
      return 'F' if m[:k] + m[:extra] < need

      'U'
    end

    # "Any n of these clues" (topic clues plan A 2.6): T once n are certain, F once even every open cell that could
    # still hold one cannot reach n. An open cell holds one clue, so per slot the room is the suspect's hidden cells
    # there (less those already forced to another listed clue by pigeonhole) capped by the listed clues still open.
    # The trace comes from eval_has on the clues that decided it, so no new trace kind.
    def eval_at_least(spec, sid, ctx, counting, trace)
      n = spec['n']
      of = spec['of']
      vals = of.to_h { |c| [c, eval_has(c, sid, ctx, counting, nil)] }
      t = vals.count { |_, v| v == 'T' }
      room = ctx[:slots].sum do |y|
        box = ctx[:cells][sid][y]
        in_slot = of.select { |c| clue_def(ctx[:clues], c)['slot'] == y }
        forced = in_slot.count { |c| vals[c] == 'T' && !box[:revealed].include?(c) }
        open = in_slot.count { |c| vals[c] == 'U' }
        [[hidden_of(ctx, sid, y) - forced, 0].max, open].min
      end
      result = if t >= n then 'T'
      elsif t + room < n then 'F'
      else 'U'
      end
      of.each { |c| eval_has(c, sid, ctx, counting, trace) if vals[c] == result } if trace && result != 'U'
      result
    end

    def marked_counts(sid, ctx, counting)
      k = 0
      forced = 0
      extra = 0
      first_forced_clue = nil
      forced_by_slot = []
      clues = ctx[:clues]
      ctx[:slots].each do |y|
        box = ctx[:cells][sid][y]
        k += box[:revealed].count { |c| marked_clue?(clues, c) }
        marked_here = clues.keys.select { |c| clue_def(clues, c)['slot'] == y && marked_clue?(clues, c) }
        # Counted clues still force cells (a lower bound); an uncounted marked clue only removes the upper bound.
        counted_here = marked_here.select { |c| counted?(ctx, c) }
        bounded = counted_here.length == marked_here.length
        supply = counted_here.sum { |c| [0, ctx[:remaining][c]].max }
        h = hidden_of(ctx, sid, y)
        cnt = counting && bounded
        extra += cnt ? [h, supply].min : h
        fy = counting ? [h, [0, supply - others_of(ctx, sid, y)].max].min : 0
        if fy.positive?
          forced_by_slot << { 'slot' => y, 'n' => fy }
          first_forced_clue ||= clues.keys.find do |c|
            d = clue_def(clues, c)
            d['slot'] == y && d['marked'] == true && counted?(ctx, c) && ctx[:remaining][c].positive?
          end
        end
        forced += fy
      end
      { k: k, forced: forced, extra: extra, first_forced_clue: first_forced_clue, forced_by_slot: forced_by_slot }
    end

    # §4.3 value of a rule for a suspect: 'T', 'F', 'U', or nil for a rule validate_rule rejects.
    # counting: false is the reduced evaluation behind decidedBy.
    def eval_rule(rule, suspect_id, ctx, counting: true)
      return nil unless validate_rule(rule, ctx[:clues].keys).empty?

      guarded { eval_node(rule, suspect_id, ctx, counting, nil) }
    end

    def status_of_values(values)
      if values.include?('T') then GUILTY
      elsif values.all?('F') then CLEAR
      else OPEN
      end
    end

    # Leaves that failed (brokenClause) and that matched (matchedClause), §5.1.
    def fail_leaves(rule, sid, ctx)
      return [] unless eval_node(rule, sid, ctx, true, nil) == 'F'

      case key_of(rule)
      when *LEAF_KEYS then [rule]
      when 'not'
        return [rule] if LEAF_KEYS.include?(key_of(rule['not']))

        true_leaves(rule['not'], sid, ctx).map { |l| negate_leaf(l) }
      when 'all'
        fail_leaves(rule['all'].find { |r| eval_node(r, sid, ctx, true, nil) == 'F' }, sid, ctx)
      when 'any' then rule['any'].flat_map { |r| fail_leaves(r, sid, ctx) }
      else []
      end
    end

    def true_leaves(rule, sid, ctx)
      return [] unless eval_node(rule, sid, ctx, true, nil) == 'T'

      case key_of(rule)
      when *LEAF_KEYS then [rule]
      when 'not'
        return [rule] if LEAF_KEYS.include?(key_of(rule['not']))

        fail_leaves(rule['not'], sid, ctx).map { |l| negate_leaf(l) }
      when 'all' then rule['all'].flat_map { |r| true_leaves(r, sid, ctx) }
      when 'any'
        true_leaves(rule['any'].find { |r| eval_node(r, sid, ctx, true, nil) == 'T' }, sid, ctx)
      else []
      end
    end

    def negate_leaf(leaf)
      key_of(leaf) == 'not' ? leaf['not'] : { 'not' => leaf }
    end

    def dedupe_trace(trace)
      seen = Set.new
      trace.select { |t| seen.add?("#{t['clue'].nil? ? 'null' : t['clue']} #{t['how']}") }
    end

    def evaluate_own(sid, ctx)
      profiles_list = profiles_of(ctx[:deduction])
      profiles = {}
      profiles_list.each { |p| profiles[p['id']] = eval_node(p['rule'], sid, ctx, true, nil) }
      status = status_of_values(profiles.values)
      matched = profiles_list.find { |p| profiles[p['id']] == 'T' }
      trace = []
      if status == GUILTY
        true_leaves(matched['rule'], sid, ctx).each { |l| eval_node(l, sid, ctx, true, trace) }
      elsif status == CLEAR
        profiles_list.each { |p| fail_leaves(p['rule'], sid, ctx).each { |l| eval_node(l, sid, ctx, true, trace) } }
      end
      decided = nil
      if status != OPEN
        reduced = status_of_values(profiles_list.map { |p| eval_node(p['rule'], sid, ctx, false, nil) })
        decided = reduced == OPEN ? 'count' : 'card'
      end
      { 'status' => status, 'profiles' => profiles, 'matched' => matched ? matched['id'] : nil,
        'byCount' => dedupe_trace(trace), 'decidedBy' => decided }
    end

    def evaluate_ctx(ctx)
      out = {}
      ctx[:stated_count] = Set.new
      ctx[:suspects].each { |s| out[s] = evaluate_own(s, ctx) }
      k = ctx[:deduction]['guiltyCount']
      return out unless js_int?(k)

      guilty = ctx[:suspects].count { |s| out[s]['status'] == GUILTY }
      open = ctx[:suspects].select { |s| out[s]['status'] == OPEN }
      to = nil
      if guilty == k then to = CLEAR
      elsif guilty + open.length == k then to = GUILTY
      end
      return out unless to

      open.each do |s|
        out[s] = out[s].merge('status' => to, 'matched' => nil, 'decidedBy' => 'count',
                              'byCount' => [{ 'clue' => nil, 'how' => 'guiltyCount' }])
        ctx[:stated_count].add(s)
      end
      out
    end

    # The profile ids a call was settled on by counting alone (the "Deduced" stamp, plan section 11.8): the 'T'
    # profiles of an evaluation that is guilty, decided by count and has a matched profile (the guiltyCount
    # override sets matched to nil, so a guilty-count-only call gets none). Pure; the twin of countLines.
    def count_lines(evaluation)
      e = evaluation.is_a?(Hash) ? evaluation : {}
      return [] unless e['status'] == GUILTY && e['decidedBy'] == 'count' && !e['matched'].nil?

      (e['profiles'] || {}).select { |_, v| v == 'T' }.keys
    end

    # Every suspect's evaluation for a held set:
    # { sid => { 'status', 'profiles', 'matched', 'byCount', 'decidedBy' } }, or nil on a bad rule.
    def evaluate_all(held_ids, deduction, intel_facts)
      guarded do
        assert_profiles!(deduction)
        evaluate_ctx(build_context(held_ids, deduction, intel_facts))
      end
    end

    # One suspect's evaluation (with guiltyCount set it needs every suspect, so it runs evaluate_all).
    def evaluate_suspect(suspect_id, held_ids, deduction, intel_facts)
      guarded do
        assert_profiles!(deduction)
        ctx = build_context(held_ids, deduction, intel_facts)
        if js_int?(deduction['guiltyCount'])
          evaluate_ctx(ctx)[suspect_id]
        else
          evaluate_own(suspect_id, ctx)
        end
      end
    end

    # §5.1 decidedBy: 'card' when the reduced evaluation (no counting) decides too, 'count' when only
    # counting decides, nil while undetermined.
    def decided_by(suspect_id, held_ids, deduction, intel_facts)
      e = evaluate_suspect(suspect_id, held_ids, deduction, intel_facts)
      e && e['decidedBy']
    end

    # The counting steps behind a decided status: [{ 'clue', 'how' }].
    def by_count(suspect_id, held_ids, deduction, intel_facts)
      e = evaluate_suspect(suspect_id, held_ids, deduction, intel_facts)
      e && e['byCount']
    end

    # Every cell held (server and debrief only: it reads unheld cells).
    def truth(deduction, intel_facts)
      evaluate_all(cells_of(deduction, intel_facts).map { |c| c['fact'] }, deduction, intel_facts)
    end

    def decidable?(suspect_id, held_ids, deduction, intel_facts)
      e = evaluate_suspect(suspect_id, held_ids, deduction, intel_facts)
      e && e['status'] != OPEN
    end

    # Outcome of one verdict against the truth. Anything but 'guilty' (clear, none, nil) counts as clear.
    def grade_verdict(value, truth_status)
      guilty = truth_status == GUILTY
      if value == 'guilty'
        guilty ? 'right_guilty' : 'wrong_guilty'
      else
        guilty ? 'missed_guilty' : 'right_clear'
      end
    end

    def grade(verdicts, deduction, intel_facts)
      t = truth(deduction, intel_facts)
      return nil unless t

      v = verdicts.is_a?(Hash) ? verdicts : {}
      per_suspect = {}
      counts = { 'right_guilty' => 0, 'wrong_guilty' => 0, 'missed_guilty' => 0, 'right_clear' => 0,
                 'right' => 0, 'total' => 0 }
      suspects_of(deduction).each do |s|
        outcome = grade_verdict(v[s].nil? ? 'clear' : v[s], t[s]['status'])
        per_suspect[s] = outcome
        counts[outcome] += 1
        counts['total'] += 1
      end
      counts['right'] = counts['right_guilty'] + counts['right_clear']
      { 'perSuspect' => per_suspect, 'counts' => counts }
    end

    def status_with(sid, held, deduction, intel_facts)
      e = evaluate_suspect(sid, held, deduction, intel_facts)
      raise BadRule, 'bad profile' unless e

      e['status']
    end

    def candidates(sid, held, deduction, intel_facts)
      unheld = cells_of(deduction, intel_facts).reject { |c| held.include?(c['fact']) }
      (unheld.select { |c| c['suspect'] == sid } + unheld.reject { |c| c['suspect'] == sid }).map { |c| c['fact'] }
    end

    # Every single unheld cell that alone decides the suspect (empty when decided, or only a pair or
    # more decides).
    def deciders(suspect_id, held_ids, deduction, intel_facts)
      guarded do
        held = as_set(held_ids)
        next [] if status_with(suspect_id, held, deduction, intel_facts) != OPEN

        candidates(suspect_id, held, deduction, intel_facts).select do |f|
          status_with(suspect_id, held | [f], deduction, intel_facts) != OPEN
        end
      end
    end

    # The smallest set of unheld cells that decides the suspect (§5.1 order); [] when already decided.
    def settling_facts(suspect_id, held_ids, deduction, intel_facts)
      guarded do
        held = as_set(held_ids)
        next [] if status_with(suspect_id, held, deduction, intel_facts) != OPEN

        settle_search(suspect_id, held, deduction, intel_facts)
      end
    end

    def settle_search(sid, held, deduction, intel_facts)
      cand = candidates(sid, held, deduction, intel_facts)
      singles = cand.select { |f| status_with(sid, held | [f], deduction, intel_facts) != OPEN }
      # A suspect can fit several profiles: prefer the clue that proves guilt on its own (the sigil) over one that
      # only completes a two-clue profile because of what is already held (the vestry door after the tattoo).
      alone = singles.find { |f| status_with(sid, Set.new([f]), deduction, intel_facts) == GUILTY }
      return [alone] if alone
      return [singles.first] if singles.any?

      cand.each_with_index do |a, i|
        cand[(i + 1)..].each do |b|
          return [a, b] if status_with(sid, held | [a, b], deduction, intel_facts) != OPEN
        end
      end
      own = Set.new(cells_of(deduction, intel_facts).select { |c| c['suspect'] == sid }.map { |c| c['fact'] })
      cand.select { |f| own.include?(f) }
    end

    # For a suspect decided clear: [{ 'profile', 'leaves' }], one entry per profile. [] otherwise.
    def broken_clause(suspect_id, held_ids, deduction, intel_facts)
      guarded do
        assert_profiles!(deduction)
        ctx = build_context(held_ids, deduction, intel_facts)
        next [] if evaluate_ctx(ctx)[suspect_id]['status'] != CLEAR

        profiles_of(deduction).map { |p| { 'profile' => p['id'], 'leaves' => fail_leaves(p['rule'], suspect_id, ctx) } }
      end
    end

    # For a suspect decided guilty by a profile: { 'profile', 'leaves', 'counted', 'forced' }. nil
    # otherwise (and on a bad rule).
    def matched_clause(suspect_id, held_ids, deduction, intel_facts)
      guarded do
        assert_profiles!(deduction)
        ctx = build_context(held_ids, deduction, intel_facts)
        p = profiles_of(deduction).find { |q| eval_node(q['rule'], suspect_id, ctx, true, nil) == 'T' }
        next nil unless p

        leaves = true_leaves(p['rule'], suspect_id, ctx)
        counted, forced = counted_and_forced(leaves, suspect_id, ctx)
        { 'profile' => p['id'], 'leaves' => leaves, 'counted' => counted, 'forced' => forced }
      end
    end

    def counted_and_forced(leaves, sid, ctx)
      counted = []
      forced = []
      leaves.each do |l|
        if key_of(l) == 'atLeast'
          of = l['atLeast']['of']
          ctx[:cell_list].each do |c|
            if c['suspect'] == sid && ctx[:held].include?(c['fact']) && of.include?(c['clue']) && !counted.include?(c['fact'])
              counted << c['fact']
            end
          end
          next
        end
        next unless key_of(l) == 'markedAtLeast'

        ctx[:slots].each do |y|
          ctx[:cells][sid][y][:rev_facts].each do |f|
            cell = ctx[:cell_list].find { |c| c['fact'] == f }
            counted << f if cell && cell['marked'] && !counted.include?(f)
          end
        end
        marked_counts(sid, ctx, true)[:forced_by_slot].each do |fy|
          forced << fy unless forced.any? { |x| x['slot'] == fy['slot'] }
        end
      end
      order = ctx[:cell_list].map { |c| c['fact'] }
      [counted.sort_by { |f| order.index(f) }, forced]
    end

    def held_deciders_ctx(sid, ctx, evals)
      out = Set.new
      status = evals[sid]['status']
      held_cells = ctx[:cell_list].select { |c| ctx[:held].include?(c['fact']) && c['clue'] }
      if ctx[:stated_count].include?(sid)
        ctx[:suspects].each do |t|
          next if t == sid || evals[t]['status'] == OPEN || ctx[:stated_count].include?(t)

          out.merge(held_deciders_ctx(t, ctx, evals))
        end
      elsif status == GUILTY
        guilty_held_deciders(sid, ctx, held_cells, out)
      elsif status == CLEAR
        clear_held_deciders(sid, ctx, held_cells, out)
      end
      ctx[:cell_list].map { |c| c['fact'] }.select { |f| out.include?(f) }
    end

    def guilty_held_deciders(sid, ctx, held_cells, out)
      p = profiles_of(ctx[:deduction]).find { |q| eval_node(q['rule'], sid, ctx, true, nil) == 'T' }
      true_leaves(p['rule'], sid, ctx).each do |l|
        case key_of(l)
        when 'has'
          held_cells.each { |c| out.add(c['fact']) if c['suspect'] == sid && c['clue'] == l['has'] }
        when 'markedAtLeast'
          held_cells.each { |c| out.add(c['fact']) if c['suspect'] == sid && c['marked'] }
        when 'atLeast'
          held_cells.each { |c| out.add(c['fact']) if c['suspect'] == sid && l['atLeast']['of'].include?(c['clue']) }
        end
      end
    end

    def clear_held_deciders(sid, ctx, held_cells, out)
      profiles_of(ctx[:deduction]).each do |p|
        fail_leaves(p['rule'], sid, ctx).each do |l|
          if key_of(l) == 'has'
            y = clue_def(ctx[:clues], l['has'])['slot']
            if hidden_of(ctx, sid, y).zero?
              out.merge(ctx[:cells][sid][y][:rev_facts])
            else
              held_cells.each { |c| out.add(c['fact']) if c['clue'] == l['has'] }
            end
          elsif key_of(l) == 'not' && key_of(l['not']) == 'has'
            held_cells.each { |c| out.add(c['fact']) if c['suspect'] == sid && c['clue'] == l['not']['has'] }
          elsif key_of(l) == 'atLeast'
            # too few could still be listed clues: every held cell of the suspect in a slot that holds a listed clue
            ys = l['atLeast']['of'].map { |c| clue_def(ctx[:clues], c)['slot'] }
            held_cells.each { |c| out.add(c['fact']) if c['suspect'] == sid && ys.include?(c['slot']) }
          elsif key_of(l) == 'not' && key_of(l['not']) == 'atLeast'
            held_cells.each { |c| out.add(c['fact']) if c['suspect'] == sid && l['not']['atLeast']['of'].include?(c['clue']) }
          end
        end
      end
    end

    # The held cells behind a decided status (fact order), for "You already held what settled it".
    def held_deciders(suspect_id, held_ids, deduction, intel_facts)
      guarded do
        assert_profiles!(deduction)
        ctx = build_context(held_ids, deduction, intel_facts)
        evals = evaluate_ctx(ctx)
        next [] if evals[suspect_id]['status'] == OPEN

        held_deciders_ctx(suspect_id, ctx, evals)
      end
    end

    # Fact ids whose se_intel_<id> global is exactly true.
    def held_from_globals(globals, intel_facts)
      g = globals.is_a?(Hash) ? globals : {}
      (intel_facts.is_a?(Hash) ? intel_facts.keys : []).select { |id| g["se_intel_#{id}"] == true }
    end

    # ---------------------------------------------------------------- DL4: profile satisfiable

    # The rule in disjunctive normal form, each term a list of literals { has:, neg: } or { marked:, neg: }.
    def dnf(rule, neg)
      k = key_of(rule)
      return [[{ has: rule['has'], neg: neg }]] if k == 'has'
      return [[{ marked: rule['markedAtLeast'], neg: neg }]] if k == 'markedAtLeast'
      return [[{ at_least: rule['atLeast']['n'], of: rule['atLeast']['of'], neg: neg }]] if k == 'atLeast'
      return dnf(rule['not'], !neg) if k == 'not'

      conj = (k == 'all') != neg
      parts = rule[k].map { |r| dnf(r, neg) }
      return parts.flatten(1) unless conj

      parts.reduce([[]]) { |acc, terms| acc.flat_map { |a| terms.map { |t| a + t } } }
    end

    def term_problem(term, deduction, per_suspect)
      clues = clues_of(deduction)
      per_slot = {}
      (deduction['slots'].is_a?(Array) ? deduction['slots'] : []).each { |s| per_slot[s['id']] = s['perSuspect'] if s.is_a?(Hash) }
      pos = term.select { |l| l[:has] && !l[:neg] }.map { |l| l[:has] }.uniq
      negs = Set.new(term.select { |l| l[:has] && l[:neg] }.map { |l| l[:has] })
      pos.each do |c|
        count = clues[c].is_a?(Hash) ? clues[c]['count'] : nil
        return "has #{c} but clue '#{c}' has count 0" unless count.is_a?(Numeric) && count >= 1
        return "needs both has #{c} and not has #{c}" if negs.include?(c)
      end
      by_slot = {}
      pos.each { |c| (by_slot[clue_def(clues, c)['slot']] ||= []) << c }
      by_slot.each do |y, cs|
        return "needs #{cs.join(' and ')} in the exactlyOne slot '#{y}'" if per_slot[y] == 'exactlyOne' && cs.length > 1
      end
      at_least_problem(term, deduction, per_slot, per_suspect) || marked_problem(term, clues, per_suspect)
    end

    # A positive atLeast literal needs a suspect with room for n of its clues: per slot, at most the suspect's cells there
    # (topicClues.tiles when no cell is dealt yet; one in an exactlyOne slot) and at most the listed clues that exist.
    def at_least_problem(term, deduction, per_slot, per_suspect)
      clues = clues_of(deduction)
      tc = deduction['topicClues']
      tiles = tc.is_a?(Hash) && tc['tiles'].is_a?(Hash) ? tc['tiles'] : nil
      term.each do |l|
        next unless l[:at_least] && !l[:neg]

        by_slot = Hash.new(0)
        l[:of].each do |c|
          count = clues[c].is_a?(Hash) ? clues[c]['count'] : nil
          by_slot[clue_def(clues, c)['slot']] += 1 if count.is_a?(Numeric) && count >= 1
        end
        room_for = lambda do |cells_in|
          by_slot.sum do |y, n|
            cap = cells_in.call(y)
            cap.nil? ? n : [cap, n].min
          end
        end
        most = if per_suspect
                 per_suspect.values.map { |cells| room_for.call(->(y) { cells[y] || 0 }) }.push(0).max
        else
                 room_for.call(->(y) { tiles ? tiles[y].to_i : (per_slot[y] == 'exactlyOne' ? 1 : nil) })
        end
        return "atLeast #{js_str(l[:at_least])} but no suspect has room for #{js_str(l[:at_least])} of them" if l[:at_least] > most
      end
      nil
    end

    def marked_problem(term, clues, per_suspect)
      at_least = ([0] + term.select { |l| l[:marked] && !l[:neg] }.map { |l| l[:marked] }).max
      if at_least.positive?
        marked_defs = clues.values.select { |d| d.is_a?(Hash) && d['marked'] == true }
        supply = marked_defs.sum { |d| js_int?(d['count']) ? d['count'].to_i : 0 }
        return "markedAtLeast #{js_str(at_least)} but only #{supply} marked clues exist" if at_least > supply

        if per_suspect
          slots = Set.new(marked_defs.select { |d| d['count'].is_a?(Numeric) && d['count'] >= 1 }.map { |d| d['slot'] })
          most = per_suspect.values.map { |cells| slots.sum { |y| cells[y] || 0 } }.push(0).max
          if at_least > most
            return "markedAtLeast #{js_str(at_least)} but no suspect has more than #{most} cells in slots that hold marked clues"
          end
        end
      end
      below = term.select { |l| l[:marked] && l[:neg] }.map { |l| l[:marked] }.min
      return "needs markedAtLeast #{js_str(at_least)} and fewer than #{js_str(below)} marked clues" if below && at_least >= below

      nil
    end

    # DL4's static check: can any suspect's cells match the profile? -> { 'ok', 'reason' }.
    def profile_satisfiable(profile, deduction, intel_facts)
      errs = validate_rule(profile.is_a?(Hash) ? profile['rule'] : nil, clues_of(deduction).keys)
      return { 'ok' => false, 'reason' => errs.join('; ') } unless errs.empty?

      cells = cells_of(deduction, intel_facts)
      per_suspect = nil
      unless cells.empty?
        per_suspect = {}
        cells.each do |c|
          per_suspect[c['suspect']] ||= Hash.new(0)
          per_suspect[c['suspect']][c['slot']] += 1
        end
      end
      reason = nil
      dnf(profile['rule'], false).each do |term|
        problem = term_problem(term, deduction, per_suspect)
        return { 'ok' => true, 'reason' => nil } unless problem

        reason ||= problem
      end
      { 'ok' => false, 'reason' => reason }
    end

    def profile_satisfiable?(profile, deduction, intel_facts)
      profile_satisfiable(profile, deduction, intel_facts)['ok'] == true
    end
  end
end
